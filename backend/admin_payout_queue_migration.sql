-- Keep approved withdrawals in the admin queue until a verified payout TX is recorded.
CREATE OR REPLACE FUNCTION public.admin_list_pending_requests()
RETURNS TABLE(
  request_type text, id uuid, user_id uuid, email text, asset text, network text,
  amount numeric, destination text, tx_hash text, status text, created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
  ) THEN RAISE EXCEPTION 'Admin role required'; END IF;
  RETURN QUERY
  SELECT q.request_type, q.id, q.user_id, q.email, q.asset, q.network, q.amount,
         q.destination, q.tx_hash, q.status, q.created_at
  FROM (
    SELECT 'deposit'::text, d.id, d.user_id, COALESCE(p.email, ''), d.asset, d.network,
           d.amount, NULL::text, d.tx_hash, d.status, d.created_at
    FROM public.deposits d LEFT JOIN public.profiles p ON p.id = d.user_id
    WHERE d.status = 'pending'
    UNION ALL
    SELECT 'withdrawal'::text, w.id, w.user_id, COALESCE(p.email, ''), w.asset, w.network,
           w.amount, w.destination, NULL::text, w.status, w.created_at
    FROM public.withdrawals w LEFT JOIN public.profiles p ON p.id = w.user_id
    WHERE w.status IN ('pending', 'approved')
  ) q
  ORDER BY q.created_at ASC;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.admin_list_pending_requests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_pending_requests() TO authenticated;
