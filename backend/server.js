import 'dotenv/config';
import https from 'node:https';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';

const requiredEnv = ['SUPABASE_URL', 'SUPABASE_ANON_KEY'];
for (const name of requiredEnv) if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`);
const app = express();
// Render terminates inbound TLS at one trusted reverse-proxy hop.
app.set('trust proxy', 1);
const port = Number(process.env.PORT || 3000);
const supabaseUrl = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const privilegedClient = serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } }) : null;
const origins = [...new Set(['https://apex-global-portal.apex-global.workers.dev', 'https://apexcryptoio.github.io', ...(process.env.CORS_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean)])];
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin(origin, cb) { if (!origin || origins.includes(origin)) return cb(null, true); cb(new Error('Origin is not allowed by CORS')); }, allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'], methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'], optionsSuccessStatus: 204 }));
app.use(express.json({ limit: '32kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/withdrawals', rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/charity', rateLimit({ windowMs: 15 * 60_000, limit: 6, standardHeaders: 'draft-7', legacyHeaders: false }));
const authClient = createClient(supabaseUrl, anonKey, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
const client = token => createClient(supabaseUrl, anonKey, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
const sendError = (res, status, error) => res.status(status).json({ error });
const required = (body, keys) => keys.filter(key => body?.[key] === undefined || body[key] === null || body[key] === '');
const validAmount = value => typeof value === 'string' && /^(?:0|[1-9]\d{0,17})(?:\.\d{1,18})?$/.test(value) && Number.isFinite(Number(value)) && Number(value) > 0;
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
async function requireAdmin(req, res, next) {
  const email = String(req.user?.email || '').trim().toLowerCase();
  if (email !== 'apex2021690@gmail.com') return sendError(res, 403, 'Administrator account required');
  if (!privilegedClient) return sendError(res, 503, 'Secure administrator data access is not configured');
  // Read the admin role with the server-only service client: user-scoped RLS may deny profiles reads.
  const { data, error } = await privilegedClient.from('profiles').select('id,email,role').eq('id', req.user.id).maybeSingle();
  if (error) return rpcError(res, error);
  if (!data || String(data.email || '').toLowerCase() !== email || data.role !== 'admin') return sendError(res, 403, 'Administrator role is not assigned to this account');
  try {
    const { data: assurance, error: assuranceError } = await req.db.auth.mfa.getAuthenticatorAssuranceLevel(req.authToken);
    if (assuranceError || assurance?.currentLevel !== 'aal2') return sendError(res, 403, 'Administrator MFA verification is required');
  } catch {
    return sendError(res, 403, 'Administrator MFA verification is required');
  }
  req.adminProfile = data;
  return next();
}
async function requireAuth(req, res, next) {
  const match = /^Bearer\s+(.+)$/i.exec(req.get('authorization') || '');
  if (!match) return sendError(res, 401, 'Authorization: Bearer token is required');
  const { data, error } = await authClient.auth.getUser(match[1].trim());
  if (error || !data?.user) return sendError(res, 401, 'Invalid or expired session token');
  req.user = data.user; req.authToken = match[1].trim(); req.db = client(req.authToken); return next();
}
function rpcError(res, error) {
  const message = error?.message || 'Database operation failed';
  const status = /not authorized|permission denied|admin role required/i.test(message) ? 403 : /insufficient|invalid|not found|must be|already|unsupported|cannot|does not|password|network/i.test(message) ? 400 : 500;
  return sendError(res, status, status === 500 ? 'Database operation failed' : message);
}
async function verifyPassword(req, password) {
  if (typeof password !== 'string' || password.length < 1 || password.length > 128 || !req.user.email) return false;
  // Re-authenticate with Supabase Auth. Never persist or log the submitted password.
  const { data, error } = await authClient.auth.signInWithPassword({ email: req.user.email, password });
  return !error && data?.user?.id === req.user.id;
}
// Create and verify each MFA challenge in one backend request, over one HTTPS socket.
// Supabase binds a challenge to the source IP; reusing the same socket keeps the egress IP stable.
function requestMfaJson(url, headers, body, agent) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let timeout;
    const fail = error => {
      if (settled) return;
      settled = true;
      if (timeout) clearTimeout(timeout);
      reject(error);
    };
    const request = https.request(url, { method: 'POST', headers, agent }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('error', fail);
      response.on('aborted', () => fail(new Error('MFA upstream response aborted')));
      response.on('end', () => {
        if (settled) return;
        settled = true;
        if (timeout) clearTimeout(timeout);
        const raw = Buffer.concat(chunks).toString('utf8');
        let payload = {};
        try { payload = raw ? JSON.parse(raw) : {}; } catch {}
        resolve({
          status: response.statusCode || 502,
          ok: response.statusCode >= 200 && response.statusCode < 300,
          payload,
          reusedSocket: request.reusedSocket
        });
      });
    });
    request.on('error', fail);
    timeout = setTimeout(() => request.destroy(new Error('MFA upstream request timed out')), 10000);
    request.end(JSON.stringify(body));
  });
}
async function proxyMfaRequest(req, res, factorId, code) {
  const agent = new https.Agent({
    keepAlive: true,
    keepAliveMsecs: 1000,
    maxSockets: 1,
    maxFreeSockets: 1,
    timeout: 15000
  });
  let socketCreated = false;
  const createConnection = agent.createConnection.bind(agent);
  // If the challenge socket closes, fail closed rather than verify from a different IP.
  agent.createConnection = (options, callback) => {
    if (socketCreated) throw new Error('MFA challenge socket is no longer reusable');
    socketCreated = true;
    return createConnection(options, callback);
  };
  const baseUrl = `${supabaseUrl}/auth/v1/factors/${encodeURIComponent(factorId)}`;
  const headers = {
    apikey: anonKey,
    Authorization: `Bearer ${req.authToken}`,
    'Content-Type': 'application/json'
  };
  try {
    const challenge = await requestMfaJson(`${baseUrl}/challenge`, headers, {}, agent);
    console.info('[admin-mfa] challenge HTTP', challenge.status, 'socket', challenge.reusedSocket ? 'reused' : 'new', challenge.ok ? 'ok' : String(challenge.payload.msg || challenge.payload.message || challenge.payload.error_description || 'rejected').slice(0, 120));
    if (!challenge.ok) {
      const message = String(challenge.payload.msg || challenge.payload.message || challenge.payload.error_description || 'MFA challenge failed').slice(0, 240);
      return sendError(res, challenge.status, message);
    }
    const challengeId = String(challenge.payload?.id || '');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(challengeId)) {
      return sendError(res, 502, 'MFA service returned an invalid challenge; please restart administrator login');
    }
    const verification = await requestMfaJson(`${baseUrl}/verify`, headers, { challenge_id: challengeId, code }, agent);
    console.info('[admin-mfa] verify HTTP', verification.status, 'socket', verification.reusedSocket ? 'reused' : 'new', verification.ok ? 'ok' : String(verification.payload.msg || verification.payload.message || verification.payload.error_description || 'rejected').slice(0, 120));
    if (!verification.reusedSocket) {
      return sendError(res, 503, 'The secure MFA connection changed. Please restart administrator login and try again.');
    }
    if (!verification.ok) {
      const message = String(verification.payload.msg || verification.payload.message || verification.payload.error_description || 'MFA verification failed').slice(0, 240);
      return sendError(res, verification.status, message);
    }
    return res.status(200).json(verification.payload);
  } catch (error) {
    console.warn('[admin-mfa] exchange stopped safely', String(error?.message || 'network error').slice(0, 120));
    return sendError(res, 503, 'The secure MFA connection could not be kept open. Please restart administrator login and try again.');
  } finally {
    agent.destroy();
  }
}
app.post('/api/auth/mfa/challenge', requireAuth, (_req, res) => {
  // Compatibility for cached clients. The actual Supabase challenge is created and verified
  // together by /verify, over one HTTPS connection.
  return res.json({ id: 'deferred', deferred: true });
});
app.post('/api/auth/mfa/verify', requireAuth, asyncRoute(async (req, res) => {
  const factorId = String(req.body?.factorId || '');
  const code = String(req.body?.code || '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(factorId) ||
      !/^\d{6}$/.test(code)) {
    return sendError(res, 400, 'Invalid MFA verification request');
  }
  return proxyMfaRequest(req, res, factorId, code);
}));
app.get('/health', (_req, res) => res.json({ ok: true }));
app.post('/api/auth/register', asyncRoute(async (req, res) => {
  if (required(req.body, ['email', 'password']).length) return sendError(res, 400, 'Email and password are required');
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof password !== 'string' || password.length < 6 || password.length > 128) {
    return sendError(res, 400, 'Provide a valid email and a password of 6–128 characters');
  }
  // Create the password account and let Supabase Auth send its configured 6-digit signup OTP.
  const { data, error } = await authClient.auth.signUp({
    email, password,
    options: { emailRedirectTo: 'https://apex-global-portal.apex-global.workers.dev/', data: { terms_accepted_at: new Date().toISOString(), terms_version: '2026-12-03' } }
  });
  if (error) return sendError(res, 400, error.message);
  return res.status(201).json({ user: data.user, session: data.session, confirmationRequired: !data.session });
}));
app.post('/api/auth/verify', asyncRoute(async (req, res) => {
  if (required(req.body, ['email', 'token']).length) return sendError(res, 400, 'Email and verification code are required');
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const token = String(req.body.token || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6,8}$/.test(token)) return sendError(res, 400, 'Enter a valid email and 6–8 digit verification code');
  const { data, error } = await authClient.auth.verifyOtp({ email, token, type: 'signup' });
  if (error || !data?.session) return sendError(res, 400, error?.message || 'The verification code is invalid or expired');
  return res.json({ user: data.user, session: data.session });
}));
app.post('/api/auth/resend', asyncRoute(async (req, res) => {
  if (required(req.body, ['email']).length) return sendError(res, 400, 'Email is required');
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return sendError(res, 400, 'Provide a valid email address');
  const { error } = await authClient.auth.resend({ type: 'signup', email });
  if (error) return sendError(res, 400, error.message);
  return res.json({ sent: true });
}));
app.post('/api/auth/login', asyncRoute(async (req, res) => {
  if (required(req.body, ['email', 'password']).length) return sendError(res, 400, 'Email and password are required');
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof req.body.password !== 'string' || req.body.password.length < 1 || req.body.password.length > 128) {
    return sendError(res, 400, 'Enter a valid email and password');
  }
  const { data, error } = await authClient.auth.signInWithPassword({ email, password: req.body.password });
  if (error || !data.session) {
    // Log only provider diagnostics; never log the submitted email, password, or tokens.
    console.warn('[auth.login] Supabase rejected sign-in', {
      status: error?.status ?? null,
      code: error?.code ?? null,
      name: error?.name ?? null,
      message: String(error?.message || '').slice(0, 240),
      cause: String(error?.cause?.message || error?.cause?.code || '').slice(0, 160),
      supabaseHost: (() => { try { return new URL(supabaseUrl).host; } catch { return 'invalid-url'; } })(),
      missingSession: !data?.session
    });
    return sendError(res, 401, 'Invalid email or password');
  }
  if (privilegedClient) {
    const forwardedAgent = String(req.get('user-agent') || '').slice(0, 1000);
    const ip = String(req.ip || '').trim();
    const { error: historyError } = await privilegedClient.from('user_login_history').insert({
      user_id: data.user.id,
      ip_address: ip || null,
      user_agent: forwardedAgent || null
    });
    if (historyError) console.warn('[auth.login] Login history insert failed:', historyError.code || historyError.message);
    const { error: presenceError } = await privilegedClient.from('user_presence').upsert({
      user_id: data.user.id,
      last_login_at: new Date().toISOString(),
      last_seen_at: new Date().toISOString(),
      session_started_at: new Date().toISOString(),
      ip_address: ip || null,
      user_agent: forwardedAgent || null
    }, { onConflict: 'user_id' });
    if (presenceError) console.warn('[auth.login] Presence update failed:', presenceError.code || presenceError.message);
  }
  return res.json({ user: data.user, session: data.session });
}));
app.post('/api/activity/ping', requireAuth, asyncRoute(async (req, res) => {
  if (!privilegedClient) return sendError(res, 503, 'Presence tracking is not configured');
  const userId = req.user.id;
  const now = new Date();
  const { data: current, error: readError } = await privilegedClient.from('user_presence')
    .select('last_seen_at,total_online_seconds')
    .eq('user_id', userId).maybeSingle();
  if (readError) return rpcError(res, readError);
  const ip = String(req.ip || '').trim();
  const userAgent = String(req.get('user-agent') || '').slice(0, 1000);
  if (!current) {
    const { data: latestLogin } = await privilegedClient.from('user_login_history')
      .select('login_at').eq('user_id', userId).order('login_at', { ascending: false }).limit(1).maybeSingle();
    const { error } = await privilegedClient.from('user_presence').insert({
      user_id: userId, last_login_at: latestLogin?.login_at || now.toISOString(), last_seen_at: now.toISOString(),
      session_started_at: now.toISOString(), ip_address: ip || null, user_agent: userAgent || null
    });
    if (error) return rpcError(res, error);
  } else {
    const previous = new Date(current.last_seen_at).getTime();
    const elapsed = Number.isFinite(previous) ? Math.max(0, Math.floor((now.getTime() - previous) / 1000)) : 0;
    const gap = elapsed <= 120 ? Math.min(90, elapsed) : 0;
    const { error } = await privilegedClient.from('user_presence').update({
      last_seen_at: now.toISOString(),
      total_online_seconds: Number(current.total_online_seconds || 0) + gap,
      ip_address: ip || null,
      user_agent: userAgent || null
    }).eq('user_id', userId);
    if (error) return rpcError(res, error);
  }
  res.set('Cache-Control', 'no-store');
  return res.json({ ok: true, last_seen_at: now.toISOString() });
}));
app.get(['/api/account', '/api/accounts/me'], requireAuth, asyncRoute(async (req, res) => {
  const [profile, walletSnapshot, orders, deposits, withdrawals, donations, ledger] = await Promise.all([
    req.db.from('profiles').select('*').eq('id', req.user.id).maybeSingle(),
    req.db.rpc('paper_account_snapshot'),
    req.db.from('orders').select('id,symbol,side,quantity,filled_quantity,limit_price,status,created_at,updated_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(50),
    req.db.from('deposits').select('id,asset,network,amount,tx_hash,status,created_at,reviewed_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(50),
    req.db.from('withdrawals').select('id,asset,network,amount,fee_amount,payout_amount,destination,tx_hash,status,created_at,reviewed_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(50),
    req.db.from('charity_donations').select('id,project_id,amount,certificate_no,created_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(50),
    req.db.from('ledger_entries').select('id,asset,available_delta,locked_delta,reference_type,reference_id,created_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(100)
  ]);
  const failure = [profile, walletSnapshot, orders, deposits, withdrawals, donations, ledger].find(r => r.error);
  if (failure) return rpcError(res, failure.error);
  const walletBalances = Array.isArray(walletSnapshot.data?.balances) ? walletSnapshot.data.balances : [];
  const totals = new Map();
  for (const row of walletBalances) {
    const asset = String(row.asset || '').toUpperCase();
    if (!asset) continue;
    const current = totals.get(asset) || { asset, available: 0, locked: 0 };
    current.available += Number(row.available || 0);
    current.locked += Number(row.locked || 0);
    totals.set(asset, current);
  }
  const balances = [...totals.values()].sort((a,b) => a.asset.localeCompare(b.asset));
  const controlResult=privilegedClient?await privilegedClient.from('user_account_controls').select('is_frozen,freeze_message,updated_at').eq('user_id',req.user.id).maybeSingle():{data:null,error:null};
  if(controlResult.error)return rpcError(res,controlResult.error);
  res.set('Cache-Control','no-store');
  return res.json({ profile: profile.data, balances, walletBalances, orders: orders.data, deposits: deposits.data, withdrawals: withdrawals.data, donations: donations.data, ledger: ledger.data, control: controlResult.data || {is_frozen:false,freeze_message:''} });
}));
app.patch('/api/profile/avatar', requireAuth, asyncRoute(async (req, res) => {
  const avatarPath = req.body?.avatar_path;
  const validPath = ['jpg', 'png', 'webp'].some(ext => avatarPath === req.user.id + '/avatar.' + ext);
  if (!validPath) return sendError(res, 400, 'Invalid avatar path');
  const { data, error } = await req.db.from('profiles').update({ avatar_path: avatarPath }).eq('id', req.user.id).select('avatar_path').maybeSingle();
  if (error) return rpcError(res, error);
  if (!data) return sendError(res, 404, 'Profile not found');
  return res.json({ avatar_path: data.avatar_path });
}));
const equityReferenceSymbols = ["AAPL","MSFT","NVDA","AMZN","GOOGL","GOOG","META","AVGO","TSLA","BRK-B","LLY","WMT","JPM","V","MA","ORCL","XOM","COST","JNJ","HD","PG","NFLX","ABBV","BAC","KO","CRM","CVX","TMUS","WFC","CSCO","IBM","ACN","MRK","PM","ABT","LIN","MCD","GE","TMO","DIS","ADBE","QCOM","CAT","AXP","DHR","VZ","INTU","TXN","AMGN","NEE","AMAT","PFE","UBER","NOW","ISRG","LOW","UNH","SPGI","RTX","GS","BKNG","HON","ETN","PANW","PLTR","ANET","MU","SYK","C","T","DE","BSX","ADI","MDT","GILD","COP","LRCX","VRTX","MMC","KLAC","CB","MO","DUK","SO","CME","ICE","NKE","SNPS","CDNS","SHOP","COIN","MSTR","TSM","BABA","NVO","AMD","ARM","CRWD","SMCI","SBUX"];
const macroReferenceSymbols = [
  { symbol: 'XAUUSD', provider: 'GC=F', name: 'Gold', category: 'Metals', tradingview: 'OANDA:XAUUSD' },
  { symbol: 'XAGUSD', provider: 'SI=F', name: 'Silver', category: 'Metals', tradingview: 'OANDA:XAGUSD' },
  { symbol: 'USOIL', provider: 'CL=F', name: 'WTI Crude Oil', category: 'Energy', tradingview: 'TVC:USOIL' },
  { symbol: 'UKOIL', provider: 'BZ=F', name: 'Brent Crude Oil', category: 'Energy', tradingview: 'TVC:UKOIL' },
  { symbol: 'EURUSD', provider: 'EURUSD=X', name: 'EUR / USD', category: 'FX', tradingview: 'FX:EURUSD' },
  { symbol: 'GBPUSD', provider: 'GBPUSD=X', name: 'GBP / USD', category: 'FX', tradingview: 'FX:GBPUSD' },
  { symbol: 'USDJPY', provider: 'JPY=X', name: 'USD / JPY', category: 'FX', tradingview: 'FX:USDJPY' },
  { symbol: 'USDCNH', provider: 'CNH=X', name: 'USD / CNH', category: 'FX', tradingview: 'FX:USDCNH' }
];
let equityReferenceCache = { expiresAt: 0, quotes: [] };
let macroReferenceCache = { expiresAt: 0, quotes: [] };
const paperMarketQuoteCache = new Map();
const PAPER_MARKET_QUOTE_TTL_MS = 60_000;
async function fetchEquityReference(symbol, providerSymbol = symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(providerSymbol)}?range=1d&interval=5m`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 APEXMarketData/1.0' },
    signal: AbortSignal.timeout(7000),
    cache: 'no-store'
  });
  if (!response.ok) throw new Error(`Quote provider returned ${response.status}`);
  const payload = await response.json();
  const meta = payload?.chart?.result?.[0]?.meta;
  const price = Number(meta?.regularMarketPrice);
  const previousClose = Number(meta?.chartPreviousClose ?? meta?.previousClose);
  if (!Number.isFinite(price) || price <= 0) throw new Error('Quote unavailable');
  return {
    symbol,
    price,
    volume: Number(meta?.regularMarketVolume || meta?.averageDailyVolume3Month || 0),
    previousClose: Number.isFinite(previousClose) && previousClose > 0 ? previousClose : null,
    changePercent: Number.isFinite(previousClose) && previousClose > 0 ? ((price - previousClose) / previousClose) * 100 : null,
    currency: String(meta?.currency || 'USD'),
    marketState: String(meta?.marketState || 'UNKNOWN'),
    timestamp: Number(meta?.regularMarketTime || Math.floor(Date.now() / 1000))
  };
}
app.get('/api/market-data/equities', asyncRoute(async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=30');
  if (Date.now() < equityReferenceCache.expiresAt) {
    return res.json({ source: 'Yahoo Finance', updatedAt: equityReferenceCache.updatedAt, quotes: equityReferenceCache.quotes });
  }
  const quotes = [];
  for (let offset = 0; offset < equityReferenceSymbols.length; offset += 50) {
    const batch = equityReferenceSymbols.slice(offset, offset + 50);
    const results = await Promise.all(batch.map(async symbol => {
      try { return await fetchEquityReference(symbol); }
      catch { return { symbol, price: null, changePercent: null, currency: 'USD', error: 'Quote temporarily unavailable' }; }
    }));
    quotes.push(...results);
  }
  equityReferenceCache = { expiresAt: Date.now() + 60_000, updatedAt: new Date().toISOString(), quotes };
  return res.json({ source: 'Yahoo Finance', updatedAt: equityReferenceCache.updatedAt, quotes });
}));
app.get('/api/market-data/macro', asyncRoute(async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=30');
  if (Date.now() < macroReferenceCache.expiresAt) {
    return res.json({ source: 'Yahoo Finance', updatedAt: macroReferenceCache.updatedAt, quotes: macroReferenceCache.quotes });
  }
  const quotes = await Promise.all(macroReferenceSymbols.map(async item => {
    try {
      const quote = await fetchEquityReference(item.symbol, item.provider);
      return { ...quote, name: item.name, category: item.category, tradingview: item.tradingview };
    } catch {
      return { symbol: item.symbol, name: item.name, category: item.category, tradingview: item.tradingview, price: null, changePercent: null, currency: 'USD', error: 'Quote temporarily unavailable' };
    }
  }));
  macroReferenceCache = { expiresAt: Date.now() + 60_000, updatedAt: new Date().toISOString(), quotes };
  return res.json({ source: 'Yahoo Finance', updatedAt: macroReferenceCache.updatedAt, quotes });
}));
app.get('/api/paper/account', requireAuth, asyncRoute(async (req,res) => {
  const {data,error}=await req.db.rpc('paper_account_snapshot');
  if(error)return rpcError(res,error);
  res.set('Cache-Control','no-store');
  return res.json(data);
}));
async function fetchPaperExecutionPrice(symbol,side,clientQuote) {
  const raw=String(symbol||'').replace('/','');
  try {
    const response=await fetch('https://api.binance.com/api/v3/ticker/bookTicker?symbol='+encodeURIComponent(raw),{cache:'no-store',signal:AbortSignal.timeout(7000)});
    if(!response.ok)throw new Error('Public quote provider returned '+response.status);
    const quote=await response.json(),bid=Number(quote.bidPrice),ask=Number(quote.askPrice);
    if(!Number.isFinite(bid)||bid<=0||!Number.isFinite(ask)||ask<=0)throw new Error('The public bid/ask quote is invalid');
    paperMarketQuoteCache.set(raw,{bid,ask,updatedAt:Date.now()});
    return {price:side==='buy'?ask:bid,source:'server_live'};
  } catch(error) {
    const cached=paperMarketQuoteCache.get(raw);
    if(cached&&Date.now()-cached.updatedAt<=PAPER_MARKET_QUOTE_TTL_MS) {
      return {price:side==='buy'?cached.ask:cached.bid,source:'server_cache'};
    }
    const supplied=Number(clientQuote);
    if(Number.isFinite(supplied)&&supplied>0) {
      return {price:supplied,source:'client_reference_pending_review'};
    }
    throw new Error('A usable quote is unavailable. Refresh the market price and submit again.');
  }
}
app.post('/api/paper/orders', requireAuth, asyncRoute(async (req,res) => {
  const symbol=String(req.body?.symbol||'').toUpperCase(),side=String(req.body?.side||''),orderType=String(req.body?.orderType||'limit');
  const quantity=String(req.body?.quantity??''),limitPrice=req.body?.limitPrice==null?null:String(req.body.limitPrice),clientOrderId=req.get('Idempotency-Key');
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientOrderId||''))return sendError(res,400,'A valid Idempotency-Key header is required');
  if(!/^[A-Z0-9]{2,20}\/USDT$/.test(symbol)||!['buy','sell'].includes(side)||!['limit','market'].includes(orderType)||!validAmount(quantity))return sendError(res,400,'Invalid spot order');
  if(orderType==='limit'&&(!limitPrice||!validAmount(limitPrice)))return sendError(res,400,'A positive limit price is required');
  let executionPrice,quoteSource=orderType==='limit'?'customer_limit':'';
  try {
    if(orderType==='market') {
      const quote=await fetchPaperExecutionPrice(symbol,side,req.body?.quote_price??req.body?.price);
      executionPrice=quote.price;quoteSource=quote.source;
    } else executionPrice=Number(limitPrice);
  } catch(error) { return sendError(res,503,error.message); }
  const {data,error}=await req.db.rpc('paper_place_order',{p_symbol:symbol,p_side:side,p_order_type:orderType,p_quantity:quantity,p_limit_price:limitPrice,p_execution_price:String(executionPrice),p_client_order_id:clientOrderId});
  if(error)return rpcError(res,error);
  return res.status(201).json({mode:'account',order:data,quoteSource,message:'Order submitted; the reserved amount is held in your Spot account pending account processing. This does not represent execution on an external exchange.'});
}));
app.delete('/api/paper/orders/:id', requireAuth, asyncRoute(async (req,res) => {
  const orderId=String(req.params.id||'');
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId))return sendError(res,400,'Invalid order id');
  const {data,error}=await req.db.rpc('cancel_paper_order',{p_order_id:orderId});
  if(error)return rpcError(res,error);
  return res.json({mode:'account',order:data,message:'Pending order cancelled and reserved balance released.'});
}));
app.post('/api/paper/transfer', requireAuth, asyncRoute(async (req,res) => {
  const asset=String(req.body?.asset||'').trim().toUpperCase(),fromWallet=String(req.body?.fromWallet||''),toWallet=String(req.body?.toWallet||''),amount=String(req.body?.amount??'');
  if(!/^[A-Z0-9]{2,12}$/.test(asset)||!['spot','perpetual','earn'].includes(fromWallet)||!['spot','perpetual','earn'].includes(toWallet)||fromWallet===toWallet||!validAmount(amount))return sendError(res,400,'Invalid account transfer');
  const {data,error}=await req.db.rpc('paper_transfer',{p_asset:asset,p_from_wallet:fromWallet,p_to_wallet:toWallet,p_amount:amount});
  if(error)return rpcError(res,error);
  return res.status(201).json({mode:'account',transfer:data,message:'Account transfer completed. No fee was charged.'});
}));
app.get('/api/orders', requireAuth, asyncRoute(async (req, res) => {
  let query = req.db.from('orders').select('id,symbol,side,quantity,filled_quantity,limit_price,status,created_at,updated_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(100);
  if (['open', 'filled', 'cancelled'].includes(req.query.status)) query = query.eq('status', req.query.status);
  const { data, error } = await query; if (error) return rpcError(res, error); return res.json({ orders: data });
}));
app.get('/api/markets/:symbol/orderbook', requireAuth, asyncRoute(async (req, res) => {
  const symbol = String(req.params.symbol || '').toUpperCase();
  if (!/^[A-Z0-9]{2,20}\/[A-Z0-9]{2,20}$/.test(symbol)) return sendError(res, 400, 'Invalid market symbol');
  const { data, error } = await req.db.rpc('get_order_book', { p_symbol: symbol });
  if (error) return rpcError(res, error);
  return res.json({ orderbook: data });
}));
app.post('/api/orders', requireAuth, asyncRoute(async (req, res) => {
  if (required(req.body, ['symbol', 'side', 'quantity', 'limitPrice']).length) return sendError(res, 400, 'Order fields are required');
  if (typeof req.body.symbol !== 'string' || !/^[A-Z0-9]{2,20}\/[A-Z0-9]{2,20}$/.test(req.body.symbol) || !['buy', 'sell'].includes(req.body.side) || !validAmount(req.body.quantity) || !validAmount(String(req.body.limitPrice))) return sendError(res, 400, 'Invalid limit order');
  const { data, error } = await req.db.rpc('create_limit_order', { p_symbol: req.body.symbol, p_side: req.body.side, p_quantity: req.body.quantity, p_limit_price: String(req.body.limitPrice) });
  if (error) return rpcError(res, error); return res.status(201).json({ order: data });
}));
app.delete('/api/orders/:id', requireAuth, asyncRoute(async (req, res) => {
  const { data, error } = await req.db.rpc('cancel_limit_order', { p_order_id: req.params.id }); if (error) return rpcError(res, error); return res.json({ order: data });
}));
app.get('/api/charity/projects', requireAuth, asyncRoute(async (req, res) => {
  const { data, error } = await req.db.from('charity_projects').select('id,slug,name,description,pool_total,active').eq('active', true).order('name');
  if (error) return rpcError(res, error); return res.json({ projects: data || [] });
}));
app.post('/api/charity/donate', requireAuth, asyncRoute(async (req, res) => {
  if (required(req.body, ['projectId', 'amount', 'password']).length || !validAmount(req.body.amount) || typeof req.body.projectId !== 'string') return sendError(res, 400, 'Project, positive amount, and account password are required');
  if (!await verifyPassword(req, req.body.password)) return sendError(res, 401, 'Password verification failed');
  const { data, error } = await req.db.rpc('make_charity_donation', { p_project_id: req.body.projectId, p_amount: req.body.amount });
  if (error) return rpcError(res, error); return res.status(201).json({ donation: data });
}));
const feeUsd = { TRC20: 1.00, BEP20: 0.80, SOL: 1.00, ERC20: 5.00, BTC: 6.00 };
const normalizeNetwork = value => String(value || '').trim().toUpperCase().replace(/\s*\(.*\)$/, '').replace(/\s+/g, '');
function validWithdrawalDestination(network, destination) {
  if (!destination || /\\s/.test(destination)) return false;
  if (['ERC20', 'BEP20'].includes(network)) return /^0x[a-f0-9]{40}$/i.test(destination);
  if (network === 'TRC20') return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(destination);
  if (network === 'BTC') return /^(bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/i.test(destination);
  if (network === 'SOL') return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(destination);
  return false;
}
const supportedWithdrawalNetworks = {
  USDT: ['TRC20', 'ERC20', 'BEP20'],
  USDC: ['ERC20', 'BEP20'],
  ETH: ['ERC20'],
  BTC: ['BTC'],
  SOL: ['SOL']
};
async function quoteWithdrawalFee(asset, network) {
  const key = normalizeNetwork(network), usd = feeUsd[key];
  if (!supportedWithdrawalNetworks[asset]?.includes(key) || !usd) throw new Error('Unsupported asset/network combination');
  if (key === 'BTC' && asset !== 'BTC') throw new Error('BTC network is only supported for BTC withdrawals');
  const price = asset === 'USDT' || asset === 'USDC' ? 1 : asset === 'BTC' && key === 'BTC' ? null : null;
  let assetUsd = price;
  if (assetUsd === null) {
    const response = await fetch(`https://min-api.cryptocompare.com/data/price?fsym=${encodeURIComponent(asset)}&tsyms=USD`, { signal: AbortSignal.timeout(5000), cache: 'no-store' });
    if (!response.ok) throw new Error('A current asset/USD price is unavailable; withdrawal quote cannot be calculated safely');
    const data = await response.json(); assetUsd = Number(data.USD);
  }
  if (!Number.isFinite(assetUsd) || assetUsd <= 0) throw new Error('Invalid live asset/USD price');
  return { network: key, feeUsd: usd.toFixed(2), assetPriceUsd: String(assetUsd), feeAmount: (usd / assetUsd).toFixed(18).replace(/0+$/, '').replace(/\.$/, '') };
}
app.post('/api/withdrawals/quote', requireAuth, asyncRoute(async (req, res) => {
  const asset = String(req.body?.asset || '').toUpperCase();
  try { return res.json(await quoteWithdrawalFee(asset, req.body?.network)); } catch (error) { return sendError(res, 400, error.message); }
}));
app.get('/api/withdrawals', requireAuth, asyncRoute(async (req, res) => {
  const { data, error } = await req.db.from('withdrawals').select('id,asset,network,amount,fee_amount,payout_amount,destination,status,tx_hash,created_at,reviewed_at').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(100);
  if (error) return rpcError(res, error); return res.json({ withdrawals: data });
}));
app.post('/api/withdrawals', requireAuth, asyncRoute(async (req, res) => {
  const idempotencyKey = req.get('Idempotency-Key');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey || '')) return sendError(res, 400, 'A valid Idempotency-Key header is required');
  if (required(req.body, ['asset', 'network', 'amount', 'destination', 'password']).length || !validAmount(req.body.amount) || typeof req.body.destination !== 'string' || req.body.destination.trim().length < 8 || req.body.destination.length > 200) return sendError(res, 400, 'Asset, network, amount, destination, and password are required');
  const asset = String(req.body.asset).toUpperCase();
  if (!/^[A-Z0-9]{2,12}$/.test(asset)) return sendError(res, 400, 'Invalid asset');
  let quote; try { quote = await quoteWithdrawalFee(asset, req.body.network); } catch (error) { return sendError(res, 400, error.message); }
  const destination = req.body.destination.trim();
  if (!validWithdrawalDestination(quote.network, destination)) return sendError(res, 400, 'Destination address does not match the selected network');
  if (!await verifyPassword(req, req.body.password)) return sendError(res, 401, 'Password verification failed');
  const gross = Number(req.body.amount), fee = Number(quote.feeAmount);
  if (!Number.isFinite(gross) || gross <= fee) return sendError(res, 400, `Withdrawal amount must exceed the ${quote.feeUsd} USD network fee (${quote.feeAmount} ${asset})`);
  const payout = (gross - fee).toFixed(18).replace(/0+$/, '').replace(/\.$/, '');
  // Withdrawal reservation is a privileged server-only RPC. Never expose the service-role key to the browser.
  if (!privilegedClient) return sendError(res, 503, 'Secure withdrawal processing is not configured on the API server');
  const { data, error } = await privilegedClient.rpc('request_withdrawal_secure_idempotent', {
    p_user_id: req.user.id, p_asset: asset, p_network: quote.network,
    p_amount: req.body.amount, p_fee_amount: quote.feeAmount,
    p_payout_amount: payout, p_destination: destination, p_idempotency_key: idempotencyKey
  });
  if (error) return rpcError(res, error);
  return res.status(201).json({ withdrawal: data, fee: { asset, amount: quote.feeAmount, usd: quote.feeUsd, priceUsd: quote.assetPriceUsd }, payoutAmount: payout, message: 'Withdrawal is frozen for independent review. This API does not broadcast an on-chain transaction.' });
}));
app.post('/api/deposits', requireAuth, asyncRoute(async (req, res) => {
  const idempotencyKey = req.get('Idempotency-Key');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey || '')) return sendError(res, 400, 'A valid Idempotency-Key header is required');
  const txHashValue = req.body.tx_hash ?? req.body.txHash ?? null;
  if (required(req.body, ['asset', 'network', 'amount']).length || !validAmount(req.body.amount)) return sendError(res, 400, 'Asset, network, and a valid positive amount are required');
  const asset = String(req.body.asset).toUpperCase(), network = normalizeNetwork(req.body.network);
  const txHash = txHashValue == null ? '' : String(txHashValue).trim().toLowerCase();
  const supportedNetworks = { USDT: ['TRC20', 'ERC20', 'BEP20'], USDC: ['ERC20', 'BEP20'], ETH: ['ERC20'], BTC: ['BTC'] };
  const validHash = ['ERC20', 'BEP20'].includes(network) ? /^0x[a-f0-9]{64}$/.test(txHash) : /^[a-f0-9]{64}$/.test(txHash);
  if (!supportedNetworks[asset]?.includes(network) || !validHash) return sendError(res, 400, 'Asset, network, and a valid on-chain transaction hash are required');
  const { data, error } = await req.db.rpc('submit_deposit_idempotent', { p_asset: asset, p_network: network, p_amount: req.body.amount, p_tx_hash: txHash, p_idempotency_key: idempotencyKey });
  if (error) return rpcError(res, error); return res.status(201).json({ deposit: data, message: 'Deposit request submitted; status is pending review.' });
}));
app.get('/api/deposits', requireAuth, asyncRoute(async (req, res) => {
  const { data, error } = await req.db.from('deposits')
    .select('id,asset,network,amount,status,tx_hash,reference_no,created_at,reviewed_at')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return rpcError(res, error);
  res.set('Cache-Control', 'no-store');
  return res.json({ deposits: data || [] });
}));
app.get('/api/admin/overview', requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
  const [profiles, balances, presence, loginHistory] = await Promise.all([
    privilegedClient.from('profiles').select('id,email,display_name,role,public_uid,created_at').order('created_at', { ascending: false }).limit(2000),
    privilegedClient.from('balances').select('user_id,asset,available,locked,updated_at').order('asset').limit(10000),
    privilegedClient.from('user_presence').select('user_id,last_login_at,last_seen_at,total_online_seconds,ip_address'),
    privilegedClient.from('user_login_history').select('user_id,login_at').order('login_at', { ascending: false }).limit(10000)
  ]);
  if (profiles.error) return rpcError(res, profiles.error);
  if (balances.error) return rpcError(res, balances.error);
  if (presence.error) return rpcError(res, presence.error);
  if (loginHistory.error) return rpcError(res, loginHistory.error);
  const byUser = new Map();
  const byAsset = new Map();
  for (const row of balances.data || []) {
    if (!byUser.has(row.user_id)) byUser.set(row.user_id, []);
    byUser.get(row.user_id).push(row);
    const current = byAsset.get(row.asset) || { asset: row.asset, available: 0, locked: 0 };
    current.available += Number(row.available || 0);
    current.locked += Number(row.locked || 0);
    byAsset.set(row.asset, current);
  }
  const latestLoginByUser = new Map();
  for (const row of loginHistory.data || []) if (!latestLoginByUser.has(row.user_id)) latestLoginByUser.set(row.user_id, row.login_at);
  const presenceByUser = new Map((presence.data || []).map(row => {
    const lastSeen = new Date(row.last_seen_at).getTime();
    const online = Number.isFinite(lastSeen) && Date.now() - lastSeen <= 120000;
    const recentGap = online ? Math.max(0, Math.min(90, Math.floor((Date.now() - lastSeen) / 1000))) : 0;
    return [row.user_id, {
      last_login_at: row.last_login_at || latestLoginByUser.get(row.user_id) || null,
      last_seen_at: row.last_seen_at,
      online,
      online_seconds: Number(row.total_online_seconds || 0) + recentGap,
      ip_address: row.ip_address
    }];
  }));
  for (const [userId, loginAt] of latestLoginByUser) {
    if (!presenceByUser.has(userId)) presenceByUser.set(userId, { last_login_at: loginAt, last_seen_at: null, online: false, online_seconds: 0, ip_address: null });
  }
  const users = (profiles.data || []).map(user => ({ ...user, balances: byUser.get(user.id) || [], presence: presenceByUser.get(user.id) || null }));
  return res.json({
    summary: { registeredUsers: users.length, balanceAccounts: (balances.data || []).length },
    balancesByAsset: [...byAsset.values()].sort((a, b) => a.asset.localeCompare(b.asset)),
    users
  });
}));
app.get('/api/admin/users/:id/login-history', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const userId = String(req.params.id || '');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) return sendError(res, 400, 'Invalid user ID');
  const { data, error } = await privilegedClient.from('user_login_history')
    .select('id,login_at,ip_address,user_agent')
    .eq('user_id', userId)
    .order('login_at', { ascending: false })
    .limit(100);
  if (error) return rpcError(res, error);
  res.set('Cache-Control', 'no-store');
  return res.json({ records: data || [] });
}));
app.get('/api/deposit-addresses', asyncRoute(async (_req, res) => {
  if (!privilegedClient) return sendError(res, 503, 'Deposit address service is not configured');
  const { data, error } = await privilegedClient.from('deposit_addresses')
    .select('asset,network,address,updated_at').eq('active', true).order('asset').order('network');
  if (error) return rpcError(res, error);
  res.set('Cache-Control', 'no-store');
  return res.json({ addresses: data || [] });
}));
app.get('/api/admin/deposit-addresses', requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
  const { data, error } = await privilegedClient.from('deposit_addresses')
    .select('id,asset,network,address,active,updated_at').order('asset').order('network');
  if (error) return rpcError(res, error);
  return res.json({ addresses: data || [] });
}));
app.put('/api/admin/deposit-addresses', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const asset = String(req.body?.asset || '').trim().toUpperCase();
  const network = String(req.body?.network || '').trim().toUpperCase();
  const address = String(req.body?.address || '').trim();
  if (!/^[A-Z0-9]{2,12}$/.test(asset) || !/^[A-Z0-9_-]{2,20}$/.test(network) || address.length < 8 || address.length > 200) {
    return sendError(res, 400, 'Enter a valid asset, network and address');
  }
  const active = req.body?.active === true;
  let query;
  if (req.body?.id) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(req.body.id))) return sendError(res, 400, 'Invalid address record ID');
    query = privilegedClient.from('deposit_addresses').update({ asset, network, address, active, updated_at: new Date().toISOString() }).eq('id', req.body.id);
  } else {
    query = privilegedClient.from('deposit_addresses').insert({ asset, network, address, active });
  }
  const { data, error } = await query.select('id,asset,network,address,active,updated_at').single();
  if (error) return rpcError(res, error);
  return res.json({ address: data });
}));
app.get('/api/admin/requests/pending', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const { data, error } = await req.db.rpc('admin_list_pending_requests');
  if (error) return rpcError(res, error);
  return res.json({ requests: data || [] });
}));
app.post('/api/admin/approve', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  if (required(req.body, ['entityType', 'id', 'action']).length || !['deposit', 'withdrawal'].includes(req.body.entityType) || !['approve', 'reject', 'paid'].includes(req.body.action)) return sendError(res, 400, 'Invalid review request');
  if (req.body.action === 'paid' && (req.body.entityType !== 'withdrawal' || typeof req.body.txHash !== 'string' || req.body.txHash.trim().length < 8)) return sendError(res, 400, 'A verified transaction hash is required to mark paid');
  const { data, error } = await req.db.rpc('admin_review_request', { p_entity_type: req.body.entityType, p_request_id: req.body.id, p_action: req.body.action, p_tx_hash: req.body.txHash || null });
  if (error) return rpcError(res, error); return res.json({ result: data });
}));

