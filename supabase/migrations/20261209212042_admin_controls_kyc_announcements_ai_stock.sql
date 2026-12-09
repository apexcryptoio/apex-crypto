
create table if not exists public.user_account_controls (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  is_frozen boolean not null default false,
  freeze_message text not null default '',
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now(),
  constraint user_account_controls_message_length check (char_length(freeze_message) <= 500)
);
alter table public.user_account_controls enable row level security;
revoke all on public.user_account_controls from anon, authenticated;
grant all on public.user_account_controls to service_role;

create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid not null references public.profiles(id),
  target_user_id uuid references public.profiles(id),
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from anon, authenticated;
grant select, insert on public.admin_audit_log to service_role;
grant usage, select on sequence public.admin_audit_log_id_seq to service_role;
create or replace function private.prevent_admin_audit_mutation()
returns trigger language plpgsql security definer set search_path = ''
as $$ begin raise exception 'Administrator audit records are append-only'; end; $$;
drop trigger if exists admin_audit_no_mutation on public.admin_audit_log;
create trigger admin_audit_no_mutation before update or delete on public.admin_audit_log
for each row execute function private.prevent_admin_audit_mutation();

create table if not exists public.kyc_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  legal_name text not null,
  date_of_birth date not null,
  country_code text not null,
  document_type text not null check (document_type in ('passport','national_id','drivers_license')),
  document_last4 text not null check (document_last4 ~ '^[A-Za-z0-9]{2,8}$'),
  front_object_path text not null,
  back_object_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint kyc_front_path_owned check (split_part(front_object_path,'/',1)=user_id::text),
  constraint kyc_back_path_owned check (back_object_path is null or split_part(back_object_path,'/',1)=user_id::text)
);
create index if not exists kyc_submissions_user_created_idx on public.kyc_submissions(user_id,created_at desc);
create index if not exists kyc_submissions_status_created_idx on public.kyc_submissions(status,created_at);
alter table public.kyc_submissions enable row level security;
revoke all on public.kyc_submissions from anon, authenticated;
grant select, insert on public.kyc_submissions to authenticated;
grant all on public.kyc_submissions to service_role;
drop policy if exists kyc_select_own on public.kyc_submissions;
create policy kyc_select_own on public.kyc_submissions for select to authenticated using (auth.uid()=user_id);
drop policy if exists kyc_insert_own_pending on public.kyc_submissions;
create policy kyc_insert_own_pending on public.kyc_submissions for insert to authenticated
with check (auth.uid()=user_id and status='pending' and reviewed_by is null and reviewed_at is null);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('kyc-private','kyc-private',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','image/webp','application/pdf'];
drop policy if exists kyc_objects_insert_own on storage.objects;
create policy kyc_objects_insert_own on storage.objects for insert to authenticated
with check (bucket_id='kyc-private' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists kyc_objects_select_own on storage.objects;
create policy kyc_objects_select_own on storage.objects for select to authenticated
using (bucket_id='kyc-private' and (storage.foldername(name))[1]=auth.uid()::text);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 180),
  body text not null check (char_length(body) between 1 and 12000),
  category text not null default 'platform' check (category in ('platform','markets','security')),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  published_at timestamptz,
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists announcements_public_idx on public.announcements(status,published_at desc);
alter table public.announcements enable row level security;
revoke all on public.announcements from anon, authenticated;
grant select on public.announcements to anon, authenticated;
grant all on public.announcements to service_role;
drop policy if exists announcements_public_read on public.announcements;
create policy announcements_public_read on public.announcements for select to anon,authenticated using(status='published' and published_at is not null and published_at<=now());

create table if not exists private.paper_stock_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  client_request_id uuid not null,
  symbol text not null check (symbol in ('NVDA','AAPL','MSFT','TSLA')),
  strategy text not null check (strategy in ('steady_blue_chip','ai_technology_leaders')),
  amount_usdt numeric(38,18) not null check (amount_usdt in (100,500,1000,5000)),
  reference_price numeric(38,18) not null check (reference_price>0),
  share_quantity numeric(38,18) not null check (share_quantity>0),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique(user_id,client_request_id)
);
create index if not exists paper_stock_applications_pending_idx on private.paper_stock_applications(status,created_at);
create table if not exists private.paper_stock_positions (
  user_id uuid not null references public.profiles(id),
  symbol text not null check (symbol in ('NVDA','AAPL','MSFT','TSLA')),
  quantity numeric(38,18) not null default 0 check (quantity>=0),
  average_reference_price numeric(38,18) not null default 0,
  updated_at timestamptz not null default now(),
  primary key(user_id,symbol)
);
alter table private.paper_stock_applications enable row level security;
alter table private.paper_stock_positions enable row level security;
revoke all on private.paper_stock_applications,private.paper_stock_positions from anon,authenticated;
grant all on private.paper_stock_applications,private.paper_stock_positions to service_role;

