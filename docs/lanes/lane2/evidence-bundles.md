# Evidence bundles and replay (L2-08)

Code: `packages/evidence`. A bundle holds everything needed to check a verdict again: the case
file, every exhibit as it was submitted, the result the Judge recorded for it, and the verdict.
`replay` checks the bundle's integrity, reruns every exhibit through a Judge, and compares the
admissibility outcomes with the recorded ones.

## Layout (format version 1)

A bundle is a tar of regular files. Every JSON file is canonical JSON (keys sorted at every level,
no whitespace), and the tar is written with fixed metadata (mode 0644, uid and gid 0, mtime 0, files
in name order), so the same evidence always gives the same bytes and the same digest.

| File                 | Content                                                                 | Covered by                                               |
| -------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------- |
| `manifest.json`      | `BundleManifest` (contracts v1.0)                                       | the bundle digest, and from L2-09 the signed attestation |
| `casefile.json`      | the `CaseFile`                                                          | manifest `exhibits` entry with id `casefile`             |
| `exhibits/<id>.json` | one exhibit record (below), filed under the exhibit id the Judge minted | manifest `exhibits` entry with that id                   |
| `verdict.json`       | the `Verdict` without `bundleSha256`                                    | manifest `verdictSha256`                                 |

The bundle's address is the SHA-256 of the tar bytes. That is the value a verdict's
`bundleSha256` takes and the key `GET /bundles/:sha256` uses. A verdict cannot contain the digest
of a bundle that contains it, so `verdict.json` is the verdict with `bundleSha256` removed, and
`verdictSha256` covers every other field.

`manifest.toolVersions` always carries `affidavit-bundle: "1"`, the format version. Callers add
the versions of what produced the evidence (runner image, Judge, scanners).

`manifest.targetDigests` pins `vulnerable` and, when the case has one, `safe`. A bundle is never
built for an unpinned target. `patched` is never pinned: verifyPatch rebuilds it from the
vulnerable commit plus the patch.

### Exhibit records

```ts
{ schemaVersion: 1, kind: 'witness',        witness,        result: ExhibitResult }
{ schemaVersion: 1, kind: 'counterexample', witnessExhibitId, counterexample, result: ExhibitResult }
{ schemaVersion: 1, kind: 'patch',          witnessExhibitId, counterexampleExhibitIds, patch, result: VerifyResult }
```

Each record may also carry `egress`, its egress log (L2-11): one entry per attempt to reach
outside the jail during its runs, with the run's variant and attempt, the syscall, destination
address and port, `blocked`, `failed` or `sent`, the errno, and whether it went to Docker's DNS
resolver. It is inside the exhibit file, so the exhibit digest and the signed manifest cover it.
Absent means no log was recorded (bundles from before L2-11, or a Judge without a recorder).

The log covers only the runs that were observed. Each `usage` entry carries `egressObserved`, true
only when that run's whole syscall trace was read and intact; it is false when tracing was off, the
trace passed its size cap, or it was tampered with, and that run's attempts are then not in the log
at all. So `[]` means nothing tried to leave only when every run says `egressObserved`
(`egressFullyObserved(record)`); with any unobserved run it proves nothing about that run. A
record with an egress log must also carry its usage log, or `openBundle` refuses it. Replay ignores
both: it compares outcomes, and the count and trace check in the result already decide
`no-egress` (a tampered trace fails it, observed or not).

Each record may also carry `usage` (L2-11): one entry per run with its variant, attempt, wall
time, CPU time, peak memory (`cpuMs` and `memoryPeakBytes` null when not measured; see
`sandbox-runner.md`, "Run usage") and `egressObserved`. `caseUsage(records)` totals a case: runs,
wall time, measured CPU, the highest peak, how many runs were not measured, egress attempts, and
how many runs' egress was not observed (`egressUnobservedRuns`). It never fills in a
missing measurement, so a total with unmeasured runs is a lower bound. The worker can use its
`wallMs` for `StageCost`; CPU and memory have no `StageCost` field in contracts v1.0.

The submission is stored exactly as submitted, even when malformed, so replay reaches the same
`schema` rejection. A counterexample and a patch name the witness exhibit they ran against, so
replay calls the Judge the same way. The record is filed under the id in its result
(`exhibitId`, or `patchExhibitId` for a patch).

Contracts v1.0 has no digest field for the case file or for each result, so the case file is
listed in `exhibits` under the id `casefile`, and each result is stored inside its exhibit record,
where the exhibit's digest covers it. `manifest.results` lists the exhibits whose result replay
must reproduce, which is every exhibit. A v1.1 contract could give these their own fields; see
"Open questions".

## Integrity check (`openBundle`)

Before anything runs, and failing with `BundleIntegrityError` naming the exhibit:

