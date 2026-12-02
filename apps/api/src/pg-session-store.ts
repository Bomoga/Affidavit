import { randomBytes } from 'node:crypto';
import { TenantId } from '@affidavit/contracts';
import type { AppPool } from '@affidavit/db';
import type { PoolClient } from 'pg';
import {
  SESSION_ABSOLUTE_TTL_MS,
  SESSION_IDLE_TTL_MS,
  SESSIONS_PER_SUBJECT,
  SESSIONS_PER_TENANT,
  type SessionRecord,
  type SessionStore,
} from './session-store.js';

/**
 * Postgres-backed SessionStore. Sessions survive API restarts (the platform recycles the API
 * container roughly every minute in the preview), unlike the in-process MemorySessionStore which
 * loses every session on restart. The table has tenant_id with forced RLS; every query runs
 * inside a transaction with app.tenant_id set, so a session lookup is always scoped to the tenant
 * the signed cookie names.
 *
 * Capacity is per subject (5) and per tenant (100), enforced within the tenant's own RLS scope.
 * The global ceiling (10,000) is not enforced here: the app role sees only one tenant at a time,
 * so a cross-tenant count is impossible under RLS. Expired sessions are removed lazily on use and
 * peek, and the tenant's expired sessions on every sign-in (the MemorySessionStore's timer sweep
 * is a no-op here).
 *
 * The app role has no DELETE on sessions (packages/db migration 0014): ending a session sets
 * revoked_at, which is final, and purge_revoked_sessions() then deletes only revoked rows of the
 * tenant in the transaction.
 */
export class PgSessionStore implements SessionStore {
  constructor(private readonly pool: AppPool) {}

  private async withTenantTx<T>(
    tenantId: string,
    fn: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    const tenant = TenantId.parse(tenantId);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("select set_config('app.tenant_id', $1, true)", [tenant]);
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      try {
        await client.query('DISCARD ALL');
      } catch {
        // ignore
      }
      client.release();
    }
  }

  /**
   * Ends sessions by revoking them (the app role has no DELETE on any tenant table; migration
   * 0014), then removes this tenant's revoked rows through purge_revoked_sessions(), which deletes
   * only rows that are already revoked.
   */
  private async purge(q: PoolClient): Promise<void> {
    await q.query('SELECT public.purge_revoked_sessions()');
  }

  async create(tenantId: string, subject: string, now: number): Promise<string> {
    return this.withTenantTx(tenantId, async (q) => {
      // 1. The tenant's expired sessions (RLS scopes every statement to this tenant).
      await q.query(
        `UPDATE public.sessions SET revoked_at = $1
         WHERE revoked_at IS NULL AND ($1 - created_at >= $2 OR $1 - last_seen_at >= $3)`,
        [now, SESSION_ABSOLUTE_TTL_MS, SESSION_IDLE_TTL_MS],
      );

      // 2. Per-subject cap: keep this subject's newest cap - 1 live sessions.
      await q.query(
        `UPDATE public.sessions SET revoked_at = $1
         WHERE revoked_at IS NULL AND subject = $2 AND sid NOT IN (
           SELECT sid FROM public.sessions WHERE revoked_at IS NULL AND subject = $2
           ORDER BY created_at DESC, sid DESC LIMIT $3)`,
        [now, subject, SESSIONS_PER_SUBJECT - 1],
      );

      // 3. Per-tenant cap: keep the tenant's cap - 1 most recently used live sessions.
      await q.query(
        `UPDATE public.sessions SET revoked_at = $1
         WHERE revoked_at IS NULL AND sid NOT IN (
           SELECT sid FROM public.sessions WHERE revoked_at IS NULL
           ORDER BY last_seen_at DESC, sid DESC LIMIT $2)`,
        [now, SESSIONS_PER_TENANT - 1],
      );

      await this.purge(q);

      // 4. Insert the new session.
      const sid = randomBytes(32).toString('base64url');
      await q.query(
        `INSERT INTO public.sessions (tenant_id, sid, subject, created_at, last_seen_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [tenantId, sid, subject, now, now],
      );
      return sid;
    });
  }

  private expired(created: number, lastSeen: number, now: number): boolean {
    return now - created >= SESSION_ABSOLUTE_TTL_MS || now - lastSeen >= SESSION_IDLE_TTL_MS;
  }

  /** The live record for `sid`, or null (an expired one is revoked and purged). */
  private async live(
    q: PoolClient,
    sid: string,
    now: number,
  ): Promise<{ subject: string; created: number; lastSeen: number } | null> {
    const { rows } = await q.query<{ subject: string; created_at: string; last_seen_at: string }>(
      `SELECT subject, created_at, last_seen_at FROM public.sessions
       WHERE sid = $1 AND revoked_at IS NULL`,
      [sid],
    );
    if (rows.length === 0) return null;
    const r = rows[0]!;
    const created = Number(r.created_at);
    const lastSeen = Number(r.last_seen_at);
    if (this.expired(created, lastSeen, now)) {
      await q.query(
        `UPDATE public.sessions SET revoked_at = $1 WHERE sid = $2 AND revoked_at IS NULL`,
        [now, sid],
      );
      await this.purge(q);
      return null;
    }
    return { subject: r.subject, created, lastSeen };
  }

  async use(sid: string, tenantId: string, now: number): Promise<SessionRecord | null> {
    return this.withTenantTx(tenantId, async (q) => {
      const r = await this.live(q, sid, now);
      if (!r) return null;
      await q.query(
        `UPDATE public.sessions SET last_seen_at = $1 WHERE sid = $2 AND revoked_at IS NULL`,
        [now, sid],
      );
      return { tenantId, subject: r.subject, createdAt: r.created, lastSeenAt: now };
    });
  }

  async peek(sid: string, tenantId: string, now: number): Promise<SessionRecord | null> {
    return this.withTenantTx(tenantId, async (q) => {
      const r = await this.live(q, sid, now);
      if (!r) return null;
      return { tenantId, subject: r.subject, createdAt: r.created, lastSeenAt: r.lastSeen };
    });
  }

  async revoke(sid: string, tenantId: string): Promise<boolean> {
    try {
      return await this.withTenantTx(tenantId, async (q) => {
        const result = await q.query(
          `UPDATE public.sessions SET revoked_at = $1 WHERE sid = $2 AND revoked_at IS NULL`,
          [Date.now(), sid],
        );
        await this.purge(q);
        return (result.rowCount ?? 0) > 0;
      });
    } catch {
      return false;
    }
  }
}
