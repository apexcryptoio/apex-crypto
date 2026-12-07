alter table private.paper_wallet_balances
  add column if not exists locked numeric(38,18) not null default 0;
alter table private.paper_wallet_balances drop constraint if exists paper_wallet_balances_locked_check;
alter table private.paper_wallet_balances add constraint paper_wallet_balances_locked_check check(locked>=0);

alter table private.paper_ledger_entries
  add column if not exists locked_delta numeric(38,18) not null default 0;
alter table private.paper_ledger_entries drop constraint if exists paper_ledger_entries_available_delta_check;
alter table private.paper_ledger_entries add constraint paper_ledger_entries_delta_check
  check(available_delta<>0 or locked_delta<>0);

alter table private.paper_orders drop constraint if exists paper_orders_check;
alter table private.paper_orders drop constraint if exists paper_orders_status_check;
alter table private.paper_orders
  add column if not exists review_status text not null default 'audit_only',
  add column if not exists reviewed_by uuid references public.profiles(id),
  add column if not exists reviewed_at timestamptz;
alter table private.paper_orders alter column status set default 'pending';
alter table private.paper_orders add constraint paper_orders_status_check
  check(status=any(array['pending','filled','cancelled']));
alter table private.paper_orders add constraint paper_orders_review_status_check
  check(review_status=any(array['pending','approved','rejected','audit_only']));

create or replace function public.paper_account_snapshot()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_credit numeric(38,18);
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select case when p.role='admin' then 5500::numeric else 0::numeric end into v_credit
    from public.profiles p where p.id=v_uid;
  if not found then raise exception 'Account profile not found'; end if;
  insert into private.paper_accounts(user_id,initial_credit)
    values(v_uid,coalesce(v_credit,0)) on conflict(user_id) do nothing;
  insert into private.paper_wallet_balances(user_id,wallet,asset,available)
    select v_uid,'spot','USDT',pa.initial_credit from private.paper_accounts pa where pa.user_id=v_uid
    on conflict(user_id,wallet,asset) do nothing;
  return jsonb_build_object(
    'mode','paper','withdrawable',false,
    'balances',coalesce((select jsonb_agg(jsonb_build_object('wallet',b.wallet,'asset',b.asset,
      'available',b.available,'locked',b.locked,'updated_at',b.updated_at) order by b.wallet,b.asset)
      from private.paper_wallet_balances b where b.user_id=v_uid),'[]'::jsonb),
    'orders',coalesce((select jsonb_agg(to_jsonb(x)) from (
      select id,symbol,side,order_type,quantity,filled_quantity,limit_price,execution_price,
        status,review_status,created_at from private.paper_orders where user_id=v_uid
      order by created_at desc limit 100) x),'[]'::jsonb),
    'trades',coalesce((select jsonb_agg(to_jsonb(x)) from (
      select id,order_id,symbol,side,price,quantity,quote_amount,created_at
      from private.paper_trades where user_id=v_uid order by created_at desc limit 100) x),'[]'::jsonb)
  );
end;
$$;

create or replace function public.paper_place_order(
  p_symbol text,p_side text,p_order_type text,p_quantity numeric,p_limit_price numeric,
  p_execution_price numeric,p_client_order_id uuid
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_uid uuid:=auth.uid(); v_market private.paper_markets%rowtype;
  v_existing private.paper_orders%rowtype; v_order private.paper_orders%rowtype;
  v_price numeric(38,18); v_reserve numeric(38,18); v_asset text;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_side not in ('buy','sell') or p_order_type not in ('limit','market')
    or p_quantity is null or p_quantity<=0 or p_client_order_id is null then
    raise exception 'Invalid order parameters';
  end if;
  if p_order_type='limit' and (p_limit_price is null or p_limit_price<=0) then
    raise exception 'A positive limit price is required';
  end if;
  if p_order_type='market' and (p_execution_price is null or p_execution_price<=0) then
    raise exception 'A current market quote is required';
  end if;
  perform public.paper_account_snapshot();
  perform pg_advisory_xact_lock(hashtextextended('paper:'||v_uid::text,0));
  select * into v_existing from private.paper_orders
    where user_id=v_uid and client_order_id=p_client_order_id;
  if found then return to_jsonb(v_existing); end if;
  select * into v_market from private.paper_markets where symbol=p_symbol and active;
  if not found then raise exception 'Unsupported spot market'; end if;

  v_price:=case when p_order_type='limit' then p_limit_price else p_execution_price end;
  v_reserve:=case when p_side='buy' then p_quantity*v_price else p_quantity end;
  v_asset:=case when p_side='buy' then v_market.quote_asset else v_market.base_asset end;
  insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked)
    values(v_uid,'spot',v_asset,0,0) on conflict(user_id,wallet,asset) do nothing;
  update private.paper_wallet_balances
    set available=available-v_reserve,locked=locked+v_reserve,updated_at=now()
    where user_id=v_uid and wallet='spot' and asset=v_asset and available>=v_reserve;
  if not found then raise exception 'Insufficient available assets'; end if;

  insert into private.paper_orders(user_id,client_order_id,symbol,side,order_type,quantity,
    filled_quantity,limit_price,execution_price,status,review_status)
    values(v_uid,p_client_order_id,p_symbol,p_side,p_order_type,p_quantity,0,
      p_limit_price,v_price,'pending','pending') returning * into v_order;
  insert into private.paper_ledger_entries(user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id)
    values(v_uid,'spot',v_asset,-v_reserve,v_reserve,'paper_order_reserve',v_order.id);
  return to_jsonb(v_order);
end;
$$;

