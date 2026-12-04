-- Supabase PostgreSQL schema for the API in backend/server.js.
-- Apply in the Supabase SQL editor. This is a custodial-style demo ledger, not a
-- chain watcher, custody system, audited exchange, or production-ready financial service.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  avatar_path text,
  public_uid text unique check (public_uid is null or public_uid ~ '^[0-9]{8}$'),
  display_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.assets (
  code text primary key check (code ~ '^[A-Z0-9]{2,12}$'),
  active boolean not null default true
);

create table if not exists public.markets (
  symbol text primary key,
  base_asset text not null references public.assets(code),
  quote_asset text not null references public.assets(code),
  active boolean not null default true,
  check (symbol = base_asset || '/' || quote_asset),
  check (base_asset <> quote_asset)
);

create table if not exists public.balances (
  user_id uuid not null references public.profiles(id) on delete cascade,
  asset text not null references public.assets(code),
  available numeric(38,18) not null default 0 check (available >= 0),
  locked numeric(38,18) not null default 0 check (locked >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, asset)
);

-- Keep zero as the default even when applying this schema over an existing installation.
alter table public.balances alter column available set default 0;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  symbol text not null references public.markets(symbol),
  side text not null check (side in ('buy', 'sell')),
  quantity numeric(38,18) not null check (quantity > 0),
  filled_quantity numeric(38,18) not null default 0 check (filled_quantity >= 0 and filled_quantity <= quantity),
  limit_price numeric(38,18) not null check (limit_price > 0),
  status text not null default 'open' check (status in ('open', 'filled', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  symbol text not null references public.markets(symbol),
  buy_order_id uuid not null references public.orders(id),
  sell_order_id uuid not null references public.orders(id),
  price numeric(38,18) not null check (price > 0),
  quantity numeric(38,18) not null check (quantity > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  asset text not null references public.assets(code),
  network text not null,
  amount numeric(38,18) not null check (amount > 0),
  tx_hash text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (network, tx_hash)
);

create table if not exists public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  asset text not null references public.assets(code),
  network text not null,
  amount numeric(38,18) not null check (amount > 0),
  destination text not null,
  tx_hash text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'rejected')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (network, tx_hash)
);

create table if not exists public.ledger_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id),
  asset text not null references public.assets(code),
  available_delta numeric(38,18) not null default 0,
  locked_delta numeric(38,18) not null default 0,
  reference_type text not null,
  reference_id uuid not null,
  created_at timestamptz not null default now(),
  check (available_delta <> 0 or locked_delta <> 0)
);

create index if not exists orders_book_idx on public.orders(symbol, side, status, created_at);
create index if not exists orders_user_idx on public.orders(user_id, created_at desc);
create index if not exists deposits_user_idx on public.deposits(user_id, created_at desc);
create index if not exists withdrawals_user_idx on public.withdrawals(user_id, created_at desc);
create index if not exists ledger_user_idx on public.ledger_entries(user_id, created_at desc);

insert into public.assets(code) values
  ('USDT'), ('USDC'), ('BTC'), ('ETH'), ('SOL'), ('TON')
on conflict (code) do nothing;

insert into public.markets(symbol, base_asset, quote_asset) values
  ('BTC/USDT', 'BTC', 'USDT'), ('ETH/USDT', 'ETH', 'USDT'),
  ('SOL/USDT', 'SOL', 'USDT'), ('TON/USDT', 'TON', 'USDT'),
  ('BTC/USDC', 'BTC', 'USDC'), ('ETH/USDC', 'ETH', 'USDC')
on conflict (symbol) do nothing;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, ''), '@', 1)))
  on conflict (id) do update set email = excluded.email;
  insert into public.balances(user_id, asset, available, locked)
    values (new.id, 'USDT', 0, 0)
    on conflict (user_id, asset) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

alter table public.profiles enable row level security;
alter table public.assets enable row level security;
alter table public.markets enable row level security;
alter table public.balances enable row level security;
alter table public.orders enable row level security;
alter table public.trades enable row level security;
alter table public.deposits enable row level security;
alter table public.withdrawals enable row level security;
alter table public.ledger_entries enable row level security;

