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
