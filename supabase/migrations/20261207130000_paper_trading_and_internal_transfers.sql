-- Isolated paper-trading ledger. Never changes customer cash balances.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

insert into public.assets(code) values
('BTC'),('ETH'),('SOL'),('TON'),('BNB'),('XRP'),('DOGE'),('ADA'),('AVAX'),('LINK'),('DOT'),('LTC'),('BCH'),('TRX'),('SUI'),('NEAR'),('APT'),('UNI'),('ICP'),('ETC'),('FIL'),('ARB'),('OP'),('INJ'),('TIA'),('SEI'),('ATOM'),('AAVE'),('MKR'),('PEPE'),('SHIB'),('WIF'),('FET'),('RENDER'),('JUP'),('POL'),('XLM'),('HBAR'),('VET'),('ALGO')
on conflict (code) do nothing;
insert into public.markets(symbol,base_asset,quote_asset)
select code || '/USDT',code,'USDT' from public.assets
where code in ('BTC','ETH','SOL','TON','BNB','XRP','DOGE','ADA','AVAX','LINK','DOT','LTC','BCH','TRX','SUI','NEAR','APT','UNI','ICP','ETC','FIL','ARB','OP','INJ','TIA','SEI','ATOM','AAVE','MKR','PEPE','SHIB','WIF','FET','RENDER','JUP','POL','XLM','HBAR','VET','ALGO')
on conflict(symbol) do nothing;

create table if not exists private.paper_accounts (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 initial_credit numeric(38,18) not null default 0 check(initial_credit>=0),
 created_at timestamptz not null default now()
);
create table if not exists private.paper_wallet_balances (
 user_id uuid not null references public.profiles(id) on delete cascade,
 wallet text not null check(wallet in ('spot','perpetual','earn')),
 asset text not null references public.assets(code),
 available numeric(38,18) not null default 0 check(available>=0),
 updated_at timestamptz not null default now(),
 primary key(user_id,wallet,asset)
);
create table if not exists private.paper_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 client_order_id uuid not null,
 symbol text not null references public.markets(symbol),
 side text not null check(side in ('buy','sell')),
 order_type text not null check(order_type in ('limit','market')),
 quantity numeric(38,18) not null check(quantity>0),
 filled_quantity numeric(38,18) not null check(filled_quantity=quantity),
 limit_price numeric(38,18),
 execution_price numeric(38,18) not null check(execution_price>0),
 status text not null default 'filled' check(status='filled'),
 created_at timestamptz not null default now(),
 unique(user_id,client_order_id)
);
create table if not exists private.paper_trades (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 order_id uuid not null references private.paper_orders(id) on delete cascade,
 symbol text not null references public.markets(symbol),
 side text not null check(side in ('buy','sell')),
 price numeric(38,18) not null check(price>0),
 quantity numeric(38,18) not null check(quantity>0),
 quote_amount numeric(38,18) not null check(quote_amount>0),
 created_at timestamptz not null default now()
);
create table if not exists private.paper_transfers (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 asset text not null references public.assets(code),
 from_wallet text not null check(from_wallet in ('spot','perpetual','earn')),
 to_wallet text not null check(to_wallet in ('spot','perpetual','earn')),
 amount numeric(38,18) not null check(amount>0),
 fee numeric(38,18) not null default 0 check(fee=0),
 created_at timestamptz not null default now(),
 check(from_wallet<>to_wallet)
);
create table if not exists private.paper_ledger_entries (
 id bigint generated always as identity primary key,
 user_id uuid not null references public.profiles(id) on delete cascade,
 wallet text not null check(wallet in ('spot','perpetual','earn')),
 asset text not null references public.assets(code),
 available_delta numeric(38,18) not null,
 reference_type text not null,
 reference_id uuid not null,
 created_at timestamptz not null default now(),
 check(available_delta<>0)
);
create index if not exists paper_orders_user_created_idx on private.paper_orders(user_id,created_at desc);
create index if not exists paper_trades_user_created_idx on private.paper_trades(user_id,created_at desc);
create index if not exists paper_ledger_user_created_idx on private.paper_ledger_entries(user_id,created_at desc);
alter table private.paper_accounts enable row level security;
alter table private.paper_wallet_balances enable row level security;
alter table private.paper_orders enable row level security;
alter table private.paper_trades enable row level security;
alter table private.paper_transfers enable row level security;
alter table private.paper_ledger_entries enable row level security;
revoke all on all tables in schema private from public,anon,authenticated;

