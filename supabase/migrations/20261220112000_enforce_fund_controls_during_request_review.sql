create or replace function private.enforce_user_deposit_credit_permission()
returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
 if new.status='approved' and old.status is distinct from 'approved'
   and exists(select 1 from public.user_account_controls c where c.user_id=new.user_id and (c.is_frozen or not c.allow_fund_increase)) then
   raise exception 'Fund increases are disabled for this account';
 end if;
 return new;
end;
$function$;

drop trigger if exists enforce_user_deposit_credit_permission on public.deposits;
create trigger enforce_user_deposit_credit_permission
before update on public.deposits
for each row execute function private.enforce_user_deposit_credit_permission();

create or replace function private.enforce_user_withdrawal_permission()
returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
 if new.status is distinct from old.status and new.status in ('approved','paid')
   and exists(select 1 from public.user_account_controls c
     where c.user_id=new.user_id and (c.is_frozen or c.funds_frozen or c.withdrawals_disabled)) then
   raise exception 'Withdrawal approval is blocked by account fund controls';
 end if;
 return new;
end;
$function$;

drop trigger if exists enforce_user_withdrawal_permission on public.withdrawals;
create trigger enforce_user_withdrawal_permission
before update on public.withdrawals
for each row execute function private.enforce_user_withdrawal_permission();