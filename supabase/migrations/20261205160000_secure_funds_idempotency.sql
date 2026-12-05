-- Server-side idempotency for deposit and withdrawal submissions.
-- A repeated key + identical payload returns the original result; key reuse with
-- a different payload is rejected. Deposits remain pending independent verification.
BEGIN;
CREATE TABLE IF NOT EXISTS private.api_idempotency (
  user_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('deposit', 'withdrawal')),
  idempotency_key uuid NOT NULL,
  request_fingerprint text NOT NULL,
  response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, operation, idempotency_key)
);
REVOKE ALL ON TABLE private.api_idempotency FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.submit_deposit_idempotent(
  p_asset text, p_network text, p_amount numeric, p_tx_hash text, p_idempotency_key uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_fingerprint text;
  v_created boolean;
  v_existing private.api_idempotency%rowtype;
  v_result jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_idempotency_key IS NULL THEN RAISE EXCEPTION 'Idempotency key is required'; END IF;
  v_fingerprint := pg_catalog.md5(
    pg_catalog.upper(pg_catalog.trim(coalesce(p_asset, ''))) || '|' ||
    pg_catalog.upper(pg_catalog.trim(coalesce(p_network, ''))) || '|' ||
    coalesce(p_amount::text, '') || '|' ||
    pg_catalog.lower(pg_catalog.trim(coalesce(p_tx_hash, '')))
  );
  INSERT INTO private.api_idempotency(user_id, operation, idempotency_key, request_fingerprint)
  VALUES (v_uid, 'deposit', p_idempotency_key, v_fingerprint)
  ON CONFLICT (user_id, operation, idempotency_key) DO NOTHING
  RETURNING true INTO v_created;
  IF NOT coalesce(v_created, false) THEN
    SELECT * INTO v_existing FROM private.api_idempotency
    WHERE user_id = v_uid AND operation = 'deposit' AND idempotency_key = p_idempotency_key FOR UPDATE;
    IF v_existing.request_fingerprint <> v_fingerprint THEN RAISE EXCEPTION 'Idempotency key was already used with a different request'; END IF;
    IF v_existing.response IS NULL THEN RAISE EXCEPTION 'The original request is still processing; retry shortly'; END IF;
    RETURN v_existing.response;
  END IF;
  v_result := private.submit_deposit(p_asset, p_network, p_amount, p_tx_hash);
  UPDATE private.api_idempotency SET response = v_result
  WHERE user_id = v_uid AND operation = 'deposit' AND idempotency_key = p_idempotency_key;
  RETURN v_result;
END;
$function$;
REVOKE ALL ON FUNCTION private.submit_deposit_idempotent(text, text, numeric, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.submit_deposit_idempotent(text, text, numeric, text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_deposit_idempotent(
  p_asset text, p_network text, p_amount numeric, p_tx_hash text, p_idempotency_key uuid
) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path TO ''
AS $function$ SELECT private.submit_deposit_idempotent($1, $2, $3, $4, $5); $function$;
REVOKE ALL ON FUNCTION public.submit_deposit_idempotent(text, text, numeric, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_deposit_idempotent(text, text, numeric, text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.request_withdrawal_secure_idempotent(
  p_user_id uuid, p_asset text, p_network text, p_amount numeric, p_fee_amount numeric,
  p_payout_amount numeric, p_destination text, p_idempotency_key uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_fingerprint text;
  v_created boolean;
  v_existing private.api_idempotency%rowtype;
  v_result jsonb;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN RAISE EXCEPTION 'Server service role required'; END IF;
  IF p_user_id IS NULL OR p_idempotency_key IS NULL THEN RAISE EXCEPTION 'User ID and idempotency key are required'; END IF;
  -- Quote values are intentionally excluded: retries replay the first accepted quote.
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
    SELECT * INTO v_existing FROM private.api_idempotency
    WHERE user_id = p_user_id AND operation = 'withdrawal' AND idempotency_key = p_idempotency_key FOR UPDATE;
    IF v_existing.request_fingerprint <> v_fingerprint THEN RAISE EXCEPTION 'Idempotency key was already used with a different request'; END IF;
    IF v_existing.response IS NULL THEN RAISE EXCEPTION 'The original request is still processing; retry shortly'; END IF;
    RETURN v_existing.response;
  END IF;
  v_result := public.request_withdrawal_secure(
    p_user_id, p_asset, p_network, p_amount, p_fee_amount, p_payout_amount, p_destination
  );
  UPDATE private.api_idempotency SET response = v_result
  WHERE user_id = p_user_id AND operation = 'withdrawal' AND idempotency_key = p_idempotency_key;
  RETURN v_result;
END;
$function$;
REVOKE ALL ON FUNCTION private.request_withdrawal_secure_idempotent(uuid, text, text, numeric, numeric, numeric, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.request_withdrawal_secure_idempotent(uuid, text, text, numeric, numeric, numeric, text, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.request_withdrawal_secure_idempotent(
  p_user_id uuid, p_asset text, p_network text, p_amount numeric, p_fee_amount numeric,
  p_payout_amount numeric, p_destination text, p_idempotency_key uuid
) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path TO ''
AS $function$ SELECT private.request_withdrawal_secure_idempotent($1, $2, $3, $4, $5, $6, $7, $8); $function$;
REVOKE ALL ON FUNCTION public.request_withdrawal_secure_idempotent(uuid, text, text, numeric, numeric, numeric, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_withdrawal_secure_idempotent(uuid, text, text, numeric, numeric, numeric, text, uuid) TO service_role;
COMMIT;
