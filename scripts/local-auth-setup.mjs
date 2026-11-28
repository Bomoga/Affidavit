// Local GitHub sign-in setup: a persistent Postgres for apps/api in github auth mode.
//
//   node scripts/local-auth-setup.mjs                 (from the repo root)
//   node scripts/local-auth-setup.mjs --prepare-only  (only fill in .env, start nothing)
//
// 1. Fills in .env (gitignored): every key below that is missing or empty gets a generated or
//    default value; keys that already have a value are left alone, and so is every other line.
//    GITHUB_OAUTH_CLIENT_ID and GITHUB_OAUTH_CLIENT_SECRET are never filled in: copy them from
//    your GitHub OAuth app, whose callback URL is http://127.0.0.1:3000/auth/github/callback.
// 2. Starts docker/compose.yaml as compose project "affidavit-local" (kept between runs, unlike
//    `pnpm demo`).
// 3. Runs scripts/demo-db-setup.ts: roles, migrations, role passwords and the tenant
//    github-<your GitHub user id>, which the API requires before it creates a session. The id
//    comes from LOCAL_TENANT if set (e.g. LOCAL_TENANT=github-123), otherwise from `gh api user`.
//
// No secret value is ever printed; only key names. Run steps 2 and 3 once: a second run fails at
// bootstrapRoles because the roles already exist. To start over:
//   docker compose -p affidavit-local down -v
// `pnpm demo` uses 127.0.0.1:5432 too, so stop one before starting the other.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_FILE = process.env.LOCAL_ENV_FILE || join(root, '.env');
const COMPOSE = ['compose', '-f', join(root, 'docker', 'compose.yaml'), '-p', 'affidavit-local'];
const prepareOnly = process.argv.includes('--prepare-only');

const hex = (n) => randomBytes(n).toString('hex');
const dbUrl = (user, pw) => `postgres://${user}:${pw}@127.0.0.1:5432/affidavit`;

// ---- 1. .env -------------------------------------------------------------------------------

