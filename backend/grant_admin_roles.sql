-- Run this only after the two named email accounts have registered and completed email verification.
-- Execute from the Supabase SQL editor as the project owner.
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id
  and lower(trim(u.email)) = 'apex2021690@gmail.com'
  and u.email_confirmed_at is not null;