create or replace function private.submit_ai_stock_application(p_symbol text,p_strategy text,p_amount numeric,p_reference_price numeric,p_client_request_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_existing private.paper_stock_applications%rowtype; v_row private.paper_stock_applications%rowtype;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_symbol not in ('NVDA','AAPL','MSFT','TSLA') or p_strategy not in ('steady_blue_chip','ai_technology_leaders') or p_amount not in (100,500,1000,5000) or p_reference_price is null or p_reference_price<=0 or p_client_request_id is null then raise exception 'Invalid AI stock application'; end if;
 if exists(select 1 from public.user_account_controls where user_id=v_uid and is_frozen) then raise exception 'Account is frozen; trading is restricted'; end if;
 perform pg_advisory_xact_lock(hashtextextended('paper:'||v_uid::text,0));
 select * into v_existing from private.paper_stock_applications where user_id=v_uid and client_request_id=p_client_request_id;
 if found then return to_jsonb(v_existing); end if;
 insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked) values(v_uid,'spot','USDT',0,0) on conflict(user_id,wallet,asset) do nothing;
 update private.paper_wallet_balances set available=available-p_amount,locked=locked+p_amount,updated_at=now() where user_id=v_uid and wallet='spot' and asset='USDT' and available>=p_amount;
 if not found then raise exception 'Insufficient internal USDT balance'; end if;
 insert into private.paper_stock_applications(user_id,client_request_id,symbol,strategy,amount_usdt,reference_price,share_quantity) values(v_uid,p_client_request_id,p_symbol,p_strategy,p_amount,p_reference_price,p_amount/p_reference_price) returning * into v_row;
 insert into private.paper_ledger_entries(user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id) values(v_uid,'spot','USDT',-p_amount,p_amount,'ai_stock_application_reserve',v_row.id);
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
 if p_action='reject' then
  update private.paper_wallet_balances set available=available+v_row.amount_usdt,locked=locked-v_row.amount_usdt,updated_at=now() where user_id=v_row.user_id and wallet='spot' and asset='USDT' and locked>=v_row.amount_usdt;
  if not found then raise exception 'Reserved balance invariant violated'; end if;
  insert into private.paper_ledger_entries(user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id) values(v_row.user_id,'spot','USDT',v_row.amount_usdt,-v_row.amount_usdt,'ai_stock_application_reject',v_row.id);
  update private.paper_stock_applications set status='rejected',review_note=left(coalesce(p_note,''),500),reviewed_by=v_admin,reviewed_at=now() where id=p_id returning * into v_row;
 else
  update private.paper_wallet_balances set locked=locked-v_row.amount_usdt,updated_at=now() where user_id=v_row.user_id and wallet='spot' and asset='USDT' and locked>=v_row.amount_usdt;
  if not found then raise exception 'Reserved balance invariant violated'; end if;
  insert into private.paper_stock_positions(user_id,symbol,quantity,average_reference_price) values(v_row.user_id,v_row.symbol,v_row.share_quantity,v_row.reference_price)
  on conflict(user_id,symbol) do update set average_reference_price=((private.paper_stock_positions.quantity*private.paper_stock_positions.average_reference_price)+(excluded.quantity*excluded.average_reference_price))/(private.paper_stock_positions.quantity+excluded.quantity),quantity=private.paper_stock_positions.quantity+excluded.quantity,updated_at=now();
  insert into private.paper_ledger_entries(user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id) values(v_row.user_id,'spot','USDT',0,-v_row.amount_usdt,'ai_stock_application_approve',v_row.id);
  update private.paper_stock_applications set status='approved',review_note=left(coalesce(p_note,''),500),reviewed_by=v_admin,reviewed_at=now() where id=p_id returning * into v_row;
 end if;
 insert into public.admin_audit_log(actor_id,target_user_id,action,details) values(v_admin,v_row.user_id,'ai_stock_application_'||p_action,jsonb_build_object('application_id',v_row.id,'symbol',v_row.symbol,'amount_usdt',v_row.amount_usdt,'reference_price',v_row.reference_price,'share_quantity',v_row.share_quantity,'note',left(coalesce(p_note,''),500)));
 return to_jsonb(v_row);
end;
$$;

create or replace function private.admin_set_user_control(p_user_id uuid,p_is_frozen boolean,p_message text default '')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_result public.user_account_controls%rowtype;
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(select 1 from public.profiles where id=v_admin and role='admin') then raise exception 'Administrator role and MFA required'; end if;
 if p_user_id is null or p_user_id=v_admin then raise exception 'Invalid target user'; end if;
 insert into public.user_account_controls(user_id,is_frozen,freeze_message,updated_by) values(p_user_id,p_is_frozen,left(coalesce(p_message,''),500),v_admin)
 on conflict(user_id) do update set is_frozen=excluded.is_frozen,freeze_message=excluded.freeze_message,updated_by=v_admin,updated_at=now() returning * into v_result;
 insert into public.admin_audit_log(actor_id,target_user_id,action,details) values(v_admin,p_user_id,case when p_is_frozen then 'account_frozen' else 'account_unfrozen' end,jsonb_build_object('message',v_result.freeze_message));
 return to_jsonb(v_result);
