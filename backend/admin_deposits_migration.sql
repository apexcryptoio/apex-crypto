-- Ensure new accounts receive an explicit zero USDT ledger row.
insert into public.assets(code) values ('USDT') on conflict (code) do nothing;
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
insert into public.balances(user_id, asset, available, locked)
select id, 'USDT', 0, 0 from public.profiles
on conflict (user_id, asset) do nothing;

-- APEX Digital: administrator pending-deposit queue and deposit validation.
-- Apply this once in the Supabase SQL editor after the base schema.
create or replace function public.submit_deposit(p_asset text, p_network text, p_amount numeric, p_tx_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $
declare v_uid uuid := auth.uid(); v_row public.deposits%rowtype;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 or length(trim(p_network)) = 0 then raise exception 'Invalid deposit request'; end if;
  if not exists (select 1 from public.assets where code = p_asset and active) then raise exception 'Unsupported asset'; end if;
  if not ((p_asset = 'USDT' and p_network in ('TRC20','ERC20','BEP20')) or (p_asset = 'USDC' and p_network in ('ERC20','BEP20')) or (p_asset = 'ETH' and p_network = 'ERC20') or (p_asset = 'BTC' and p_network = 'BTC')) then raise exception 'Unsupported asset network'; end if;
  if p_network in ('ERC20','BEP20') and trim(p_tx_hash) !~* '^0x[a-f0-9]{64}create or replace function public.admin_list_pending_deposits()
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
 then raise exception 'Invalid EVM transaction hash'; end if;
  if p_network in ('TRC20','BTC') and trim(p_tx_hash) !~* '^[a-f0-9]{64}create or replace function public.admin_list_pending_deposits()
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
 then raise exception 'Invalid transaction hash'; end if;
  insert into public.deposits(user_id, asset, network, amount, tx_hash) values (v_uid, p_asset, trim(p_network), p_amount, lower(trim(p_tx_hash))) returning * into v_row;
  return to_jsonb(v_row);
end; $;
revoke all on function public.submit_deposit(text, text, numeric, text) from public, anon;
grant execute on function public.submit_deposit(text, text, numeric, text) to authenticated;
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