create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()));
grant update (avatar_path) on table public.profiles to authenticated;
drop policy if exists profiles_update_own_avatar on public.profiles;
create policy profiles_update_own_avatar on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists apex_avatar_insert_own on storage.objects;
create policy apex_avatar_insert_own on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
drop policy if exists apex_avatar_select_own on storage.objects;
create policy apex_avatar_select_own on storage.objects for select to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
drop policy if exists apex_avatar_update_own on storage.objects;
create policy apex_avatar_update_own on storage.objects for update to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text))
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy assets_select_active on public.assets for select to authenticated using (active);
create policy markets_select_active on public.markets for select to authenticated using (active);
create policy balances_select_own on public.balances for select to authenticated using (user_id = (select auth.uid()));
create policy orders_select_own on public.orders for select to authenticated using (user_id = (select auth.uid()));
create policy deposits_select_own on public.deposits for select to authenticated using (user_id = (select auth.uid()));
create policy withdrawals_select_own on public.withdrawals for select to authenticated using (user_id = (select auth.uid()));
create policy ledger_select_own on public.ledger_entries for select to authenticated using (user_id = (select auth.uid()));
create policy trades_select_participant on public.trades for select to authenticated using (
  exists (select 1 from public.orders o where o.id = buy_order_id and o.user_id = (select auth.uid()))
  or exists (select 1 from public.orders o where o.id = sell_order_id and o.user_id = (select auth.uid()))
);

