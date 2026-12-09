
create or replace function public.admin_list_ai_stock_applications()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_rows jsonb;
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(select 1 from public.profiles where id=v_admin and role='admin') then raise exception 'Administrator role and MFA required'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'user_id',a.user_id,'email',p.email,'public_uid',p.public_uid,'symbol',a.symbol,'strategy',a.strategy,'amount_usdt',a.amount_usdt,'reference_price',a.reference_price,'share_quantity',a.share_quantity,'status',a.status,'review_note',a.review_note,'created_at',a.created_at,'reviewed_at',a.reviewed_at) order by a.created_at desc),'[]'::jsonb) into v_rows
 from private.paper_stock_applications a join public.profiles p on p.id=a.user_id;
 return v_rows;
end;
$$;
create or replace function public.admin_user_details(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_profile jsonb; v_balances jsonb; v_paper jsonb; v_stocks jsonb; v_control jsonb;
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(select 1 from public.profiles where id=v_admin and role='admin') then raise exception 'Administrator role and MFA required'; end if;
 select to_jsonb(p) into v_profile from public.profiles p where p.id=p_user_id;
 if v_profile is null then raise exception 'User not found'; end if;
 select coalesce(jsonb_agg(to_jsonb(b) order by b.asset),'[]'::jsonb) into v_balances from public.balances b where b.user_id=p_user_id;
 select coalesce(jsonb_agg(to_jsonb(b) order by b.wallet,b.asset),'[]'::jsonb) into v_paper from private.paper_wallet_balances b where b.user_id=p_user_id;
 select coalesce(jsonb_agg(to_jsonb(s) order by s.symbol),'[]'::jsonb) into v_stocks from private.paper_stock_positions s where s.user_id=p_user_id;
 select to_jsonb(c) into v_control from public.user_account_controls c where c.user_id=p_user_id;
 return jsonb_build_object('profile',v_profile,'balances',v_balances,'paperBalances',v_paper,'stockPositions',v_stocks,'control',coalesce(v_control,'{}'::jsonb));
end;
$$;
create or replace function private.admin_adjust_stock_position(p_user_id uuid,p_symbol text,p_delta numeric,p_reason text default '')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_row private.paper_stock_positions%rowtype;
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(select 1 from public.profiles where id=v_admin and role='admin') then raise exception 'Administrator role and MFA required'; end if;
 if p_symbol not in ('NVDA','AAPL','MSFT','TSLA') or p_user_id is null or p_delta is null or p_delta=0 or abs(p_delta)>1000000 or char_length(coalesce(p_reason,'')) not between 5 and 500 then raise exception 'Invalid stock adjustment'; end if;
 insert into private.paper_stock_positions(user_id,symbol,quantity,average_reference_price) values(p_user_id,p_symbol,0,0) on conflict(user_id,symbol) do nothing;
 update private.paper_stock_positions set quantity=quantity+p_delta,updated_at=now() where user_id=p_user_id and symbol=p_symbol and quantity+p_delta>=0 returning * into v_row;
 if not found then raise exception 'Adjustment would make stock quantity negative'; end if;
 insert into public.admin_audit_log(actor_id,target_user_id,action,details) values(v_admin,p_user_id,'stock_position_adjustment',jsonb_build_object('symbol',p_symbol,'quantity_delta',p_delta,'reason',left(p_reason,500)));
 return to_jsonb(v_row);
end;
$$;
create or replace function public.admin_adjust_stock_position(p_user_id uuid,p_symbol text,p_delta numeric,p_reason text default '')
returns jsonb language sql security definer set search_path='' as $$ select private.admin_adjust_stock_position($1,$2,$3,$4); $$;
revoke all on function public.admin_list_ai_stock_applications() from public,anon;
revoke all on function public.admin_user_details(uuid) from public,anon;
revoke all on function public.admin_adjust_stock_position(uuid,text,numeric,text) from public,anon;
grant execute on function public.admin_list_ai_stock_applications() to authenticated;
grant execute on function public.admin_user_details(uuid) to authenticated;
grant execute on function public.admin_adjust_stock_position(uuid,text,numeric,text) to authenticated;
