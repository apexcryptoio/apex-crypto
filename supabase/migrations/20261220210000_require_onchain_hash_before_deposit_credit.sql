-- Require an on-chain transaction hash before a deposit can be submitted or credited.
-- A syntactically valid hash is not proof of receipt; an administrator must independently
-- verify asset, network, amount, destination and confirmation status in the relevant explorer.

CREATE OR REPLACE FUNCTION private.submit_deposit(
  p_asset text,
  p_network text,
  p_amount numeric,
  p_tx_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_asset text := upper(trim(coalesce(p_asset, '')));
  v_network text := upper(trim(coalesce(p_network, '')));
  v_hash text := nullif(lower(trim(coalesce(p_tx_hash, ''))), '');
  v_reference text;
  v_row public.deposits%rowtype;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RAISE EXCEPTION 'Invalid deposit amount';
  END IF;
  IF v_hash IS NULL THEN
    RAISE EXCEPTION 'On-chain transaction hash is required';
  END IF;
  IF NOT (
    (v_asset = 'USDT' AND v_network IN ('TRC20', 'ERC20', 'BEP20')) OR
    (v_asset = 'USDC' AND v_network IN ('ERC20', 'BEP20')) OR
    (v_asset = 'ETH' AND v_network = 'ERC20') OR
    (v_asset = 'BTC' AND v_network = 'BTC')
  ) THEN
    RAISE EXCEPTION 'Unsupported asset/network combination';
  END IF;
  IF v_network IN ('ERC20', 'BEP20') THEN
    IF v_hash !~ '^0x[a-f0-9]{64}$' THEN
      RAISE EXCEPTION 'Invalid EVM transaction hash';
    END IF;
  ELSE
    IF v_hash !~ '^[a-f0-9]{64}$' THEN
      RAISE EXCEPTION 'Invalid transaction hash';
    END IF;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.assets a
    WHERE a.code = v_asset AND a.active = true
  ) THEN
    RAISE EXCEPTION 'Unsupported asset';
  END IF;
  v_reference := 'APEX-DEP-' ||
    to_char(now() AT TIME ZONE 'UTC', 'YYYYMMDD') || '-' ||
    upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 12));
  INSERT INTO public.deposits(user_id, asset, network, amount, tx_hash, reference_no)
  VALUES (v_uid, v_asset, v_network, p_amount, v_hash, v_reference)
  RETURNING * INTO v_row;
  RETURN to_jsonb(v_row);
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'This transaction hash or internal reference has already been submitted';
END;
$function$;

CREATE OR REPLACE FUNCTION private.require_verified_deposit_hash()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE
  v_hash text := lower(trim(coalesce(NEW.tx_hash, '')));
  v_network text := upper(trim(coalesce(NEW.network, '')));
BEGIN
  IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
    IF v_hash = '' OR v_hash LIKE 'APEX REF:%' THEN
      RAISE EXCEPTION 'A real on-chain transaction hash is required before deposit credit';
    END IF;
    IF v_network IN ('ERC20', 'BEP20') THEN
      IF v_hash !~ '^0x[a-f0-9]{64}$' THEN
        RAISE EXCEPTION 'Invalid EVM transaction hash';
      END IF;
    ELSIF v_network IN ('TRC20', 'BTC') THEN
      IF v_hash !~ '^[a-f0-9]{64}$' THEN
        RAISE EXCEPTION 'Invalid transaction hash';
      END IF;
    ELSE
      RAISE EXCEPTION 'Unsupported deposit network for on-chain verification';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS require_verified_deposit_hash_before_credit ON public.deposits;
CREATE TRIGGER require_verified_deposit_hash_before_credit
BEFORE UPDATE OF status ON public.deposits
FOR EACH ROW
EXECUTE FUNCTION private.require_verified_deposit_hash();