app.get('/api/admin/trade-orders', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const { data, error } = await req.db.rpc('admin_list_trade_orders');
  if (error) return rpcError(res, error);
  res.set('Cache-Control', 'no-store');
  return res.json({ orders: data || [] });
}));
app.post('/api/admin/trade-orders/:id/review', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const id = String(req.params.id || '');
  const action = String(req.body?.action || '');
  const source = String(req.body?.source || 'live');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
    || !['approve', 'reject'].includes(action) || !['live', 'paper'].includes(source)) {
    return sendError(res, 400, 'Invalid trade-order review request');
  }
  const rpc = source === 'paper' ? 'admin_review_paper_order' : 'admin_review_trade_order';
  const { data, error } = await req.db.rpc(rpc, { p_order_id: id, p_action: action });
  if (error) return rpcError(res, error);
  res.set('Cache-Control', 'no-store');
  return res.json({ order: data, source });
}));

const validUuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || ''));

app.get('/api/announcements', asyncRoute(async (_req,res) => {
  const {data,error}=await privilegedClient.from('announcements').select('id,title,body,category,published_at').eq('status','published').lte('published_at',new Date().toISOString()).order('published_at',{ascending:false}).limit(20);
  if(error)return rpcError(res,error);
  res.set('Cache-Control','public, max-age=30, stale-while-revalidate=60');
  return res.json({announcements:data||[]});
}));
app.post('/api/kyc',requireAuth,asyncRoute(async(req,res)=>{
  if(!privilegedClient)return sendError(res,503,'KYC service is not configured');
  const body=req.body||{}, uid=req.user.id;
  const legalName=String(body.legalName||'').trim(), country=String(body.countryCode||'').trim().toUpperCase();
  const documentType=String(body.documentType||''), documentLast4=String(body.documentLast4||'').trim();
  const front=String(body.frontObjectPath||''), back=body.backObjectPath?String(body.backObjectPath):null;
  const dob=String(body.dateOfBirth||'');
  if(legalName.length<2||legalName.length>120||!/^[A-Z]{2}$/.test(country)||!['passport','national_id','drivers_license'].includes(documentType)||!/^[A-Za-z0-9]{4}$/.test(documentLast4)||!/^\d{4}-\d{2}-\d{2}$/.test(dob))return sendError(res,400,'Please complete all required identity fields');
  if(!front.startsWith(uid+'/')||(back&&!back.startsWith(uid+'/'))||front.length>300||(back&&back.length>300))return sendError(res,400,'Invalid private document path');
  const {data:pending,error:pendingError}=await privilegedClient.from('kyc_submissions').select('id').eq('user_id',uid).eq('status','pending').limit(1);
  if(pendingError)return rpcError(res,pendingError);
  if(pending?.length)return sendError(res,409,'A KYC submission is already under review');
  const {data,error}=await privilegedClient.from('kyc_submissions').insert({user_id:uid,legal_name:legalName,date_of_birth:dob,country_code:country,document_type:documentType,document_last4:documentLast4,front_object_path:front,back_object_path:back}).select('id,status,created_at').single();
  if(error)return rpcError(res,error);
  return res.status(201).json({submission:data});
}));
app.get('/api/kyc',requireAuth,asyncRoute(async(req,res)=>{
  const {data,error}=await privilegedClient.from('kyc_submissions').select('id,legal_name,country_code,document_type,document_last4,status,review_note,reviewed_at,created_at').eq('user_id',req.user.id).order('created_at',{ascending:false}).limit(10);
  if(error)return rpcError(res,error);
  return res.json({submissions:data||[]});
}));
app.get('/api/admin/kyc',requireAuth,requireAdmin,asyncRoute(async(_req,res)=>{
  const {data,error}=await privilegedClient.from('kyc_submissions').select('*').order('created_at',{ascending:false}).limit(200);
  if(error)return rpcError(res,error);
  const ids=[...new Set((data||[]).map(x=>x.user_id))];
  const {data:profiles,error:profileError}=ids.length?await privilegedClient.from('profiles').select('id,email,public_uid').in('id',ids):{data:[],error:null};
  if(profileError)return rpcError(res,profileError);
  const byId=new Map((profiles||[]).map(x=>[x.id,x]));
  const rows=await Promise.all((data||[]).map(async row=>{
    const [front,back]=await Promise.all([
      privilegedClient.storage.from('kyc-private').createSignedUrl(row.front_object_path,300),
      row.back_object_path?privilegedClient.storage.from('kyc-private').createSignedUrl(row.back_object_path,300):Promise.resolve({data:null,error:null})
    ]);
    return {...row,email:byId.get(row.user_id)?.email||'',public_uid:byId.get(row.user_id)?.public_uid||'',front_url:front.data?.signedUrl||null,back_url:back.data?.signedUrl||null};
  }));
  res.set('Cache-Control','no-store');
  return res.json({submissions:rows});
}));
app.patch('/api/admin/kyc/:id/review',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const id=String(req.params.id||''),status=String(req.body?.status||''),note=String(req.body?.note||'').trim().slice(0,500);
  if(!validUuid(id)||!['approved','rejected'].includes(status))return sendError(res,400,'Invalid KYC review request');
  const {data,error}=await req.db.rpc('admin_review_kyc_submission',{p_id:id,p_status:status,p_note:note});
  if(error)return rpcError(res,error);
  return res.json({submission:data});
}));
app.get('/api/admin/user-controls',requireAuth,requireAdmin,asyncRoute(async(_req,res)=>{
  const {data,error}=await privilegedClient.from('user_account_controls').select('user_id,is_frozen,freeze_message,allow_fund_increase,allow_fund_recovery,funds_frozen,withdrawals_disabled,updated_by,updated_at');
  if(error)return rpcError(res,error);
  return res.json({controls:data||[]});
}));
app.patch('/api/admin/users/:id/control',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const id=String(req.params.id||''),frozen=req.body?.frozen===true,message=String(req.body?.message||'').trim().slice(0,500);
  if(!validUuid(id))return sendError(res,400,'Invalid user ID');
  const {data,error}=await req.db.rpc('admin_set_user_control',{p_user_id:id,p_is_frozen:frozen,p_message:message});
  if(error)return rpcError(res,error);
  return res.json({control:data});
}));
app.patch('/api/admin/users/:id/fund-control',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const id=String(req.params.id||''),control=String(req.body?.control||''),enabled=req.body?.enabled,reason=String(req.body?.reason||'').trim();
  if(!validUuid(id)||!['allow_fund_increase','allow_fund_recovery','funds_frozen','withdrawals_disabled'].includes(control)||typeof enabled!=='boolean'||reason.length<5||reason.length>500)return sendError(res,400,'Invalid fund control request');
  const {data,error}=await req.db.rpc('admin_set_user_fund_control',{p_user_id:id,p_control:control,p_enabled:enabled,p_reason:reason});
  if(error)return rpcError(res,error);
  return res.json({control:data});
}));
app.post('/api/admin/users/:id/adjustment',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const id=String(req.params.id||''),asset=String(req.body?.asset||'').trim().toUpperCase(),reason=String(req.body?.reason||'').trim(),delta=String(req.body?.delta??'');
  if(!validUuid(id)||!/^[A-Z0-9]{2,12}$/.test(asset)||!/^[-+]?(?:0|[1-9]\d{0,11})(?:\.\d{1,8})?$/.test(delta)||Number(delta)===0||reason.length<5||reason.length>500)return sendError(res,400,'Invalid adjustment details');
  const {data,error}=await req.db.rpc('admin_adjust_balance',{p_user_id:id,p_asset:asset,p_delta:delta,p_reason:reason});
  if(error)return rpcError(res,error);
  return res.json({balance:data});
}));
app.post('/api/admin/users/:id/password-reset',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const id=String(req.params.id||'');
  if(!validUuid(id))return sendError(res,400,'Invalid user ID');
  const {data:profile,error}=await privilegedClient.from('profiles').select('email').eq('id',id).maybeSingle();
  if(error)return rpcError(res,error);
  if(!profile?.email)return sendError(res,404,'User email was not found');
  const {error:resetError}=await authClient.auth.resetPasswordForEmail(profile.email,{redirectTo:'https://apex-global-portal.apex-global.workers.dev/'});
  if(resetError)return sendError(res,400,resetError.message);
  const audit=await privilegedClient.from('admin_audit_log').insert({actor_id:req.user.id,target_user_id:id,action:'password_reset_email_requested',details:{delivery:'supabase_auth_recovery_email'}});
  if(audit.error)return rpcError(res,audit.error);
  return res.json({sent:true});
}));

