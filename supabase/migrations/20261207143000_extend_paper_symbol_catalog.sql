insert into private.paper_assets(code) values ('TAO'),('GRT'),('ARKM'),('BONK'),('FLOKI') on conflict(code) do nothing;
insert into private.paper_markets(symbol,base_asset,quote_asset,active) values
('TAO/USDT','TAO','USDT',true),('GRT/USDT','GRT','USDT',true),('ARKM/USDT','ARKM','USDT',true),('BONK/USDT','BONK','USDT',true),('FLOKI/USDT','FLOKI','USDT',true)
on conflict(symbol) do update set active=excluded.active;
