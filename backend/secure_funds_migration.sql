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