app.get('/api/admin/users/:id/details',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const id=String(req.params.id||'');
  if(!validUuid(id))return sendError(res,400,'Invalid user ID');
  const {data,error}=await req.db.rpc('admin_user_details',{p_user_id:id});
  if(error)return rpcError(res,error);
  return res.json({details:data});
}));
app.post('/api/admin/users/:id/stock-adjustment',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const id=String(req.params.id||''),symbol=String(req.body?.symbol||'').toUpperCase(),delta=String(req.body?.delta??''),reason=String(req.body?.reason||'').trim();
  if(!validUuid(id)||!['NVDA','AAPL','MSFT','TSLA'].includes(symbol)||!/^[-+]?(?:0|[1-9]\d{0,8})(?:\.\d{1,12})?$/.test(delta)||Number(delta)===0||reason.length<5||reason.length>500)return sendError(res,400,'Invalid stock adjustment');
  const {data,error}=await req.db.rpc('admin_adjust_stock_position',{p_user_id:id,p_symbol:symbol,p_delta:delta,p_reason:reason});
  if(error)return rpcError(res,error);
  return res.json({position:data});
}));
app.get('/api/admin/audit-log',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const limit=Math.min(Math.max(Number(req.query.limit)||100,1),300);
  const {data,error}=await privilegedClient.from('admin_audit_log').select('id,actor_id,target_user_id,action,details,created_at').order('created_at',{ascending:false}).limit(limit);
  if(error)return rpcError(res,error);
  return res.json({entries:data||[]});
}));
app.get('/api/ai/stock-applications',requireAuth,asyncRoute(async(req,res)=>{
  const {data,error}=await req.db.rpc('my_ai_stock_applications');
  if(error)return rpcError(res,error);
  return res.json({applications:Array.isArray(data)?data:[]});
}));
app.get('/api/ai/stock-positions',requireAuth,asyncRoute(async(req,res)=>{
  const {data,error}=await req.db.rpc('my_ai_stock_positions');
  if(error)return rpcError(res,error);
  return res.json({positions:Array.isArray(data)?data:[]});
}));
app.post('/api/ai/stock-applications',requireAuth,asyncRoute(async(req,res)=>{
  const symbol=String(req.body?.symbol||'').toUpperCase(),strategy=String(req.body?.strategy||''),amount=String(req.body?.amount||''),clientRequestId=String(req.body?.clientRequestId||'');
  if(!['NVDA','AAPL','MSFT','TSLA'].includes(symbol)||!['steady_blue_chip','ai_technology_leaders'].includes(strategy)||!['100','500','1000','5000'].includes(amount)||!validUuid(clientRequestId))return sendError(res,400,'Invalid stock application');
  const [quote,fx]=await Promise.all([
    fetchEquityReference(symbol).catch(()=>null),
    fetchEquityReference('USDTUSD','USDT-USD').catch(()=>null)
  ]);
  if(!quote||!Number.isFinite(quote.price)||quote.price<=0||quote.currency!=='USD')return sendError(res,503,'A current USD stock reference quote is unavailable; please retry later');
  const usdtUsdRate=Number(fx?.price);
  if(!fx||!Number.isFinite(usdtUsdRate)||usdtUsdRate<0.90||usdtUsdRate>1.10||fx.currency!=='USD')return sendError(res,503,'A current USDT/USD conversion quote is unavailable; the application was not submitted');
  const {data,error}=await req.db.rpc('submit_ai_stock_application',{p_symbol:symbol,p_strategy:strategy,p_amount:amount,p_reference_price:String(quote.price),p_usdt_usd_rate:String(usdtUsdRate),p_client_request_id:clientRequestId});
  if(error)return rpcError(res,error);
  return res.status(201).json({application:data,reference:{source:'Yahoo Finance',price:quote.price,currency:quote.currency,timestamp:quote.timestamp},conversion:{source:'Yahoo Finance',usdtUsdRate,timestamp:fx.timestamp},disclosure:'The application amount is reserved in USDT. Share quantity uses the current USDT/USD reference conversion and public USD stock quote. Approval updates an APEX internal ledger only; it is not an external brokerage execution or securities custody.'});
}));
app.get('/api/admin/ai/stock-applications',requireAuth,requireAdmin,asyncRoute(async(_req,res)=>{
  const {data,error}=await req.db.rpc('admin_list_ai_stock_applications');
  if(error)return rpcError(res,error);
  return res.json({applications:Array.isArray(data)?data:[]});
}));
app.post('/api/admin/ai/stock-applications/:id/review',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const id=String(req.params.id||''),action=String(req.body?.action||''),note=String(req.body?.note||'').trim().slice(0,500);
  if(!validUuid(id)||!['approve','reject'].includes(action))return sendError(res,400,'Invalid stock application review');
  const {data,error}=await req.db.rpc('admin_review_ai_stock_application',{p_id:id,p_action:action,p_note:note});
  if(error)return rpcError(res,error);
  return res.json({application:data,disclosure:'This is an internal paper-equity ledger entry, not an external brokerage execution.'});
}));
app.get('/api/admin/announcements',requireAuth,requireAdmin,asyncRoute(async(_req,res)=>{
  const {data,error}=await privilegedClient.from('announcements').select('*').order('updated_at',{ascending:false}).limit(200);
  if(error)return rpcError(res,error);
  return res.json({announcements:data||[]});
}));
app.post('/api/admin/announcements',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const title=String(req.body?.title||'').trim(),body=String(req.body?.body||'').trim(),category=String(req.body?.category||'platform'),status=String(req.body?.status||'draft');
  if(title.length<1||title.length>180||body.length<1||body.length>12000||!['platform','markets','security'].includes(category)||!['draft','published'].includes(status))return sendError(res,400,'Invalid announcement');
  const now=new Date().toISOString();
  const {data,error}=await privilegedClient.from('announcements').insert({title,body,category,status,published_at:status==='published'?now:null,created_by:req.user.id,updated_by:req.user.id}).select('*').single();
  if(error)return rpcError(res,error);
  const audit=await privilegedClient.from('admin_audit_log').insert({actor_id:req.user.id,action:'announcement_created',details:{announcement_id:data.id,status}});
  if(audit.error)return rpcError(res,audit.error);
  return res.status(201).json({announcement:data});
}));
app.patch('/api/admin/announcements/:id',requireAuth,requireAdmin,asyncRoute(async(req,res)=>{
  const id=String(req.params.id||''),updates={updated_by:req.user.id,updated_at:new Date().toISOString()};
  if(!validUuid(id))return sendError(res,400,'Invalid announcement ID');
  if(req.body?.title!==undefined)updates.title=String(req.body.title).trim();
  if(req.body?.body!==undefined)updates.body=String(req.body.body).trim();
  if(req.body?.category!==undefined)updates.category=String(req.body.category);
  if(req.body?.status!==undefined){updates.status=String(req.body.status);updates.published_at=updates.status==='published'?new Date().toISOString():null;}
  if((updates.title!==undefined&&(updates.title.length<1||updates.title.length>180))||(updates.body!==undefined&&(updates.body.length<1||updates.body.length>12000))||(updates.category!==undefined&&!['platform','markets','security'].includes(updates.category))||(updates.status!==undefined&&!['draft','published','archived'].includes(updates.status)))return sendError(res,400,'Invalid announcement update');
  const {data,error}=await privilegedClient.from('announcements').update(updates).eq('id',id).select('*').maybeSingle();
  if(error)return rpcError(res,error);
  if(!data)return sendError(res,404,'Announcement not found');
  const audit=await privilegedClient.from('admin_audit_log').insert({actor_id:req.user.id,action:'announcement_updated',details:{announcement_id:id,status:data.status}});
  if(audit.error)return rpcError(res,audit.error);
  return res.json({announcement:data});
}));

app.use((err, _req, res, _next) => { console.error(err); if (!res.headersSent) sendError(res, 500, 'Internal server error'); });
app.listen(port, () => console.log(`APEX API listening on port ${port}`));