1. When a digest is expected (loading by address, or from a signed attestation), the tar must hash
   to it.
2. The tar is read in memory, never extracted to disk. Only regular files with safe relative names
   are accepted; links, directories, devices, `..`, absolute names and duplicates are refused, and
   there are caps on entry count, entry size and total size.
3. The manifest parses and has format version 1.
4. Every manifest entry is filed at its expected path, is present, and hashes to its digest. Every
   file in the tar is listed (only `manifest.json` and `verdict.json` are listed by other fields).
5. The verdict hashes to `verdictSha256`.
6. The case file, manifest and verdict name the same case, and the case file's image digests, when
   present, equal the manifest's. Replay uses the manifest's digests.
7. Each record holds the result for its own id, every reference resolves to a record of the right
   kind, `results` lists every record exactly once, and every exhibit the verdict cites is present.
   An egress or usage log names only variants its kind of exhibit runs on, an egress log comes
   with a usage log, and a witness or counterexample log lists no more attempts than its result
   counted.

Changing any byte of an exhibit fails step 4 with that exhibit's id. Rewriting a record and its
manifest digest together fails at step 1 when the bundle digest is checked, and from L2-09 the
signature check.

## Replay

`replay(bytes, { judge })` runs the integrity check, then reruns every exhibit in manifest order
through the given `JudgePort`, handing it the case file pinned to the manifest's digests:

- witness: `runWitness(caseFile, witness, ['vulnerable', 'safe'])` (`safe` only when the case has
  one; the Judge adds it anyway);
- counterexample: `runCounterexample(caseFile, witness, counterexample)`;
- patch: `verifyPatch(caseFile, patch, witness, counterexamples)`.

It compares the admissibility outcome, not timings:

- `ExhibitResult`: `exhibitId`, `admissible`, `rejectedBy`, `passed`, `vulnPass`,
  `safeVariantFail`, `familyResults`, and each run's `variant`, `attempt` and `passed`.
- `VerifyResult`: every field except `schemaVersion`.

Durations and output digests differ between machines without the outcome changing, so they are
not compared. The report lists each exhibit as `match`, `mismatch` (with the differing fields) or
`error` (the Judge threw). It is `ok` only when integrity holds and every exhibit matches.

`affidavit replay <bundle>` calls `replayBundle(path)`. Without a Judge it checks integrity only and
returns `REPLAY_EXIT.NOT_RERUN` (2), never success.

`notCompared` names outcome fields a replay could not rerun. The only one allowed is
`rescanClean`, which comes from Lane 1's discovery rescan of the patched tree; the report lists it
(`not rerun, so not compared: rescanClean`) so a reader never takes it as replayed. Every other
field of a patch outcome is still compared.

### Replay on a sandbox host (`replay:host`)

```
pnpm --filter @affidavit/evidence replay:host <bundle.tar> --work-root <dir> \
  --vulnerable <dir> --safe <dir> \
  --app nodegoat --dependency-bundle <bundle store>/<sha256>.tar --bundle-store <bundle store> \
  [--expect-sha256 <hex>]
```

