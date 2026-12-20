# 20. Error reports are opt-in at build time and minimal

Date: 2026-12-19. Status: in force; narrowed on 2026-12-20.

## Context

Crashes on visitors' machines are invisible without reports, but the site promises that nothing about the player leaves the browser beyond what the About page lists.

## Decision

Sentry, only when the `SENTRY_DSN` repository variable is set at build time; otherwise the SDK is never downloaded. EU region, errors only, IP storage off. Since 2026-12-20 the Breadcrumbs, Console, CultureContext and BrowserSession integrations are off and `beforeSend` removes user data, breadcrumbs and culture context, so what is sent matches the About page.

## Options considered

- No reporting: simplest, but game failures on other machines would go unseen.
- Default Sentry setup: sends locale, time zone and recent clicks, which the About page did not disclose ([security audit 002](../audits/security-002.md), C16).

## Consequences

- About 31 KB gzip of SDK loads at idle on every page when reports are on ([audit 005](../audits/005-site-pages.md), F26, accepted).
- Allowed Domains and a rate limit on the Sentry key are dashboard settings still to set (C24).

## Source

`README.md`; [security audit 002](../audits/security-002.md); [audit 007](../audits/007-backend.md), B13 and B14.
