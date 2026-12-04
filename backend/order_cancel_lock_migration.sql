-- Prevent deadlocks between order matching and cancellation.
-- Cancellation now acquires locks in the same order as create_limit_order:
-- user advisory lock -> market advisory lock -> order row lock.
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
revoke all on function public.cancel_limit_order(uuid) from public, anon;
grant execute on function public.cancel_limit_order(uuid) to authenticated;
