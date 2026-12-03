import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';

const requiredEnv = ['SUPABASE_URL', 'SUPABASE_ANON_KEY'];
for (const name of requiredEnv) {
  if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`);
}

const app = express();
const port = Number(process.env.PORT || 3000);
const supabaseUrl = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',').map(value => value.trim()).filter(Boolean);

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
  allowedHeaders: ['Authorization', 'Content-Type'],
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS']
}));
app.use(express.json({ limit: '32kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false }));

const authClient = createClient(supabaseUrl, anonKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
});

function userClient(token) {
  return createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
}

function sendError(res, status, message, details) {
  return res.status(status).json({ error: message, ...(details ? { details } : {}) });
}

function requireFields(body, fields) {
  return fields.filter(field => body?.[field] === undefined || body[field] === null || body[field] === '');
}

function validAmount(value) {
  // Keep amounts as decimal strings at the API boundary; PostgreSQL NUMERIC does the arithmetic.
  return typeof value === 'string' && /^(?:0|[1-9]\d{0,17})(?:\.\d{1,18})?$/.test(value) && Number(value) > 0;
}

async function requireAuth(req, res, next) {
  const match = /^Bearer\s+(.+)$/i.exec(req.get('authorization') || '');
  if (!match) return sendError(res, 401, 'Authorization: Bearer <token> is required');
  const token = match[1].trim();
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data?.user) return sendError(res, 401, 'Invalid or expired session token');
  req.user = data.user;
  req.db = userClient(token);
  return next();
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function rpcError(res, error) {
  const message = error?.message || 'Database operation failed';
  const status = /not authorized|permission denied|admin role required/i.test(message) ? 403
    : /insufficient|invalid|not found|must be|already|unsupported|cannot|does not/i.test(message) ? 400 : 500;
  return sendError(res, status, status === 500 ? 'Database operation failed' : message);
}

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const missing = requireFields(req.body, ['email', 'password']);
  if (missing.length) return sendError(res, 400, `Missing fields: ${missing.join(', ')}`);
  if (typeof req.body.email !== 'string' || typeof req.body.password !== 'string' || req.body.password.length < 10) {
    return sendError(res, 400, 'Provide a valid email and a password of at least 10 characters');
  }
  const { data, error } = await authClient.auth.signUp({
    email: req.body.email.trim().toLowerCase(),
    password: req.body.password
  });
  if (error) return sendError(res, 400, error.message);
  // Supabase may require email confirmation; in that case there is no session token yet.
  return res.status(201).json({ user: data.user, session: data.session, confirmationRequired: !data.session });
}));

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const missing = requireFields(req.body, ['email', 'password']);
  if (missing.length) return sendError(res, 400, `Missing fields: ${missing.join(', ')}`);
  const { data, error } = await authClient.auth.signInWithPassword({
    email: String(req.body.email).trim().toLowerCase(),
    password: String(req.body.password)
  });
  if (error || !data.session) return sendError(res, 401, 'Invalid email or password');
  return res.json({ user: data.user, session: data.session, access_token: data.session.access_token });
}));

app.get('/api/accounts/me', requireAuth, asyncRoute(async (req, res) => {
  const [profile, balances, orders, deposits, withdrawals] = await Promise.all([
    req.db.from('profiles').select('id,email,display_name,role,created_at').eq('id', req.user.id).maybeSingle(),
    req.db.from('balances').select('asset,available,locked,updated_at').eq('user_id', req.user.id).order('asset'),
    req.db.from('orders').select('id,symbol,side,quantity,filled_quantity,limit_price,status,created_at,updated_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(25),
    req.db.from('deposits').select('id,asset,network,amount,tx_hash,status,created_at,reviewed_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(25),
    req.db.from('withdrawals').select('id,asset,network,amount,destination,status,tx_hash,created_at,reviewed_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(25)
  ]);
  const failure = [profile, balances, orders, deposits, withdrawals].find(result => result.error);
  if (failure) return rpcError(res, failure.error);
  return res.json({ profile: profile.data, balances: balances.data, orders: orders.data, deposits: deposits.data, withdrawals: withdrawals.data });
}));

app.get('/api/orders', requireAuth, asyncRoute(async (req, res) => {
  let query = req.db.from('orders').select('id,symbol,side,quantity,filled_quantity,limit_price,status,created_at,updated_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(100);
  if (req.query.status && ['open', 'filled', 'cancelled'].includes(req.query.status)) query = query.eq('status', req.query.status);
  const { data, error } = await query;
  if (error) return rpcError(res, error);
  return res.json({ orders: data });
}));

app.post('/api/orders', requireAuth, asyncRoute(async (req, res) => {
  const missing = requireFields(req.body, ['symbol', 'side', 'quantity', 'limitPrice']);
  if (missing.length) return sendError(res, 400, `Missing fields: ${missing.join(', ')}`);
  if (typeof req.body.symbol !== 'string' || !/^[A-Z0-9]{2,20}\/[A-Z0-9]{2,20}$/.test(req.body.symbol) || !['buy', 'sell'].includes(req.body.side) || !validAmount(req.body.quantity) || !validAmount(req.body.limitPrice)) {
    return sendError(res, 400, 'Expected symbol (e.g. BTC/USDT), side buy|sell, and positive decimal-string quantity and limitPrice');
  }
  const { data, error } = await req.db.rpc('create_limit_order', {
    p_symbol: req.body.symbol,
    p_side: req.body.side,
    p_quantity: req.body.quantity,
    p_limit_price: req.body.limitPrice
  });
  if (error) return rpcError(res, error);
  return res.status(201).json({ order: data });
}));

app.delete('/api/orders/:id', requireAuth, asyncRoute(async (req, res) => {
  const { data, error } = await req.db.rpc('cancel_limit_order', { p_order_id: req.params.id });
  if (error) return rpcError(res, error);
  return res.json({ order: data });
}));

app.get('/api/deposits', requireAuth, asyncRoute(async (req, res) => {
  const { data, error } = await req.db.from('deposits').select('id,asset,network,amount,tx_hash,status,created_at,reviewed_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(100);
  if (error) return rpcError(res, error);
  return res.json({ deposits: data });
}));

app.post('/api/deposits', requireAuth, asyncRoute(async (req, res) => {
  const missing = requireFields(req.body, ['asset', 'network', 'amount', 'txHash']);
  if (missing.length) return sendError(res, 400, `Missing fields: ${missing.join(', ')}`);
  if (!/^[A-Z0-9]{2,12}$/.test(req.body.asset) || typeof req.body.network !== 'string' || req.body.network.length > 40 || !validAmount(req.body.amount) || typeof req.body.txHash !== 'string' || req.body.txHash.length < 8 || req.body.txHash.length > 160) {
    return sendError(res, 400, 'Invalid asset, network, amount, or transaction hash');
  }
  const { data, error } = await req.db.rpc('submit_deposit', {
    p_asset: req.body.asset,
    p_network: req.body.network,
    p_amount: req.body.amount,
    p_tx_hash: req.body.txHash
  });
  if (error) return rpcError(res, error);
  return res.status(201).json({ deposit: data, message: 'Deposit is pending independent verification; no balance is credited on submission.' });
}));

app.get('/api/withdrawals', requireAuth, asyncRoute(async (req, res) => {
  const { data, error } = await req.db.from('withdrawals').select('id,asset,network,amount,destination,status,tx_hash,created_at,reviewed_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(100);
  if (error) return rpcError(res, error);
  return res.json({ withdrawals: data });
}));

app.post('/api/withdrawals', requireAuth, asyncRoute(async (req, res) => {
  const missing = requireFields(req.body, ['asset', 'network', 'amount', 'destination']);
  if (missing.length) return sendError(res, 400, `Missing fields: ${missing.join(', ')}`);
  if (!/^[A-Z0-9]{2,12}$/.test(req.body.asset) || typeof req.body.network !== 'string' || req.body.network.length > 40 || !validAmount(req.body.amount) || typeof req.body.destination !== 'string' || req.body.destination.length < 8 || req.body.destination.length > 200) {
    return sendError(res, 400, 'Invalid asset, network, amount, or destination');
  }
  const { data, error } = await req.db.rpc('request_withdrawal', {
    p_asset: req.body.asset,
    p_network: req.body.network,
    p_amount: req.body.amount,
    p_destination: req.body.destination
  });
  if (error) return rpcError(res, error);
  return res.status(201).json({ withdrawal: data, message: 'Withdrawal is pending review. Approval does not broadcast an on-chain transaction.' });
}));

app.post('/api/admin/approve', requireAuth, asyncRoute(async (req, res) => {
  const missing = requireFields(req.body, ['entityType', 'id', 'action']);
  if (missing.length) return sendError(res, 400, `Missing fields: ${missing.join(', ')}`);
  if (!['deposit', 'withdrawal'].includes(req.body.entityType) || !['approve', 'reject', 'paid'].includes(req.body.action) || typeof req.body.id !== 'string') {
    return sendError(res, 400, 'entityType must be deposit|withdrawal; action must be approve|reject|paid');
  }
  if (req.body.action === 'paid' && (req.body.entityType !== 'withdrawal' || typeof req.body.txHash !== 'string' || req.body.txHash.length < 8 || req.body.txHash.length > 160)) {
    return sendError(res, 400, 'Marking a withdrawal paid requires a verified txHash');
  }
  const { data, error } = await req.db.rpc('admin_review_request', {
    p_entity_type: req.body.entityType,
    p_request_id: req.body.id,
    p_action: req.body.action,
    p_tx_hash: req.body.txHash || null
  });
  if (error) return rpcError(res, error);
  return res.json({ result: data });
}));

app.use((err, _req, res, _next) => {
  console.error(err);
  if (res.headersSent) return;
  return sendError(res, 500, 'Internal server error');
});

app.listen(port, () => console.log(`APEX API listening on port ${port}`));
