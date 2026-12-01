import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { openPool, startCase } from './packages/db/src/index.js';

const TENANT = 'github-89489194';
const REPO_URL = 'https://github.com/juice-shop/juice-shop';
const COMMIT = 'bbcf269708853b5b0456566e66f812e9104117cc';
const CASE_ID = `case-api-${randomUUID().slice(0, 12)}`;

const fixture = JSON.parse(readFileSync('./fixtures/casefiles/nodegoat-sqli-001.json', 'utf8'));
fixture.id = CASE_ID;
fixture.tenantId = TENANT;
fixture.target.repo = REPO_URL;
fixture.target.commit = COMMIT;

const budget = { maxInputTokens: 1_000_000, maxOutputTokens: 200_000, maxUsd: 5 };
const dbUrl = process.env.AFFIDAVIT_APP_DATABASE_URL!;

const pool = await openPool(dbUrl, 'affidavit_app');
try {
  await startCase(pool, fixture, budget, { juryEnabled: false });
  console.log(`Case created: ${CASE_ID}`);
} catch (err) {
  console.error('Failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
