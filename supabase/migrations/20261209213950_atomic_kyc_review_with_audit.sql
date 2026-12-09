
create or replace function public.admin_review_kyc_submission(p_id uuid,p_status text,p_note text default '')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_row public.kyc_submissions%rowtype;
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(select 1 from public.profiles where id=v_admin and role='admin') then raise exception 'Administrator role and MFA required'; end if;
 if p_status not in ('approved','rejected') then raise exception 'Invalid KYC status'; end if;
 update public.kyc_submissions set status=p_status,review_note=left(coalesce(p_note,''),500),reviewed_by=v_admin,reviewed_at=now(),updated_at=now()
 where id=p_id and status='pending' returning * into v_row;
 if not found then raise exception 'KYC submission is missing or no longer pending'; end if;
 insert into public.admin_audit_log(actor_id,target_user_id,action,details)
 values(v_admin,v_row.user_id,'kyc_'||p_status,jsonb_build_object('submission_id',v_row.id,'note',left(coalesce(p_note,''),500)));
 return jsonb_build_object('id',v_row.id,'status',v_row.status,'review_note',v_row.review_note,'reviewed_at',v_row.reviewed_at);
end;
$$;
revoke all on function public.admin_review_kyc_submission(uuid,text,text) from public,anon;
grant execute on function public.admin_review_kyc_submission(uuid,text,text) to authenticated;
