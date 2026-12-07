create or replace function private.match_approved_order(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_order public.orders%rowtype; v_match public.orders%rowtype; v_market public.markets%rowtype;
  v_uid uuid; v_remaining numeric(38,18); v_fill numeric(38,18); v_price numeric(38,18);
  v_notional numeric(38,18); v_improvement numeric(38,18);
  v_buyer uuid; v_seller uuid; v_buy_order uuid; v_sell_order uuid;
begin
  select * into v_order from public.orders where id=p_order_id;
  if not found then raise exception 'Order not found'; end if;
  v_uid:=v_order.user_id;
  perform pg_advisory_xact_lock(hashtextextended('user:'||v_uid::text,0));
  perform pg_advisory_xact_lock(hashtextextended('market:'||v_order.symbol,0));
  select * into v_order from public.orders where id=p_order_id for update;
  if v_order.review_status<>'approved' or v_order.status<>'open' then return to_jsonb(v_order); end if;
  select * into v_market from public.markets where symbol=v_order.symbol and active=true;
  if not found then raise exception 'Unsupported market'; end if;
  v_remaining:=v_order.quantity-v_order.filled_quantity;
  while v_remaining>0 loop
    if v_order.side='buy' then
      select * into v_match from public.orders where symbol=v_order.symbol and side='sell'
        and status='open' and review_status='approved' and user_id<>v_uid
        and quantity>filled_quantity and limit_price<=v_order.limit_price
        order by limit_price asc,created_at asc,id asc limit 1 for update;
    else
      select * into v_match from public.orders where symbol=v_order.symbol and side='buy'
        and status='open' and review_status='approved' and user_id<>v_uid
        and quantity>filled_quantity and limit_price>=v_order.limit_price
        order by limit_price desc,created_at asc,id asc limit 1 for update;
    end if;
    if not found then exit; end if;
    v_fill:=least(v_remaining,v_match.quantity-v_match.filled_quantity);
    v_price:=v_match.limit_price; v_notional:=v_fill*v_price;
    if v_order.side='buy' then
      v_buyer:=v_uid; v_seller:=v_match.user_id; v_buy_order:=v_order.id; v_sell_order:=v_match.id;
      v_improvement:=(v_order.limit_price-v_price)*v_fill;
      update public.balances set locked=locked-v_order.limit_price*v_fill,
        available=available+v_improvement,updated_at=now()
        where user_id=v_buyer and asset=v_market.quote_asset and locked>=v_order.limit_price*v_fill;
      if not found then raise exception 'Buyer reserve invariant violated'; end if;
      update public.balances set available=available+v_fill,updated_at=now() where user_id=v_buyer and asset=v_market.base_asset;
      update public.balances set locked=locked-v_fill,updated_at=now()
        where user_id=v_seller and asset=v_market.base_asset and locked>=v_fill;
      if not found then raise exception 'Seller reserve invariant violated'; end if;
      update public.balances set available=available+v_notional,updated_at=now() where user_id=v_seller and asset=v_market.quote_asset;
      insert into public.ledger_entries(user_id,asset,available_delta,locked_delta,reference_type,reference_id) values
        (v_buyer,v_market.quote_asset,v_improvement,-v_order.limit_price*v_fill,'trade',v_order.id),
        (v_buyer,v_market.base_asset,v_fill,0,'trade',v_order.id),
        (v_seller,v_market.base_asset,0,-v_fill,'trade',v_match.id),
        (v_seller,v_market.quote_asset,v_notional,0,'trade',v_match.id);
    else
      v_buyer:=v_match.user_id; v_seller:=v_uid; v_buy_order:=v_match.id; v_sell_order:=v_order.id;
      v_improvement:=(v_match.limit_price-v_price)*v_fill;
      update public.balances set locked=locked-v_match.limit_price*v_fill,
        available=available+v_improvement,updated_at=now()
        where user_id=v_buyer and asset=v_market.quote_asset and locked>=v_match.limit_price*v_fill;
      if not found then raise exception 'Buyer reserve invariant violated'; end if;
      update public.balances set available=available+v_fill,updated_at=now() where user_id=v_buyer and asset=v_market.base_asset;
      update public.balances set locked=locked-v_fill,updated_at=now()
        where user_id=v_seller and asset=v_market.base_asset and locked>=v_fill;
      if not found then raise exception 'Seller reserve invariant violated'; end if;
      update public.balances set available=available+v_notional,updated_at=now() where user_id=v_seller and asset=v_market.quote_asset;
      insert into public.ledger_entries(user_id,asset,available_delta,locked_delta,reference_type,reference_id) values
        (v_buyer,v_market.quote_asset,v_improvement,-v_match.limit_price*v_fill,'trade',v_match.id),
        (v_buyer,v_market.base_asset,v_fill,0,'trade',v_match.id),
        (v_seller,v_market.base_asset,0,-v_fill,'trade',v_order.id),
        (v_seller,v_market.quote_asset,v_notional,0,'trade',v_order.id);
    end if;
    insert into public.trades(symbol,buy_order_id,sell_order_id,price,quantity) values(v_order.symbol,v_buy_order,v_sell_order,v_price,v_fill);
    update public.orders set filled_quantity=filled_quantity+v_fill,
      status=case when filled_quantity+v_fill>=quantity then 'filled' else 'open' end,updated_at=now()
      where id=v_match.id;
    v_order.filled_quantity:=v_order.filled_quantity+v_fill;
    v_remaining:=v_remaining-v_fill;
  end loop;
  update public.orders set filled_quantity=v_order.filled_quantity,
    status=case when v_order.filled_quantity>=quantity then 'filled' else 'open' end,updated_at=now()
    where id=v_order.id returning * into v_order;
  return to_jsonb(v_order);
end;
$$;

create or replace function private.admin_review_trade_order(p_order_id uuid,p_action text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_admin uuid:=auth.uid(); v_order public.orders%rowtype; v_market public.markets%rowtype;
  v_asset text; v_refund numeric(38,18);
begin
  if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise exception 'Administrator MFA verification is required'; end if;
  if not exists(select 1 from public.profiles where id=v_admin and role='admin') then raise exception 'Admin role required'; end if;
  if p_action not in ('approve','reject') then raise exception 'Invalid review action'; end if;
  select * into v_order from public.orders where id=p_order_id;
  if not found then raise exception 'Order not found'; end if;
  perform pg_advisory_xact_lock(hashtextextended('user:'||v_order.user_id::text,0));
  perform pg_advisory_xact_lock(hashtextextended('market:'||v_order.symbol,0));
  select * into v_order from public.orders where id=p_order_id for update;
  if v_order.review_status<>'pending' or v_order.status<>'open' then raise exception 'Order is no longer pending review'; end if;
  select * into v_market from public.markets where symbol=v_order.symbol;
  if not found then raise exception 'Market not found'; end if;
  if p_action='approve' then
    update public.orders set review_status='approved',reviewed_by=v_admin,reviewed_at=now(),updated_at=now() where id=p_order_id;
    return private.match_approved_order(p_order_id);
  end if;
  v_asset:=case when v_order.side='buy' then v_market.quote_asset else v_market.base_asset end;
  v_refund:=case when v_order.side='buy' then (v_order.quantity-v_order.filled_quantity)*v_order.limit_price else v_order.quantity-v_order.filled_quantity end;
  update public.balances set available=available+v_refund,locked=locked-v_refund,updated_at=now()
    where user_id=v_order.user_id and asset=v_asset and locked>=v_refund;
  if not found then raise exception 'Order reserve invariant violated; refund was not applied'; end if;
  insert into public.ledger_entries(user_id,asset,available_delta,locked_delta,reference_type,reference_id)
    values(v_order.user_id,v_asset,v_refund,-v_refund,'admin_order_reject',v_order.id);
  update public.orders set status='cancelled',review_status='rejected',reviewed_by=v_admin,reviewed_at=now(),updated_at=now()
    where id=p_order_id returning * into v_order;
  return to_jsonb(v_order);
end;
$$;
