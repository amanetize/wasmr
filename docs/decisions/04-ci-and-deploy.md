# 04. Deploy with GitHub Actions and Wrangler: a secret-free build job, a separate deploy job, keep 3 deployments

Date: 2026-12-19. Status: in force.

## Context

The deploy needs the Cloudflare API token. The build installs npm packages and runs tests, so any compromised dependency would run in the same job as the token. Pages also keeps every old deployment public at its own address, each with its old engine.

## Decision

- `.github/workflows/deploy.yml` runs on every push to `main`; pull requests run the same checks without deploying.
- Job **build** runs lint, types, unit tests, download and verification of game files, the malware scan, browser tests and staging, with no secrets and `npm ci --ignore-scripts`.
- Job **windows** (no secrets) stages the same site on a Windows runner and runs the page, start, save and controller browser tests in Chrome and Edge. It reports on every change but does not hold back the deploy: on 2026-12-20 a deploy waited for it and was stopped when one slow game-start test timed out there.
- Job **deploy** (environment `production`, `main` only) receives only the staged site and the token, and runs only Wrangler, installed from its own lockfile in `tools/deploy` without install scripts.
- After each deploy, all but the 3 newest deployments are deleted through the Cloudflare API.

## Options considered

- One job: simpler, but exposes the token to every dev dependency ([security audit 001](../audits/security-001.md), C8).
- Keeping every deployment: old engine bugs stay reachable at old addresses (C4).

## Consequences

- Rollback is limited to the 3 newest deployments.
- A branch rule on the `production` environment is still needed so a branch that edits the workflow cannot deploy ([security audit 002](../audits/security-002.md), C18, needs a repository setting).

## Source

[Audit 004](../audits/004-backend.md), B6; [security audit 001](../audits/security-001.md), C4, C8, N2.
