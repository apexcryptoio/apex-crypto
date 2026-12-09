
create or replace function private.admin_set_user_control(p_user_id uuid,p_is_frozen boolean,p_message text default '')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_result public.user_account_controls%rowtype;
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2'
   or not exists(select 1 from public.profiles where id=v_admin and role='admin') then
   raise exception 'Administrator role and MFA required';
 end if;
 if p_user_id is null or p_user_id=v_admin then raise exception 'Invalid target user'; end if;
 -- Serialize the freeze toggle with both live-ledger and paper-ledger writes.
 perform pg_advisory_xact_lock(hashtextextended('user:'||p_user_id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('paper:'||p_user_id::text,0));
 insert into public.user_account_controls(user_id,is_frozen,freeze_message,updated_by)
 values(p_user_id,p_is_frozen,left(coalesce(p_message,''),500),v_admin)
 on conflict(user_id) do update set is_frozen=excluded.is_frozen,freeze_message=excluded.freeze_message,updated_by=v_admin,updated_at=now()
 returning * into v_result;
 insert into public.admin_audit_log(actor_id,target_user_id,action,details)
 values(v_admin,p_user_id,case when p_is_frozen then 'account_frozen' else 'account_unfrozen' end,jsonb_build_object('message',v_result.freeze_message));
 return to_jsonb(v_result);
end;
$$;
