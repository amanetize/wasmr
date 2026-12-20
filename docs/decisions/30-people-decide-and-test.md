# 30. People decide and play-test; AI tools build and prove

Date: 2026-12-20. Status: in force.

## Context

AI coding tools write most of the code and documents. They can produce a plausible choice or a plausible number that is wrong, and automated tests show that a game starts, not that it plays well.

## Decision

- Where more than one reasonable option exists, the tool lays out the options with what each affects, and a person chooses. The choice goes into a decision record.
- A person play-tests the live site. Their findings are fixed and tested again until the games play well, and only then does the final audit and deploy run.
- Merges to `main` deploy, and only after every gate passes ([04](04-ci-and-deploy.md), [27](27-windows-tests-in-deploy.md)).

## Options considered

- Let the tool choose and test on its own: faster, but its mistakes reach the live site unseen. Example: a frame-rate measurement that counted the wrong thing ([28](28-frame-rate-metric.md)) was caught by play-testing.

## Consequences

- Every decision record names its options and its reason.
- Play-testing is manual and recorded through the fixes it leads to.

## Source

[Engineering process](../process.md); [decisions](README.md).
