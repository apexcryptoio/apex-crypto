
create or replace function public.my_ai_stock_positions()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_rows jsonb;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('symbol',symbol,'quantity',quantity,'average_reference_price',average_reference_price,'updated_at',updated_at) order by symbol),'[]'::jsonb)
 into v_rows from private.paper_stock_positions where user_id=v_uid;
 return v_rows;
end;
$$;
revoke all on function public.my_ai_stock_positions() from public,anon;
grant execute on function public.my_ai_stock_positions() to authenticated;