end;
$$;

create or replace function private.admin_adjust_balance(p_user_id uuid,p_asset text,p_delta numeric,p_reason text default '')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_admin uuid:=auth.uid(); v_balance public.balances%rowtype; v_asset text:=upper(trim(p_asset));
begin
 if v_admin is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not exists(select 1 from public.profiles where id=v_admin and role='admin') then raise exception 'Administrator role and MFA required'; end if;
 if p_user_id is null or p_delta is null or p_delta=0 or abs(p_delta)>1000000000 or char_length(coalesce(p_reason,'')) not between 5 and 500 then raise exception 'Invalid adjustment parameters'; end if;
 perform public.ensure_balance(p_user_id,v_asset);
 update public.balances set available=available+p_delta,updated_at=now() where user_id=p_user_id and asset=v_asset and available+p_delta>=0 returning * into v_balance;
 if not found then raise exception 'Adjustment would make available balance negative'; end if;
 insert into public.ledger_entries(user_id,asset,available_delta,reference_type,reference_id) values(p_user_id,v_asset,p_delta,'admin_balance_adjustment',gen_random_uuid());
 insert into public.admin_audit_log(actor_id,target_user_id,action,details) values(v_admin,p_user_id,'balance_adjustment',jsonb_build_object('asset',v_asset,'delta',p_delta,'reason',left(p_reason,500)));
 return to_jsonb(v_balance);
end;
$$;

create or replace function public.submit_ai_stock_application(p_symbol text,p_strategy text,p_amount numeric,p_reference_price numeric,p_client_request_id uuid)
returns jsonb language sql security definer set search_path='' as $$ select private.submit_ai_stock_application($1,$2,$3,$4,$5); $$;
create or replace function public.admin_review_ai_stock_application(p_id uuid,p_action text,p_note text default '')
returns jsonb language sql security definer set search_path='' as $$ select private.admin_review_ai_stock_application($1,$2,$3); $$;
create or replace function public.admin_set_user_control(p_user_id uuid,p_is_frozen boolean,p_message text default '')
returns jsonb language sql security definer set search_path='' as $$ select private.admin_set_user_control($1,$2,$3); $$;
create or replace function public.admin_adjust_balance(p_user_id uuid,p_asset text,p_delta numeric,p_reason text default '')
returns jsonb language sql security definer set search_path='' as $$ select private.admin_adjust_balance($1,$2,$3,$4); $$;
revoke all on function private.submit_ai_stock_application(text,text,numeric,numeric,uuid) from public,anon;
revoke all on function private.admin_review_ai_stock_application(uuid,text,text) from public,anon;
revoke all on function private.admin_set_user_control(uuid,boolean,text) from public,anon;
revoke all on function private.admin_adjust_balance(uuid,text,numeric,text) from public,anon;
revoke all on function public.submit_ai_stock_application(text,text,numeric,numeric,uuid) from public,anon;
revoke all on function public.admin_review_ai_stock_application(uuid,text,text) from public,anon;
revoke all on function public.admin_set_user_control(uuid,boolean,text) from public,anon;
revoke all on function public.admin_adjust_balance(uuid,text,numeric,text) from public,anon;
grant execute on function public.submit_ai_stock_application(text,text,numeric,numeric,uuid) to authenticated;
grant execute on function public.admin_review_ai_stock_application(uuid,text,text) to authenticated;
grant execute on function public.admin_set_user_control(uuid,boolean,text) to authenticated;
grant execute on function public.admin_adjust_balance(uuid,text,numeric,text) to authenticated;

create or replace function private.reject_frozen_account_writes()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if exists(select 1 from public.user_account_controls c where c.user_id=new.user_id and c.is_frozen) then raise exception 'Account is frozen; this operation is restricted'; end if;
 return new;
end;
$$;
drop trigger if exists reject_frozen_public_orders on public.orders;
create trigger reject_frozen_public_orders before insert on public.orders for each row execute function private.reject_frozen_account_writes();
drop trigger if exists reject_frozen_withdrawals on public.withdrawals;
create trigger reject_frozen_withdrawals before insert on public.withdrawals for each row execute function private.reject_frozen_account_writes();
drop trigger if exists reject_frozen_paper_orders on private.paper_orders;
create trigger reject_frozen_paper_orders before insert on private.paper_orders for each row execute function private.reject_frozen_account_writes();
drop trigger if exists reject_frozen_paper_transfers on private.paper_transfers;
create trigger reject_frozen_paper_transfers before insert on private.paper_transfers for each row execute function private.reject_frozen_account_writes();
revoke execute on function public.request_withdrawal_secure_idempotent(uuid,text,text,numeric,numeric,numeric,text,uuid) from authenticated;
revoke execute on function public.request_withdrawal_secure(uuid,text,text,numeric,numeric,numeric,text) from authenticated;
