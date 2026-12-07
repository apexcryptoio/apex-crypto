-- Keep simulated instruments in a private catalog so they cannot enable real-market execution or funding.
create table if not exists private.paper_assets (
  code text primary key
);
create table if not exists private.paper_markets (
  symbol text primary key,
  base_asset text not null references private.paper_assets(code),
  quote_asset text not null references private.paper_assets(code),
  active boolean not null default true
);
insert into private.paper_assets(code) values
('USDT'),('USDC'),('BTC'),('ETH'),('SOL'),('TON'),('BNB'),('XRP'),('DOGE'),('ADA'),('AVAX'),('LINK'),('DOT'),('LTC'),('BCH'),('TRX'),('SUI'),('NEAR'),('APT'),('UNI'),('ICP'),('ETC'),('FIL'),('ARB'),('OP'),('INJ'),('TIA'),('SEI'),('ATOM'),('AAVE'),('MKR'),('PEPE'),('SHIB'),('WIF'),('FET'),('RENDER'),('JUP'),('POL'),('XLM'),('HBAR'),('VET'),('ALGO')
on conflict(code) do nothing;
insert into private.paper_markets(symbol,base_asset,quote_asset,active)
values
('BTC/USDT','BTC','USDT',true),('ETH/USDT','ETH','USDT',true),('SOL/USDT','SOL','USDT',true),('TON/USDT','TON','USDT',true),
('BNB/USDT','BNB','USDT',true),('XRP/USDT','XRP','USDT',true),('DOGE/USDT','DOGE','USDT',true),('ADA/USDT','ADA','USDT',true),
('AVAX/USDT','AVAX','USDT',true),('LINK/USDT','LINK','USDT',true),('DOT/USDT','DOT','USDT',true),('LTC/USDT','LTC','USDT',true),
('BCH/USDT','BCH','USDT',true),('TRX/USDT','TRX','USDT',true),('SUI/USDT','SUI','USDT',true),('NEAR/USDT','NEAR','USDT',true),
('APT/USDT','APT','USDT',true),('UNI/USDT','UNI','USDT',true),('ICP/USDT','ICP','USDT',true),('ETC/USDT','ETC','USDT',true),
('FIL/USDT','FIL','USDT',true),('ARB/USDT','ARB','USDT',true),('OP/USDT','OP','USDT',true),('INJ/USDT','INJ','USDT',true),
('TIA/USDT','TIA','USDT',true),('SEI/USDT','SEI','USDT',true),('ATOM/USDT','ATOM','USDT',true),('AAVE/USDT','AAVE','USDT',true),
('MKR/USDT','MKR','USDT',true),('PEPE/USDT','PEPE','USDT',true),('SHIB/USDT','SHIB','USDT',true),('WIF/USDT','WIF','USDT',true),
('FET/USDT','FET','USDT',true),('RENDER/USDT','RENDER','USDT',true),('JUP/USDT','JUP','USDT',true),('POL/USDT','POL','USDT',true),
('XLM/USDT','XLM','USDT',true),('HBAR/USDT','HBAR','USDT',true),('VET/USDT','VET','USDT',true),('ALGO/USDT','ALGO','USDT',true)
on conflict(symbol) do update set active=excluded.active;

alter table private.paper_wallet_balances drop constraint if exists paper_wallet_balances_asset_fkey;
alter table private.paper_wallet_balances add constraint paper_wallet_balances_paper_asset_fkey foreign key(asset) references private.paper_assets(code);
alter table private.paper_orders drop constraint if exists paper_orders_symbol_fkey;
alter table private.paper_orders add constraint paper_orders_paper_market_fkey foreign key(symbol) references private.paper_markets(symbol);
alter table private.paper_trades drop constraint if exists paper_trades_symbol_fkey;
alter table private.paper_trades add constraint paper_trades_paper_market_fkey foreign key(symbol) references private.paper_markets(symbol);
alter table private.paper_transfers drop constraint if exists paper_transfers_asset_fkey;
alter table private.paper_transfers add constraint paper_transfers_paper_asset_fkey foreign key(asset) references private.paper_assets(code);
alter table private.paper_ledger_entries drop constraint if exists paper_ledger_entries_asset_fkey;
alter table private.paper_ledger_entries add constraint paper_ledger_entries_paper_asset_fkey foreign key(asset) references private.paper_assets(code);
alter table private.paper_assets enable row level security;
alter table private.paper_markets enable row level security;
revoke all on private.paper_assets,private.paper_markets from public,anon,authenticated;

