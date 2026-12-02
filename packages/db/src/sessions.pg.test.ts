import { expect, it } from 'vitest';
import pg from 'pg';
import { describePg, useTestDatabase } from './test-support.js';

const A = 'tenant-sa';
const B = 'tenant-sb';

/**
 * The sessions table (migrations 0013, 0014) keeps the package rule that the application role has
 * no DELETE on a tenant table: a session ends by setting revoked_at, and purge_revoked_sessions()
 * removes only rows of the transaction's tenant that are already revoked.
 */
describePg('sessions: revoke, never delete', () => {
  const db = useTestDatabase([A, B]);

  /** Runs `fn` as the application role with `tenant` set, in a transaction that commits. */
  async function asApp<T>(tenant: string | null, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
    const c = await db().app.connect();
    try {
      await c.query('begin');
      if (tenant !== null) await c.query(`select set_config('app.tenant_id', $1, true)`, [tenant]);
      const out = await fn(c);
      await c.query('commit');
      return out;
    } catch (err) {
      await c.query('rollback');
      throw err;
    } finally {
      await c.query('discard all');
      c.release();
    }
  }

  async function insert(tenant: string, sid: string): Promise<void> {
    await asApp(tenant, (c) =>
      c.query(
        `insert into sessions (tenant_id, sid, subject, created_at, last_seen_at)
         values ($1, $2, 'u-1', 1000, 1000)`,
        [tenant, sid],
      ),
    );
  }

  async function allSids(): Promise<string[]> {
    const { rows } = await db().admin.query<{ sid: string }>(
      `select sid from public.sessions order by sid`,
    );
    return rows.map((r) => r.sid);
  }

  it('the application role cannot delete, truncate or change identity columns', async () => {
    await insert(A, 'a-fixed');
    await expect(asApp(A, (c) => c.query(`delete from sessions`))).rejects.toThrow(
      /permission denied/,
    );
    await expect(asApp(A, (c) => c.query(`truncate sessions`))).rejects.toThrow(
      /permission denied/,
    );
    for (const col of ['tenant_id', 'sid', 'subject', 'created_at']) {
      const value = col === 'created_at' ? '5000' : `'x'`;
      await expect(
        asApp(A, (c) => c.query(`update sessions set ${col} = ${value} where sid = 'a-fixed'`)),
        col,
      ).rejects.toThrow(/permission denied/);
    }
    await asApp(A, (c) => c.query(`update sessions set last_seen_at = 2000 where sid = 'a-fixed'`));
    expect(await allSids()).toContain('a-fixed');
  });

  it('a session cannot start revoked, and a revoked session is final', async () => {
    await expect(
      asApp(A, (c) =>
        c.query(
          `insert into sessions (tenant_id, sid, subject, created_at, last_seen_at, revoked_at)
           values ($1, 'a-born-revoked', 'u-1', 1, 1, 1)`,
          [A],
        ),
      ),
    ).rejects.toThrow(/cannot start revoked/);
    await insert(A, 'a-final');
    await asApp(A, (c) => c.query(`update sessions set revoked_at = 3000 where sid = 'a-final'`));
    await expect(
      asApp(A, (c) => c.query(`update sessions set revoked_at = null where sid = 'a-final'`)),
    ).rejects.toThrow(/revoked session is final/);
    await expect(
      asApp(A, (c) => c.query(`update sessions set last_seen_at = 9000 where sid = 'a-final'`)),
    ).rejects.toThrow(/revoked session is final/);
  });

  it('purge removes only revoked rows of the current tenant', async () => {
    await insert(A, 'a-live');
    await insert(A, 'a-gone');
    await insert(B, 'b-live');
    await insert(B, 'b-revoked');
    await asApp(A, (c) => c.query(`update sessions set revoked_at = 1 where sid = 'a-gone'`));
    await asApp(B, (c) => c.query(`update sessions set revoked_at = 1 where sid = 'b-revoked'`));
    const purged = await asApp(A, (c) =>
      c.query<{ n: number }>(`select purge_revoked_sessions() as n`),
    );
    // a-gone and a-final (revoked in the previous test).
    expect(purged.rows[0]!.n).toBe(2);
    const left = await allSids();
    expect(left).toEqual(expect.arrayContaining(['a-fixed', 'a-live', 'b-live', 'b-revoked']));
    expect(left).not.toContain('a-gone');
    expect(left).not.toContain('a-final');
  });

  it('purge refuses when no tenant is set', async () => {
    await expect(asApp(null, (c) => c.query(`select purge_revoked_sessions()`))).rejects.toThrow(
      /no tenant set/,
    );
  });

  it('the owner sees no live session and cannot insert or revive one', async () => {
    const owner = new pg.Pool({ connectionString: db().ownerUrl, max: 1 });
    try {
      expect((await owner.query(`select sid from public.sessions`)).rows).toEqual([]);
      const c = await owner.connect();
      try {
        await c.query('begin');
        await c.query(`select set_config('app.tenant_id', $1, true)`, [B]);
        // Only B's revoked row is visible to the owner, and only for the purge.
        const seen = await c.query<{ sid: string }>(`select sid from public.sessions`);
        expect(seen.rows.map((r) => r.sid)).toEqual(['b-revoked']);
        await expect(
          c.query(
            `insert into public.sessions (tenant_id, sid, subject, created_at, last_seen_at)
             values ($1, 'owner-made', 'u-1', 1, 1)`,
            [B],
          ),
        ).rejects.toThrow(/row-level security/);
      } finally {
        await c.query('rollback');
        c.release();
      }
    } finally {
      await owner.end();
    }
  });
});
