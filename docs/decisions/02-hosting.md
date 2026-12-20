# 02. Host on Cloudflare Pages, free plan, at wasmr.pages.dev

Date: 2026-12-19. Status: in force.

## Context

The site is fully static: HTML, scripts, the engine and game files. It needs cross-origin isolation headers (COOP and COEP) for `SharedArrayBuffer`, cheap bandwidth for hundreds of megabytes per first play, and no server code.

## Decision

Cloudflare Pages on the free plan, served at `wasmr.pages.dev`, with every response header in `web/public/_headers`. Cloudflare R2 with a custom domain is the overflow plan, used only if packages outgrow Pages.

## Options considered

- Cloudflare R2 from the start: production use needs a custom domain and a CORS policy; `r2.dev` is rate-limited and meant for development.

## Consequences

- Limits that shape the design: 25 MiB per file, 20,000 files, 100 header rules. Game files are split into pieces ([03](03-pieces.md)).
- Measured headroom on 2026-12-20 (deploy run 29): 134 of 20,000 files, largest file 16 MiB, 6 of 100 header rules ([audit 007](../audits/007-backend.md)).
- Pages adds `Access-Control-Allow-Origin: *` by default; `_headers` removes it ([security audit 001](../audits/security-001.md), C12).

## Source

[Audit 004](../audits/004-backend.md), decisions table; Cloudflare Pages limits linked there.