An operator tool for the sandbox host (`scripts/replay-host.ts`), set up as in
`real-judge-host.md`. It checks the bundle's integrity, then builds `createRealJudge` with the
given source trees (at the commit the bundle's case file names) and dependency bundle, and runs
`replay` with `notCompared: ['rescanClean']`. Nothing is signed: the signer it hands
`createRealJudge` refuses every request. Exit codes: 0 same outcomes, 1 failed or different,
2 usage.

The targets are rebuilt from source on the replaying host, not loaded from an image archive.
`CaseTargets.bind` refuses to run an exhibit unless each rebuilt image has the digest the
manifest names, so a replay that reports the same outcomes also ran against the same images. This
works because the assemble step is reproducible (`boot-recipes.md`, "Reproducible images"): the
same tree, base and dependency bundle give the same image ID on any host with the same Docker
image store type. A host whose build comes out different shows as an `error` naming both digests,
never as a match.

## Stores

`EvidenceStore` (contracts) has three implementations. Every read checks that the bytes hash to
their address and throws `EvidenceCorruptError` when they do not.

- `MemoryEvidenceStore`: tests and one-shot tools.
- `FsEvidenceStore`: `<root>/<2 hex>/<sha256>`, written to a temporary name and renamed, read
  without following symlinks.
- `S3EvidenceStore`: any S3-compatible service, at `<prefix>sha256/<sha256>`. The prefix is per
  tenant (`tenants/<tenantId>/`), one store instance per tenant. Uploads carry
  `x-amz-checksum-sha256`, so the service itself refuses bytes that do not match the address.

`storeBundle` puts every file of the bundle under its own digest and the tar under the bundle
digest; `loadBundle` gets the tar by digest and opens it.

## Sealing a verdict (CR-11)

`packages/evidence/src/seal.ts` is the step between a verdict and `CaseStore.appendVerdict`. No
contract change: `Verdict.bundleSha256` is already optional.

- `sealVerdict(input, { evidence, signer })` builds the bundle, stores it (`storeBundle`), has the
  signer attest the manifest, checks the attestation is for that manifest (`attestationProblem`),
  stores the attestation's canonical JSON under its own digest, and returns the verdict with
  `bundleSha256` set, plus `attestationSha256`. Any failure throws `SealError` and no verdict comes
  back, so nothing is written without its bundle. A verdict that already names a bundle is refused
  before anything is signed.
- `VerdictSealer` reads what it needs from a `SealSource`: `pinnedCaseFile(caseId)` (the case
  file with the image digests the exhibits ran on; the real Judge gives it with
  `CaseTargets.bind`) and `records(caseId)` (each exhibit as submitted, the Judge's result, and
  the run log from the `RunLogRecorder`). `onSealed` runs before the verdict is returned, for
  example to record `attestationSha256` next to the verdict.
- A verdict that cites no exhibit passes through unsealed: nothing ran in the sandbox, so there
  is no evidence to attest, and a bundle must pin a target image that a case closed before any
  boot never had. Every other verdict is sealed or refused; there is no unsealed fallback.
- `sealingCaseStore(store, sealer)` wraps a `CaseStore` so `appendVerdict` seals first. If
  sealing fails, nothing is appended and the stage fails like any other stage error.
- A failed seal can leave bundle files in the store. They are content addressed and no verdict
  names them. A retried seal gets a new `createdAt`, so a new bundle digest; only the one the
  written verdict names counts.

Wiring it is outside Lane 2 (see `real-judge-host.md`, "Requests for the lead and Lane 1").

## Evidence

- Unit tests (`pnpm --filter @affidavit/evidence test`): determinism, refusals when building,
  every integrity step, a single flipped byte at many offsets of an exhibit naming that exhibit,
  replay matching, mismatching by field, ignoring timings, Judge failure, the CLI entry point, and
  the three stores (S3 against an in-memory fake).
- Sandbox host (`pnpm --filter @affidavit/evidence test:sandbox-host`): the real Judge with the
  gVisor jail records an admissible witness, a witness rejected by the differential rule and an
  admissible counterexample against stub targets; a fresh Judge on fresh targets and case networks
  replays the bundle to the same outcomes, through `replay` and through `replayBundle`; a bundle
  whose witness code was changed is refused with that exhibit's id before anything runs. 3 of 3 on
  the owner's workstation (2026-11-17).
- S3 (`pnpm --filter @affidavit/evidence test:s3`, needs `AFFIDAVIT_S3_ENDPOINT`,
  `AFFIDAVIT_S3_ACCESS_KEY`, `AFFIDAVIT_S3_SECRET_KEY`): a bundle stored and loaded under a tenant
  prefix, the service refusing an upload whose checksum does not match, and an object replaced
  behind the store being caught on read. 3 of 3 on 2026-11-17 against MinIO 2025-04-22
  (`bitnamilegacy/minio@sha256:50cec18ac4184af4671a78aedd5554942c8ae105d51a465fa82037949046da01`;
  `minio/minio` is no longer pullable from Docker Hub).

## Not done yet

- **Second machine.** `replay:host` exists and a sealed NodeGoat bundle has replayed with it on
  the Lane 2 host from a fresh Judge (`real-judge-host.md`). The run on a second host (the lead's
  WSL Ubuntu) is still to do; until then the cross-host claim rests on the reproducible-build test,
  not on a second machine.
- **Run logs.** `RunRecord` carries stdout and stderr digests, but `JudgePort` does not return the
  logs, so they are not in the bundle.
- **Signature.** L2-09 signs the manifest digest, and `sealVerdict` stores the attestation next
  to the bundle; `replay` will then check the attestation before
  trusting the manifest. Public verification of a bundle and its attestation (`verify`, L2-12)
  already exists and needs the published keys file (`--keys docs/keys/keys.json`, format in
  `docs/keys/README.md`): it refuses a bundle signed by a key whose status is `revoked`, and exits
  2 when the keys file is missing, unreadable or malformed. See `attestation.md`, "Public
  verification".

## Open questions for the lead

- Contracts v1.1 could add `caseFileSha256` and a digest per result to `BundleManifest`, instead of
  filing the case file as exhibit `casefile` and results inside exhibit records.
- `apps/cli` maps every non-zero `replayBundle` code to exit 1. `NOT_RERUN` (2) might map better to
  "not implemented" until the sandbox Judge is wired; that is a Lane 1 change.
