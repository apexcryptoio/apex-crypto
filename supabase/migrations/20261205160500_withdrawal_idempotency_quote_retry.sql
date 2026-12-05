-- Keep a withdrawal's original fee quote when the client retries after a lost response.
-- The request fingerprint intentionally excludes derived fee and payout quote values.
CREATE OR REPLACE FUNCTION private.request_withdrawal_secure_idempotent(
  p_user_id uuid, p_asset text, p_network text, p_amount numeric, p_fee_amount numeric,
  p_payout_amount numeric, p_destination text, p_idempotency_key uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_fingerprint text;
  v_created boolean;
  v_existing private.api_idempotency%rowtype;
  v_result jsonb;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Server service role required';
  END IF;
  IF p_user_id IS NULL OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'User ID and idempotency key are required';
  END IF;
  v_fingerprint := pg_catalog.md5(
    p_user_id::text || '|' ||
    pg_catalog.upper(pg_catalog.trim(coalesce(p_asset, ''))) || '|' ||
    pg_catalog.upper(pg_catalog.trim(coalesce(p_network, ''))) || '|' ||
    coalesce(p_amount::text, '') || '|' ||
    pg_catalog.trim(coalesce(p_destination, ''))
  );
  INSERT INTO private.api_idempotency(user_id, operation, idempotency_key, request_fingerprint)
  VALUES (p_user_id, 'withdrawal', p_idempotency_key, v_fingerprint)
  ON CONFLICT (user_id, operation, idempotency_key) DO NOTHING
  RETURNING true INTO v_created;
  IF NOT coalesce(v_created, false) THEN
    SELECT * INTO v_existing
    FROM private.api_idempotency
    WHERE user_id = p_user_id AND operation = 'withdrawal' AND idempotency_key = p_idempotency_key
    FOR UPDATE;
    IF v_existing.request_fingerprint <> v_fingerprint THEN
      RAISE EXCEPTION 'Idempotency key was already used with a different request';
    END IF;
    IF v_existing.response IS NULL THEN
      RAISE EXCEPTION 'The original request is still processing; retry shortly';
    END IF;
    RETURN v_existing.response;
  END IF;
  v_result := public.request_withdrawal_secure(
    p_user_id, p_asset, p_network, p_amount, p_fee_amount, p_payout_amount, p_destination
  );
  UPDATE private.api_idempotency
  SET response = v_result
  WHERE user_id = p_user_id AND operation = 'withdrawal' AND idempotency_key = p_idempotency_key;
  RETURN v_result;
END;
$function$;