create or replace function public.ensure_balance(p_user uuid, p_asset text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.balances(user_id, asset) values (p_user, p_asset)
  on conflict (user_id, asset) do nothing;
$$;

create or replace function public.create_limit_order(p_symbol text, p_side text, p_quantity numeric, p_limit_price numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_market public.markets%rowtype;
  v_order public.orders%rowtype;
  v_match public.orders%rowtype;
  v_base text;
  v_quote text;
  v_lock_asset text;
  v_reserve numeric(38,18);
  v_remaining numeric(38,18);
  v_fill numeric(38,18);
  v_price numeric(38,18);
  v_notional numeric(38,18);
  v_improvement numeric(38,18);
  v_buyer uuid;
  v_seller uuid;
  v_buy_order uuid;
  v_sell_order uuid;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_side not in ('buy', 'sell') or p_quantity is null or p_quantity <= 0 or p_limit_price is null or p_limit_price <= 0 then
    raise exception 'Invalid order parameters';
  end if;
  select * into v_market from public.markets where symbol = p_symbol and active;
  if not found then raise exception 'Unsupported market'; end if;
  perform pg_advisory_xact_lock(hashtextextended('user:' || v_uid::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('market:' || p_symbol, 0));
  v_base := v_market.base_asset;
  v_quote := v_market.quote_asset;
  v_lock_asset := case when p_side = 'buy' then v_quote else v_base end;
  v_reserve := case when p_side = 'buy' then p_quantity * p_limit_price else p_quantity end;
  perform public.ensure_balance(v_uid, v_lock_asset);
  update public.balances set available = available - v_reserve, locked = locked + v_reserve, updated_at = now()
    where user_id = v_uid and asset = v_lock_asset and available >= v_reserve;
  if not found then raise exception 'Insufficient available balance'; end if;
  insert into public.orders(user_id, symbol, side, quantity, limit_price)
    values (v_uid, p_symbol, p_side, p_quantity, p_limit_price) returning * into v_order;
  insert into public.ledger_entries(user_id, asset, available_delta, locked_delta, reference_type, reference_id)
    values (v_uid, v_lock_asset, -v_reserve, v_reserve, 'order_reserve', v_order.id);
  v_remaining := p_quantity;

  while v_remaining > 0 loop
    if p_side = 'buy' then
      select * into v_match from public.orders
        where symbol = p_symbol and side = 'sell' and status = 'open' and user_id <> v_uid
          and quantity > filled_quantity and limit_price <= p_limit_price
        order by limit_price asc, created_at asc, id asc limit 1 for update;
    else
      select * into v_match from public.orders
        where symbol = p_symbol and side = 'buy' and status = 'open' and user_id <> v_uid
          and quantity > filled_quantity and limit_price >= p_limit_price
        order by limit_price desc, created_at asc, id asc limit 1 for update;
    end if;
    if not found then exit; end if;
    v_fill := least(v_remaining, v_match.quantity - v_match.filled_quantity);
    v_price := v_match.limit_price;
    v_notional := v_fill * v_price;
    if p_side = 'buy' then
      v_buyer := v_uid; v_seller := v_match.user_id; v_buy_order := v_order.id; v_sell_order := v_match.id;
      v_improvement := (p_limit_price - v_price) * v_fill;
      update public.balances set locked = locked - (p_limit_price * v_fill), available = available + v_improvement, updated_at = now()
        where user_id = v_buyer and asset = v_quote;
      update public.balances set available = available + v_fill, updated_at = now() where user_id = v_buyer and asset = v_base;
      update public.balances set locked = locked - v_fill, updated_at = now() where user_id = v_seller and asset = v_base;
      update public.balances set available = available + v_notional, updated_at = now() where user_id = v_seller and asset = v_quote;
      insert into public.ledger_entries(user_id, asset, available_delta, locked_delta, reference_type, reference_id) values
        (v_buyer, v_quote, v_improvement, -(p_limit_price * v_fill), 'trade', v_order.id),
        (v_buyer, v_base, v_fill, 0, 'trade', v_order.id),
        (v_seller, v_base, 0, -v_fill, 'trade', v_match.id),
        (v_seller, v_quote, v_notional, 0, 'trade', v_match.id);
    else
      v_buyer := v_match.user_id; v_seller := v_uid; v_buy_order := v_match.id; v_sell_order := v_order.id;
      v_improvement := (v_match.limit_price - v_price) * v_fill;
      update public.balances set locked = locked - (v_match.limit_price * v_fill), available = available + v_improvement, updated_at = now()
        where user_id = v_buyer and asset = v_quote;
      update public.balances set available = available + v_fill, updated_at = now() where user_id = v_buyer and asset = v_base;
      update public.balances set locked = locked - v_fill, updated_at = now() where user_id = v_seller and asset = v_base;
      update public.balances set available = available + v_notional, updated_at = now() where user_id = v_seller and asset = v_quote;
      insert into public.ledger_entries(user_id, asset, available_delta, locked_delta, reference_type, reference_id) values
        (v_buyer, v_quote, v_improvement, -(v_match.limit_price * v_fill), 'trade', v_match.id),
        (v_buyer, v_base, v_fill, 0, 'trade', v_match.id),
        (v_seller, v_base, 0, -v_fill, 'trade', v_order.id),
        (v_seller, v_quote, v_notional, 0, 'trade', v_order.id);
    end if;
    insert into public.trades(symbol, buy_order_id, sell_order_id, price, quantity)
      values (p_symbol, v_buy_order, v_sell_order, v_price, v_fill);
    update public.orders set filled_quantity = filled_quantity + v_fill,
      status = case when filled_quantity + v_fill >= quantity then 'filled' else 'open' end, updated_at = now()
      where id = v_match.id;
    v_remaining := v_remaining - v_fill;
    v_order.filled_quantity := v_order.filled_quantity + v_fill;
  end loop;

  update public.orders set filled_quantity = v_order.filled_quantity,
    status = case when v_order.filled_quantity >= quantity then 'filled' else 'open' end, updated_at = now()
    where id = v_order.id returning * into v_order;
  return to_jsonb(v_order);
end;
$$;

create or replace function public.cancel_limit_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_order public.orders%rowtype;
  v_market public.markets%rowtype;
  v_symbol text;
  v_remaining numeric(38,18);
  v_refund numeric(38,18);
  v_asset text;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;

  -- Read only the immutable owner/symbol first; do not row-lock before advisory locks.
  select symbol into v_symbol
  from public.orders
  where id = p_order_id and user_id = v_uid;
  if not found then raise exception 'Order not found'; end if;

  -- Keep the same lock order as create_limit_order: user, market, then order row.
  perform pg_advisory_xact_lock(hashtextextended('user:' || v_uid::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('market:' || v_symbol, 0));

  select * into v_order
  from public.orders
  where id = p_order_id and user_id = v_uid
  for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status <> 'open' then raise exception 'Order is not open'; end if;

  select * into v_market from public.markets where symbol = v_order.symbol;
  if not found then raise exception 'Unsupported market'; end if;

  v_remaining := v_order.quantity - v_order.filled_quantity;
  v_asset := case when v_order.side = 'buy' then v_market.quote_asset else v_market.base_asset end;
  v_refund := case when v_order.side = 'buy' then v_remaining * v_order.limit_price else v_remaining end;
  update public.balances set available = available + v_refund, locked = locked - v_refund, updated_at = now()
    where user_id = v_uid and asset = v_asset and locked >= v_refund;
  if not found then raise exception 'Order reserve invariant violated'; end if;
  insert into public.ledger_entries(user_id, asset, available_delta, locked_delta, reference_type, reference_id)
    values (v_uid, v_asset, v_refund, -v_refund, 'order_cancel', v_order.id);
  update public.orders set status = 'cancelled', updated_at = now() where id = v_order.id returning * into v_order;
  return to_jsonb(v_order);
end;
$$;

create or replace function public.submit_deposit(p_asset text, p_network text, p_amount numeric, p_tx_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.deposits%rowtype;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 or length(trim(p_network)) = 0 then raise exception 'Invalid deposit request'; end if;
  if not exists (select 1 from public.assets where code = p_asset and active) then raise exception 'Unsupported asset'; end if;
  if not ((p_asset = 'USDT' and p_network in ('TRC20','ERC20','BEP20')) or (p_asset = 'USDC' and p_network in ('ERC20','BEP20')) or (p_asset = 'ETH' and p_network = 'ERC20') or (p_asset = 'BTC' and p_network = 'BTC')) then raise exception 'Unsupported asset network'; end if;
  if p_network in ('ERC20','BEP20') and trim(p_tx_hash) !~* '^0x[a-f0-9]{64}$' then raise exception 'Invalid EVM transaction hash'; end if;
  if p_network in ('TRC20','BTC') and trim(p_tx_hash) !~* '^[a-f0-9]{64}$' then raise exception 'Invalid transaction hash'; end if;
  insert into public.deposits(user_id, asset, network, amount, tx_hash)
    values (v_uid, p_asset, trim(p_network), p_amount, trim(p_tx_hash)) returning * into v_row;
  return to_jsonb(v_row);
end;
$$;

create or replace function public.request_withdrawal(p_asset text, p_network text, p_amount numeric, p_destination text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.withdrawals%rowtype;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 or length(trim(p_network)) = 0 or length(trim(p_destination)) < 8 then raise exception 'Invalid withdrawal request'; end if;
  if not exists (select 1 from public.assets where code = p_asset and active) then raise exception 'Unsupported asset'; end if;
  perform pg_advisory_xact_lock(hashtextextended('user:' || v_uid::text, 0));
  perform public.ensure_balance(v_uid, p_asset);
  insert into public.withdrawals(user_id, asset, network, amount, destination)
    values (v_uid, p_asset, trim(p_network), p_amount, trim(p_destination)) returning * into v_row;
  update public.balances set available = available - p_amount, locked = locked + p_amount, updated_at = now()
    where user_id = v_uid and asset = p_asset and available >= p_amount;
  if not found then raise exception 'Insufficient available balance'; end if;
  insert into public.ledger_entries(user_id, asset, available_delta, locked_delta, reference_type, reference_id)
    values (v_uid, p_asset, -p_amount, p_amount, 'withdrawal_reserve', v_row.id);
  return to_jsonb(v_row);
end;
$$;

create or replace function public.admin_review_request(
  p_entity_type text,
  p_request_id uuid,
  p_action text,
  p_tx_hash text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_user uuid;
  v_asset text;
  v_network text;
  v_amount numeric(38,18);
  v_status text;
  v_result jsonb;
  v_hash text := trim(coalesce(p_tx_hash, ''));
begin
  if v_admin is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles where id = v_admin and role = 'admin') then
    raise exception 'Admin role required';
  end if;
  if p_entity_type not in ('deposit', 'withdrawal') or p_action not in ('approve', 'reject', 'paid') then
    raise exception 'Invalid review action';
  end if;

  if p_entity_type = 'deposit' then
    select user_id, asset, amount, status
    into v_user, v_asset, v_amount, v_status
    from public.deposits where id = p_request_id for update;
    if not found then raise exception 'Deposit not found'; end if;
    perform pg_advisory_xact_lock(hashtextextended('user:' || v_user::text, 0));
    if v_status <> 'pending' or p_action = 'paid' then
      raise exception 'Deposit is not pending or action is invalid';
    end if;
    if p_action = 'approve' then
      perform public.ensure_balance(v_user, v_asset);
      update public.balances set available = available + v_amount, updated_at = now()
      where user_id = v_user and asset = v_asset;
      insert into public.ledger_entries(user_id, asset, available_delta, reference_type, reference_id)
      values (v_user, v_asset, v_amount, 'deposit_credit', p_request_id);
      update public.deposits set status = 'approved', reviewed_by = v_admin, reviewed_at = now()
      where id = p_request_id returning to_jsonb(deposits.*) into v_result;
    else
      update public.deposits set status = 'rejected', reviewed_by = v_admin, reviewed_at = now()
      where id = p_request_id returning to_jsonb(deposits.*) into v_result;
    end if;
  else
    select user_id, asset, amount, status, network
    into v_user, v_asset, v_amount, v_status, v_network
    from public.withdrawals where id = p_request_id for update;
    if not found then raise exception 'Withdrawal not found'; end if;
    perform pg_advisory_xact_lock(hashtextextended('user:' || v_user::text, 0));

    if p_action = 'approve' then
      if v_status <> 'pending' then raise exception 'Withdrawal is not pending'; end if;
      update public.withdrawals set status = 'approved', reviewed_by = v_admin, reviewed_at = now()
      where id = p_request_id returning to_jsonb(withdrawals.*) into v_result;
    elsif p_action = 'reject' then
      if v_status not in ('pending', 'approved') then
        raise exception 'Withdrawal cannot be rejected in this state';
      end if;
      update public.balances set available = available + v_amount, locked = locked - v_amount, updated_at = now()
      where user_id = v_user and asset = v_asset and locked >= v_amount;
      if not found then raise exception 'Withdrawal reserve invariant violated'; end if;
      insert into public.ledger_entries(user_id, asset, available_delta, locked_delta, reference_type, reference_id)
      values (v_user, v_asset, v_amount, -v_amount, 'withdrawal_release', p_request_id);
      update public.withdrawals set status = 'rejected', reviewed_by = v_admin, reviewed_at = now()
      where id = p_request_id returning to_jsonb(withdrawals.*) into v_result;
    else
      if v_status <> 'approved' or length(v_hash) < 8 then
        raise exception 'Only an approved withdrawal with a transaction hash can be marked paid';
      end if;
      if v_network in ('ERC20', 'BEP20') and v_hash !~* '^0x[a-f0-9]{64}$' then
        raise exception 'Invalid EVM transaction hash';
      elsif v_network in ('TRC20', 'BTC') and v_hash !~* '^[a-f0-9]{64}$' then
        raise exception 'Invalid transaction hash';
      elsif v_network = 'SOL' and v_hash !~ '^[1-9A-HJ-NP-Za-km-z]{64,90}$' then
        raise exception 'Invalid Solana transaction signature';
      elsif v_network not in ('ERC20', 'BEP20', 'TRC20', 'BTC', 'SOL') then
        raise exception 'Unsupported withdrawal network';
      end if;
      update public.balances set locked = locked - v_amount, updated_at = now()
      where user_id = v_user and asset = v_asset and locked >= v_amount;
      if not found then raise exception 'Withdrawal reserve invariant violated'; end if;
      insert into public.ledger_entries(user_id, asset, locked_delta, reference_type, reference_id)
      values (v_user, v_asset, -v_amount, 'withdrawal_paid', p_request_id);
      update public.withdrawals set status = 'paid', tx_hash = v_hash, reviewed_by = v_admin, reviewed_at = now()
      where id = p_request_id returning to_jsonb(withdrawals.*) into v_result;
    end if;
  end if;
  return v_result;
end;
$$;


revoke all on function public.ensure_balance(uuid, text) from public, anon, authenticated;
revoke all on function public.create_limit_order(text, text, numeric, numeric) from public, anon;
revoke all on function public.cancel_limit_order(uuid) from public, anon;
revoke all on function public.submit_deposit(text, text, numeric, text) from public, anon;
revoke all on function public.request_withdrawal(text, text, numeric, text) from public, anon;
revoke all on function public.admin_review_request(text, uuid, text, text) from public, anon;
grant execute on function public.create_limit_order(text, text, numeric, numeric) to authenticated;
grant execute on function public.cancel_limit_order(uuid) to authenticated;
grant execute on function public.submit_deposit(text, text, numeric, text) to authenticated;
-- Legacy fee-bypass withdrawal RPC is intentionally unavailable to client roles.
revoke all on function public.request_withdrawal(text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.admin_review_request(text, uuid, text, text) to authenticated;

grant select on public.profiles, public.assets, public.markets, public.balances, public.orders,
  public.trades, public.deposits, public.withdrawals, public.ledger_entries to authenticated;


-- Admin-only queue: never expose other users' deposit records through ordinary account queries.
create or replace function public.admin_list_pending_deposits()
returns table (
  id uuid,
  user_id uuid,
  email text,
  asset text,
  network text,
  amount numeric(38,18),
  tx_hash text,
  status text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin') then
    raise exception 'Admin role required';
  end if;
  return query
    select d.id, d.user_id, coalesce(p.email, ''), d.asset, d.network, d.amount, d.tx_hash, d.status, d.created_at
    from public.deposits d
    left join public.profiles p on p.id = d.user_id
    where d.status = 'pending'
    order by d.created_at asc;
end;
$$;
revoke all on function public.admin_list_pending_deposits() from public, anon;
grant execute on function public.admin_list_pending_deposits() to authenticated;


-- Consolidated install parity: include the secure-funds and admin-queue routines
-- so a fresh schema install exposes the same RPCs expected by backend/server.js.

-- BEGIN backend/secure_funds_migration.sql
-- Apply this migration in Supabase SQL Editor before deploying the matching backend.
-- Donated funds and withdrawals use the existing internal ledger; no blockchain transfer is broadcast.

create table if not exists public.charity_projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  pool_total numeric(38,18) not null default 0 check (pool_total >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.charity_donations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.charity_projects(id),
  amount numeric(38,18) not null check (amount > 0),
  certificate_no text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists charity_donations_user_idx on public.charity_donations(user_id, created_at desc);

alter table public.withdrawals add column if not exists fee_amount numeric(38,18) not null default 0 check (fee_amount >= 0);
alter table public.withdrawals add column if not exists payout_amount numeric(38,18);
update public.withdrawals set payout_amount = greatest(amount - fee_amount, 0) where payout_amount is null;
alter table public.withdrawals alter column payout_amount set not null;

-- Hashes are case-insensitive for common chain transaction IDs; prevent replays across accounts.
create unique index if not exists deposits_network_tx_hash_ci_uq on public.deposits (lower(trim(network)), lower(trim(tx_hash)));

alter table public.charity_projects enable row level security;
alter table public.charity_donations enable row level security;
drop policy if exists charity_projects_read_active on public.charity_projects;
create policy charity_projects_read_active on public.charity_projects for select to authenticated using (active);
drop policy if exists charity_donations_read_own on public.charity_donations;
create policy charity_donations_read_own on public.charity_donations for select to authenticated using (user_id = (select auth.uid()));

insert into public.charity_projects(slug, name, description) values
 ('community-relief', 'Community Relief', 'Community-led emergency and essential-needs support.'),
 ('education-access', 'Education Access', 'Education resources and access initiatives.'),
 ('clean-water', 'Clean Water', 'Verified clean-water and sanitation projects.')
on conflict (slug) do nothing;

create or replace function public.make_charity_donation(p_project_id uuid, p_amount numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_donation public.charity_donations%rowtype; v_pool numeric;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Invalid donation amount'; end if;
  perform pg_advisory_xact_lock(hashtextextended('user:' || v_uid::text, 0));
  perform public.ensure_balance(v_uid, 'USDT');
  update public.balances set available = available - p_amount, updated_at = now()
    where user_id = v_uid and asset = 'USDT' and available >= p_amount;
  if not found then raise exception 'Insufficient available USDT balance'; end if;
  update public.charity_projects set pool_total = pool_total + p_amount
    where id = p_project_id and active returning pool_total into v_pool;
  if not found then raise exception 'Charity project is unavailable'; end if;
  insert into public.charity_donations(user_id, project_id, amount, certificate_no)
    values (v_uid, p_project_id, p_amount, 'APEX-' || to_char(now() at time zone 'UTC', 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)))
    returning * into v_donation;
  insert into public.ledger_entries(user_id, asset, available_delta, reference_type, reference_id)
    values (v_uid, 'USDT', -p_amount, 'charity_donation', v_donation.id);
  return jsonb_build_object('id', v_donation.id, 'project_id', v_donation.project_id, 'amount', v_donation.amount,
    'certificate_no', v_donation.certificate_no, 'pool_total', v_pool, 'created_at', v_donation.created_at);
end; $$;

create or replace function public.request_withdrawal_secure(
  p_user_id uuid,
  p_asset text,
  p_network text,
  p_amount numeric,
  p_fee_amount numeric,
  p_payout_amount numeric,
  p_destination text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := p_user_id;
  v_asset text := upper(trim(coalesce(p_asset, '')));
  v_network text := upper(trim(coalesce(p_network, '')));
  v_destination text := trim(coalesce(p_destination, ''));
  v_row public.withdrawals%rowtype;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'Server service role required';
  end if;
  if v_uid is null then raise exception 'User ID is required'; end if;
  if p_amount is null or p_amount <= 0 or p_fee_amount is null or p_fee_amount <= 0
     or p_payout_amount is null or p_payout_amount <= 0
     or abs((p_amount - p_fee_amount) - p_payout_amount) > 0.000000000000000001 then
    raise exception 'Invalid withdrawal amount or fee';
  end if;

  if not (
    (v_asset = 'USDT' and v_network in ('TRC20', 'ERC20', 'BEP20')) or
    (v_asset = 'USDC' and v_network in ('ERC20', 'BEP20')) or
    (v_asset = 'ETH' and v_network = 'ERC20') or
    (v_asset = 'BTC' and v_network = 'BTC') or
    (v_asset = 'SOL' and v_network = 'SOL')
  ) then raise exception 'Unsupported asset/network combination'; end if;

  if v_network in ('ERC20', 'BEP20') and v_destination !~* '^0x[a-f0-9]{40}$' then
    raise exception 'Invalid EVM destination address';
  elsif v_network = 'TRC20' and v_destination !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$' then
    raise exception 'Invalid TRC20 destination address';
  elsif v_network = 'BTC' and v_destination !~* '^(bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$' then
    raise exception 'Invalid Bitcoin destination address';
  elsif v_network = 'SOL' and v_destination !~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$' then
    raise exception 'Invalid Solana destination address';
  end if;

  if not exists (select 1 from public.assets where code = v_asset and active) then
    raise exception 'Unsupported asset';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('user:' || v_uid::text, 0));
  perform public.ensure_balance(v_uid, v_asset);
  update public.balances set available = available - p_amount, locked = locked + p_amount, updated_at = now()
    where user_id = v_uid and asset = v_asset and available >= p_amount;
  if not found then raise exception 'Insufficient available balance'; end if;

  insert into public.withdrawals(user_id, asset, network, amount, fee_amount, payout_amount, destination)
    values (v_uid, v_asset, v_network, p_amount, p_fee_amount, p_payout_amount, v_destination)
    returning * into v_row;
  insert into public.ledger_entries(user_id, asset, available_delta, locked_delta, reference_type, reference_id)
    values (v_uid, v_asset, -p_amount, p_amount, 'withdrawal_reserve', v_row.id);
  return to_jsonb(v_row);
end;
$$;

revoke all on function public.make_charity_donation(uuid, numeric) from public, anon;
revoke all on function public.request_withdrawal_secure(text, text, numeric, numeric, numeric, text) from public, anon, authenticated;
revoke all on function public.request_withdrawal_secure(uuid, text, text, numeric, numeric, numeric, text) from public, anon, authenticated;
grant execute on function public.make_charity_donation(uuid, numeric) to authenticated;
grant execute on function public.request_withdrawal_secure(uuid, text, text, numeric, numeric, numeric, text) to service_role;
grant select on public.charity_projects, public.charity_donations to authenticated;

-- END backend/secure_funds_migration.sql

-- BEGIN synchronized admin request queue and review RPC
-- APEX Digital admin review queue migration.
-- Exposes pending deposits and pending/approved withdrawals only to admins.
-- Includes withdrawal fee and net payout so operators can reconcile manual payouts.

drop function if exists public.admin_list_pending_requests();

create function public.admin_list_pending_requests()
returns table (
  request_type text,
  id uuid,
  user_id uuid,
  email text,
  asset text,
  network text,
  amount numeric(38,18),
  fee_amount numeric(38,18),
  payout_amount numeric(38,18),
  destination text,
  tx_hash text,
  status text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  ) then
    raise exception 'Admin role required';
  end if;

  return query
    select q.request_type, q.id, q.user_id, q.email, q.asset, q.network,
           q.amount, q.fee_amount, q.payout_amount, q.destination, q.tx_hash,
           q.status, q.created_at
    from (
      select 'deposit'::text as request_type, d.id, d.user_id,
             coalesce(p.email, '') as email, d.asset, d.network, d.amount,
             null::numeric(38,18) as fee_amount,
             null::numeric(38,18) as payout_amount,
             null::text as destination, d.tx_hash, d.status, d.created_at
      from public.deposits d
      left join public.profiles p on p.id = d.user_id
      where d.status = 'pending'
      union all
      select 'withdrawal'::text as request_type, w.id, w.user_id,
             coalesce(p.email, '') as email, w.asset, w.network, w.amount,
             w.fee_amount, w.payout_amount, w.destination,
             null::text as tx_hash, w.status, w.created_at
      from public.withdrawals w
      left join public.profiles p on p.id = w.user_id
      where w.status in ('pending', 'approved')
    ) q
    order by q.created_at asc;
end;
$$;

revoke all on function public.admin_list_pending_requests() from public, anon;
grant execute on function public.admin_list_pending_requests() to authenticated;


create or replace function public.admin_review_request(
  p_entity_type text,
  p_request_id uuid,
  p_action text,
  p_tx_hash text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_user uuid;
  v_asset text;
  v_network text;
  v_amount numeric(38,18);
  v_status text;
  v_result jsonb;
  v_hash text := trim(coalesce(p_tx_hash, ''));
begin
  if v_admin is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles where id = v_admin and role = 'admin') then
    raise exception 'Admin role required';
  end if;
  if p_entity_type not in ('deposit', 'withdrawal') or p_action not in ('approve', 'reject', 'paid') then
    raise exception 'Invalid review action';
  end if;

  if p_entity_type = 'deposit' then
    -- Match the user-lock-before-request-row order used by balance operations.
    select user_id into v_user from public.deposits where id = p_request_id;
    if not found then raise exception 'Deposit not found'; end if;
    perform pg_advisory_xact_lock(hashtextextended('user:' || v_user::text, 0));
    select user_id, asset, amount, status
    into v_user, v_asset, v_amount, v_status
    from public.deposits where id = p_request_id for update;
    if not found then raise exception 'Deposit not found'; end if;
    if v_status <> 'pending' or p_action = 'paid' then
      raise exception 'Deposit is not pending or action is invalid';
    end if;
    if p_action = 'approve' then
      perform public.ensure_balance(v_user, v_asset);
      update public.balances set available = available + v_amount, updated_at = now()
      where user_id = v_user and asset = v_asset;
      insert into public.ledger_entries(user_id, asset, available_delta, reference_type, reference_id)
      values (v_user, v_asset, v_amount, 'deposit_credit', p_request_id);
      update public.deposits set status = 'approved', reviewed_by = v_admin, reviewed_at = now()
      where id = p_request_id returning to_jsonb(deposits.*) into v_result;
    else
      update public.deposits set status = 'rejected', reviewed_by = v_admin, reviewed_at = now()
      where id = p_request_id returning to_jsonb(deposits.*) into v_result;
    end if;
  else
    -- Match the user-lock-before-request-row order used by balance operations.
    select user_id into v_user from public.withdrawals where id = p_request_id;
    if not found then raise exception 'Withdrawal not found'; end if;
    perform pg_advisory_xact_lock(hashtextextended('user:' || v_user::text, 0));
    select user_id, asset, amount, status, network
    into v_user, v_asset, v_amount, v_status, v_network
    from public.withdrawals where id = p_request_id for update;
    if not found then raise exception 'Withdrawal not found'; end if;

    if p_action = 'approve' then
      if v_status <> 'pending' then raise exception 'Withdrawal is not pending'; end if;
      update public.withdrawals set status = 'approved', reviewed_by = v_admin, reviewed_at = now()
      where id = p_request_id returning to_jsonb(withdrawals.*) into v_result;
    elsif p_action = 'reject' then
      if v_status not in ('pending', 'approved') then
        raise exception 'Withdrawal cannot be rejected in this state';
      end if;
      update public.balances set available = available + v_amount, locked = locked - v_amount, updated_at = now()
      where user_id = v_user and asset = v_asset and locked >= v_amount;
      if not found then raise exception 'Withdrawal reserve invariant violated'; end if;
      insert into public.ledger_entries(user_id, asset, available_delta, locked_delta, reference_type, reference_id)
      values (v_user, v_asset, v_amount, -v_amount, 'withdrawal_release', p_request_id);
      update public.withdrawals set status = 'rejected', reviewed_by = v_admin, reviewed_at = now()
      where id = p_request_id returning to_jsonb(withdrawals.*) into v_result;
    else
      if v_status <> 'approved' or length(v_hash) < 8 then
        raise exception 'Only an approved withdrawal with a transaction hash can be marked paid';
      end if;
      if v_network in ('ERC20', 'BEP20') and v_hash !~* '^0x[a-f0-9]{64}$' then
        raise exception 'Invalid EVM transaction hash';
      elsif v_network in ('TRC20', 'BTC') and v_hash !~* '^[a-f0-9]{64}$' then
        raise exception 'Invalid transaction hash';
      elsif v_network = 'SOL' and v_hash !~ '^[1-9A-HJ-NP-Za-km-z]{64,90}$' then
        raise exception 'Invalid Solana transaction signature';
      elsif v_network not in ('ERC20', 'BEP20', 'TRC20', 'BTC', 'SOL') then
        raise exception 'Unsupported withdrawal network';
      end if;
      update public.balances set locked = locked - v_amount, updated_at = now()
      where user_id = v_user and asset = v_asset and locked >= v_amount;
      if not found then raise exception 'Withdrawal reserve invariant violated'; end if;
      insert into public.ledger_entries(user_id, asset, locked_delta, reference_type, reference_id)
      values (v_user, v_asset, -v_amount, 'withdrawal_paid', p_request_id);
      update public.withdrawals set status = 'paid', tx_hash = v_hash, reviewed_by = v_admin, reviewed_at = now()
      where id = p_request_id returning to_jsonb(withdrawals.*) into v_result;
    end if;
  end if;
  return v_result;
end;
$$;

revoke all on function public.admin_review_request(text, uuid, text, text) from public, anon;
grant execute on function public.admin_review_request(text, uuid, text, text) to authenticated;

-- END synchronized admin request queue and review RPC


-- Consolidated install parity: authenticated customer order book RPC.
-- Aggregated customer order book. Only public price/quantity levels are returned.
CREATE OR REPLACE FUNCTION public.get_order_book(p_symbol text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_asks jsonb;
  v_bids jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.markets WHERE symbol = p_symbol AND active = true) THEN
    RAISE EXCEPTION 'Unsupported market';
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('price', levels.price, 'quantity', levels.quantity) ORDER BY levels.price ASC), '[]'::jsonb)
    INTO v_asks
  FROM (
    SELECT limit_price AS price, SUM(quantity - filled_quantity) AS quantity
    FROM public.orders
    WHERE symbol = p_symbol AND side = 'sell' AND status = 'open' AND quantity > filled_quantity
    GROUP BY limit_price ORDER BY limit_price ASC LIMIT 20
  ) AS levels;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('price', levels.price, 'quantity', levels.quantity) ORDER BY levels.price DESC), '[]'::jsonb)
    INTO v_bids
  FROM (
    SELECT limit_price AS price, SUM(quantity - filled_quantity) AS quantity
    FROM public.orders
    WHERE symbol = p_symbol AND side = 'buy' AND status = 'open' AND quantity > filled_quantity
    GROUP BY limit_price ORDER BY limit_price DESC LIMIT 20
  ) AS levels;

  RETURN jsonb_build_object('symbol', p_symbol, 'asks', v_asks, 'bids', v_bids,
    'source', 'APEX customer limit orders', 'updated_at', now());
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_order_book(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_order_book(text) TO authenticated;

