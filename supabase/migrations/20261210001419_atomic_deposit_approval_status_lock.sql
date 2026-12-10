CREATE OR REPLACE FUNCTION private.admin_review_request(
  p_entity_type text,
  p_request_id uuid,
  p_action text,
  p_tx_hash text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_admin uuid := auth.uid();
  v_user uuid;
  v_asset text;
  v_network text;
  v_amount numeric(38,18);
  v_status text;
  v_result jsonb;
  v_hash text := trim(coalesce(p_tx_hash, ''));
BEGIN
  IF v_admin IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_admin AND role = 'admin') THEN
    RAISE EXCEPTION 'Admin role required';
  END IF;
  IF p_entity_type NOT IN ('deposit', 'withdrawal') OR p_action NOT IN ('approve', 'reject', 'paid') THEN
    RAISE EXCEPTION 'Invalid review action';
  END IF;

  IF p_entity_type = 'deposit' THEN
    SELECT user_id, asset, amount, status INTO v_user, v_asset, v_amount, v_status
    FROM public.deposits WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Deposit not found'; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('user:' || v_user::text, 0));

    IF p_action = 'approve' THEN
      UPDATE public.deposits
      SET status = 'approved', reviewed_by = v_admin, reviewed_at = now()
      WHERE id = p_request_id AND status = 'pending'
      RETURNING to_jsonb(deposits.*) INTO v_result;
      IF NOT FOUND THEN RAISE EXCEPTION 'Deposit has already been reviewed'; END IF;

      PERFORM public.ensure_balance(v_user, v_asset);
      UPDATE public.balances
      SET available = available + v_amount, updated_at = now()
      WHERE user_id = v_user AND asset = v_asset;
      IF NOT FOUND THEN RAISE EXCEPTION 'Deposit balance account could not be created'; END IF;

      INSERT INTO public.ledger_entries(user_id, asset, available_delta, reference_type, reference_id)
      VALUES (v_user, v_asset, v_amount, 'deposit_credit', p_request_id);
    ELSIF p_action = 'reject' THEN
      UPDATE public.deposits
      SET status = 'rejected', reviewed_by = v_admin, reviewed_at = now()
      WHERE id = p_request_id AND status = 'pending'
      RETURNING to_jsonb(deposits.*) INTO v_result;
      IF NOT FOUND THEN RAISE EXCEPTION 'Deposit has already been reviewed'; END IF;
    ELSE
      RAISE EXCEPTION 'Invalid deposit review action';
    END IF;
  ELSE
    SELECT user_id, asset, amount, status, network
    INTO v_user, v_asset, v_amount, v_status, v_network
    FROM public.withdrawals WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal not found'; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('user:' || v_user::text, 0));

    IF p_action = 'approve' THEN
      IF v_status <> 'pending' THEN RAISE EXCEPTION 'Withdrawal is not pending'; END IF;
      UPDATE public.withdrawals
      SET status = 'approved', reviewed_by = v_admin, reviewed_at = now()
      WHERE id = p_request_id AND status = 'pending'
      RETURNING to_jsonb(withdrawals.*) INTO v_result;
      IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal has already been reviewed'; END IF;
    ELSIF p_action = 'reject' THEN
      IF v_status NOT IN ('pending', 'approved') THEN RAISE EXCEPTION 'Withdrawal cannot be rejected in this state'; END IF;
      UPDATE public.balances
      SET available = available + v_amount, locked = locked - v_amount, updated_at = now()
      WHERE user_id = v_user AND asset = v_asset AND locked >= v_amount;
      IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal reserve invariant violated'; END IF;
      INSERT INTO public.ledger_entries(user_id, asset, available_delta, locked_delta, reference_type, reference_id)
      VALUES (v_user, v_asset, v_amount, -v_amount, 'withdrawal_release', p_request_id);
      UPDATE public.withdrawals
      SET status = 'rejected', reviewed_by = v_admin, reviewed_at = now()
      WHERE id = p_request_id AND status IN ('pending', 'approved')
      RETURNING to_jsonb(withdrawals.*) INTO v_result;
      IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal has already been reviewed'; END IF;
    ELSE
      IF v_status <> 'approved' OR length(v_hash) < 8 THEN
        RAISE EXCEPTION 'Only an approved withdrawal with a transaction hash can be marked paid';
      END IF;
      IF v_network IN ('ERC20', 'BEP20') AND v_hash !~* '^0x[a-f0-9]{64}$' THEN
        RAISE EXCEPTION 'Invalid EVM transaction hash';
      ELSIF v_network IN ('TRC20', 'BTC') AND v_hash !~* '^[a-f0-9]{64}$' THEN
        RAISE EXCEPTION 'Invalid transaction hash';
      ELSIF v_network = 'SOL' AND v_hash !~ '^[1-9A-HJ-NP-Za-km-z]{64,90}$' THEN
        RAISE EXCEPTION 'Invalid Solana transaction signature';
      ELSIF v_network NOT IN ('ERC20', 'BEP20', 'TRC20', 'BTC', 'SOL') THEN
        RAISE EXCEPTION 'Unsupported withdrawal network';
      END IF;
      UPDATE public.balances
      SET locked = locked - v_amount, updated_at = now()
      WHERE user_id = v_user AND asset = v_asset AND locked >= v_amount;
      IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal reserve invariant violated'; END IF;
      INSERT INTO public.ledger_entries(user_id, asset, locked_delta, reference_type, reference_id)
      VALUES (v_user, v_asset, -v_amount, 'withdrawal_paid', p_request_id);
      UPDATE public.withdrawals
      SET status = 'paid', tx_hash = v_hash, reviewed_by = v_admin, reviewed_at = now()
      WHERE id = p_request_id AND status = 'approved'
      RETURNING to_jsonb(withdrawals.*) INTO v_result;
      IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal has already been processed'; END IF;
    END IF;
  END IF;
  RETURN v_result;
END;
$function$;