create or replace function private.admin_review_paper_order(p_order_id uuid,p_action text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_admin uuid:=auth.uid(); v_order private.paper_orders%rowtype;
  v_market private.paper_markets%rowtype; v_reserve numeric(38,18);
  v_lock_asset text; v_credit_asset text; v_credit numeric(38,18);
begin
  if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' then
    raise exception 'Administrator MFA verification is required';
  end if;
  if not exists(select 1 from public.profiles where id=v_admin and role='admin') then
    raise exception 'Admin role required';
  end if;
  if p_action not in ('approve','reject') then raise exception 'Invalid review action'; end if;

  select * into v_order from private.paper_orders where id=p_order_id;
  if not found then raise exception 'Order not found'; end if;
  perform pg_advisory_xact_lock(hashtextextended('paper:'||v_order.user_id::text,0));
  select * into v_order from private.paper_orders where id=p_order_id for update;
  if v_order.status<>'pending' or v_order.review_status<>'pending' then
    raise exception 'Order is no longer pending review';
  end if;
  select * into v_market from private.paper_markets where symbol=v_order.symbol;
  if not found then raise exception 'Market not found'; end if;
  v_lock_asset:=case when v_order.side='buy' then v_market.quote_asset else v_market.base_asset end;
  v_credit_asset:=case when v_order.side='buy' then v_market.base_asset else v_market.quote_asset end;
  v_reserve:=case when v_order.side='buy' then v_order.quantity*v_order.execution_price else v_order.quantity end;

  if p_action='reject' then
    update private.paper_wallet_balances set available=available+v_reserve,
      locked=locked-v_reserve,updated_at=now()
      where user_id=v_order.user_id and wallet='spot' and asset=v_lock_asset and locked>=v_reserve;
    if not found then raise exception 'Reserved balance invariant violated'; end if;
    insert into private.paper_ledger_entries(user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id)
      values(v_order.user_id,'spot',v_lock_asset,v_reserve,-v_reserve,'paper_order_reject',v_order.id);
    update private.paper_orders set status='cancelled',review_status='rejected',
      reviewed_by=v_admin,reviewed_at=now() where id=v_order.id returning * into v_order;
    return to_jsonb(v_order);
  end if;

  update private.paper_wallet_balances set locked=locked-v_reserve,updated_at=now()
    where user_id=v_order.user_id and wallet='spot' and asset=v_lock_asset and locked>=v_reserve;
  if not found then raise exception 'Reserved balance invariant violated'; end if;
  insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked)
    values(v_order.user_id,'spot',v_credit_asset,0,0) on conflict(user_id,wallet,asset) do nothing;
  v_credit:=case when v_order.side='buy' then v_order.quantity else v_reserve*v_order.execution_price end;
  update private.paper_wallet_balances set available=available+v_credit,updated_at=now()
    where user_id=v_order.user_id and wallet='spot' and asset=v_credit_asset;
  if v_order.side='buy' then
    insert into private.paper_ledger_entries(user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id)
      values(v_order.user_id,'spot',v_lock_asset,0,-v_reserve,'paper_trade_buy',v_order.id),
            (v_order.user_id,'spot',v_credit_asset,v_credit,0,'paper_trade_buy',v_order.id);
  else
    insert into private.paper_ledger_entries(user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id)
      values(v_order.user_id,'spot',v_lock_asset,0,-v_reserve,'paper_trade_sell',v_order.id),
            (v_order.user_id,'spot',v_credit_asset,v_credit,0,'paper_trade_sell',v_order.id);
  end if;
  insert into private.paper_trades(user_id,order_id,symbol,side,price,quantity,quote_amount)
    values(v_order.user_id,v_order.id,v_order.symbol,v_order.side,v_order.execution_price,
      v_order.quantity,v_order.quantity*v_order.execution_price);
  update private.paper_orders set status='filled',review_status='approved',
    filled_quantity=quantity,reviewed_by=v_admin,reviewed_at=now()
    where id=v_order.id returning * into v_order;
  return to_jsonb(v_order);
end;
$$;

create or replace function public.admin_list_trade_orders()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_rows jsonb;
begin
  if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2'
    or not exists(select 1 from public.profiles where id=v_admin and role='admin') then
    raise exception 'Admin role and MFA required';
  end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_rows
  from (
    select 'live'::text source,o.id,p.email,p.public_uid,o.user_id,o.symbol,o.side,
      'limit'::text order_type,o.limit_price price,o.quantity,o.filled_quantity,
      coalesce(sum(t.price*t.quantity),0)::numeric notional,o.created_at,o.status,
      o.review_status,o.reviewed_at,o.reviewed_by
    from public.orders o join public.profiles p on p.id=o.user_id
    left join public.trades t on t.buy_order_id=o.id or t.sell_order_id=o.id
    group by o.id,p.email,p.public_uid,p.id
    union all
    select 'paper'::text source,po.id,p.email,p.public_uid,po.user_id,po.symbol,po.side,
      po.order_type,coalesce(po.limit_price,po.execution_price) price,po.quantity,po.filled_quantity,
      coalesce(sum(pt.quote_amount),0)::numeric notional,po.created_at,po.status,
      po.review_status,po.reviewed_at,po.reviewed_by
    from private.paper_orders po join public.profiles p on p.id=po.user_id
    left join private.paper_trades pt on pt.order_id=po.id
    group by po.id,p.email,p.public_uid,p.id
  ) x;
  return v_rows;
end;
$$;

create or replace function public.admin_review_paper_order(p_order_id uuid,p_action text)
returns jsonb language sql security definer set search_path=''
as $$ select private.admin_review_paper_order($1,$2); $$;

revoke all on function public.admin_review_paper_order(uuid,text) from public,anon;
grant execute on function public.admin_review_paper_order(uuid,text) to authenticated;
revoke all on function private.admin_review_paper_order(uuid,text) from public,anon,authenticated;
