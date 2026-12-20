# Security policy

## Reporting a vulnerability

Please report security problems privately through GitHub: on this repository's **Security** tab, choose **Report a vulnerability**. Don't open a public issue for them.

You can expect a reply within a week. Once a fix is live on [wasmr.pages.dev](https://wasmr.pages.dev), the report is published as a security advisory with credit to you, unless you'd rather stay anonymous.

## Scope

Only the live site is supported: there are no other maintained versions. In scope:
- the website code in `web/`
- the deploy pipeline in `.github/` and `scripts/`
- response headers and the Content Security Policy in `web/public/_headers`

Bugs in the Boxedwine engine itself belong [upstream](https://github.com/danoon2/Boxedwine/issues). Report them here too if they affect wasmr's security.

## Past audits

Two security audits, each with a finder pass and a separate verifier pass, are published in [docs/audits](docs/audits/README.md) with every finding, its fix and its proof.
