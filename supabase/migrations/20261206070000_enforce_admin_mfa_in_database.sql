-- Enforce administrator MFA at the database RPC boundary as well as in the API.
-- This prevents a first-factor-only administrator session from bypassing the API and calling RPC directly.

CREATE OR REPLACE FUNCTION public.admin_list_pending_requests()
RETURNS TABLE(
  request_type text,
  id uuid,
  user_id uuid,
  email text,
  asset text,
  network text,
  amount numeric,
  fee_amount numeric,
  payout_amount numeric,
  destination text,
  tx_hash text,
  status text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF COALESCE(auth.jwt() ->> 'aal', '') <> 'aal2' THEN
    RAISE EXCEPTION 'Administrator MFA verification is required';
  END IF;
  RETURN QUERY SELECT * FROM private.admin_list_pending_requests();
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_review_request(
  p_entity_type text,
  p_request_id uuid,
  p_action text,
  p_tx_hash text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF COALESCE(auth.jwt() ->> 'aal', '') <> 'aal2' THEN
    RAISE EXCEPTION 'Administrator MFA verification is required';
  END IF;
  RETURN private.admin_review_request(p_entity_type, p_request_id, p_action, p_tx_hash);
END;
$function$;
