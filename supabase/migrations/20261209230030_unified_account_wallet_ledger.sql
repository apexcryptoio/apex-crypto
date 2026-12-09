-- Unify APEX spot, perpetual and earn balances around the authenticated account wallet ledger.
-- public.balances remains a compatibility mirror of the Spot wallet for existing deposit,
-- withdrawal and account-control RPCs. The private wallet ledger is authoritative for subaccounts.

begin;

-- One-time migration: every existing available and locked asset balance enters Spot.
insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked,updated_at)
select b.user_id,'spot',b.asset,b.available,b.locked,now()
from public.balances b
on conflict(user_id,wallet,asset) do update
set available=excluded.available,locked=excluded.locked,updated_at=now();

-- Perpetual and Earn start at zero for every existing user/asset combination.
insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked)
select b.user_id,w.wallet,b.asset,0,0
from public.balances b
cross join (values ('perpetual'::text),('earn'::text)) as w(wallet)
on conflict(user_id,wallet,asset) do nothing;

-- Keep the legacy public balance table synchronized with the Spot wallet so that
-- existing deposit, withdrawal, charity, KYC and admin balance RPCs remain compatible.
create or replace function private.sync_public_balance_to_spot_wallet()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
begin
  if pg_trigger_depth()>1 then
    if TG_OP='DELETE' then return old; else return new; end if;
  end if;

  if TG_OP='DELETE' then
    delete from private.paper_wallet_balances
    where user_id=old.user_id and wallet='spot' and asset=old.asset;
    return old;
  end if;

  insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked,updated_at)
  values(new.user_id,'spot',new.asset,new.available,new.locked,now())
  on conflict(user_id,wallet,asset) do update
    set available=excluded.available,locked=excluded.locked,updated_at=now();
  return new;
end;
$$;

create or replace function private.sync_spot_wallet_to_public_balance()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
begin
  if pg_trigger_depth()>1 then
    if TG_OP='DELETE' then return old; else return new; end if;
  end if;

  if TG_OP='DELETE' then
    if old.wallet='spot' then
      delete from public.balances where user_id=old.user_id and asset=old.asset;
    end if;
    return old;
  end if;

  if new.wallet='spot' then
    insert into public.balances(user_id,asset,available,locked,updated_at)
    values(new.user_id,new.asset,new.available,new.locked,now())
    on conflict(user_id,asset) do update
      set available=excluded.available,locked=excluded.locked,updated_at=now();
  end if;
  return new;
end;
$$;

drop trigger if exists public_balances_sync_spot_wallet on public.balances;
create trigger public_balances_sync_spot_wallet
after insert or update or delete on public.balances
for each row execute function private.sync_public_balance_to_spot_wallet();

drop trigger if exists spot_wallet_sync_public_balances on private.paper_wallet_balances;
create trigger spot_wallet_sync_public_balances
after insert or update or delete on private.paper_wallet_balances
for each row execute function private.sync_spot_wallet_to_public_balance();

revoke all on function private.sync_public_balance_to_spot_wallet() from public,anon,authenticated;
revoke all on function private.sync_spot_wallet_to_public_balance() from public,anon,authenticated;

-- Snapshot all three account types from one authenticated ledger.
create or replace function public.paper_account_snapshot()
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_uid uuid:=auth.uid();
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.profiles where id=v_uid) then
    raise exception 'Account profile not found';
  end if;

  insert into private.paper_accounts(user_id,initial_credit)
  values(v_uid,0) on conflict(user_id) do nothing;

  -- Keep any newly-created legacy balance rows represented in Spot.
  insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked,updated_at)
  select b.user_id,'spot',b.asset,b.available,b.locked,now()
  from public.balances b where b.user_id=v_uid
  on conflict(user_id,wallet,asset) do nothing;

  -- Ensure all supported assets have explicit rows in all three account types.
  insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked)
  select v_uid,w.wallet,a.code,0,0
  from private.paper_assets a
  join public.assets pa on pa.code=a.code and pa.active
  cross join (values ('spot'::text),('perpetual'::text),('earn'::text)) as w(wallet)
  on conflict(user_id,wallet,asset) do nothing;

  return jsonb_build_object(
    'mode','account',
    'withdrawable',true,
    'balances',coalesce((
      select jsonb_agg(jsonb_build_object(
        'wallet',b.wallet,'asset',b.asset,'available',b.available,
        'locked',b.locked,'updated_at',b.updated_at
      ) order by b.wallet,b.asset)
      from private.paper_wallet_balances b where b.user_id=v_uid
    ),'[]'::jsonb),
    'orders',coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select id,symbol,side,order_type,quantity,filled_quantity,limit_price,
          execution_price,status,review_status,created_at
        from private.paper_orders where user_id=v_uid
        order by created_at desc limit 100
      ) x
    ),'[]'::jsonb),
    'trades',coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select id,order_id,symbol,side,price,quantity,quote_amount,created_at
        from private.paper_trades where user_id=v_uid
        order by created_at desc limit 100
      ) x
    ),'[]'::jsonb)
  );
