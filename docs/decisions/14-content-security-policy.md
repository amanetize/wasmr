# 14. Two enforced Content Security Policies

Date: 2026-12-19. Status: in force.

## Context

A strict report-only policy over a full Half-Life start logged 3,918 WebAssembly compiles, 11 inline styles, 11 inline handlers and 1 `data:` image ([audit 004](../audits/004-backend.md)). The engine's JIT compiles modules continuously.

## Decision

- Site pages: `script-src 'self'`, no inline scripts.
- Engine page (`/engine/*`): `'wasm-unsafe-eval'`, blob workers, and the engine's 10 inline handlers allowed by exact hash (`scripts/engine-csp-hashes.py`).
- `style-src 'unsafe-inline'` stays on both: the engine page needs it, and styles cannot run code.

## Options considered

- `'unsafe-eval'`: broader than WebAssembly needs.
- No CSP: would have left C1 able to run scripts ([security audit 001](../audits/security-001.md)).

## Consequences

- `e2e/security.spec.ts` fails on any policy violation while a game starts. Since 2026-12-20 it starts SuperTuxKart as well as Half-Life ([security audit 002](../audits/security-002.md), C29).

## Source

[Audit 004](../audits/004-backend.md), B2 and B9; `web/public/_headers`.
