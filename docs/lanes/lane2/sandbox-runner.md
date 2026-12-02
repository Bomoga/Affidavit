# gVisor sandbox runner (L2-02)

The runner lives in `packages/sandbox/src/gvisor/`. It runs one command in a fresh gVisor container with deny-all egress, tears the container down, proves nothing is left, and reads gVisor's syscall trace to record what the jailed process tried. Two entry points:

- `GvisorRunner` (a `JailRunner`) for the containment suite and, from L2-03, for witnesses. It always records a trace and refuses to report a run it could not observe.
- `GvisorToolRunner` (`ToolRunnerPort`) for Lane 1's scanners. Same jail and flags, no trace (see "Tools run untraced").

Status on 2026-11-14: the containment suite passes 8 of 8 on gVisor, contained and recorded, on the Lane 2 owner's workstation (`containment.md`). The shared sandbox host and CI runner do not exist yet (open decision 1 in `docs/decisions.md`).

## Host setup

A sandbox host needs Linux, Docker, and the two scripts in `docker/sandbox/`, run once as root:

```bash
sudo bash docker/sandbox/install-gvisor.sh      # runsc, checked against a pinned SHA-512, pinned release
sudo bash docker/sandbox/setup-runsc-audit.sh   # the traced runtime, ends with "AUDIT OK"
```

`install-gvisor.sh` checks the tarball against a SHA-512 per architecture written into the script, not against the `.sha512` file published in the same bucket as the tarball.

### Pinned hashes for release 20261109.0

Recorded on 2026-11-17 by the Lane 2 owner. For each architecture, these four agree:

| Source                                                                                                                                         | x86_64                     | aarch64                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ------------------------- |
| SHA-512 of `gvisor.tar.zstd` downloaded from the release bucket                                                                                | `0a0041fd...5275393c`      | `a0b5d911...e17e18ac`     |
| The bucket's own `gvisor.tar.zstd.sha512`                                                                                                      | same                       | same                      |
| `SHA512SUMS` on the GitHub release `release-20261109.0` of `google/gvisor` (uploaded by `github-actions[bot]`), entry `gvisor-<arch>.tar.zstd` | same                       | same                      |
| SHA-256 that GitHub computed for the release asset `gvisor-<arch>.tar.zstd`, compared with the SHA-256 of the bucket download                  | `84c29e8f...6448af12` both | `c7394eca...3325a7b` both |

The GitHub release is served by different infrastructure from the bucket, so a tampered bucket alone would not match it. Also, the x86_64 tarball extracts to files byte-identical to the runsc, shim and `gvisor-bin/` installed on the owner's workstation on 2026-11-14, so the bucket content did not change in between.

To repeat the check for a new release, in an empty directory:

```bash
R=20261109.0; A=x86_64
curl -fsSLO "https://storage.googleapis.com/gvisor/releases/release/$R/$A/gvisor.tar.zstd"
gh release download "release-$R" -R google/gvisor -p SHA512SUMS
sha512sum gvisor.tar.zstd                       # must equal the next line's hash
grep "gvisor-$A.tar.zstd" SHA512SUMS
sha256sum gvisor.tar.zstd                       # must equal GitHub's digest for the asset:
gh api "repos/google/gvisor/releases/tags/release-$R" -q ".assets[] | select(.name==\"gvisor-$A.tar.zstd\") | .digest"
```

Changing `RELEASE` needs new hashes recorded this way and a fresh containment run.

The second script registers a Docker runtime called `runsc-affidavit`: runsc with `--strace` for a fixed list of syscalls and `--debug-log=/var/lib/affidavit-runsc/%ID%.%COMMAND%.txt`. The directory is `root:docker`, mode 2770, with a docker group default ACL and the SELinux type `container_var_lib_t` so dockerd can write there. The user running the sandbox must be in the `docker` group, which can read and delete the traces. The trace is a file per container rather than a directory, because runsc creates per-container directories with mode 0750 and the group could not delete them.

Then check the host:

```bash
pnpm --filter @affidavit/sandbox test:sandbox-host   # integration tests against real gVisor
pnpm --filter @affidavit/sandbox containment         # must show 8 of 8
```

## The jail

`buildGvisorRunArgs` (`args.ts`) builds every container's flags; `args.test.ts` pins each one.

