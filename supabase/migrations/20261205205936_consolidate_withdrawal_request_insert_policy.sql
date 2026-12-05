-- Consolidate customer/admin INSERT authorization into one RLS policy.
BEGIN;
DROP POLICY IF EXISTS withdrawal_requests_insert_admin ON public.withdrawal_requests;
DROP POLICY IF EXISTS withdrawal_requests_insert_own_pending ON public.withdrawal_requests;
CREATE POLICY withdrawal_requests_insert_owner_or_admin
ON public.withdrawal_requests FOR INSERT TO authenticated
WITH CHECK (
  (user_id = (SELECT auth.uid()) AND status = 'pending')
  OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
);
COMMIT;
