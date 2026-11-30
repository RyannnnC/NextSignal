-- Workspace owner RLS checks the subject verified by Supabase Auth.
grant insert on public.workspaces to nextsignal_app;

-- The worker only checks one already verified subject and session pair.
create function nextsignal_private.active_auth_session(subject uuid, session uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from auth.sessions where id = session and user_id = subject)
$$;
revoke all on function nextsignal_private.active_auth_session(uuid, uuid)
from public, anon, authenticated, service_role, nextsignal_app;
grant usage on schema nextsignal_private to nextsignal_worker;
grant execute on function nextsignal_private.active_auth_session(uuid, uuid) to nextsignal_worker;
