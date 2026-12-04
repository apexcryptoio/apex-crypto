-- Lock withdrawal reservation RPC to the backend service role.
-- The existing 6-argument auth.uid() overload accepted caller-supplied fee values
-- from authenticated clients and must not remain directly callable.
revoke all on function public.request_withdrawal_secure(text, text, numeric, numeric, numeric, text)
  from public, anon, authenticated, service_role;

-- The 7-argument overload receives the authenticated user ID from the API server
-- and checks request.jwt.claim.role = 'service_role' inside the function.
revoke all on function public.request_withdrawal_secure(uuid, text, text, numeric, numeric, numeric, text)
  from public, anon, authenticated;
grant execute on function public.request_withdrawal_secure(uuid, text, text, numeric, numeric, numeric, text)
  to service_role;