end;
$$;

-- Orders reserve funds from Spot and remain pending until the #admin review flow decides them.
create or replace function public.paper_place_order(
  p_symbol text,p_side text,p_order_type text,p_quantity numeric,p_limit_price numeric,
  p_execution_price numeric,p_client_order_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_uid uuid:=auth.uid();
  v_market private.paper_markets%rowtype;
  v_existing private.paper_orders%rowtype;
  v_order private.paper_orders%rowtype;
  v_price numeric(38,18);
  v_reserve numeric(38,18);
  v_asset text;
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

  perform pg_advisory_xact_lock(hashtextextended('user:'||v_uid::text,0));
  perform public.paper_account_snapshot();

  select * into v_existing from private.paper_orders
  where user_id=v_uid and client_order_id=p_client_order_id;
  if found then return to_jsonb(v_existing); end if;

  select * into v_market from private.paper_markets
  where symbol=p_symbol and active;
  if not found then raise exception 'Unsupported spot market'; end if;

  v_price:=case when p_order_type='limit' then p_limit_price else p_execution_price end;
  v_reserve:=case when p_side='buy' then p_quantity*v_price else p_quantity end;
  v_asset:=case when p_side='buy' then v_market.quote_asset else v_market.base_asset end;

  insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked)
  values(v_uid,'spot',v_asset,0,0)
  on conflict(user_id,wallet,asset) do nothing;

  update private.paper_wallet_balances
  set available=available-v_reserve,locked=locked+v_reserve,updated_at=now()
  where user_id=v_uid and wallet='spot' and asset=v_asset and available>=v_reserve;
  if not found then raise exception 'Insufficient available Spot balance'; end if;

  insert into private.paper_orders(
    user_id,client_order_id,symbol,side,order_type,quantity,filled_quantity,
    limit_price,execution_price,status,review_status
  ) values(
    v_uid,p_client_order_id,p_symbol,p_side,p_order_type,p_quantity,0,
    p_limit_price,v_price,'pending','pending'
  ) returning * into v_order;

  insert into private.paper_ledger_entries(
    user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id
  ) values(v_uid,'spot',v_asset,-v_reserve,v_reserve,'paper_order_reserve',v_order.id);

  return to_jsonb(v_order);
end;
$$;

-- Internal account transfers are atomic, fee-free ledger moves across Spot, Perpetual and Earn.
create or replace function public.paper_transfer(
  p_asset text,p_from_wallet text,p_to_wallet text,p_amount numeric
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_uid uuid:=auth.uid();
  v_asset text:=upper(trim(coalesce(p_asset,'')));
  v_transfer private.paper_transfers%rowtype;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_from_wallet not in ('spot','perpetual','earn')
    or p_to_wallet not in ('spot','perpetual','earn')
    or p_from_wallet=p_to_wallet or p_amount is null or p_amount<=0 then
    raise exception 'Invalid transfer parameters';
  end if;
  if not exists(
    select 1 from private.paper_assets pa
    join public.assets a on a.code=pa.code and a.active
    where pa.code=v_asset
  ) then
    raise exception 'Unsupported asset';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('user:'||v_uid::text,0));
  perform public.paper_account_snapshot();

  insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked)
  values(v_uid,p_from_wallet,v_asset,0,0)
  on conflict(user_id,wallet,asset) do nothing;

  update private.paper_wallet_balances
  set available=available-p_amount,updated_at=now()
  where user_id=v_uid and wallet=p_from_wallet and asset=v_asset and available>=p_amount;
  if not found then raise exception 'Insufficient available balance in source account'; end if;

  insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked)
  values(v_uid,p_to_wallet,v_asset,0,0)
  on conflict(user_id,wallet,asset) do nothing;

  update private.paper_wallet_balances
  set available=available+p_amount,updated_at=now()
  where user_id=v_uid and wallet=p_to_wallet and asset=v_asset;

  insert into private.paper_transfers(user_id,asset,from_wallet,to_wallet,amount,fee)
  values(v_uid,v_asset,p_from_wallet,p_to_wallet,p_amount,0)
  returning * into v_transfer;

  insert into private.paper_ledger_entries(
    user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id
  ) values
    (v_uid,p_from_wallet,v_asset,-p_amount,0,'account_transfer_out',v_transfer.id),
    (v_uid,p_to_wallet,v_asset,p_amount,0,'account_transfer_in',v_transfer.id);

  return to_jsonb(v_transfer);
end;
$$;

