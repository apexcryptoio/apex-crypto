CREATE OR REPLACE FUNCTION public.handle_new_user_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role text := CASE
    WHEN lower(coalesce(new.email, '')) = 'apex2021690@gmail.com' THEN 'admin'
    ELSE 'user'
  END;
BEGIN
  -- Every new Auth user must have the profile consumed by the API and account UI.
  -- The profiles_assign_public_uid trigger assigns the unique 8-digit public UID.
  INSERT INTO public.profiles(id, email, display_name, role)
  VALUES (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, ''), '@', 1)),
    v_role
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        role = CASE WHEN EXCLUDED.role = 'admin' THEN 'admin' ELSE public.profiles.role END;

  -- Start all supported assets at zero; never fabricate customer funds.
  INSERT INTO public.balances(user_id, asset, available, locked)
  SELECT new.id, a.code, 0, 0
  FROM public.assets a
  WHERE a.active = true
  ON CONFLICT (user_id, asset) DO NOTHING;

  -- Keep the legacy account row in sync for older admin/reporting screens.
  INSERT INTO public.accounts(user_id, email, balance, role)
  VALUES (new.id, new.email, 0.00, v_role)
  ON CONFLICT (user_id) DO UPDATE
    SET email = EXCLUDED.email,
        role = CASE WHEN EXCLUDED.role = 'admin' THEN 'admin' ELSE public.accounts.role END;

  RETURN new;
END;
$$;

-- This function is only invoked by the auth.users trigger, never as a client RPC.
REVOKE EXECUTE ON FUNCTION public.handle_new_user_account() FROM PUBLIC, anon, authenticated;
