# Engineering process

wasmr is built with AI coding tools under a fixed process. Each component (UI, frontend, player, backend and hosting, storage and saves, documentation) goes through the same stages, and every stage leaves an artifact that can be checked.

| Stage | What it produces | Artifact |
| --- | --- | --- |
| 1. Research | Sources and findings before any design | [research](research.md) |
| 2. Plan in phases | Phases with "done when" criteria and a web checklist | [plan](plan.md) |
| 3. Decide | One record per choice that matters: context, options, impact, reason | [decisions](decisions/README.md) |
| 4. Build in phases | Small pull requests, each passing the gates below | git history, [architecture](architecture.md) |
| 5. Measure | Dated numbers with their conditions, never estimates | [results](results.md) |
| 6. Gate | Tests that must pass before any deploy | [decision 04](decisions/04-ci-and-deploy.md), [decision 27](decisions/27-windows-tests-in-deploy.md) |
| 7. Test by hand | Live play-testing by a person, with fixes until it plays well | [decision 30](decisions/30-people-decide-and-test.md) |
| 8. Audit each component | Numbered findings, fixes and proof | [audits](audits/README.md) |
| 9. Audit security | A finder pass and a separate verifier pass | [security 001](audits/security-001.md), [security 002](audits/security-002.md) |

## Research

Before a component is designed, its sources are read and written down: upstream code and documentation, established practice (for example Steam's and Xbox's storage screens for the library features, Cloudflare's limits for hosting) and checklists such as the Front-End Checklist and web.dev's PWA checklist.

## Decide

AI tools propose options; a person decides wherever more than one reasonable option exists. Each such choice gets a decision record before the code changes: the context, the options considered, what each would affect, the choice and its reason. A later choice that replaces an earlier one says so in its status line. Choices not to do something are recorded the same way, for example keeping the project to running Windows games through its own engine ([decision 29](decisions/29-scope.md)) and the games that were tried and rejected ([decision 17](decisions/17-catalogue.md)).

## Measure

No number is reported without a dated run and its conditions. The metric has to measure what it claims: frame rates count frames the game itself drew, not browser refreshes ([decision 28](decisions/28-frame-rate-metric.md)). Measuring first also changes plans: a hidden tab using 73% CPU after an hour led to the pause design ([decision 08](decisions/08-pause-and-idle.md)), and a recorded JIT cache that gave no speed-up was not shipped ([decision 16](decisions/16-no-jit-cache.md)).

## Gate

Every pull request runs type checks, lint, unit tests, browser tests that start real games in Chrome on Linux, and page, start, save and controller tests in Chrome and Edge on Windows. A push to `main` deploys only when all of them pass, after a malware scan of the game files and a check against the host's limits ([architecture](architecture.md), "CI and deploy").

## Audit

Each audit has the same shape.

- **Scope.** The files covered, what earlier audits closed, and the done criteria.
- **Rule sets.** Named at the top: the public [antislop rule set](https://github.com/miqdadbadjuber/anti-slop) for UI, copy, accessibility and code comments; engineering rules from *Code Complete* for routine size and error handling; a five-part UI health score (accessibility, performance, theming, responsive layout, implementation).
- **Measure first.** Lighthouse scores, bundle sizes, test runs, CI times, contrast ratios computed by script, counts from searches.
- **Numbered findings.** Each with an id, a priority, file and line evidence, why it matters and a concrete fix. What could not be checked is stated.
- **Fix or skip.** Each finding is either fixed or skipped with its reason.
- **Disjoint fixes.** Fix branches own disjoint sets of files, so no two change the same file; a finding in another branch's files is handed over with its file and line.
- **Proof.** Each fix has a test that failed before and passes after, a browser test, a lint run, a measurement, or, for comment-only changes, a check that the code is unchanged ([`tools/comments_only.py`](audits/tools/comments_only.py)).
- **Follow-up.** Items that need a person or a setting stay listed as open, not marked done.

The repository itself is audited too: no conversation, agent instructions or memory files are committed, comments state what the code does and why, and the git history is checked for both ([audit 008](audits/008-docs.md)).

## Security audit

Each security audit runs in two passes. The finder maps the attack surface and hunts across a coverage ledger of surfaces, trust boundaries and attack classes, so gaps in coverage are visible. The verifier, run separately without the finder's reasoning, re-reads every cited line, reproduces what can be run, and tries to disprove each candidate. Only confirmed candidates carry a severity, and each fix has its own proof.

## AI tools and how they are checked

The code, audits and documents are written with Claude Code, Anthropic's AI coding tool; commits made this way carry a `Co-authored-by: Claude` trailer. A person sets the goals, makes the decisions, play-tests the live site and approves merges to `main`. No AI claim is taken on trust: it passes the gates, it is measured, or a separate pass tries to disprove it.
