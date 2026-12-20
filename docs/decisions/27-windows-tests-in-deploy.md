# 27. Windows browser tests gate every deploy, run one at a time

Date: 2026-12-20. Status: in force.

## Context

Most visitors use Windows, but speed and play were measured on a Mac. GitHub's Windows runners have installed Chrome and Edge but no GPU, and reading and writing the game files there is several times slower than on Linux. When two tests downloaded games at the same time on the runner, one starved the other: the Chrome start test timed out twice and stopped a deploy.

## Decision

- The `windows` job stages the same site and runs the page, start, save and controller browser tests in Chrome and Edge. The deploy job waits for it.
- Tests run one at a time (`--workers=1`), waits are 6 times longer (`WASMR_SLOW`), and a failed test is retried up to twice. Playwright reports a test that passes only on a retry as flaky, so a retry does not hide one.
- Game files are restored from a cache shared with the Linux job, so a run does not download about 500 MB again.

## Options considered

- Report Windows results without blocking the deploy: a Windows-only break could go live.
- Keep tests in parallel with longer timeouts: the starved download still timed out.

## Consequences

- Run one at a time, all 38 Windows test runs pass in about 7 minutes, against about 25 minutes in parallel.
- Windows support is checked for working, not for speed; speed numbers come only from the Mac ([results](../results.md)).

## Source

`.github/workflows/deploy.yml` (`windows` job); `web/playwright.config.ts`; `web/e2e/slow.ts`.
