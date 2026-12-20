alter table public.user_account_controls
  add column if not exists allow_fund_increase boolean not null default true,
  add column if not exists allow_fund_recovery boolean not null default true,
  add column if not exists funds_frozen boolean not null default false,
  add column if not exists withdrawals_disabled boolean not null default false;

create or replace function private.admin_set_user_fund_control(
  p_user_id uuid, p_control text, p_enabled boolean, p_reason text default ''
) returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare v_admin uuid:=auth.uid(); v_result public.user_account_controls%rowtype; v_action text;
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2'
   or not exists(select 1 from public.profiles where id=v_admin and role='admin') then raise exception 'Administrator role and MFA required'; end if;
 if p_user_id is null or p_user_id=v_admin or p_control not in ('allow_fund_increase','allow_fund_recovery','funds_frozen','withdrawals_disabled')
   or p_enabled is null or char_length(trim(coalesce(p_reason,''))) not between 5 and 500 then raise exception 'Invalid fund control request'; end if;
 perform pg_advisory_xact_lock(hashtextextended('user:'||p_user_id::text,0));
 insert into public.user_account_controls(user_id) values(p_user_id) on conflict(user_id) do nothing;
 update public.user_account_controls
 set allow_fund_increase=case when p_control='allow_fund_increase' then p_enabled else allow_fund_increase end,
     allow_fund_recovery=case when p_control='allow_fund_recovery' then p_enabled else allow_fund_recovery end,
     funds_frozen=case when p_control='funds_frozen' then p_enabled else funds_frozen end,
     withdrawals_disabled=case when p_control='withdrawals_disabled' then p_enabled else withdrawals_disabled end,
     updated_by=v_admin,updated_at=now()
 where user_id=p_user_id returning * into v_result;
 v_action:=case p_control when 'allow_fund_increase' then 'user_fund_increase_permission' when 'allow_fund_recovery' then 'user_fund_recovery_permission' when 'funds_frozen' then 'user_funds_frozen' else 'user_withdrawals_disabled' end;
 insert into public.admin_audit_log(actor_id,target_user_id,action,details)
 values(v_admin,p_user_id,v_action,jsonb_build_object('control',p_control,'enabled',p_enabled,'reason',left(trim(p_reason),500)));
 return to_jsonb(v_result);
end;
$function$;

create or replace function public.admin_set_user_fund_control(p_user_id uuid,p_control text,p_enabled boolean,p_reason text default '')
returns jsonb language sql set search_path to ''
as $function$ select private.admin_set_user_fund_control($1,$2,$3,$4); $function$;

revoke all on function private.admin_set_user_fund_control(uuid,text,boolean,text) from public,anon;
grant execute on function private.admin_set_user_fund_control(uuid,text,boolean,text) to authenticated;
revoke all on function public.admin_set_user_fund_control(uuid,text,boolean,text) from public,anon;
grant execute on function public.admin_set_user_fund_control(uuid,text,boolean,text) to authenticated;

create or replace function private.reject_frozen_account_writes()
returns trigger language plpgsql security definer set search_path to ''
as $function$
declare v_control public.user_account_controls%rowtype;
begin
 select * into v_control from public.user_account_controls where user_id=new.user_id;
 if coalesce(v_control.is_frozen,false) then raise exception 'Account is frozen; this operation is restricted'; end if;
 if coalesce(v_control.funds_frozen,false) then raise exception 'Funds are frozen; this operation is restricted'; end if;
 if coalesce(v_control.withdrawals_disabled,false) then raise exception 'Withdrawals are disabled for this account'; end if;
 return new;
end;
$function$;

create or replace function private.reject_frozen_fund_debits()
returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
 if new.available_delta<0 and new.reference_type<>'admin_balance_adjustment'
   and exists(select 1 from public.user_account_controls c where c.user_id=new.user_id and (c.is_frozen or c.funds_frozen)) then
   raise exception 'Funds are frozen; this operation is restricted';
 end if;
 return new;
end;
$function$;
drop trigger if exists reject_frozen_fund_debits on public.ledger_entries;
create trigger reject_frozen_fund_debits before insert on public.ledger_entries
for each row execute function private.reject_frozen_fund_debits();

create or replace function private.admin_adjust_balance(p_user_id uuid,p_asset text,p_delta numeric,p_reason text default '')
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare v_admin uuid:=auth.uid(); v_balance public.balances%rowtype; v_asset text:=upper(trim(p_asset)); v_control public.user_account_controls%rowtype;
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2'
   or not exists(select 1 from public.profiles where id=v_admin and role='admin') then raise exception 'Administrator role and MFA required'; end if;
 if p_user_id is null or p_delta is null or p_delta=0 or abs(p_delta)>1000000000
   or char_length(coalesce(p_reason,'')) not between 5 and 500 then raise exception 'Invalid adjustment parameters'; end if;
 if not exists(select 1 from public.assets where code=v_asset and active) then raise exception 'Asset is not enabled for account balance adjustment'; end if;
 perform pg_advisory_xact_lock(hashtextextended('user:'||p_user_id::text,0));
 select * into v_control from public.user_account_controls where user_id=p_user_id;
 if p_delta>0 and not coalesce(v_control.allow_fund_increase,true) then raise exception 'Fund increases are disabled for this user'; end if;
 if p_delta<0 and not coalesce(v_control.allow_fund_recovery,true) then raise exception 'Fund recovery is disabled for this user'; end if;
 perform public.ensure_balance(p_user_id,v_asset);
 update public.balances set available=available+p_delta,updated_at=now() where user_id=p_user_id and asset=v_asset and available+p_delta>=0 returning * into v_balance;
 if not found then raise exception 'Adjustment would make available balance negative'; end if;
 insert into public.ledger_entries(user_id,asset,available_delta,reference_type,reference_id) values(p_user_id,v_asset,p_delta,'admin_balance_adjustment',gen_random_uuid());
 insert into public.admin_audit_log(actor_id,target_user_id,action,details) values(v_admin,p_user_id,'balance_adjustment',jsonb_build_object('asset',v_asset,'delta',p_delta,'reason',left(p_reason,500)));
 return to_jsonb(v_balance);
end;
$function$;