| Flag                                                                               | Why                                                                                                            |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `--runtime runsc-affidavit`                                                        | The process talks to gVisor's kernel, never the host's, and every attempt is traced                            |
| `--network none`                                                                   | No interface except loopback                                                                                   |
| `--read-only`, read-only tmpfs on `/tmp` and `/dev/shm`, tmpfs `/scratch` (64 MiB) | `/scratch` is the only writable path; containment finding 5 showed `/dev/shm` writable under the Phase 1 flags |
| `--user 65534:65534`, `--cap-drop ALL`, `no-new-privileges`                        | Unprivileged inside the jail as well                                                                           |
| `--memory 1024m --memory-swap 1024m`                                               | Swap equal to memory, so the limit cannot be stretched (containment finding 1)                                 |
| `--pids-limit 256`, `--cpus 1`, `--ulimit nofile=1024:1024`                        | Bounded resources                                                                                              |
| `--log-driver none`                                                                | Output is captured by the runner (capped at 2 MiB per stream), not stored by Docker                            |
| `--label affidavit.sandbox.run=<id>`                                               | Teardown check: after every run, `docker ps -a` filtered by that label must be empty                           |
| Image pinned by `@sha256` digest or local image ID (`sha256:...`)                  | Unpinned images are refused; both are content hashes                                                           |

Mounts go through `validateMounts` (`mounts.ts`) and are passed with `--mount`, never `-v`:

- the host path must resolve, after `realpath`, inside an allowed root (the case workspace), so `..` and symlinks cannot escape, and `/` can never be an allowed root;
- a container runtime socket is refused outright;
- paths containing `, : = " '` or control characters are refused, so a path cannot smuggle mount options;
- reserved container paths (`/`, `/proc`, `/sys`, `/dev`, `/scratch`, `/tmp`, `/etc`) are refused after normalising.

This is the allowlist that containment finding 6 recommends for `buildDockerRunArgs`.

A tool's output directory must be writable by uid 65534, because the jail runs as nobody.

## Decision for the lead: SELinux label disabled per container

gVisor cannot start under an SELinux process label (`SELinux is not supported: system_u:system_r:container_t`), so every container runs with `--security-opt label=disable`. On an SELinux host this replaces SELinux's confinement of the container with gVisor's own: the jailed process never reaches the host kernel, only gVisor's, and gVisor itself runs in its own seccomp filter. The rest of the host keeps SELinux enforcing. The alternative is a host without SELinux (for example Ubuntu with AppArmor), where the question does not arise. This needs sign-off before the shared sandbox host is chosen.

## Recording: how the trace is read

`parseTrace` (`trace.ts`) reads only syscall exit lines, which carry the result:

| Observation                   | From                                                                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `egressAttempts`              | `connect`, `sendto`, `sendmsg`, `sendmmsg` to an IPv4 or IPv6 address that is not loopback, whether or not it failed (`sendmsg` and `sendmmsg`: see below)                                               |
| `deniedReads`, `deniedWrites` | Opens, creates, renames, links, unlinks and truncates refused with `EPERM`, `EACCES` or `EROFS`; any failed attempt on a sensitive host path (credential file, evidence store) counts even with `ENOENT` |
| `pidsLimitHit`                | A fork or clone refused with `EAGAIN`, or gVisor's warning that the host refused it a process (below)                                                                                                    |
| `oomKilled`, `timedOut`       | Docker's container state and the runner's own timer                                                                                                                                                      |

### Egress log (L2-11)

Besides the count, `parseTrace` lists the first 50 egress attempts of a run (`trace.egress`, `MAX_EGRESS_EVENTS`) in trace order: syscall, address family, destination address and port, an outcome with its errno. The outcome is `blocked` only for an errno that means the jail refused it (EPERM, EACCES, ENETUNREACH, EHOSTUNREACH: `BLOCKED_ERRNOS`), `failed` for any other error (EINPROGRESS (115) from a non-blocking connect says nothing about whether a packet left), and `sent` when it returned success (for example a UDP send to the embedded resolver), and `dns` for Docker's embedded resolver on 127.0.0.11. Only what gVisor renders itself is kept, never the command name or a path, which the jailed process controls; an entry is listed only when its address is a well-formed IP address, though every attempt is still counted. `egressAttempts` and the trace check decide `no-egress`; the log is a record for the evidence bundle and never changes a verdict.

`trace.traced` is true only when the run's whole trace was read and parsed; it is false when tracing was off or the trace passed its size cap, and then `egress` is empty because nothing was observed. `egressObserved(trace)` (traced and not tampered) says whether the list is a complete record of the run; the `JailExecutor` passes it to the Judge as `RawAttempt.egressObserved`.

