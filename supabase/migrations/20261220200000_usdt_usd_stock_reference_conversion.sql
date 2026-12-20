alter table private.paper_stock_applications
  add column if not exists usdt_usd_rate numeric(38,18);

drop function if exists public.submit_ai_stock_application(text,text,numeric,numeric,uuid);
drop function if exists private.submit_ai_stock_application(text,text,numeric,numeric,uuid);

create or replace function private.submit_ai_stock_application(
 p_symbol text,p_strategy text,p_amount numeric,p_reference_price numeric,p_usdt_usd_rate numeric,p_client_request_id uuid
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_existing private.paper_stock_applications%rowtype; v_row private.paper_stock_applications%rowtype;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_symbol not in ('NVDA','AAPL','MSFT','TSLA') or p_strategy not in ('steady_blue_chip','ai_technology_leaders')
   or p_amount not in (100,500,1000,5000) or p_reference_price is null or p_reference_price<=0
   or p_usdt_usd_rate is null or p_usdt_usd_rate<0.90 or p_usdt_usd_rate>1.10 or p_client_request_id is null then
   raise exception 'Invalid stock application or USDT/USD conversion rate'; end if;
 if exists(select 1 from public.user_account_controls where user_id=v_uid and is_frozen) then
   raise exception 'Account is frozen; trading is restricted'; end if;
 perform pg_advisory_xact_lock(hashtextextended('user:'||v_uid::text,0));
 select * into v_existing from private.paper_stock_applications where user_id=v_uid and client_request_id=p_client_request_id;
 if found then return to_jsonb(v_existing); end if;
 perform public.ensure_balance(v_uid,'USDT');
 update public.balances set available=available-p_amount,locked=locked+p_amount,updated_at=now()
 where user_id=v_uid and asset='USDT' and available>=p_amount;
 if not found then raise exception 'Insufficient available internal USDT balance'; end if;
 insert into private.paper_stock_applications(user_id,client_request_id,symbol,strategy,amount_usdt,reference_price,share_quantity,usdt_usd_rate)
 values(v_uid,p_client_request_id,p_symbol,p_strategy,p_amount,p_reference_price,(p_amount*p_usdt_usd_rate)/p_reference_price,p_usdt_usd_rate)
 returning * into v_row;
 insert into public.ledger_entries(user_id,asset,available_delta,locked_delta,reference_type,reference_id)
 values(v_uid,'USDT',-p_amount,p_amount,'ai_stock_application_reserve',v_row.id);
 return to_jsonb(v_row);
end;
$$;

create or replace function public.submit_ai_stock_application(
 p_symbol text,p_strategy text,p_amount numeric,p_reference_price numeric,p_usdt_usd_rate numeric,p_client_request_id uuid
) returns jsonb language sql security definer set search_path=''
as $$ select private.submit_ai_stock_application($1,$2,$3,$4,$5,$6); $$;

create or replace function public.admin_list_ai_stock_applications()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_rows jsonb;
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(select 1 from public.profiles where id=v_admin and role='admin') then
   raise exception 'Administrator role and MFA required'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',a.id,'user_id',a.user_id,'email',p.email,'public_uid',p.public_uid,'symbol',a.symbol,
  'strategy',a.strategy,'amount_usdt',a.amount_usdt,'reference_price',a.reference_price,
  'share_quantity',a.share_quantity,'usdt_usd_rate',a.usdt_usd_rate,'status',a.status,
  'review_note',a.review_note,'created_at',a.created_at,'reviewed_at',a.reviewed_at
 ) order by a.created_at desc),'[]'::jsonb) into v_rows
 from private.paper_stock_applications a join public.profiles p on p.id=a.user_id;
 return v_rows;
end;
$$;

revoke all on function private.submit_ai_stock_application(text,text,numeric,numeric,numeric,uuid) from public,anon;
revoke all on function public.submit_ai_stock_application(text,text,numeric,numeric,numeric,uuid) from public,anon;
grant execute on function public.submit_ai_stock_application(text,text,numeric,numeric,numeric,uuid) to authenticated;
