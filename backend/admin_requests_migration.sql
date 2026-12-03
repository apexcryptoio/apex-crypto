-- APEX Digital admin review queue migration.
-- Apply once in the Supabase SQL Editor after the base schema.
-- This RPC exposes only pending requests and only to profiles.role = 'admin'.

create or replace function public.admin_list_pending_requests()
returns table (
  request_type text,
  id uuid,
  user_id uuid,
  email text,
  asset text,
  network text,
  amount numeric(38,18),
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
    select 'deposit'::text, d.id, d.user_id, coalesce(p.email, ''), d.asset, d.network,
           d.amount, null::text, d.tx_hash, d.status, d.created_at
    from public.deposits d
    left join public.profiles p on p.id = d.user_id
    where d.status = 'pending'
    union all
    select 'withdrawal'::text, w.id, w.user_id, coalesce(p.email, ''), w.asset, w.network,
           w.amount, w.destination, null::text, w.status, w.created_at
    from public.withdrawals w
    left join public.profiles p on p.id = w.user_id
    where w.status = 'pending'
    order by created_at asc;
end;
$$;

revoke all on function public.admin_list_pending_requests() from public, anon;
grant execute on function public.admin_list_pending_requests() to authenticated;
