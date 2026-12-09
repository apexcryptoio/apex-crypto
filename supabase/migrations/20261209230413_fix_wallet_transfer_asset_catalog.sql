-- Correct the transfer RPC's active asset check against the public asset catalog.
create or replace function public.paper_transfer(p_asset text,p_from_wallet text,p_to_wallet text,p_amount numeric)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_uid uuid:=auth.uid(); v_asset text:=upper(trim(coalesce(p_asset,'')));
 v_transfer private.paper_transfers%rowtype;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if p_from_wallet not in ('spot','perpetual','earn') or p_to_wallet not in ('spot','perpetual','earn')
   or p_from_wallet=p_to_wallet or p_amount is null or p_amount<=0 then
   raise exception 'Invalid transfer parameters';
 end if;
 if not exists(select 1 from private.paper_assets pa join public.assets a on a.code=pa.code and a.active where pa.code=v_asset) then
   raise exception 'Unsupported asset';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('user:'||v_uid::text,0));
 perform public.paper_account_snapshot();
 insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked)
 values(v_uid,p_from_wallet,v_asset,0,0) on conflict(user_id,wallet,asset) do nothing;
 update private.paper_wallet_balances set available=available-p_amount,updated_at=now()
 where user_id=v_uid and wallet=p_from_wallet and asset=v_asset and available>=p_amount;
 if not found then raise exception 'Insufficient available balance in source account'; end if;
 insert into private.paper_wallet_balances(user_id,wallet,asset,available,locked)
 values(v_uid,p_to_wallet,v_asset,0,0) on conflict(user_id,wallet,asset) do nothing;
 update private.paper_wallet_balances set available=available+p_amount,updated_at=now()
 where user_id=v_uid and wallet=p_to_wallet and asset=v_asset;
 insert into private.paper_transfers(user_id,asset,from_wallet,to_wallet,amount,fee)
 values(v_uid,v_asset,p_from_wallet,p_to_wallet,p_amount,0) returning * into v_transfer;
 insert into private.paper_ledger_entries(user_id,wallet,asset,available_delta,locked_delta,reference_type,reference_id)
 values(v_uid,p_from_wallet,v_asset,-p_amount,0,'account_transfer_out',v_transfer.id),
       (v_uid,p_to_wallet,v_asset,p_amount,0,'account_transfer_in',v_transfer.id);
 return to_jsonb(v_transfer);
end;
$$;