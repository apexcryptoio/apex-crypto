-- Restrict legacy trigger/admin functions that are not intended as client RPC endpoints.
-- Trigger execution does not require callers to have direct EXECUTE privileges.
REVOKE EXECUTE ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_account() FROM PUBLIC, anon, authenticated;

-- Legacy deposit approval function is superseded by admin_review_request().
-- It updates the legacy accounts/deposit_requests path and must not be callable by clients.
REVOKE EXECUTE ON FUNCTION public.admin_review_deposit(uuid, boolean) FROM PUBLIC, anon, authenticated;

-- The legacy withdrawal RPC is replaced by the password-verified secure API flow.
REVOKE EXECUTE ON FUNCTION public.request_withdrawal(text, text, numeric, text) FROM PUBLIC, anon, authenticated;
