-- APEX CRYPTO deposit validation and administrator queue migration.
-- Apply after backend/schema.sql. Re-runnable; does not credit balances on submission.

alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists public_uid text;
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and p.email is distinct from u.email;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = coalesce(public.profiles.display_name, excluded.display_name);

  insert into public.balances(user_id, asset, available, locked)
  values (new.id, 'USDT', 0, 0)
  on conflict (user_id, asset) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

insert into public.assets(code) values ('USDT') on conflict (code) do nothing;
insert into public.balances(user_id, asset, available, locked)
select id, 'USDT', 0, 0 from public.profiles
on conflict (user_id, asset) do nothing;

create unique index if not exists deposits_network_tx_hash_ci_uq
on public.deposits (lower(trim(network)), lower(trim(tx_hash)));

create or replace function public.submit_deposit(
  p_asset text,
  p_network text,
  p_amount numeric,
  p_tx_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_network text := upper(trim(coalesce(p_network, '')));
  v_hash text := lower(trim(coalesce(p_tx_hash, '')));
  v_row public.deposits%rowtype;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 or length(v_network) = 0 then
    raise exception 'Invalid deposit request';
  end if;
  if not exists (select 1 from public.assets where code = upper(p_asset) and active) then
    raise exception 'Unsupported asset';
  end if;
  if not (
    (upper(p_asset) = 'USDT' and v_network in ('TRC20','ERC20','BEP20')) or
    (upper(p_asset) = 'USDC' and v_network in ('ERC20','BEP20')) or
    (upper(p_asset) = 'ETH' and v_network = 'ERC20') or
    (upper(p_asset) = 'BTC' and v_network = 'BTC')
  ) then raise exception 'Unsupported asset network'; end if;

  if v_network in ('ERC20','BEP20') and v_hash !~ '^0x[a-f0-9]{64}$' then
    raise exception 'Invalid EVM transaction hash';
  end if;
  if v_network in ('TRC20','BTC') and v_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid transaction hash';
  end if;

  insert into public.deposits(user_id, asset, network, amount, tx_hash)
  values (v_uid, upper(p_asset), v_network, p_amount, v_hash)
  returning * into v_row;
  return to_jsonb(v_row);
end;
$$;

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
  if auth.uid() is null or not exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  ) then raise exception 'Admin role required'; end if;

  return query
  select d.id, d.user_id, coalesce(p.email, ''), d.asset, d.network,
         d.amount, d.tx_hash, d.status, d.created_at
  from public.deposits d
  left join public.profiles p on p.id = d.user_id
  where d.status = 'pending'
  order by d.created_at asc;
end;
$$;

revoke all on function public.admin_list_pending_deposits() from public, anon;
grant execute on function public.admin_list_pending_deposits() to authenticated;
