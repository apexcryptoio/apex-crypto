-- Prevent one on-chain transaction from being credited more than once.
-- The current deposit model stores one transaction hash per request and has no
-- transfer-log index, so a transaction hash is globally unique per network.
CREATE UNIQUE INDEX IF NOT EXISTS deposits_network_tx_hash_unique
  ON public.deposits (upper(network), lower(trim(tx_hash)));

CREATE OR REPLACE FUNCTION public.submit_deposit(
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
  v_hash text := lower(trim(coalesce(p_tx_hash, '')));
  v_row public.deposits%rowtype;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 OR p_amount::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RAISE EXCEPTION 'Invalid deposit amount';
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

  INSERT INTO public.deposits(user_id, asset, network, amount, tx_hash)
  VALUES (v_uid, v_asset, v_network, p_amount, v_hash)
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'This transaction hash has already been submitted for this network';
END;
$function$;
