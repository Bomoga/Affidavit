# Machine setup

How to get a working checkout on a new machine. Written for people and for Claude Code sessions: each step says what to run, where, and how to tell it worked.

Pick the path by what you need to run:

| Goal                                                           | Path                   | Needs                              |
| -------------------------------------------------------------- | ---------------------- | ---------------------------------- |
| Web UI, fake-backed demo, typecheck, lint, unit tests          | A (any OS)             | Node 22, pnpm 11.21.0, Git, Docker |
| Real intake, the sandbox, the Judge, anything that uses a jail | B (Linux or WSL2 only) | Path A inside Linux, plus gVisor   |

gVisor only runs on Linux. On Windows, path B means WSL2 with Ubuntu, and `docs/plan.md` ("Human prerequisites") asks Windows users to run the repo inside WSL in general. Path A on plain Windows is enough for `pnpm demo`.

## Path A: base setup

### Prerequisites

- Node 22. `.nvmrc`, `README.md` and CI all pin 22. `docs/demo-runbook.md` section 3 says Node 24; treat 22 as correct.
- pnpm 11.21.0, the `packageManager` in the root `package.json`. Enable it through corepack (`corepack enable`).
- Git.
- Docker Desktop (macOS, Windows) or Docker Engine (Linux), running. Only the Postgres path of the demo needs it; without it the demo falls back to an in-memory replay.
- Port `127.0.0.1:5432` free for the demo's Postgres. The web UI uses `127.0.0.1:5173` or the next free port up to 5192.

### Steps

```sh
git clone https://github.com/Bomoga/Affidavit.git
cd Affidavit
corepack enable
pnpm install --frozen-lockfile
```

### Verify

```sh
node --version    # v22.x
pnpm --version    # 11.21.0
pnpm typecheck
pnpm test
pnpm demo         # Ctrl+C stops everything
```

`pnpm demo` needs no key and no account. It prints the URLs it serves. If Docker is not available, run `pnpm demo -- --memory`. What the demo does and what is fake in it: `docs/demo-runbook.md`.

## Path B: WSL2 or Linux, for real runs

On a native Linux host, skip step 1.

1. Install WSL2 with an Ubuntu distribution. From an administrator PowerShell: `wsl --install -d Ubuntu`, then reboot.
2. Install Docker Engine inside the distro and add your user to the `docker` group. Docker Desktop's WSL integration has not been tried for this.
3. Install Linux Node 22 and Linux pnpm inside the distro. A Windows `pnpm` on the `PATH` does not work there.
4. Clone under the Linux home, not under `/mnt/c`. The Windows mount has no POSIX modes or ownership, and the jail's mounts depend on both.

   ```sh
   git clone https://github.com/Bomoga/Affidavit.git ~/Affidavit
   cd ~/Affidavit
   pnpm install --frozen-lockfile
   ```

5. Install gVisor and the audit runtime. Both scripts run as root. Read them before running them.

   ```sh
   sudo apt-get install zstd acl
   sudo docker/sandbox/install-gvisor.sh
   sudo docker/sandbox/setup-runsc-audit.sh
   ```

6. Verify with the same commands as path A, run from `~/Affidavit` inside the distro.

A full live case needs more than this: the signer, the witness runner and patch-apply images, the NodeGoat bundle and an Anthropic key with a spend limit. Follow "To run a real case" in `docs/lanes/lane1/real-wiring.md` and `docs/lanes/lane2/real-judge-host.md`.

## What a clone does not give you

- `.env` is never committed. `pnpm demo` does not need one. For the live API or GitHub sign-in, copy `.env.example` to `.env` and fill it from the shared secrets store, or run `node scripts/local-auth-setup.mjs` for local GitHub sign-in. Never paste secrets into chat, commits or logs.
- `.claude/launch.json` (dev server definitions for the Claude Code preview) is local to each machine unless someone commits it.
- Any untracked file on the old machine. Check `git status` there before switching.

## Notes for Claude Code sessions

- Detect the environment before running anything: `uname -s` and the checkout path. A path under `/mnt/c` inside WSL is a wrong checkout for path B; say so and stop instead of working around it.
- Do not install system packages, Docker, WSL or gVisor, and do not run anything with `sudo`, without the user's explicit go-ahead. Give them the commands instead.
- Never create, print or commit `.env` values. If a step needs a secret, ask the user to set it in their own shell.
- If a verify command fails, report the output as it is. Do not mark setup as done on a failing check.
- This file covers machine setup only. The root `CLAUDE.md` rules and each package's `CLAUDE.md` still apply.
