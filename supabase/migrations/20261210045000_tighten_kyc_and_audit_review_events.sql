
alter table public.kyc_submissions drop constraint if exists kyc_submissions_document_last4_check;
alter table public.kyc_submissions add constraint kyc_document_last4_exactly_four check(document_last4 ~ '^[A-Za-z0-9]{4}$');
alter table public.kyc_submissions drop constraint if exists kyc_valid_birth_date;
alter table public.kyc_submissions add constraint kyc_valid_birth_date check(date_of_birth<=current_date and date_of_birth>=date '1900-01-01');
revoke insert on public.kyc_submissions from authenticated;
drop policy if exists kyc_insert_own_pending on public.kyc_submissions;

create or replace function private.admin_adjust_balance(p_user_id uuid,p_asset text,p_delta numeric,p_reason text default '')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_balance public.balances%rowtype; v_asset text:=upper(trim(p_asset));
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(select 1 from public.profiles where id=v_admin and role='admin') then raise exception 'Administrator role and MFA required'; end if;
 if p_user_id is null or p_delta is null or p_delta=0 or abs(p_delta)>1000000000 or char_length(coalesce(p_reason,'')) not between 5 and 500 then raise exception 'Invalid adjustment parameters'; end if;
 if not exists(select 1 from public.assets where code=v_asset and active) then raise exception 'Asset is not enabled for account balance adjustment'; end if;
 perform public.ensure_balance(p_user_id,v_asset);
 update public.balances set available=available+p_delta,updated_at=now() where user_id=p_user_id and asset=v_asset and available+p_delta>=0 returning * into v_balance;
 if not found then raise exception 'Adjustment would make available balance negative'; end if;
 insert into public.ledger_entries(user_id,asset,available_delta,reference_type,reference_id) values(p_user_id,v_asset,p_delta,'admin_balance_adjustment',gen_random_uuid());
 insert into public.admin_audit_log(actor_id,target_user_id,action,details) values(v_admin,p_user_id,'balance_adjustment',jsonb_build_object('asset',v_asset,'delta',p_delta,'reason',left(p_reason,500)));
 return to_jsonb(v_balance);
end;
$$;

create or replace function private.audit_admin_review_event()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_new jsonb:=to_jsonb(new); v_old jsonb:=to_jsonb(old); v_actor text; v_target text; v_id text; v_status text; v_review text;
begin
 v_actor:=v_new->>'reviewed_by';
 v_target:=v_new->>'user_id';
 v_id:=v_new->>'id';
 v_status:=v_new->>'status';
 v_review:=v_new->>'review_status';
 if coalesce(v_actor,'')<>'' and (
   v_actor is distinct from v_old->>'reviewed_by'
   or v_status is distinct from v_old->>'status'
   or v_review is distinct from v_old->>'review_status'
 ) then
   insert into public.admin_audit_log(actor_id,target_user_id,action,details)
   values(v_actor::uuid,nullif(v_target,'')::uuid,'review_'||tg_table_name||'_'||coalesce(v_review,v_status,'updated'),
     jsonb_build_object('entity_id',v_id,'status',v_status,'review_status',v_review));
 end if;
 return new;
end;
$$;
drop trigger if exists audit_deposit_admin_review on public.deposits;
create trigger audit_deposit_admin_review after update on public.deposits for each row execute function private.audit_admin_review_event();
drop trigger if exists audit_withdrawal_admin_review on public.withdrawals;
create trigger audit_withdrawal_admin_review after update on public.withdrawals for each row execute function private.audit_admin_review_event();
drop trigger if exists audit_live_order_admin_review on public.orders;
create trigger audit_live_order_admin_review after update on public.orders for each row execute function private.audit_admin_review_event();
drop trigger if exists audit_paper_order_admin_review on private.paper_orders;
create trigger audit_paper_order_admin_review after update on private.paper_orders for each row execute function private.audit_admin_review_event();
