-- Lock down the non-exposed implementation schema while preserving guarded public RPC entry points.
-- Public wrappers remain callable only through their existing grants; each private implementation
-- independently checks auth.uid() or the service-role JWT claim before doing sensitive work.

ALTER FUNCTION public.admin_list_pending_requests() SECURITY DEFINER;
ALTER FUNCTION public.admin_list_pending_requests() SET search_path = '';

ALTER FUNCTION public.admin_review_request(text, uuid, text, text) SECURITY DEFINER;
ALTER FUNCTION public.admin_review_request(text, uuid, text, text) SET search_path = '';

ALTER FUNCTION public.cancel_limit_order(uuid) SECURITY DEFINER;
ALTER FUNCTION public.cancel_limit_order(uuid) SET search_path = '';

ALTER FUNCTION public.create_limit_order(text, text, numeric, numeric) SECURITY DEFINER;
ALTER FUNCTION public.create_limit_order(text, text, numeric, numeric) SET search_path = '';

ALTER FUNCTION public.get_order_book(text) SECURITY DEFINER;
ALTER FUNCTION public.get_order_book(text) SET search_path = '';

ALTER FUNCTION public.make_charity_donation(uuid, numeric) SECURITY DEFINER;
ALTER FUNCTION public.make_charity_donation(uuid, numeric) SET search_path = '';

ALTER FUNCTION public.request_withdrawal_secure_idempotent(uuid, text, text, numeric, numeric, numeric, text, uuid) SECURITY DEFINER;
ALTER FUNCTION public.request_withdrawal_secure_idempotent(uuid, text, text, numeric, numeric, numeric, text, uuid) SET search_path = '';

ALTER FUNCTION public.submit_deposit(text, text, numeric, text) SECURITY DEFINER;
ALTER FUNCTION public.submit_deposit(text, text, numeric, text) SET search_path = '';

ALTER FUNCTION public.submit_deposit_idempotent(text, text, numeric, text, uuid) SECURITY DEFINER;
ALTER FUNCTION public.submit_deposit_idempotent(text, text, numeric, text, uuid) SET search_path = '';

-- Clients must not access implementation objects or invoke private routines directly.
REVOKE USAGE, CREATE ON SCHEMA private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA private REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA private REVOKE ALL ON TABLES FROM PUBLIC;

-- Signed URLs are generated for the authenticated owner's avatar only.
UPDATE storage.buckets
SET public = false
WHERE id = 'avatars';
