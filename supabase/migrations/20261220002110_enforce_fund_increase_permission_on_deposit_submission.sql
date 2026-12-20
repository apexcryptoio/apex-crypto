create or replace function private.submit_deposit(p_asset text,p_network text,p_amount numeric,p_tx_hash text)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
 v_uid uuid:=auth.uid();
 v_asset text:=upper(trim(coalesce(p_asset,'')));
 v_network text:=upper(trim(coalesce(p_network,'')));
 v_hash text:=nullif(lower(trim(coalesce(p_tx_hash,''))),'');
 v_reference text;
 v_row public.deposits%rowtype;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if exists(select 1 from public.user_account_controls where user_id=v_uid and (is_frozen or not allow_fund_increase)) then
   raise exception 'Fund increases are disabled for this account';
 end if;
 if p_amount is null or p_amount<=0 or p_amount::text in ('NaN','Infinity','-Infinity') then raise exception 'Invalid deposit amount'; end if;
 if v_hash is null then raise exception 'On-chain transaction hash is required'; end if;
 if not ((v_asset='USDT' and v_network in ('TRC20','ERC20','BEP20')) or (v_asset='USDC' and v_network in ('ERC20','BEP20')) or (v_asset='ETH' and v_network='ERC20') or (v_asset='BTC' and v_network='BTC')) then
   raise exception 'Unsupported asset/network combination';
 end if;
 if v_network in ('ERC20','BEP20') then
   if v_hash !~ '^0x[a-f0-9]{64}$' then raise exception 'Invalid EVM transaction hash'; end if;
 else
   if v_hash !~ '^[a-f0-9]{64}$' then raise exception 'Invalid transaction hash'; end if;
 end if;
 if not exists(select 1 from public.assets a where a.code=v_asset and a.active=true) then raise exception 'Unsupported asset'; end if;
 v_reference:='APEX-DEP-'||to_char(now() at time zone 'UTC','YYYYMMDD')||'-'||upper(substr(replace(pg_catalog.gen_random_uuid()::text,'-',''),1,12));
 insert into public.deposits(user_id,asset,network,amount,tx_hash,reference_no) values(v_uid,v_asset,v_network,p_amount,v_hash,v_reference) returning * into v_row;
 return to_jsonb(v_row);
exception when unique_violation then raise exception 'This transaction hash or internal reference has already been submitted';
end;
$function$;