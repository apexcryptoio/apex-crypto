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
    select q.request_type, q.id, q.user_id, q.email, q.asset, q.network, q.amount,
           q.destination, q.tx_hash, q.status, q.created_at
    from (
      select 'deposit'::text as request_type, d.id, d.user_id, coalesce(p.email, '') as email,
             d.asset, d.network, d.amount, null::text as destination, d.tx_hash,
             d.status, d.created_at
      from public.deposits d
      left join public.profiles p on p.id = d.user_id
      where d.status = 'pending'
      union all
      select 'withdrawal'::text as request_type, w.id, w.user_id, coalesce(p.email, '') as email,
             w.asset, w.network, w.amount, w.destination, null::text as tx_hash,
             w.status, w.created_at
      from public.withdrawals w
      left join public.profiles p on p.id = w.user_id
      where w.status = 'pending'
    ) q
    order by q.created_at asc;
end;
$$;

revoke all on function public.admin_list_pending_requests() from public, anon;
grant execute on function public.admin_list_pending_requests() to authenticated;
