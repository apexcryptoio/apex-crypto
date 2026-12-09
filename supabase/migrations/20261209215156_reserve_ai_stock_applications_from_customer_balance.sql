
create or replace function private.submit_ai_stock_application(
 p_symbol text,p_strategy text,p_amount numeric,p_reference_price numeric,p_client_request_id uuid
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_existing private.paper_stock_applications%rowtype; v_row private.paper_stock_applications%rowtype;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_symbol not in ('NVDA','AAPL','MSFT','TSLA') or p_strategy not in ('steady_blue_chip','ai_technology_leaders')
   or p_amount not in (100,500,1000,5000) or p_reference_price is null or p_reference_price<=0 or p_client_request_id is null then
   raise exception 'Invalid AI stock application';
 end if;
 if exists(select 1 from public.user_account_controls where user_id=v_uid and is_frozen) then
   raise exception 'Account is frozen; trading is restricted';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('user:'||v_uid::text,0));
 select * into v_existing from private.paper_stock_applications where user_id=v_uid and client_request_id=p_client_request_id;
 if found then return to_jsonb(v_existing); end if;
 perform public.ensure_balance(v_uid,'USDT');
 update public.balances set available=available-p_amount,locked=locked+p_amount,updated_at=now()
 where user_id=v_uid and asset='USDT' and available>=p_amount;
 if not found then raise exception 'Insufficient available internal USDT balance'; end if;
 insert into private.paper_stock_applications(user_id,client_request_id,symbol,strategy,amount_usdt,reference_price,share_quantity)
 values(v_uid,p_client_request_id,p_symbol,p_strategy,p_amount,p_reference_price,p_amount/p_reference_price)
 returning * into v_row;
 insert into public.ledger_entries(user_id,asset,available_delta,locked_delta,reference_type,reference_id)
 values(v_uid,'USDT',-p_amount,p_amount,'ai_stock_application_reserve',v_row.id);
 return to_jsonb(v_row);
end;
$$;
create or replace function private.admin_review_ai_stock_application(p_id uuid,p_action text,p_note text default '')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_row private.paper_stock_applications%rowtype;
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(select 1 from public.profiles where id=v_admin and role='admin') then raise exception 'Administrator role and MFA required'; end if;
 if p_action not in ('approve','reject') then raise exception 'Invalid review action'; end if;
 perform pg_advisory_xact_lock(hashtextextended('paper-stock:'||p_id::text,0));
 select * into v_row from private.paper_stock_applications where id=p_id for update;
 if not found or v_row.status<>'pending' then raise exception 'Application is not pending'; end if;
 perform pg_advisory_xact_lock(hashtextextended('user:'||v_row.user_id::text,0));
 if p_action='reject' then
  update public.balances set available=available+v_row.amount_usdt,locked=locked-v_row.amount_usdt,updated_at=now() where user_id=v_row.user_id and asset='USDT' and locked>=v_row.amount_usdt;
  if not found then raise exception 'Reserved balance invariant violated'; end if;
  insert into public.ledger_entries(user_id,asset,available_delta,locked_delta,reference_type,reference_id) values(v_row.user_id,'USDT',v_row.amount_usdt,-v_row.amount_usdt,'ai_stock_application_reject',v_row.id);
  update private.paper_stock_applications set status='rejected',review_note=left(coalesce(p_note,''),500),reviewed_by=v_admin,reviewed_at=now() where id=p_id returning * into v_row;
 else
  update public.balances set locked=locked-v_row.amount_usdt,updated_at=now() where user_id=v_row.user_id and asset='USDT' and locked>=v_row.amount_usdt;
  if not found then raise exception 'Reserved balance invariant violated'; end if;
  insert into private.paper_stock_positions(user_id,symbol,quantity,average_reference_price) values(v_row.user_id,v_row.symbol,v_row.share_quantity,v_row.reference_price)
   on conflict(user_id,symbol) do update set average_reference_price=((private.paper_stock_positions.quantity*private.paper_stock_positions.average_reference_price)+(excluded.quantity*excluded.average_reference_price))/(private.paper_stock_positions.quantity+excluded.quantity),quantity=private.paper_stock_positions.quantity+excluded.quantity,updated_at=now();
  insert into public.ledger_entries(user_id,asset,available_delta,locked_delta,reference_type,reference_id) values(v_row.user_id,'USDT',0,-v_row.amount_usdt,'ai_stock_application_approve',v_row.id);
  update private.paper_stock_applications set status='approved',review_note=left(coalesce(p_note,''),500),reviewed_by=v_admin,reviewed_at=now() where id=p_id returning * into v_row;
 end if;
 insert into public.admin_audit_log(actor_id,target_user_id,action,details) values(v_admin,v_row.user_id,'ai_stock_application_'||p_action,jsonb_build_object('application_id',v_row.id,'symbol',v_row.symbol,'amount_usdt',v_row.amount_usdt,'reference_price',v_row.reference_price,'share_quantity',v_row.share_quantity,'note',left(coalesce(p_note,''),500)));
 return to_jsonb(v_row);
end;
$$;