-- Admin approval/rejection releases the same Spot reserve that the customer order placed.
create or replace function private.admin_review_paper_order(p_order_id uuid,p_action text)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_admin uuid:=auth.uid();
  v_order private.paper_orders%rowtype;
  v_market private.paper_markets%rowtype;
  v_reserve numeric(38,18);
  v_lock_asset text;
  v_credit_asset text;
  v_credit numeric(38,18);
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

  perform pg_advisory_xact_lock(hashtextextended('user:'||v_order.user_id::text,0));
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
    update private.paper_wallet_balances
    set available=available+v_reserve,locked=locked-v_reserve,updated_at=now()
    where user_id=v_order.user_id and wallet='spot' and asset=v_lock_asset and locked>=v_reserve;
    if not found then raise exception 'Reserved balance invariant violated'; end if;

    insert into private.paper_ledger_entries(
      user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id
    ) values(v_order.user_id,'spot',v_lock_asset,v_reserve,-v_reserve,'paper_order_reject',v_order.id);

    update private.paper_orders
    set status='cancelled',review_status='rejected',reviewed_by=v_admin,reviewed_at=now()
    where id=v_order.id returning * into v_order;
    return to_jsonb(v_order);
  end if;

  update private.paper_wallet_balances
  set locked=locked-v_reserve,updated_at=now()
  where user_id=v_order.user_id and wallet='spot' and asset=v_lock_asset and locked>=v_reserve;
  if not found then raise exception 'Reserved balance invariant violated'; end if;

  insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked)
  values(v_order.user_id,'spot',v_credit_asset,0,0)
  on conflict(user_id,wallet,asset) do nothing;

  v_credit:=case when v_order.side='buy' then v_order.quantity else v_reserve*v_order.execution_price end;

  update private.paper_wallet_balances
  set available=available+v_credit,updated_at=now()
  where user_id=v_order.user_id and wallet='spot' and asset=v_credit_asset;

  insert into private.paper_ledger_entries(
    user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id
  ) values
    (v_order.user_id,'spot',v_lock_asset,0,-v_reserve,'paper_trade_'||v_order.side,v_order.id),
    (v_order.user_id,'spot',v_credit_asset,v_credit,0,'paper_trade_'||v_order.side,v_order.id);

  insert into private.paper_trades(user_id,order_id,symbol,side,price,quantity,quote_amount)
  values(v_order.user_id,v_order.id,v_order.symbol,v_order.side,v_order.execution_price,
    v_order.quantity,v_order.quantity*v_order.execution_price);

  update private.paper_orders
  set status='filled',review_status='approved',filled_quantity=quantity,
    reviewed_by=v_admin,reviewed_at=now()
  where id=v_order.id returning * into v_order;

  return to_jsonb(v_order);
end;
$$;

-- Serialize administrative balance adjustments with deposits, withdrawals, transfers and orders.
create or replace function private.admin_adjust_balance(
  p_user_id uuid,p_asset text,p_delta numeric,p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_admin uuid:=auth.uid();
  v_balance public.balances%rowtype;
  v_asset text:=upper(trim(p_asset));
begin
  if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2'
    or not exists(select 1 from public.profiles where id=v_admin and role='admin') then
    raise exception 'Administrator role and MFA required';
  end if;
  if p_user_id is null or p_delta is null or p_delta=0 or abs(p_delta)>1000000000
    or char_length(coalesce(p_reason,'')) not between 5 and 500 then
    raise exception 'Invalid adjustment parameters';
  end if;
  if not exists(select 1 from public.assets where code=v_asset and active) then
    raise exception 'Asset is not enabled for account balance adjustment';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('user:'||p_user_id::text,0));
  perform public.ensure_balance(p_user_id,v_asset);

  update public.balances
  set available=available+p_delta,updated_at=now()
  where user_id=p_user_id and asset=v_asset and available+p_delta>=0
  returning * into v_balance;
  if not found then raise exception 'Adjustment would make available balance negative'; end if;

  insert into public.ledger_entries(user_id,asset,available_delta,reference_type,reference_id)
  values(p_user_id,v_asset,p_delta,'admin_balance_adjustment',gen_random_uuid());

  insert into public.admin_audit_log(actor_id,target_user_id,action,details)
  values(v_admin,p_user_id,'balance_adjustment',
    jsonb_build_object('asset',v_asset,'delta',p_delta,'reason',left(p_reason,500)));

  return to_jsonb(v_balance);
end;
$$;

-- Keep the established authenticated/admin RPC boundary.
revoke all on function public.paper_account_snapshot() from public,anon;
revoke all on function public.paper_place_order(text,text,text,numeric,numeric,numeric,uuid) from public,anon;
revoke all on function public.paper_transfer(text,text,text,numeric) from public,anon;
grant execute on function public.paper_account_snapshot() to authenticated;
grant execute on function public.paper_place_order(text,text,text,numeric,numeric,numeric,uuid) to authenticated;
grant execute on function public.paper_transfer(text,text,text,numeric) to authenticated;

commit;
