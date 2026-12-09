
create or replace function public.my_ai_stock_applications()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_rows jsonb;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'symbol',symbol,'strategy',strategy,'amount_usdt',amount_usdt,'reference_price',reference_price,'share_quantity',share_quantity,'status',status,'review_note',review_note,'created_at',created_at,'reviewed_at',reviewed_at) order by created_at desc),'[]'::jsonb)
 into v_rows from private.paper_stock_applications where user_id=v_uid;
 return v_rows;
end;
$$;
revoke all on function public.my_ai_stock_applications() from public,anon;
grant execute on function public.my_ai_stock_applications() to authenticated;
