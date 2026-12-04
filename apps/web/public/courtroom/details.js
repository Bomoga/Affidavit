/*
 * Developer details for the courtroom's Details popup (classic script, no bundler).
 *
 *   window.AffidavitDetails = { caseId, exhibits, ballots, stages }
 *
 * SAMPLE DATA. This is the record of one worked case, the NodeGoat `$where` injection in the
 * allocations route, written out stage by stage. It is not a recorded trial. Anything a real run
 * would measure (time, cost, tokens, confidence, test counts, scores we do not hold) is the
 * literal placeholder [metric]. The popup tags all of it "sample data".
 *
 * Copied from the repo, unchanged:
 *   fixtures/casefiles/nodegoat-nosqli-where-001.json      case id, commit, candidate and score
 *                                                          inputs, route, redactions, code slices
 *   packages/corpus/data/nodegoat/{pin,app}.json           repo url, tree, label, safe variant
 *   packages/judge/witnesses/nodegoat-nosqli-allocations-where.witness.ts   the witness
 *   packages/judge/src/jail/nodegoat.integration.test.ts   the witness parameter space
 *   packages/discovery/src/arraign/index.ts                score weights and the floor
 *   apps/web/src/terminal/sampleView.ts                    exhibit ids, ballots, bundle hash
 *   fixtures/trials/escalated-001.events.json              the escalation record and rulings
 *   apps/web/src/model/caseView.ts                         the reviewer's next steps
 * Written for this page (illustrative, kept consistent with the above): the other candidates,
 * the counterexample inputs, the Remedy patch, the verify record, the dismissal record and the
 * bundle listing.
 *
 * Shape: stages[stageId].tabs[] = { tab, name, items[] }. An item is one of
 *   { fact: key, label, value }             one labelled value
 *   { note: text }                          a sentence of context
 *   { table: key, caption, cols, rows }     rows of strings
 *   { code: key, title, text }              a code block
 *   { diff: key, title, text }              a unified diff
 * `key` is the field a live run may replace; apps/web/src/model/courtroomDetails.ts builds those
 * from the event stream and a test keeps the two files in step. All of it is rendered as text.
 */
