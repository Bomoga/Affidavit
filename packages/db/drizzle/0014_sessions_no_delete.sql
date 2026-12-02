-- Sessions without DELETE for the application role (fixes 0013, which granted it and gave the
-- owner an unrestricted policy). The package invariant is that affidavit_app holds no DELETE on
-- any tenant table; sessions keep it by revoking instead of deleting:
--
--   * Ending a session (logout, idle or absolute expiry, eviction at a cap) sets revoked_at. A
--     revoked session is final: sessions_guard refuses any later change to the row, so it cannot
--     be revived.
--   * The app role may UPDATE only last_seen_at and revoked_at. Tenant, sid, subject and
--     created_at are fixed at insert, so an app-role bug cannot move a session to another tenant
--     or user, or extend its absolute lifetime.
--   * Revoked rows are removed by purge_revoked_sessions() (SECURITY DEFINER, owned by the
--     owner): it deletes only rows of the transaction's tenant that are already revoked, and
--     refuses when no tenant is set. The owner reaches sessions only through owner_purge, which
--     sees exactly those rows and allows no insert or update, so the owner (and the function)
--     never sees a live session.

DROP POLICY IF EXISTS owner_access ON public.sessions;
--> statement-breakpoint
-- A table-level REVOKE also removes the matching column privileges, so this resets UPDATE fully
-- before the column grant below.
REVOKE DELETE, UPDATE, TRUNCATE ON public.sessions FROM affidavit_app;
--> statement-breakpoint
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS revoked_at bigint;
--> statement-breakpoint
GRANT UPDATE (last_seen_at, revoked_at) ON public.sessions TO affidavit_app;
--> statement-breakpoint
CREATE FUNCTION sessions_guard() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.revoked_at IS NOT NULL THEN
      RAISE EXCEPTION 'sessions: a new session cannot start revoked' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF OLD.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'sessions: a revoked session is final' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION sessions_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER sessions_guard BEFORE INSERT OR UPDATE ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION sessions_guard();
--> statement-breakpoint
DO $$
BEGIN
  EXECUTE format(
    'CREATE POLICY owner_purge ON public.sessions FOR ALL TO %I '
    'USING (tenant_id = public.app_tenant_id() AND revoked_at IS NOT NULL) WITH CHECK (false)',
    current_user);
END
$$;
--> statement-breakpoint
CREATE FUNCTION purge_revoked_sessions() RETURNS integer
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog, public, pg_temp
  AS $$
DECLARE
  v_tenant text := public.app_tenant_id();
  v_rows integer;
BEGIN
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'no tenant set' USING ERRCODE = 'insufficient_privilege';
  END IF;
  DELETE FROM public.sessions WHERE tenant_id = v_tenant AND revoked_at IS NOT NULL;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION purge_revoked_sessions() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION purge_revoked_sessions() TO affidavit_app;
