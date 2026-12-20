# 05. Keep game files out of git; CI fetches and checks them, mirror first

Date: 2026-12-19. Status: in force.

## Context

The game files and runtime total about 517 MB for the current four games (deploy run 29, 2026-12-20) and were about 750 MiB for the earlier catalogue. boxedwine.org downloads timed out in several deploys on 2026-12-19.

## Decision

Game files are not committed. Each profile pins the file's size and SHA-256. CI downloads each file from this repository's `game-files` release first, then from the profile's `source`, checks size and SHA-256, and keeps it in the Actions cache. No Git LFS.

## Options considered

- Git LFS: the free quota would not cover the files on every deploy.
- boxedwine.org only: the original setup; replaced by mirror-first after timeouts.
- Committing the files: makes every clone hundreds of megabytes.

## Consequences

- The mirror is a speed and availability fallback, not a source of trust: a swapped asset fails the pinned hash ([security audit 002](../audits/security-002.md), C20 rejected).
- The release still holds nine files of removed games ([audit 008](../audits/008-docs.md), L1). Deleting them is a release change for the maintainer; the build now warns about release files no game uses ([audit 007](../audits/007-backend.md), B12).

## Source

[Audit 004](../audits/004-backend.md), decisions; `.github/workflows/deploy.yml`; commit `32e69d8` (mirror).
