-- Fix the account snapshot's asset catalog join: private.paper_assets stores only the asset code.
create or replace function public.paper_account_snapshot()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles where id=v_uid) then raise exception 'Account profile not found'; end if;
 insert into private.paper_accounts(user_id,initial_credit) values(v_uid,0) on conflict(user_id) do nothing;
 insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked,updated_at)
 select b.user_id,'spot',b.asset,b.available,b.locked,now()
 from public.balances b where b.user_id=v_uid
 on conflict(user_id,wallet,asset) do nothing;
 insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked)
 select v_uid,w.wallet,a.code,0,0
 from private.paper_assets a
 join public.assets pa on pa.code=a.code and pa.active
 cross join (values ('spot'::text),('perpetual'::text),('earn'::text)) as w(wallet)
 on conflict(user_id,wallet,asset) do nothing;
 return jsonb_build_object(
  'mode','account','withdrawable',true,
  'balances',coalesce((select jsonb_agg(jsonb_build_object('wallet',b.wallet,'asset',b.asset,'available',b.available,'locked',b.locked,'updated_at',b.updated_at) order by b.wallet,b.asset) from private.paper_wallet_balances b where b.user_id=v_uid),'[]'::jsonb),
  'orders',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,symbol,side,order_type,quantity,filled_quantity,limit_price,execution_price,status,review_status,created_at from private.paper_orders where user_id=v_uid order by created_at desc limit 100) x),'[]'::jsonb),
  'trades',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,order_id,symbol,side,price,quantity,quote_amount,created_at from private.paper_trades where user_id=v_uid order by created_at desc limit 100) x),'[]'::jsonb)
 );
end;
$$;