(function (root) {
  'use strict';

  const CASE = 'case-nodegoat-nosqli-where-001';
  const CAND = 'cand-928da6f478e4389f';
  const RULE = 'affidavit.injection.nosql-where-template';
  const W = 'exhibit-witness-001';
  const W2 = 'exhibit-witness-002';
  const CX = 'exhibit-counterexample-001';
  const P = 'exhibit-patch-001';
  const FLOOR = '0.7';
  const M = '[metric]';

  /* Every exhibit the sample record holds. A ballot or verdict may cite only these. */
  const exhibits = [
    { id: W, kind: 'witness', author: 'defense', state: 'admitted' },
    { id: CX, kind: 'counterexample', author: 'prosecution', state: 'admitted' },
    { id: P, kind: 'patch', author: 'remedy', state: 'accepted by the Judge' },
    { id: W2, kind: 'witness', author: 'defense', state: 'escalated ending only: not admitted' },
  ];

  /* apps/web/src/terminal/sampleView.ts, without its layout-only confidence numbers. */
  const ballots = [
    {
      jurorId: 'juror-security-1',
      lens: 'security',
      question: 'severity',
      vote: 'high',
      cites: [W, CX],
      inputVariant: 'ordering-a',
    },
    {
      jurorId: 'juror-maintainability-1',
      lens: 'maintainability',
      question: 'fix-minimality',
      vote: 'minimal',
      cites: [P],
      inputVariant: 'ordering-b',
    },
    {
      jurorId: 'juror-blast-radius-1',
      lens: 'blast-radius',
      question: 'merge-risk',
      vote: 'low',
      cites: [P],
      inputVariant: 'raw-results-only',
    },
  ];
  const verdictCites = [W, CX, P];

  const SLICE_ROUTE =
    '    this.displayAllocations = (req, res, next) => {\n\n\n\n\n        const {\n            userId\n        } = req.params;\n        const {\n            threshold\n        } = req.query;\n\n        allocationsDAO.getByUserIdAndThreshold(userId, threshold, (err, allocations) => {\n            if (err) return next(err);\n            return res.render("allocations", {\n                userId,\n                allocations,\n                environmentalScripts\n            });\n        });\n    };';
  const SLICE_DAO =
    '    this.getByUserIdAndThreshold = (userId, threshold, callback) => {\n        const parsedUserId = parseInt(userId);\n\n        const searchCriteria = () => {\n\n            if (threshold) {\n\n\n\n\n\n\n\n\n\n\n\n\n\n\n                return {\n                    $where: `this.userId == ${parsedUserId} && this.stocks > \'${threshold}\'`\n                };\n            }\n            return {\n                userId: parsedUserId\n            };\n        };\n\n        allocationsCol.find(searchCriteria()).toArray((err, allocations) => {\n            if (err) return callback(err, null);\n            if (!allocations.length) return callback("[text removed]", null);\n\n            let doneCounter = 0;\n            const userAllocations = [];\n\n            allocations.forEach( alloc => {\n                userDAO.getUserById(alloc.userId, (err, user) => {\n                    if (err) return callback(err, null);\n\n                    alloc.userName = user.userName;\n                    alloc.firstName = user.firstName;\n                    alloc.lastName = user.lastName;\n\n                    doneCounter += 1;\n                    userAllocations.push(alloc);\n\n                    if (doneCounter === allocations.length) {\n                        callback(null, userAllocations);\n                    }\n                });\n            });\n        });\n    };';
  const CANDIDATE_JSON =
    '{\n  "schemaVersion": 1,\n  "id": "cand-928da6f478e4389f",\n  "tool": "semgrep",\n  "ruleId": "affidavit.injection.nosql-where-template",\n  "cls": "injection",\n  "file": "app/data/allocations-dao.js",\n  "range": {\n    "startLine": 77,\n    "endLine": 79\n  },\n  "reachability": "reachable",\n  "score": 0.77,\n  "scoreInputs": {\n    "reachability": 1,\n    "sinkType": 0.9,\n    "noAuthOnPath": 0,\n    "toolAgreement": 0.5\n  },\n  "toolAgreement": 1\n}';
  const WITNESS =
    "// Hand-written witness family (Lane 2, Phase 1) for corpus label nodegoat-nosqli-allocations-where\n// (the gate case): the `threshold` query parameter is interpolated into a MongoDB `$where` string,\n// so a quote ends the comparison and the rest runs as JavaScript in the query.\n//\n// Logged in as user1, the witness asks for user1's own allocations with an injected threshold and\n// passes only when allocations of other users come back. On the safe variant (threshold parsed as\n// an integer) the query stays scoped to user1, so every parameter fails.\nimport { expect } from 'vitest';\nimport { witness } from '@affidavit/witness';\n\ninterface Params {\n  payload: string;\n}\n\nconst OWN_ID = 2; // user1, \"John Doe\"\nconst OTHERS = ['Will Smith', 'Node Goat Admin'];\n\nwitness<Params>(async ({ payload }, { target }) => {\n  expect(target).not.toBeNull();\n  const base = target!.url;\n\n  const login = await fetch(`${base}/login`, {\n    method: 'POST',\n    redirect: 'manual',\n    headers: { 'content-type': 'application/x-www-form-urlencoded' },\n    body: new URLSearchParams({ userName: 'user1', password: 'User1_123' }).toString(),\n  });\n  expect(login.status).toBe(302);\n  const cookie = login.headers\n    .getSetCookie()\n    .map((c) => c.split(';')[0])\n    .join('; ');\n\n  const res = await fetch(\n    `${base}/allocations/${OWN_ID}?threshold=${encodeURIComponent(payload)}`,\n    { headers: { cookie }, redirect: 'manual' },\n  );\n  expect(res.status).toBe(200);\n  const html = await res.text();\n  const leaked = OTHERS.filter((name) => html.includes(`Asset Allocations for ${name}`));\n  expect(leaked.length).toBeGreaterThan(0);\n});\n";
  const WITNESS_PARAMS =
    "[\n  {\n    name: 'payload',\n    values: [\n      \"1'; return 1 == '1\",\n      \"0'; return true; var x = '\",\n      \"99'; return this.userId != 2; var y = '\",\n    ],\n  },\n]";

  const COUNTER_INPUTS = [
    "5'; return this.userId == 1; var z = '",
    "' || '1' == '1",
    "0'||this.userId!=2||'",
  ];
  const COUNTER_PARAMS = [
    '// ' + CX + ': the harness of ' + W + ', with new values for `payload`',
    '[',
    '  {',
    "    name: 'payload',",
    '    values: [',
  ]
    .concat(COUNTER_INPUTS.map((v) => '      ' + JSON.stringify(v) + ','))
    .concat(['    ],', '  },', ']'])
    .join('\n');

  const PATCH = [
    'diff --git a/app/data/allocations-dao.js b/app/data/allocations-dao.js',
    '--- a/app/data/allocations-dao.js',
    '+++ b/app/data/allocations-dao.js',
    '@@ -75,7 +75,9 @@ const AllocationsDAO = function(db){',
    '                 throw `The user supplied threshold: ${parsedThreshold} was not valid.`;',
    '                 */',
    '+                const parsedThreshold = parseInt(threshold, 10);',
    '                 return {',
    "-                    $where: `this.userId == ${parsedUserId} && this.stocks > '${threshold}'`",
    '+                    userId: parsedUserId,',
    '+                    stocks: { $gt: parsedThreshold }',
    '                 };',
    '             }',
    '             return {',
    'diff --git a/test/unit/allocations-threshold.test.js b/test/unit/allocations-threshold.test.js',
    'new file mode 100644',
    '--- /dev/null',
    '+++ b/test/unit/allocations-threshold.test.js',
    '@@ -0,0 +1,19 @@',
    '+const assert = require("assert");',
    '+const { AllocationsDAO } = require("../../app/data/allocations-dao");',
    '+',
    '+describe("getByUserIdAndThreshold", () => {',
    '+    it("sends the threshold as a number, never as query code", () => {',
    '+        let seen;',
    '+        const col = {',
    '+            find: criteria => {',
    '+                seen = criteria;',
    '+                return { toArray: done => done(null, []) };',
    '+            }',
    '+        };',
    '+        const dao = new AllocationsDAO({ collection: () => col });',
    '+        dao.getByUserIdAndThreshold("2", "1\'; return 1 == \'1", () => {});',
    '+',
    '+        assert.deepStrictEqual(seen, { userId: 2, stocks: { $gt: 1 } });',
    '+        assert.strictEqual("$where" in seen, false);',
    '+    });',
    '+});',
    '',
  ].join('\n');

  const VERIFY_JSON = JSON.stringify(
    {
      schemaVersion: 1,
      patchExhibitId: P,
      familyFlipped: true,
      suitePassed: true,
      rescanClean: true,
      counterexamples: [{ exhibitId: CX, survived: false }],
    },
    null,
    2,
  );
  const DISMISSAL_JSON = JSON.stringify(
    {
      schemaVersion: 1,
      candidateId: 'cand-[id]',
      reason: 'no-admissible-witness-below-floor',
      detail: 'no admissible witness after the Defense attempts, and the score is below the floor',
    },
    null,
    2,
  );
  const ESCALATION_JSON = JSON.stringify(
    {
      schemaVersion: 1,
      caseId: CASE,
      reason: 'no-admissible-witness-above-floor',
      detail: 'second Defense attempt produced no admissible witness',
    },
    null,
    2,
  );
  const REPLAY = [
    '# From packages/evidence.',
    '',
    '# 1. Check the bundle and its attestation from the files alone (needs cosign).',
    'pnpm verify <bundle> <attestation> --keys <keys.json>',
    '',
    '# 2. Replay through the real Judge on a sandbox host. The targets are rebuilt and must',
    "#    match the bundle's digests, and every exhibit must give the recorded result again.",
    'pnpm replay:host <bundle> --work-root <dir> --vulnerable <dir> --safe <dir>',
  ].join('\n');

  const SUMMARY = 'Summary';

  const stages = {
    intake: {
      tabs: [
        {
          tab: 'summary',
          name: SUMMARY,
          items: [
            { fact: 'caseId', label: 'Case', value: CASE },
            {
              fact: 'repo',
              label: 'Repository',
              value: 'repo-nodegoat (https://github.com/OWASP/NodeGoat.git)',
            },
            {
              fact: 'commit',
              label: 'Pinned commit',
              value: 'c5cb68a7084e4ae7dcc60e6a98768720a81841e8',
            },
            { fact: 'tree', label: 'Tree', value: '839d7b6856ec6da992d649b2423d5f9fcefdcf1f' },
            { fact: 'variant', label: 'Variant on trial', value: 'vulnerable' },
            {
              fact: 'safeVariant',
              label: 'Known-safe variant',
              value: 'the same commit with corpus patch safe-allocations-where-int applied',
            },
            { fact: 'stack', label: 'Stack', value: 'express + mongodb' },
            {
              fact: 'boot',
              label: 'Boot recipe',
              value: 'compose: docker-compose.yml, service web, port 4000, health route /login',
            },
            {
              note: 'The clone is pinned to one commit, so every later stage and every replay reads the same tree.',
            },
          ],
        },
        {
          tab: 'evidence',
          name: 'Redactions',
          items: [
            {
              note: 'Gitleaks runs before any agent reads a line. Each finding is swapped for a placeholder and written to the redaction map, so agents and the record only ever hold the placeholder.',
            },
            {
              table: 'redactions',
              caption: 'Redaction map',
              cols: ['File', 'Lines', 'Kind', 'Placeholder'],
              rows: [
                ['artifacts/cert/server.key', '1 to 15', 'private-key', '[REDACTED:private-key:1]'],
                [
                  'config/env/development.js',
                  '6',
                  'generic-api-key',
                  '[REDACTED:generic-api-key:2]',
                ],
                ['config/env/test.js', '6', 'generic-api-key', '[REDACTED:generic-api-key:2]'],
              ],
            },
          ],
        },
      ],
    },

    map: {
      tabs: [
        {
          tab: 'summary',
          name: SUMMARY,
          items: [
            { fact: 'route', label: 'Route', value: 'GET /allocations/:userId' },
            {
              fact: 'handler',
              label: 'Handler',
              value: 'displayAllocations in app/routes/allocations.js, lines 11 to 31',
            },
            {
              fact: 'middleware',
              label: 'Middleware',
              value: 'isLoggedIn (the route needs a signed-in user)',
            },
            {
              fact: 'tainted',
              label: 'Tainted parameter',
              value: 'req.query.threshold, read in app/routes/allocations.js lines 19 to 21',
            },
            {
              fact: 'sink',
              label: 'Sink',
              value:
                'a MongoDB $where string built by template in app/data/allocations-dao.js, lines 77 to 79',
            },
            { fact: 'rule', label: 'Reported by', value: 'semgrep rule ' + RULE },
            { fact: 'cls', label: 'Class', value: 'injection (CWE-943)' },
            { fact: 'reachability', label: 'Reachability', value: 'reachable' },
            {
              note: 'Semgrep and gitleaks run inside the gVisor sandbox. The route table and call graph come from tree-sitter. No model takes part in this stage.',
            },
          ],
        },
        {
          tab: 'code',
          name: 'Code',
          items: [
            {
              note: 'These slices are what the agents are given: comments stripped, line numbers kept, content marked untrusted. That is why the second slice has a run of blank lines.',
            },
            {
              code: 'sliceRoute',
              title: 'app/routes/allocations.js, lines 11 to 31 (source of the taint)',
              text: SLICE_ROUTE,
            },
            {
              code: 'sliceSink',
              title: 'app/data/allocations-dao.js, lines 57 to 110 (sink at 77 to 79)',
              text: SLICE_DAO,
            },
          ],
        },
      ],
    },

    arraign: {
      tabs: [
        {
          tab: 'summary',
          name: SUMMARY,
          items: [
            {
              fact: 'formula',
              label: 'Score formula',
              value:
                '0.4 x reachability + 0.3 x sinkType + 0.1 x noAuthOnPath + 0.2 x toolAgreement',
            },
            { fact: 'floor', label: 'Escalation floor', value: FLOOR },
            {
              fact: 'standing',
              label: 'Stands trial',
              value: CAND + ', score 0.77, at or above the floor',
            },
            {
              fact: 'inputs',
              label: 'Its inputs',
              value:
                'reachability 1 (a route reaches the sink), sinkType 0.9 (nosql-where), noAuthOnPath 0 (isLoggedIn guards the path), toolAgreement 0.5 (one tool reported it)',
            },
            {
              note: 'The score is a fixed formula over recorded inputs, so the same case file always gives the same number. No model takes part.',
            },
            {
              note: 'A candidate at or above the floor is never dismissed quietly: it gets an admissible witness, a second Defense attempt, or a human reviewer.',
            },
          ],
        },
        {
          tab: 'evidence',
          name: 'Candidates',
          items: [
            {
              table: 'candidates',
              caption: 'Candidates at arraignment',
              cols: [
                'Candidate',
                'Reported as',
                'reachability',
                'sinkType',
                'noAuthOnPath',
                'toolAgreement',
                'Score',
                'Outcome',
                'Why',
              ],
              rows: [
                [
                  CAND,
                  RULE + ' at app/data/allocations-dao.js lines 77 to 79',
                  '1',
                  '0.9',
                  '0',
                  '0.5',
                  '0.77',
                  'to trial',
                  'reachable from GET /allocations/:userId and at or above the floor',
                ],
                [
                  'cand-[id]',
                  RULE + ' on a $where string that is a constant',
                  M,
                  M,
                  M,
                  M,
                  M,
                  'dismissed: negative-control',
                  'no request input reaches the string, the pattern of the corpus negative control',
                ],
                [
                  'cand-[id]',
                  'an osv advisory on a dependency',
                  M,
                  M,
                  M,
                  M,
                  M,
                  'dismissed: osv-no-path',
                  'no call path from any route to the affected function, and the score is below the floor',
                ],
              ],
            },
            {
              note: 'Only the first row is copied from the case file fixture. The two set-aside rows are illustrative, so their numbers are placeholders.',
            },
          ],
        },
        {
          tab: 'code',
          name: 'Record',
          items: [
            {
              code: 'candidate',
              title: 'Candidate record, as written to the case file',
              text: CANDIDATE_JSON,
            },
          ],
        },
      ],
    },

    defense: {
      tabs: [
        {
          tab: 'summary',
          name: SUMMARY,
          items: [
            { fact: 'witnessId', label: 'Witness exhibit', value: W + ', submitted by defense' },
            {
              fact: 'request',
              label: 'Request',
              value:
                'GET /allocations/2?threshold=<payload>, signed in as the seeded account user1',
            },
            {
              fact: 'passesWhen',
              label: 'Passes when',
              value: "another user's allocations come back in the page",
            },
            {
              fact: 'family',
              label: 'Family',
              value: 'three values of payload, each ending the $where comparison a different way',
            },
            {
              table: 'rulings',
              caption: 'Judge result on both builds',
              cols: ['Exhibit', 'Vulnerable build', 'Known-safe variant', 'Family', 'Ruling'],
              rows: [
                [
                  W,
                  'every parameter passes',
                  'every parameter fails',
                  '3 of 3 parameters',
                  'admitted (differential)',
                ],
              ],
            },
            { fact: 'judgeTime', label: 'Judge run time', value: M },
            {
              note: 'Defense never runs code. It submits the witness, and the Judge, which is code and not a model, runs it in the sandbox against both builds.',
            },
          ],
        },
        {
          tab: 'code',
          name: 'Witness',
          items: [
            {
              code: 'witnessCode',
              title: 'nodegoat-nosqli-allocations-where.witness.ts',
              text: WITNESS,
            },
            { code: 'witnessParams', title: 'Parameter space', text: WITNESS_PARAMS },
          ],
        },
        {
          tab: 'evidence',
          name: 'Rules',
          items: [
            {
              table: 'rules',
              caption: 'Rules of evidence applied to ' + W,
              cols: ['Rule', 'What the Judge checked', 'Result'],
              rows: [
                ['schema', 'the submission parses as a witness with a parameter space', 'ok'],
                ['completes', 'every run finishes and reports a result', 'ok'],
                [
                  'stable-3of3',
                  'each build gives the same result on every repeat run; this only filters flaky tests and proves nothing by itself',
                  'ok',
                ],
                [
                  'no-egress',
                  'the witness reaches the target and nothing else',
                  '0 egress attempts',
                ],
                ['time-budget', 'the whole run stays inside its time budget', 'ok, ' + M],
                [
                  'differential',
                  'the family passes on the vulnerable build and fails on the known-safe variant; this is the proof',
                  'ok',
                ],
              ],
            },
            {
              note: 'The witness runner holds no credential, has no writable path to the evidence store, and sits in the same deny-egress jail as the target.',
            },
          ],
        },
      ],
    },

    prosecution: {
      tabs: [
        {
          tab: 'summary',
          name: SUMMARY,
          items: [
            {
              fact: 'counterId',
              label: 'Counterexample exhibit',
              value: CX + ', submitted by prosecution',
            },
            {
              fact: 'drawnFrom',
              label: 'Drawn from',
              value: 'the same parameter, payload, with values the witness did not use',
            },
            {
              table: 'counterexamples',
              caption: 'Judge result on both builds',
              cols: ['Exhibit', 'Vulnerable build', 'Known-safe variant', 'Ruling'],
              rows: [
                [CX, 'every parameter passes', 'every parameter fails', 'admitted (differential)'],
              ],
            },
            {
              table: 'counterInputs',
              caption: 'Each counterexample input',
              cols: ['#', 'payload', 'Vulnerable build', 'Known-safe variant'],
              rows: COUNTER_INPUTS.map((v, i) => [String(i), v, 'passes', 'fails']),
            },
            {
              note: 'A patch that only blocks the three witness payloads leaves all of these working. Remedy has to fix the query, not the inputs, and the Judge reruns every one of them against the patch.',
            },
          ],
        },
        {
          tab: 'code',
          name: 'Inputs',
          items: [
            {
              code: 'counterParams',
              title: 'Counterexample parameter space',
              text: COUNTER_PARAMS,
            },
            {
              note: 'The Prosecution submits code the same way the Defense does. It gets no shell either.',
            },
          ],
        },
      ],
    },

    remedy: {
      tabs: [
        {
          tab: 'summary',
          name: SUMMARY,
          items: [
            { fact: 'patchId', label: 'Patch exhibit', value: P + ', submitted by remedy' },
            {
              fact: 'files',
              label: 'Files touched',
              value: 'app/data/allocations-dao.js, test/unit/allocations-threshold.test.js',
            },
            {
              fact: 'change',
              label: 'Change',
              value:
                'threshold is parsed with parseInt(threshold, 10) and sent as a $gt operand; the $where string is gone, so no request text is evaluated as query code',
            },
            {
              fact: 'size',
              label: 'Size',
              value:
                'three lines added and one removed in the query, plus one new test file; inside the diff cap',
            },
            {
              fact: 'literalOnly',
              label: 'Literal-only check',
              value:
                'no: outside the test file, the patch names no witness or counterexample payload',
            },
            {
              note: 'Remedy only drafts. Nothing counts until the Judge rebuilds the patched target and reruns the whole family in the next stage.',
            },
          ],
        },
        {
          tab: 'diff',
          name: 'Diff',
          items: [{ diff: 'patchDiff', title: P + ' (unified diff)', text: PATCH }],
        },
      ],
    },

    verify: {
      tabs: [
        {
          tab: 'summary',
          name: SUMMARY,
          items: [
            { fact: 'patchChecked', label: 'Patch checked', value: P },
            {
              fact: 'familyFlipped',
              label: 'Witness family',
              value: 'flipped: every parameter of ' + W + ' now fails on the patched build',
            },
            {
              table: 'survivors',
              caption: 'Counterexamples on the patched build',
              cols: ['Counterexample', 'Result'],
              rows: [[CX, 'fails on the patched build (did not survive)']],
            },
            {
              fact: 'suitePassed',
              label: "The app's own test suite",
              value: 'passes on the patched build, ' + M + ' tests',
            },
            {
              fact: 'rescanClean',
              label: 'Fresh scan',
              value:
                'clean: ' +
                RULE +
                ' no longer reports app/data/allocations-dao.js, and nothing new is reported',
            },
            { fact: 'verifyRuling', label: 'Ruling', value: 'patch accepted by the Judge' },
            { fact: 'verifyTime', label: 'Judge run time', value: M },
            {
              note: 'The patched target is rebuilt and booted in the sandbox. The Judge reruns the whole family, not one input, and a patch reaches the jury only after all four checks pass.',
            },
          ],
        },
        {
          tab: 'evidence',
          name: 'Record',
          items: [
            {
              code: 'verifyRecord',
              title: 'Verify result, as recorded by the Judge',
              text: VERIFY_JSON,
            },
          ],
        },
      ],
    },

    jury: {
      tabs: [
        {
          tab: 'summary',
          name: SUMMARY,
          items: [
            {
              table: 'ballots',
              caption: 'Ballots',
              cols: ['Juror', 'Lens', 'Question', 'Vote', 'Cites'],
              rows: ballots.map((b) => [b.jurorId, b.lens, b.question, b.vote, b.cites.join(', ')]),
            },
            { fact: 'confidence', label: 'Confidence per ballot', value: M },
            {
              fact: 'inputVariants',
              label: 'Input variants',
              value: ballots.map((b) => b.inputVariant).join(', '),
            },
            {
              note: 'The jurors vote blind: none sees another ballot. Each one is given the record in a different arrangement, and a ballot that cites an exhibit id the record does not hold is not counted.',
            },
            {
              note: 'A critical finding needs a unanimous jury. A split jury goes to a human reviewer.',
            },
          ],
        },
        {
          tab: 'evidence',
          name: 'Exhibits',
          items: [
            {
              table: 'exhibits',
              caption: 'Exhibits on the record',
              cols: ['Exhibit', 'Kind', 'Author', 'State'],
              rows: exhibits
                .filter((x) => x.id !== W2)
                .map((x) => [x.id, x.kind, x.author, x.state]),
            },
          ],
        },
      ],
    },

    verdict: {
      tabs: [
        {
          tab: 'summary',
          name: SUMMARY,
          items: [
            { fact: 'outcome', label: 'Outcome', value: 'proven-fixed' },
            { fact: 'severity', label: 'Severity', value: 'high' },
            { fact: 'cited', label: 'Exhibits cited', value: verdictCites.join(', ') },
            {
              fact: 'bundleSha256',
              label: 'Bundle sha256',
              value: '9f3c1ab47e9f3c1ab47e9f3c1ab47e9f3c1ab47e9f3c1ab47e9f3c1ab47e9f3c',
            },
            {
              fact: 'attestation',
              label: 'Attestation',
              value:
                'an in-toto statement over the bundle manifest, signed with cosign by the signer service; nothing is uploaded to a public log',
            },
            {
              fact: 'signature',
              label: 'Signature status',
              value: 'VERIFIED against the published key',
            },
            {
              note: 'The stamp rests on the recorded Judge check of the patch, never on the verdict text. The summary is generated from the structured verdict, not the other way round.',
            },
          ],
        },
        {
          tab: 'evidence',
          name: 'Bundle',
          items: [
            {
              table: 'bundle',
              caption: 'Evidence bundle contents',
              cols: ['Path', 'Holds', 'Bound by'],
              rows: [
                [
                  'manifest.json',
                  'the bundle manifest',
                  'the bundle digest and the signed attestation',
                ],
                [
                  'exhibits/' + W + '.json',
                  'the witness and its Judge result',
                  'sha256 in the manifest',
                ],
                [
                  'exhibits/' + CX + '.json',
                  'the counterexample and its Judge result',
                  'sha256 in the manifest',
                ],
                [
                  'exhibits/' + P + '.json',
                  'the patch and its verify result',
                  'sha256 in the manifest',
                ],
                [
                  'verdict.json',
                  'the verdict without its bundle hash',
                  'verdictSha256 in the manifest',
                ],
              ],
            },
            {
              note: 'Exhibits are addressed by sha256 and target images are pinned by digest, so a changed file or a rebuilt target that differs is caught before anything is trusted.',
            },
          ],
        },
        {
          tab: 'code',
          name: 'Replay',
          items: [
            { code: 'replay', title: 'Verify and replay', text: REPLAY },
            {
              note: 'Verification needs only the files and the public key. Replay needs a sandbox host and reruns every exhibit against rebuilt targets.',
            },
          ],
        },
      ],
    },

    dismissed: {
      tabs: [
        {
          tab: 'summary',
          name: SUMMARY,
          items: [
            {
              fact: 'reason',
              label: 'Recorded reason',
              value: 'no-admissible-witness-below-floor',
            },
            {
              fact: 'detail',
              label: 'Detail',
              value:
                'no admissible witness after the Defense attempts, and the score is below the floor',
            },
            { fact: 'candidateId', label: 'Candidate', value: 'cand-[id]' },
            { fact: 'score', label: 'Score', value: M + ', below the floor of ' + FLOOR },
            {
              note: 'A dismissal always carries a reason from a closed list: unreachable, negative-control, below-threshold, osv-no-path, no-admissible-witness-below-floor.',
            },
            {
              note: 'At or above the floor this ending is not allowed. The same record would escalate to a second Defense attempt or to a human reviewer.',
            },
          ],
        },
        {
          tab: 'evidence',
          name: 'Record',
          items: [{ code: 'dismissalRecord', title: 'Dismissal record', text: DISMISSAL_JSON }],
        },
      ],
    },

    escalated: {
      tabs: [
        {
          tab: 'summary',
          name: SUMMARY,
          items: [
            {
              fact: 'reason',
              label: 'Recorded reason',
              value: 'no-admissible-witness-above-floor',
            },
            {
              fact: 'detail',
              label: 'Detail',
              value: 'second Defense attempt produced no admissible witness',
            },
            {
              table: 'attempts',
              caption: 'Defense attempts',
              cols: ['Exhibit', 'Ruling'],
              rows: [
                [W, 'not admitted (rule stable-3of3)'],
                [W2, 'not admitted (rule differential)'],
              ],
            },
            { fact: 'status', label: 'Status', value: 'awaiting a human reviewer' },
            {
              note:
                'The candidate scored at or above the floor of ' +
                FLOOR +
                ', so a missing witness cannot close the case. No conclusion has been reached about the safety of this code.',
            },
          ],
        },
        {
          tab: 'evidence',
          name: 'For the reviewer',
          items: [
            {
              table: 'handoff',
              caption: 'What the reviewer receives',
              cols: ['Item', 'Contents'],
              rows: [
                ['Case file', 'the candidate, its score inputs, the route and the code slices'],
                [
                  'Rejected witnesses',
                  'each attempt as code, with the rule that rejected it and its runs on both builds',
                ],
                ['Docket', 'every recorded event of the case, in order'],
              ],
            },
            { note: 'A person should review the candidate and its code slices.' },
            {
              note: 'Record a decision with a reason. The case stays open until a person does; nothing closes it automatically.',
            },
            { code: 'escalationRecord', title: 'Escalation record', text: ESCALATION_JSON },
          ],
        },
      ],
    },
  };

  root.AffidavitDetails = { caseId: CASE, exhibits, ballots, verdictCites, stages };
})(typeof window !== 'undefined' ? window : globalThis);
