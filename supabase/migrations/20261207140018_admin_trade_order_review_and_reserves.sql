alter table public.orders
  add column if not exists review_status text not null default 'approved',
  add column if not exists reviewed_by uuid references public.profiles(id),
  add column if not exists reviewed_at timestamptz;

alter table public.orders drop constraint if exists orders_review_status_check;
alter table public.orders add constraint orders_review_status_check
  check (review_status = any (array['pending','approved','rejected']));
create index if not exists orders_review_queue_idx
  on public.orders (review_status, created_at desc);

create or replace function private.create_limit_order(
  p_symbol text, p_side text, p_quantity numeric, p_limit_price numeric
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_market public.markets%rowtype;
  v_order public.orders%rowtype;
  v_asset text;
  v_reserve numeric(38,18);
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_side not in ('buy','sell') or p_quantity is null or p_quantity <= 0
     or p_limit_price is null or p_limit_price <= 0 then
    raise exception 'Invalid order parameters';
  end if;
  select * into v_market from public.markets where symbol=p_symbol and active=true;
  if not found then raise exception 'Unsupported market'; end if;

  perform pg_advisory_xact_lock(hashtextextended('user:'||v_uid::text,0));
  perform pg_advisory_xact_lock(hashtextextended('market:'||p_symbol,0));

  v_asset := case when p_side='buy' then v_market.quote_asset else v_market.base_asset end;
  v_reserve := case when p_side='buy' then p_quantity*p_limit_price else p_quantity end;
  perform public.ensure_balance(v_uid,v_asset);
  update public.balances
    set available=available-v_reserve, locked=locked+v_reserve, updated_at=now()
    where user_id=v_uid and asset=v_asset and available>=v_reserve;
  if not found then raise exception 'Insufficient available balance'; end if;

  insert into public.orders(user_id,symbol,side,quantity,limit_price,status,review_status)
    values(v_uid,p_symbol,p_side,p_quantity,p_limit_price,'open','pending')
    returning * into v_order;
  insert into public.ledger_entries(user_id,asset,available_delta,locked_delta,reference_type,reference_id)
    values(v_uid,v_asset,-v_reserve,v_reserve,'order_reserve',v_order.id);
  return to_jsonb(v_order);
end;
$$;

create or replace function private.match_approved_order(p_order_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid;
  v_order public.orders%rowtype;
  v_match public.orders%rowtype;
  v_market public.markets%rowtype;
  v_remaining numeric(38,18);
  v_fill numeric(38,18);
  v_price numeric(38,18);
  v_notional numeric(38,18);
  v_improvement numeric(38,18);
  v_buyer uuid;
  v_seller uuid;
  v_buy_order uuid;
  v_sell_order uuid;
begin
  select * into v_order from public.orders where id=p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.review_status <> 'approved' or v_order.status <> 'open' then return to_jsonb(v_order); end if;
  v_uid := v_order.user_id;
  select * into v_market from public.markets where symbol=v_order.symbol and active=true;
  if not found then raise exception 'Unsupported market'; end if;
  perform pg_advisory_xact_lock(hashtextextended('user:'||v_uid::text,0));
  perform pg_advisory_xact_lock(hashtextextended('market:'||v_order.symbol,0));
  v_remaining := v_order.quantity-v_order.filled_quantity;

  while v_remaining > 0 loop
    if v_order.side='buy' then
      select * into v_match from public.orders
       where symbol=v_order.symbol and side='sell' and status='open'
         and review_status='approved' and user_id<>v_uid and quantity>filled_quantity
         and limit_price<=v_order.limit_price
       order by limit_price asc,created_at asc,id asc limit 1 for update;
    else
      select * into v_match from public.orders
       where symbol=v_order.symbol and side='buy' and status='open'
         and review_status='approved' and user_id<>v_uid and quantity>filled_quantity
         and limit_price>=v_order.limit_price
       order by limit_price desc,created_at asc,id asc limit 1 for update;
    end if;
    if not found then exit; end if;

    v_fill := least(v_remaining,v_match.quantity-v_match.filled_quantity);
    v_price := v_match.limit_price;
    v_notional := v_fill*v_price;

    if v_order.side='buy' then
      v_buyer:=v_uid; v_seller:=v_match.user_id;
      v_buy_order:=v_order.id; v_sell_order:=v_match.id;
      v_improvement:=(v_order.limit_price-v_price)*v_fill;
      update public.balances set locked=locked-(v_order.limit_price*v_fill),
        available=available+v_improvement,updated_at=now()
        where user_id=v_buyer and asset=v_market.quote_asset
          and locked >= v_order.limit_price*v_fill;
      if not found then raise exception 'Buyer reserve invariant violated'; end if;
      update public.balances set available=available+v_fill,updated_at=now()
        where user_id=v_buyer and asset=v_market.base_asset;
      update public.balances set locked=locked-v_fill,updated_at=now()
        where user_id=v_seller and asset=v_market.base_asset and locked>=v_fill;
      if not found then raise exception 'Seller reserve invariant violated'; end if;
      update public.balances set available=available+v_notional,updated_at=now()
        where user_id=v_seller and asset=v_market.quote_asset;
      insert into public.ledger_entries(user_id,asset,available_delta,locked_delta,reference_type,reference_id) values
        (v_buyer,v_market.quote_asset,v_improvement,-(v_order.limit_price*v_fill),'trade',v_order.id),
        (v_buyer,v_market.base_asset,v_fill,0,'trade',v_order.id),
        (v_seller,v_market.base_asset,0,-v_fill,'trade',v_match.id),
        (v_seller,v_market.quote_asset,v_notional,0,'trade',v_match.id);
    else
      v_buyer:=v_match.user_id; v_seller:=v_uid;
      v_buy_order:=v_match.id; v_sell_order:=v_order.id;
      v_improvement:=(v_match.limit_price-v_price)*v_fill;
      update public.balances set locked=locked-(v_match.limit_price*v_fill),
        available=available+v_improvement,updated_at=now()
        where user_id=v_buyer and asset=v_market.quote_asset
          and locked >= v_match.limit_price*v_fill;
      if not found then raise exception 'Buyer reserve invariant violated'; end if;
      update public.balances set available=available+v_fill,updated_at=now()
        where user_id=v_buyer and asset=v_market.base_asset;
      update public.balances set locked=locked-v_fill,updated_at=now()
        where user_id=v_seller and asset=v_market.base_asset and locked>=v_fill;
      if not found then raise exception 'Seller reserve invariant violated'; end if;
      update public.balances set available=available+v_notional,updated_at=now()
        where user_id=v_seller and asset=v_market.quote_asset;
      insert into public.ledger_entries(user_id,asset,available_delta,locked_delta,reference_type,reference_id) values
        (v_buyer,v_market.quote_asset,v_improvement,-(v_match.limit_price*v_fill),'trade',v_match.id),
        (v_buyer,v_market.base_asset,v_fill,0,'trade',v_match.id),
        (v_seller,v_market.base_asset,0,-v_fill,'trade',v_order.id),
        (v_seller,v_market.quote_asset,v_notional,0,'trade',v_order.id);
    end if;

    insert into public.trades(symbol,buy_order_id,sell_order_id,price,quantity)
      values(v_order.symbol,v_buy_order,v_sell_order,v_price,v_fill);
    update public.orders set filled_quantity=filled_quantity+v_fill,
      status=case when filled_quantity+v_fill>=quantity then 'filled' else 'open' end,
      updated_at=now() where id=v_match.id;
    v_remaining := v_remaining-v_fill;
    v_order.filled_quantity := v_order.filled_quantity+v_fill;
  end loop;

  update public.orders set filled_quantity=v_order.filled_quantity,
    status=case when v_order.filled_quantity>=quantity then 'filled' else 'open' end,
    updated_at=now() where id=v_order.id returning * into v_order;
  return to_jsonb(v_order);
end;
$$;

create or replace function private.admin_review_trade_order(p_order_id uuid,p_action text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_admin uuid:=auth.uid();
  v_order public.orders%rowtype;
  v_market public.markets%rowtype;
  v_asset text;
  v_refund numeric(38,18);
begin
  if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' then
    raise exception 'Administrator MFA verification is required';
  end if;
  if not exists(select 1 from public.profiles where id=v_admin and role='admin') then
    raise exception 'Admin role required';
  end if;
  if p_action not in ('approve','reject') then raise exception 'Invalid review action'; end if;

  select * into v_order from public.orders where id=p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.review_status<>'pending' or v_order.status<>'open' then
    raise exception 'Order is no longer pending review';
  end if;
  select * into v_market from public.markets where symbol=v_order.symbol;
  if not found then raise exception 'Market not found'; end if;

  if p_action='approve' then
    update public.orders set review_status='approved',reviewed_by=v_admin,reviewed_at=now(),
      updated_at=now() where id=p_order_id;
    return private.match_approved_order(p_order_id);
  end if;

  v_asset:=case when v_order.side='buy' then v_market.quote_asset else v_market.base_asset end;
  v_refund:=case when v_order.side='buy'
    then (v_order.quantity-v_order.filled_quantity)*v_order.limit_price
    else v_order.quantity-v_order.filled_quantity end;
  perform pg_advisory_xact_lock(hashtextextended('user:'||v_order.user_id::text,0));
  update public.balances set available=available+v_refund,locked=locked-v_refund,updated_at=now()
    where user_id=v_order.user_id and asset=v_asset and locked>=v_refund;
  if not found then raise exception 'Order reserve invariant violated; refund was not applied'; end if;
  insert into public.ledger_entries(user_id,asset,available_delta,locked_delta,reference_type,reference_id)
    values(v_order.user_id,v_asset,v_refund,-v_refund,'admin_order_reject',v_order.id);
  update public.orders set status='cancelled',review_status='rejected',
    reviewed_by=v_admin,reviewed_at=now(),updated_at=now()
    where id=p_order_id returning * into v_order;
  return to_jsonb(v_order);
end;
$$;

create or replace function public.admin_list_trade_orders()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_admin uuid:=auth.uid(); v_rows jsonb;
begin
  if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2'
     or not exists(select 1 from public.profiles where id=v_admin and role='admin') then
    raise exception 'Admin role and MFA required';
  end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb)
    into v_rows
  from (
    select 'live'::text as source,o.id,p.email,p.public_uid,o.user_id,o.symbol,o.side,
      'limit'::text as order_type,o.limit_price as price,o.quantity,o.filled_quantity,
      coalesce(sum(t.price*t.quantity),0)::numeric as notional,o.created_at,o.status,
      o.review_status,o.reviewed_at,o.reviewed_by
    from public.orders o
    join public.profiles p on p.id=o.user_id
    left join public.trades t on t.buy_order_id=o.id or t.sell_order_id=o.id
    group by o.id,p.email,p.public_uid,p.id
    union all
    select 'paper'::text as source,po.id,p.email,p.public_uid,po.user_id,po.symbol,po.side,
      po.order_type,coalesce(po.limit_price,po.execution_price) as price,
      po.quantity,po.filled_quantity,coalesce(sum(pt.quote_amount),0)::numeric as notional,
      po.created_at,po.status,'audit_only'::text as review_status,null::timestamptz as reviewed_at,
      null::uuid as reviewed_by
    from private.paper_orders po
    join public.profiles p on p.id=po.user_id
    left join private.paper_trades pt on pt.order_id=po.id
    group by po.id,p.email,p.public_uid,p.id
  ) x;
  return v_rows;
end;
$$;

create or replace function private.get_order_book(p_symbol text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_asks jsonb; v_bids jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.markets where symbol=p_symbol and active=true) then
    raise exception 'Unsupported market';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('price',q.price,'quantity',q.quantity) order by q.price asc),'[]'::jsonb)
    into v_asks from (
      select limit_price as price,sum(quantity-filled_quantity) as quantity
      from public.orders where symbol=p_symbol and side='sell' and status='open'
        and review_status='approved' and quantity>filled_quantity
      group by limit_price order by limit_price asc limit 20
    ) q;
  select coalesce(jsonb_agg(jsonb_build_object('price',q.price,'quantity',q.quantity) order by q.price desc),'[]'::jsonb)
    into v_bids from (
      select limit_price as price,sum(quantity-filled_quantity) as quantity
      from public.orders where symbol=p_symbol and side='buy' and status='open'
        and review_status='approved' and quantity>filled_quantity
      group by limit_price order by limit_price desc limit 20
    ) q;
  return jsonb_build_object('symbol',p_symbol,'asks',v_asks,'bids',v_bids,
    'source','APEX customer limit orders','updated_at',now());
end;
$$;

create or replace function public.admin_review_trade_order(p_order_id uuid,p_action text)
returns jsonb language sql security definer set search_path=''
as $$ select private.admin_review_trade_order($1,$2); $$;

revoke all on function public.admin_list_trade_orders() from public,anon;
revoke all on function public.admin_review_trade_order(uuid,text) from public,anon;
grant execute on function public.admin_list_trade_orders() to authenticated;
grant execute on function public.admin_review_trade_order(uuid,text) to authenticated;
revoke all on function private.match_approved_order(uuid) from public,anon,authenticated;
revoke all on function private.admin_review_trade_order(uuid,text) from public,anon,authenticated;
