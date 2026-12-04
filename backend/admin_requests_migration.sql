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