const KEY_RE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/;
const unquote = (v) => {
  const t = v.trim();
  return /^(["']).*\1$/.test(t) ? t.slice(1, -1) : t;
};

const original = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, 'utf8').replace(/^\uFEFF/, '') : '';
const eol = original.includes('\r\n') ? '\r\n' : '\n';
const lines = original === '' ? [] : original.split(/\r?\n/);
if (lines.length > 0 && lines.at(-1) === '') lines.pop();

/** key -> index of its last line, and the current values. */
const index = new Map();
const values = new Map();
lines.forEach((line, i) => {
  const m = KEY_RE.exec(line);
  if (m) {
    index.set(m[1], i);
    values.set(m[1], unquote(m[2]));
  }
});

const changed = [];
const appended = [];
function set(key, value) {
  values.set(key, value);
  const line = `${key}=${value}`;
  if (index.has(key)) lines[index.get(key)] = line;
  else {
    appended.push(line);
    index.set(key, -1);
  }
  changed.push(key);
}
const empty = (key) => !values.get(key);

const generated = new Set();
for (const key of [
  'POSTGRES_PASSWORD',
  'LOCAL_DB_OWNER_PASSWORD',
  'LOCAL_DB_APP_PASSWORD',
  'LOCAL_DB_WORKER_PASSWORD',
]) {
  if (empty(key)) {
    set(key, hex(24));
    generated.add(key);
  }
}
// A database URL must carry the password the role is given, so it is rewritten whenever that
// password was just generated.
const appUrl = dbUrl('affidavit_app', values.get('LOCAL_DB_APP_PASSWORD'));
const workerUrl = dbUrl('affidavit_worker', values.get('LOCAL_DB_WORKER_PASSWORD'));
if (empty('AFFIDAVIT_APP_DATABASE_URL') || generated.has('LOCAL_DB_APP_PASSWORD')) {
  set('AFFIDAVIT_APP_DATABASE_URL', appUrl);
}
if (empty('AFFIDAVIT_WORKER_DATABASE_URL') || generated.has('LOCAL_DB_WORKER_PASSWORD')) {
  set('AFFIDAVIT_WORKER_DATABASE_URL', workerUrl);
}
if (empty('AFFIDAVIT_SESSION_SECRET') || values.get('AFFIDAVIT_SESSION_SECRET').length < 32) {
  set('AFFIDAVIT_SESSION_SECRET', hex(32));
}

const DEFAULTS = {
  AFFIDAVIT_AUTH: 'github',
  AFFIDAVIT_API_STORE: 'postgres',
  AFFIDAVIT_WEB_ORIGINS: 'http://127.0.0.1:5173,http://localhost:5173',
  AFFIDAVIT_GITHUB_OAUTH_REDIRECT_URL: 'http://127.0.0.1:3000/auth/github/callback',
  AFFIDAVIT_GITHUB_POST_LOGIN_URL: 'http://127.0.0.1:5173',
};
for (const [key, value] of Object.entries(DEFAULTS)) if (empty(key)) set(key, value);

const OAUTH_KEYS = ['GITHUB_OAUTH_CLIENT_ID', 'GITHUB_OAUTH_CLIENT_SECRET'];
const missingOauth = OAUTH_KEYS.filter((key) => !index.has(key));
if (missingOauth.length > 0) {
  appended.push(
    '# From your GitHub OAuth app. The API refuses to start without them.',
    ...missingOauth.map((key) => `${key}=`),
  );
}

if (changed.length > 0 || appended.length > 0) {
  const out = [...lines];
  if (appended.length > 0) {
    if (out.length > 0 && out.at(-1).trim() !== '') out.push('');
    out.push('# Added by scripts/local-auth-setup.mjs', ...appended);
  }
  writeFileSync(ENV_FILE, out.join(eol) + eol);
  console.log(`[local] .env: set ${changed.length ? changed.join(', ') : 'nothing'}`);
} else {
  console.log('[local] .env: already complete');
}
for (const key of OAUTH_KEYS.filter(empty)) {
  console.log(`[local] .env: ${key} is still empty; paste it before starting the API`);
}
if (prepareOnly) process.exit(0);

// ---- Tenant --------------------------------------------------------------------------------

function githubTenant() {
  if (process.env.LOCAL_TENANT) return process.env.LOCAL_TENANT;
  const r = spawnSync('gh', ['api', 'user', '--jq', '.id'], { encoding: 'utf8' });
  const id = r.status === 0 ? r.stdout.trim() : '';
  if (!/^[0-9]{1,20}$/.test(id)) {
    console.error(
      '[local] could not read your GitHub user id with `gh api user`; set LOCAL_TENANT=github-<id>',
    );
    process.exit(1);
  }
  return `github-${id}`;
}
const TENANT = githubTenant();

// ---- 2. Postgres ---------------------------------------------------------------------------

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { cwd: root, encoding: 'utf8', ...opts });
}

const adminPw = values.get('POSTGRES_PASSWORD');
const ownerPw = values.get('LOCAL_DB_OWNER_PASSWORD');
const appPw = values.get('LOCAL_DB_APP_PASSWORD');
const workerPw = values.get('LOCAL_DB_WORKER_PASSWORD');

console.log('[local] starting Postgres (compose project affidavit-local, 127.0.0.1:5432)');
const up = run('docker', [...COMPOSE, 'up', '-d', '--wait'], {
  stdio: 'inherit',
  env: { ...process.env, POSTGRES_PASSWORD: adminPw },
});
if (up.status !== 0) {
  console.error('[local] docker compose up failed');
  process.exit(1);
}

let ready = false;
for (let i = 0; i < 30 && !ready; i++) {
  const r = run('docker', [...COMPOSE, 'exec', '-T', 'postgres', 'pg_isready', '-U', 'affidavit'], {
    env: { ...process.env, POSTGRES_PASSWORD: adminPw },
  });
  if (r.status === 0) ready = true;
  else await new Promise((res) => setTimeout(res, 1000));
}
if (!ready) {
  console.error('[local] Postgres did not become ready in 30 s');
  process.exit(1);
}

// ---- 3. Roles, migrations, tenant ----------------------------------------------------------

console.log(`[local] creating roles, migrations and tenant ${TENANT}`);
const setup = run(process.execPath, ['--import', 'tsx', 'scripts/demo-db-setup.ts'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    DEMO_ADMIN_URL: dbUrl('affidavit', adminPw),
    DEMO_OWNER_URL: dbUrl('affidavit_owner', ownerPw),
    DEMO_OWNER_PW: ownerPw,
    DEMO_APP_PW: appPw,
    DEMO_WORKER_PW: workerPw,
    DEMO_TENANT: TENANT,
  },
});
if (setup.status !== 0) process.exit(1);
console.log('[local] done. Fill in the GitHub OAuth keys in .env if empty, then start the API.');
