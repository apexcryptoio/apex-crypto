-- APEX CRYPTO: assign each account a short, numeric, public-facing UID.
-- Apply once in the Supabase SQL Editor. Internal auth/profile UUIDs remain unchanged.
alter table public.profiles
  add column if not exists public_uid text;

create unique index if not exists profiles_public_uid_key
  on public.profiles(public_uid);

create or replace function public.assign_public_uid()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid text;
begin
  if new.public_uid ~ '^[0-9]{8}$' then
    return new;
  end if;

  -- Serialize UID allocation so two simultaneous sign-ups cannot choose the same value.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('apex_crypto_public_uid'));

  loop
    v_uid := (10000000 + pg_catalog.floor(pg_catalog.random() * 90000000)::bigint)::text;
    exit when not exists (
      select 1
      from public.profiles p
      where p.public_uid = v_uid
        and p.id is distinct from new.id
    );
  end loop;

  new.public_uid := v_uid;
  return new;
end;
$$;

revoke execute on function public.assign_public_uid() from public, anon, authenticated;

drop trigger if exists profiles_assign_public_uid on public.profiles;
create trigger profiles_assign_public_uid
before insert or update on public.profiles
for each row execute function public.assign_public_uid();

-- Backfill every existing account; the trigger assigns a unique eight-digit value.
update public.profiles
set public_uid = null
where public_uid is null or public_uid !~ '^[0-9]{8}$';

alter table public.profiles
  alter column public_uid set not null;

alter table public.profiles
  drop constraint if exists profiles_public_uid_format_check;

alter table public.profiles
  add constraint profiles_public_uid_format_check
  check (public_uid ~ '^[0-9]{8}$');
