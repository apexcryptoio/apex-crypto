-- Allow deposit requests without a customer-supplied transaction hash.
-- Keep chain transaction hashes nullable and store a separate server-generated internal reference.
ALTER TABLE public.deposits ALTER COLUMN tx_hash DROP NOT NULL;
ALTER TABLE public.deposits ADD COLUMN IF NOT EXISTS reference_no text;

UPDATE public.deposits
SET reference_no = 'APEX-DEP-' || to_char(created_at AT TIME ZONE 'UTC', 'YYYYMMDD') || '-' ||
  upper(substr(replace(id::text, '-', ''), 1, 12))
WHERE reference_no IS NULL;

ALTER TABLE public.deposits ALTER COLUMN reference_no SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS deposits_reference_no_uq ON public.deposits (reference_no);

CREATE OR REPLACE FUNCTION private.submit_deposit(
  p_asset text, p_network text, p_amount numeric, p_tx_hash text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_asset text := upper(trim(coalesce(p_asset, '')));
  v_network text := upper(trim(coalesce(p_network, '')));
  v_hash text := nullif(lower(trim(coalesce(p_tx_hash, ''))), '');
  v_reference text;
  v_row public.deposits%rowtype;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RAISE EXCEPTION 'Invalid deposit amount';
  END IF;
  IF NOT (
    (v_asset = 'USDT' AND v_network IN ('TRC20', 'ERC20', 'BEP20')) OR
    (v_asset = 'USDC' AND v_network IN ('ERC20', 'BEP20')) OR
    (v_asset = 'ETH' AND v_network = 'ERC20') OR
    (v_asset = 'BTC' AND v_network = 'BTC')
  ) THEN RAISE EXCEPTION 'Unsupported asset/network combination'; END IF;

  IF v_hash IS NOT NULL THEN
    IF v_network IN ('ERC20', 'BEP20') THEN
      IF v_hash !~ '^0x[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid EVM transaction hash'; END IF;
    ELSE
      IF v_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid transaction hash'; END IF;
    END IF;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.assets a WHERE a.code = v_asset AND a.active = true) THEN
    RAISE EXCEPTION 'Unsupported asset';
  END IF;

  v_reference := 'APEX-DEP-' || to_char(now() AT TIME ZONE 'UTC', 'YYYYMMDD') || '-' ||
    upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 12));
  INSERT INTO public.deposits(user_id, asset, network, amount, tx_hash, reference_no)
  VALUES (v_uid, v_asset, v_network, p_amount, v_hash, v_reference)
  RETURNING * INTO v_row;
  RETURN to_jsonb(v_row);
EXCEPTION
  WHEN unique_violation THEN RAISE EXCEPTION 'This transaction hash or internal reference has already been submitted';
END;
$function$;

CREATE OR REPLACE FUNCTION private.admin_list_pending_requests()
RETURNS TABLE (
  request_type text, id uuid, user_id uuid, email text, asset text, network text,
  amount numeric, fee_amount numeric, payout_amount numeric, destination text,
  tx_hash text, status text, created_at timestamptz
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
  ) THEN RAISE EXCEPTION 'Admin role required'; END IF;
  RETURN QUERY
    SELECT q.request_type, q.id, q.user_id, q.email, q.asset, q.network,
           q.amount, q.fee_amount, q.payout_amount, q.destination, q.tx_hash,
           q.status, q.created_at
    FROM (
      SELECT 'deposit'::text AS request_type, d.id, d.user_id,
        coalesce(p.email, '') AS email, d.asset, d.network, d.amount,
        NULL::numeric AS fee_amount, NULL::numeric AS payout_amount,
        NULL::text AS destination,
        coalesce(d.tx_hash, 'APEX REF: ' || d.reference_no) AS tx_hash,
        d.status, d.created_at
      FROM public.deposits d LEFT JOIN public.profiles p ON p.id = d.user_id
      WHERE d.status = 'pending'
      UNION ALL
      SELECT 'withdrawal'::text AS request_type, w.id, w.user_id,
        coalesce(p.email, '') AS email, w.asset, w.network, w.amount,
        w.fee_amount, w.payout_amount, w.destination, NULL::text AS tx_hash,
        w.status, w.created_at
      FROM public.withdrawals w LEFT JOIN public.profiles p ON p.id = w.user_id
      WHERE w.status IN ('pending', 'approved')
    ) q
    ORDER BY q.created_at ASC;
END;
$function$;
