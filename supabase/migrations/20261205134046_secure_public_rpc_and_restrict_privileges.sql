-- Restrict dangerous public-schema privileges and isolate privileged RPC implementations.
-- Applied to Supabase project kjymnlwddesbaoiywcaa as migration
-- 20261205134046_secure_public_rpc_and_restrict_privileges.

BEGIN;

CREATE SCHEMA IF NOT EXISTS private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON ALL TABLES IN SCHEMA public
  FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public
  FROM PUBLIC, anon, authenticated;
REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLES
  FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.admin_list_pending_requests() SET SCHEMA private;
ALTER FUNCTION public.admin_review_request(text, uuid, text, text) SET SCHEMA private;
ALTER FUNCTION public.cancel_limit_order(uuid) SET SCHEMA private;
ALTER FUNCTION public.create_limit_order(text, text, numeric, numeric) SET SCHEMA private;
ALTER FUNCTION public.get_order_book(text) SET SCHEMA private;
ALTER FUNCTION public.make_charity_donation(uuid, numeric) SET SCHEMA private;
ALTER FUNCTION public.submit_deposit(text, text, numeric, text) SET SCHEMA private;

ALTER FUNCTION private.admin_list_pending_requests() SET search_path TO '';
ALTER FUNCTION private.admin_review_request(text, uuid, text, text) SET search_path TO '';
ALTER FUNCTION private.cancel_limit_order(uuid) SET search_path TO '';
ALTER FUNCTION private.create_limit_order(text, text, numeric, numeric) SET search_path TO '';
ALTER FUNCTION private.get_order_book(text) SET search_path TO '';
ALTER FUNCTION private.make_charity_donation(uuid, numeric) SET search_path TO '';
ALTER FUNCTION private.submit_deposit(text, text, numeric, text) SET search_path TO '';

REVOKE EXECUTE ON FUNCTION private.admin_list_pending_requests() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.admin_review_request(text, uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.cancel_limit_order(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.create_limit_order(text, text, numeric, numeric) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.get_order_book(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.make_charity_donation(uuid, numeric) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.submit_deposit(text, text, numeric, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.admin_list_pending_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION private.admin_review_request(text, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.cancel_limit_order(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_limit_order(text, text, numeric, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_order_book(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.make_charity_donation(uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION private.submit_deposit(text, text, numeric, text) TO authenticated;

CREATE FUNCTION public.admin_list_pending_requests()
RETURNS TABLE(
  request_type text, id uuid, user_id uuid, email text, asset text, network text,
  amount numeric, fee_amount numeric, payout_amount numeric, destination text,
  tx_hash text, status text, created_at timestamptz
)
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT * FROM private.admin_list_pending_requests(); $$;

CREATE FUNCTION public.admin_review_request(
  p_entity_type text, p_request_id uuid, p_action text, p_tx_hash text DEFAULT NULL
)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT private.admin_review_request($1, $2, $3, $4); $$;

CREATE FUNCTION public.cancel_limit_order(p_order_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT private.cancel_limit_order($1); $$;

CREATE FUNCTION public.create_limit_order(
  p_symbol text, p_side text, p_quantity numeric, p_limit_price numeric
)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT private.create_limit_order($1, $2, $3, $4); $$;

CREATE FUNCTION public.get_order_book(p_symbol text)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT private.get_order_book($1); $$;

CREATE FUNCTION public.make_charity_donation(p_project_id uuid, p_amount numeric)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT private.make_charity_donation($1, $2); $$;

CREATE FUNCTION public.submit_deposit(p_asset text, p_network text, p_amount numeric, p_tx_hash text)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT private.submit_deposit($1, $2, $3, $4); $$;

REVOKE EXECUTE ON FUNCTION public.admin_list_pending_requests() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_review_request(text, uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_limit_order(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.create_limit_order(text, text, numeric, numeric) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_order_book(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.make_charity_donation(uuid, numeric) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.submit_deposit(text, text, numeric, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_list_pending_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_request(text, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_limit_order(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_limit_order(text, text, numeric, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_order_book(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.make_charity_donation(uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_deposit(text, text, numeric, text) TO authenticated;

COMMIT;
