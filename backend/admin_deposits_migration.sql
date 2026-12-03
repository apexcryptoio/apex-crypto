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

-- APEX Digital: administrator pending-deposit queue.
-- Apply this once in the Supabase SQL editor after the base schema.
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
