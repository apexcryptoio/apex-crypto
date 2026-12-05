-- Remove the legacy non-idempotent deposit RPC from the authenticated API surface.
REVOKE EXECUTE ON FUNCTION public.submit_deposit(text, text, numeric, text) FROM authenticated;