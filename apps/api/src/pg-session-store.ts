import { randomBytes } from 'node:crypto';
import { TenantId } from '@affidavit/contracts';
import { sql } from 'drizzle-orm';
import type { AppPool } from '@affidavit/db';
import {
  SESSION_ABSOLUTE_TTL_MS,
  SESSION_IDLE_TTL_MS,
  SESSIONS_PER_SUBJECT,
  SESSIONS_PER_TENANT,
  SessionCapacityError,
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
 * peek (the MemorySessionStore's timer sweep is a no-op here).
 */
export class PgSessionStore implements SessionStore {
  constructor(private readonly pool: AppPool) {}

  private async withTenantTx<T>(
    tenantId: string,
    fn: (client: import('pg').PoolClient) => Promise<T>,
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

  async create(tenantId: string, subject: string, now: number): Promise<string> {
    return this.withTenantTx(tenantId, async (q) => {
      // 1. Delete this subject's expired sessions.
      await q.query(
        `DELETE FROM sessions WHERE subject = $1 AND ($2 - created_at >= $3 OR $2 - last_seen_at >= $4)`,
        [subject, now, SESSION_ABSOLUTE_TTL_MS, SESSION_IDLE_TTL_MS],
      );

      // 2. Enforce per-subject cap: remove the oldest down to cap - 1.
      const { rows: subjRows } = await q.query<{ sid: string }>(
        `SELECT sid FROM sessions WHERE subject = $1 ORDER BY last_seen_at ASC`,
        [subject],
      );
      for (let i = 0; i <= subjRows.length - SESSIONS_PER_SUBJECT; i++) {
        await q.query(`DELETE FROM sessions WHERE sid = $1`, [subjRows[i]!.sid]);
      }

      // 3. Enforce per-tenant cap: remove the tenant's LRU down to cap - 1.
      const { rows: tenantRows } = await q.query<{ sid: string }>(
        `SELECT sid FROM sessions ORDER BY last_seen_at ASC`,
      );
      for (let i = 0; i <= tenantRows.length - SESSIONS_PER_TENANT; i++) {
        await q.query(`DELETE FROM sessions WHERE sid = $1`, [tenantRows[i]!.sid]);
      }

      // 4. Insert the new session.
      const sid = randomBytes(32).toString('base64url');
      await q.query(
        `INSERT INTO sessions (tenant_id, sid, subject, created_at, last_seen_at) VALUES ($1, $2, $3, $4, $5)`,
        [tenantId, sid, subject, now, now],
      );
      return sid;
    });
  }

  private expired(created: number, lastSeen: number, now: number): boolean {
    return now - created >= SESSION_ABSOLUTE_TTL_MS || now - lastSeen >= SESSION_IDLE_TTL_MS;
  }

  async use(sid: string, tenantId: string, now: number): Promise<SessionRecord | null> {
    return this.withTenantTx(tenantId, async (q) => {
      const { rows } = await q.query<{ subject: string; created_at: string; last_seen_at: string }>(
        `SELECT subject, created_at, last_seen_at FROM sessions WHERE sid = $1`,
        [sid],
      );
      if (rows.length === 0) return null;
      const r = rows[0]!;
      const created = Number(r.created_at);
      const lastSeen = Number(r.last_seen_at);
      if (this.expired(created, lastSeen, now)) {
        await q.query(`DELETE FROM sessions WHERE sid = $1`, [sid]);
        return null;
      }
      await q.query(`UPDATE sessions SET last_seen_at = $1 WHERE sid = $2`, [now, sid]);
      return { tenantId, subject: r.subject, createdAt: created, lastSeenAt: now };
    });
  }

  async peek(sid: string, tenantId: string, now: number): Promise<SessionRecord | null> {
    return this.withTenantTx(tenantId, async (q) => {
      const { rows } = await q.query<{ subject: string; created_at: string; last_seen_at: string }>(
        `SELECT subject, created_at, last_seen_at FROM sessions WHERE sid = $1`,
        [sid],
      );
      if (rows.length === 0) return null;
      const r = rows[0]!;
      const created = Number(r.created_at);
      const lastSeen = Number(r.last_seen_at);
      if (this.expired(created, lastSeen, now)) {
        await q.query(`DELETE FROM sessions WHERE sid = $1`, [sid]);
        return null;
      }
      return { tenantId, subject: r.subject, createdAt: created, lastSeenAt: lastSeen };
    });
  }

  async revoke(sid: string, tenantId: string): Promise<boolean> {
    try {
      return await this.withTenantTx(tenantId, async (q) => {
        const result = await q.query(`DELETE FROM sessions WHERE sid = $1`, [sid]);
        return (result.rowCount ?? 0) > 0;
      });
    } catch {
      return false;
    }
  }
}