create or replace function public.paper_account_snapshot()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_credit numeric(38,18);
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 select case when p.role='admin' then 5500::numeric else 0::numeric end into v_credit from public.profiles p where p.id=v_uid;
 if not found then raise exception 'Account profile not found'; end if;
 insert into private.paper_accounts(user_id,initial_credit) values(v_uid,coalesce(v_credit,0)) on conflict(user_id) do nothing;
 insert into private.paper_wallet_balances(user_id,wallet,asset,available)
 select v_uid,'spot','USDT',pa.initial_credit from private.paper_accounts pa where pa.user_id=v_uid
 on conflict(user_id,wallet,asset) do nothing;
 return jsonb_build_object(
  'mode','paper','withdrawable',false,
  'balances',coalesce((select jsonb_agg(jsonb_build_object('wallet',b.wallet,'asset',b.asset,'available',b.available,'updated_at',b.updated_at) order by b.wallet,b.asset) from private.paper_wallet_balances b where b.user_id=v_uid),'[]'::jsonb),
  'orders',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,symbol,side,order_type,quantity,filled_quantity,limit_price,execution_price,status,created_at from private.paper_orders where user_id=v_uid order by created_at desc limit 100) x),'[]'::jsonb),
  'trades',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,order_id,symbol,side,price,quantity,quote_amount,created_at from private.paper_trades where user_id=v_uid order by created_at desc limit 100) x),'[]'::jsonb)
 );
end;
$$;

create or replace function public.paper_place_order(p_symbol text,p_side text,p_order_type text,p_quantity numeric,p_limit_price numeric,p_execution_price numeric,p_client_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_uid uuid:=auth.uid(); v_market public.markets%rowtype; v_existing private.paper_orders%rowtype; v_order private.paper_orders%rowtype;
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
 select * into v_market from public.markets where symbol=p_symbol and active and quote_asset in ('USDT','USDC');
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

create or replace function public.paper_transfer(p_asset text,p_from_wallet text,p_to_wallet text,p_amount numeric)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_transfer private.paper_transfers%rowtype;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_from_wallet not in ('spot','perpetual','earn') or p_to_wallet not in ('spot','perpetual','earn') or p_from_wallet=p_to_wallet or p_amount is null or p_amount<=0 then raise exception 'Invalid transfer parameters'; end if;
 perform public.paper_account_snapshot();
 perform pg_advisory_xact_lock(hashtextextended('paper:'||v_uid::text,0));
 insert into private.paper_wallet_balances(user_id,wallet,asset,available) values(v_uid,p_from_wallet,p_asset,0) on conflict(user_id,wallet,asset) do nothing;
 update private.paper_wallet_balances set available=available-p_amount,updated_at=now() where user_id=v_uid and wallet=p_from_wallet and asset=p_asset and available>=p_amount;
 if not found then raise exception 'Insufficient simulated balance in source account'; end if;
 insert into private.paper_wallet_balances(user_id,wallet,asset,available) values(v_uid,p_to_wallet,p_asset,0) on conflict(user_id,wallet,asset) do nothing;
 update private.paper_wallet_balances set available=available+p_amount,updated_at=now() where user_id=v_uid and wallet=p_to_wallet and asset=p_asset;
 insert into private.paper_transfers(user_id,asset,from_wallet,to_wallet,amount,fee) values(v_uid,p_asset,p_from_wallet,p_to_wallet,p_amount,0) returning * into v_transfer;
 insert into private.paper_ledger_entries(user_id,wallet,asset,available_delta,reference_type,reference_id) values
 (v_uid,p_from_wallet,p_asset,-p_amount,'paper_transfer_out',v_transfer.id),(v_uid,p_to_wallet,p_asset,p_amount,'paper_transfer_in',v_transfer.id);
 return to_jsonb(v_transfer);
end;
$$;
revoke all on function public.paper_account_snapshot() from public,anon;
revoke all on function public.paper_place_order(text,text,text,numeric,numeric,numeric,uuid) from public,anon;
revoke all on function public.paper_transfer(text,text,text,numeric) from public,anon;
grant execute on function public.paper_account_snapshot() to authenticated;
grant execute on function public.paper_place_order(text,text,text,numeric,numeric,numeric,uuid) to authenticated;
grant execute on function public.paper_transfer(text,text,text,numeric) to authenticated;
