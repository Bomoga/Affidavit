-- Postgres-backed sessions: the in-process MemorySessionStore is lost on every API restart, so
-- a signed-in user is kicked back to the login page each time the platform recycles the API
-- container. This table holds the same session records (session id, tenant, subject, timestamps)
-- in Postgres, so a session survives restarts. Like every other table it carries tenant_id with
-- forced RLS; the app role reaches it only through withTenant (which sets app.tenant_id per
-- transaction), so a session lookup is always scoped to the tenant the signed cookie names.

CREATE TABLE IF NOT EXISTS public.sessions (
  tenant_id text NOT NULL,
  sid text NOT NULL,
  subject text NOT NULL,
  created_at bigint NOT NULL,
  last_seen_at bigint NOT NULL,
  PRIMARY KEY (tenant_id, sid)
);

ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE public.sessions FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tenant_isolation ON public.sessions FOR ALL TO affidavit_app
  USING (tenant_id = app_tenant_id()) WITH CHECK (tenant_id = app_tenant_id());
--> statement-breakpoint
DO $$
BEGIN
  EXECUTE format('CREATE POLICY owner_access ON public.sessions FOR ALL TO %I USING (true) WITH CHECK (true)', current_user);
END
$$;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sessions TO affidavit_app;
--> statement-breakpoint
CREATE INDEX sessions_subject_idx ON public.sessions (tenant_id, subject, last_seen_at);