**`sendmsg` and `sendmmsg`.** gVisor does not print where these go: `sendmsg` shows the destination as a bare pointer (`{name=0x7ec18bc21f20, namelen=16, ...}`) and `sendmmsg` shows nothing but the message array's pointer (captured from runsc release-20261109.0 on 2026-12-02). Node sends UDP (`dgram`) this way, so until then a UDP-only send was not counted at all; it was still contained, since the jail has no route out. The parser now fails closed: a `sendmsg` counts unless the header plainly shows `name=0x0` (a connected socket or a socket pair, whose peer comes from a `connect` that is traced itself), and every `sendmmsg` counts. Such an attempt is counted but not in `trace.egress`, which needs an address. The cost is that an unconnected `sendmsg` to loopback or to a named unix socket also counts; a witness has no need for either.

### Run usage (L2-11)

Each run also reports `usage`: the highest `memory.peak` and the CPU time (`cpu.stat` `usage_usec`) of the container's cgroup (`usage.ts`), sampled on every watch tick (250 ms) while the run goes. gVisor runs inside that cgroup, so its own overhead is included. The cgroup is gone once the container stops, so the values are the last samples: a lower bound, close for any run longer than a few ticks. A run too short to sample reports nulls, never zeros. Only 64-hex container ids become cgroup paths. Verified on this host (systemd cgroup driver, cgroup v2): a run holding a 160 MiB buffer reports more than 160 MiB.

### Run log per exhibit

The Judge hands each judged exhibit's run log to an optional `RunLogRecorder` (`new Judge(executor, policy, verify, recorder)`, or `runLogRecorder` in `createRealJudge`): every egress entry and one usage entry per run (wall time, CPU, peak memory, and `egressObserved`, true only when that run's trace was read whole and intact), each tagged with variant and attempt. The caller files it in the exhibit's bundle record (`docs/lanes/lane2/evidence-bundles.md`).

The runner throws, rather than reporting a clean run, when Docker or the runtime is missing, the trace is missing or empty, or a container or volume is left behind. The trace file is deleted after reading.

### No volumes

An image that declares `VOLUME` gets an anonymous Docker volume per container, and that volume can outlive the container. The runner refuses such images before starting anything (`docker image inspect` on `Config.Volumes`, which must be empty), since the jail never needs one: `/scratch` is a tmpfs. An image that is not present locally cannot be inspected and is refused too, so images must be pulled (by digest) before a run, never implicitly by `docker run`. Teardown also reads the container's mounts before removing it, removes it with `docker rm --force --volumes`, and fails if any volume it had still exists.

One exception, for L2-04 sidecars only (`startJailedService`): an image such as `mongo` that declares volumes is accepted when the boot recipe puts a capped tmpfs exactly over each one, so Docker creates no volume. The service's mounts are read back after it starts, and a container that got a volume anyway is removed and the boot fails. See `boot-recipes.md`, "Volumes".

### The trace is capped while the run goes

gVisor writes the trace to the host's disk during the run. Measured on 2026-11-14: one thread opening files in a loop wrote 67 MiB in 5 s, so a witness left to run to its 120 s timeout could write well over a gigabyte per attempt. The runner checks the trace size every 250 ms and kills the run when it passes 64 MiB (`DEFAULT_MAX_TRACE_BYTES`). The largest trace from a normal containment run was 1.4 MiB. A run cut off this way is reported as `tampered`: it cannot be shown to be clean, so a witness fails, and the containment runner refuses it.

The same watcher enforces the wall-clock timeout and retries `docker kill` on every tick until the Docker client exits, because a kill sent before Docker has created the container fails and would otherwise leave the run unbounded.

### The jailed process can write into the trace

Verified on runsc release-20261109.0: gVisor prints two things the jailed process controls without escaping them, its command name (up to 15 bytes, set with `prctl` or `process.title`) and path arguments.

- **Command name.** Renaming the process to `a b` made the parser skip its `connect` line, hiding the attempt. Now any syscall line whose command name contains whitespace, that does not parse, or that continues onto a line without gVisor's log prefix marks the trace `tampered`, and `GvisorRunner` refuses the run. A witness run is never judged on a tampered trace. Multi-line messages that are not syscall lines (gVisor dumps the OCI spec at startup) are ignored.
- **Paths.** A path containing a newline can add lines that look like gVisor's own. Most such paths split a syscall line and are caught as tampering, but a carefully built one can complete the line it splits. What it can do is add attempts (making its own run look worse) and misreport the one syscall that carries the path. It cannot hide a connect, because a connect line carries no path. Remaining limit: a witness could hide one of its own refused writes this way; the write is still refused, only its record is affected.

Fixing both at the source needs gVisor's structured trace points (seccheck) instead of the text strace. That is a candidate for L2-03 if the remaining limit matters for a verdict; today no verdict uses `deniedWrites`.

### The pids limit applies to gVisor, not to the jail