-- The original live spot catalog remains limited to the pre-existing core pairs/assets.
update public.markets set active=false
where symbol in ('BNB/USDT','XRP/USDT','DOGE/USDT','ADA/USDT','AVAX/USDT','LINK/USDT','DOT/USDT','LTC/USDT','BCH/USDT','TRX/USDT','SUI/USDT','NEAR/USDT','APT/USDT','UNI/USDT','ICP/USDT','ETC/USDT','FIL/USDT','ARB/USDT','OP/USDT','INJ/USDT','TIA/USDT','SEI/USDT','ATOM/USDT','AAVE/USDT','MKR/USDT','PEPE/USDT','SHIB/USDT','WIF/USDT','FET/USDT','RENDER/USDT','JUP/USDT','POL/USDT','XLM/USDT','HBAR/USDT','VET/USDT','ALGO/USDT');
update public.assets set active=false
where code in ('BNB','XRP','DOGE','ADA','AVAX','LINK','DOT','LTC','BCH','TRX','SUI','NEAR','APT','UNI','ICP','ETC','FIL','ARB','OP','INJ','TIA','SEI','ATOM','AAVE','MKR','PEPE','SHIB','WIF','FET','RENDER','JUP','POL','XLM','HBAR','VET','ALGO');

create or replace function public.paper_place_order(p_symbol text,p_side text,p_order_type text,p_quantity numeric,p_limit_price numeric,p_execution_price numeric,p_client_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_uid uuid:=auth.uid(); v_market private.paper_markets%rowtype; v_existing private.paper_orders%rowtype; v_order private.paper_orders%rowtype;
 v_price numeric(38,18); v_cost numeric(38,18);
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_side not in ('buy','sell') or p_order_type not in ('limit','market') or p_quantity is null or p_quantity<=0 or p_client_order_id is null then raise exception 'Invalid simulated order parameters'; end if;
 if p_order_type='limit' and (p_limit_price is null or p_limit_price<=0) then raise exception 'A positive limit price is required'; end if;
 if p_order_type='market' and (p_execution_price is null or p_execution_price<=0) then raise exception 'A current market quote is required'; end if;
 perform public.paper_account_snapshot();
 perform pg_advisory_xact_lock(hashtextextended('paper:'||v_uid::text,0));
 select * into v_existing from private.paper_orders where user_id=v_uid and client_order_id=p_client_order_id;
 if found then return to_jsonb(v_existing); end if;
 select * into v_market from private.paper_markets where symbol=p_symbol and active;
 if not found then raise exception 'Unsupported simulated spot market'; end if;
 v_price:=case when p_order_type='limit' then p_limit_price else p_execution_price end;
 v_cost:=p_quantity*v_price;
 if p_side='buy' then
  insert into private.paper_wallet_balances(user_id,wallet,asset,available) values(v_uid,'spot',v_market.quote_asset,0) on conflict(user_id,wallet,asset) do nothing;
  update private.paper_wallet_balances set available=available-v_cost,updated_at=now() where user_id=v_uid and wallet='spot' and asset=v_market.quote_asset and available>=v_cost;
  if not found then raise exception 'Insufficient simulated quote balance'; end if;
  insert into private.paper_wallet_balances(user_id,wallet,asset,available) values(v_uid,'spot',v_market.base_asset,0) on conflict(user_id,wallet,asset) do nothing;
  update private.paper_wallet_balances set available=available+p_quantity,updated_at=now() where user_id=v_uid and wallet='spot' and asset=v_market.base_asset;
 else
  insert into private.paper_wallet_balances(user_id,wallet,asset,available) values(v_uid,'spot',v_market.base_asset,0) on conflict(user_id,wallet,asset) do nothing;
  update private.paper_wallet_balances set available=available-p_quantity,updated_at=now() where user_id=v_uid and wallet='spot' and asset=v_market.base_asset and available>=p_quantity;
  if not found then raise exception 'Insufficient simulated base-asset balance'; end if;
  insert into private.paper_wallet_balances(user_id,wallet,asset,available) values(v_uid,'spot',v_market.quote_asset,0) on conflict(user_id,wallet,asset) do nothing;
  update private.paper_wallet_balances set available=available+v_cost,updated_at=now() where user_id=v_uid and wallet='spot' and asset=v_market.quote_asset;
 end if;
 insert into private.paper_orders(user_id,client_order_id,symbol,side,order_type,quantity,filled_quantity,limit_price,execution_price,status)
 values(v_uid,p_client_order_id,p_symbol,p_side,p_order_type,p_quantity,p_quantity,p_limit_price,v_price,'filled') returning * into v_order;
 insert into private.paper_trades(user_id,order_id,symbol,side,price,quantity,quote_amount) values(v_uid,v_order.id,p_symbol,p_side,v_price,p_quantity,v_cost);
 if p_side='buy' then
  insert into private.paper_ledger_entries(user_id,wallet,asset,available_delta,reference_type,reference_id) values
  (v_uid,'spot',v_market.quote_asset,-v_cost,'paper_trade_buy',v_order.id),(v_uid,'spot',v_market.base_asset,p_quantity,'paper_trade_buy',v_order.id);
 else
  insert into private.paper_ledger_entries(user_id,wallet,asset,available_delta,reference_type,reference_id) values
  (v_uid,'spot',v_market.base_asset,-p_quantity,'paper_trade_sell',v_order.id),(v_uid,'spot',v_market.quote_asset,v_cost,'paper_trade_sell',v_order.id);
 end if;
 return to_jsonb(v_order);
end;
$$;
