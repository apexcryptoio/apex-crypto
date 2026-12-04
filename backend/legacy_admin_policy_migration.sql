-- Replace legacy admin policies that queried auth.users directly.
-- Authenticated clients cannot read auth.users; use the protected profile role instead.
-- Apply after backend/schema.sql and backend/admin_requests_migration.sql.

DROP POLICY IF EXISTS admin_manage_deposit_addresses ON public.deposit_addresses;
CREATE POLICY admin_manage_deposit_addresses
ON public.deposit_addresses
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
);

DROP POLICY IF EXISTS admin_read_all_deposits ON public.deposit_requests;
CREATE POLICY admin_read_all_deposits
ON public.deposit_requests
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
);

DROP POLICY IF EXISTS admin_update_all_deposits ON public.deposit_requests;
CREATE POLICY admin_update_all_deposits
ON public.deposit_requests
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
);

DROP POLICY IF EXISTS admin_all_withdrawals ON public.withdrawal_requests;
CREATE POLICY admin_all_withdrawals
ON public.withdrawal_requests
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
);