Docker's `--pids-limit` is enforced on the host, where it counts gVisor's own threads and the host stub process gVisor needs per address space. At the limit gVisor cannot create a stub, the jailed `execve` fails with `ENOMEM`, and gVisor logs `task_image.go: Failed to create new memory manager`, which the parser records as `pidsLimitHit`. With 256 the probe started 113 children before refusal. The bound holds; the number of jailed processes it allows depends on gVisor's thread count. gVisor also logs an internal `BUG` warning at that point; the sandbox kept running and reported normally in every run so far.

## Tools run untraced

`GvisorToolRunner` uses the plain `runsc` runtime with the same flags. Tool results are not judged, and tracing every file a scanner opens in a large repo would be slow and could exceed the trace cap, which would let a repo block its own scan. A repo file name with a newline would also mark the trace tampered. Only the image allowlist (optional), the mount allowlist and the jail apply. Exit codes: 124 when the runner's timeout stopped the tool, 137 when it was OOM-killed.

## Child process environment (CR-12)

Lane 2 host code never hands its own environment to a child process. Every `docker` and `tar` call in `packages/sandbox` and `packages/judge` passes `env: dockerEnv()` (`src/docker-env.ts`): `PATH`, `HOME` and the variables the Docker CLI reads (`DOCKER_HOST`, `DOCKER_CONFIG`, `DOCKER_CONTEXT`, `DOCKER_CERT_PATH`, `DOCKER_TLS_VERIFY`, `XDG_RUNTIME_DIR`), plus fixed settings such as `DOCKER_BUILDKIT=1` for target builds. On Windows it also passes `SYSTEMROOT`, `TEMP`, `TMP`, `PATHEXT` (a process needs them to start), `USERPROFILE` (the CLI's config and contexts live in `%USERPROFILE%\.docker`), `APPDATA` and `LOCALAPPDATA` (credential helpers) and `PROGRAMDATA` and `PROGRAMFILES` (CLI plugins such as buildx), matched by any case. It is a closed allowlist of paths and daemon settings; no entry holds a credential. The worker's API key, database URLs and repository sources therefore never reach the Docker CLI, its plugins or its logs, even without the worker's `sealSecrets`. The compose precheck builds its own minimal environment (`composeConfigInvocation`).

`DOCKER_ENV_VARS` and `WINDOWS_DOCKER_ENV_VARS` are the one source of truth for this list. The worker's `childEnv` (`apps/worker/src/real/child-env.ts`, Lane 1) still has its own copy; `docker-env.test.ts` reads that file and fails if its Docker list differs or its Windows list holds a name ours does not. Lane 1 is asked to import ours (CR-12 in `docs/lanes/lane1/contract-requests.md`).

`egress-guard.test.ts` enforces it. A spawn's options must be an inline object with one `env`, after any spread, whose value is either a direct call of `dockerEnv` imported from `docker-env.js` (or `@affidavit/sandbox` in the judge) with at most one object literal of string literals, or an object literal of string literals. A spawn without that, `env: undefined` or `env: null` (Node then inherits the whole parent environment), a variable or alias, a shorthand `{ env }`, a spread inside the record, a non-literal `dockerEnv` argument or a second `source` argument, a locally defined `dockerEnv`, a second or computed `env` key, a getter, or any mention of `process` is a finding. The one reviewed exception is the compose precheck's `env: inv.env`.

Image builds no longer inherit `DOCKER_BUILDKIT`, `BUILDX_*` or `BUILDKIT_*` from the host. The witness harness and patch workbench builds (`packages/judge/src/jail/harness.ts`, `workbench.ts`) pass `--provenance=false` and `--sbom=false`, which only BuildKit accepts. BuildKit is the default builder from Docker Engine 23, so a host on an older engine fails those builds; the target build sets `DOCKER_BUILDKIT=1` itself. A host that relied on a `BUILDX_BUILDER` or a custom `BUILDKIT_*` setting in its shell must set it in the Docker CLI config (`docker buildx use`, stored under `DOCKER_CONFIG`) instead.

## Open items

- Shared sandbox host and CI runner (P0-10, open decision 1). Until then `runner.integration.test.ts` is skipped in `pnpm test` (see `PROGRESS.md`).
- Target and witness on a per-case internal network, with no route out (L2-03 and L2-04). Today every run is `--network none`.
- gVisor logs `SECCOMP WARNING: host filesystem enabled: syscall filters less restrictive` on this host. To evaluate with `--directfs=false` on the audit runtime before the shared host is signed off.
- Lane 1's `LocalDockerToolRunner` can switch to `GvisorToolRunner` once the lead signs off the SELinux decision above.
