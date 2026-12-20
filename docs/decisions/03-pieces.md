# 03. Split game files into 16 MiB pieces, joined in the browser

Date: 2026-12-19. Status: in force. Supersedes the plan for 25 MiB chunks.

## Context

Every game file and the Windows runtime are larger than Pages' 25 MiB file limit: the runtime alone is 216,597,433 bytes. The engine expects one file per package and must not be modified ([01](01-upstream-engine.md)).

## Decision

`scripts/package.mjs` checks each source's size and SHA-256, then splits it into 16 MiB pieces under `/packages/<sha16>/` with a manifest of piece hashes. In the browser, `web/src/packages.ts` downloads 3 pieces at a time, checks each against its SHA-256, retries a piece up to 3 times, keeps finished pieces so an interrupted download resumes, then joins them into one file in Cache Storage. The service worker hands that file to the engine.

## Options considered

- 25 MiB chunks: the original plan. 16 MiB leaves margin under the limit and makes each retry cheaper.
- HTTP range requests or a patched engine loader: rejected to keep the engine unmodified.
- Another host with no per-file limit: not needed while Pages has headroom ([02](02-hosting.md)).

## Consequences

- Browsers without a service worker cannot run games; they get a message instead.
- Piece folders are named by content, so `/packages/*` is cached for a year as immutable.
- The manifest's hash is in the JavaScript bundle, so a piece served from the same origin cannot be swapped unnoticed ([security audit 001](../audits/security-001.md), C6 rejected).

## Source

[Audit 004](../audits/004-backend.md), B1 and decisions table.
