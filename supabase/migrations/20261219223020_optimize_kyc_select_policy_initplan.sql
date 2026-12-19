drop policy if exists kyc_select_own on public.kyc_submissions;

create policy kyc_select_own
on public.kyc_submissions
for select
to authenticated
using ((select auth.uid()) = user_id);
