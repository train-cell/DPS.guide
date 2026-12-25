# Contributing to DPS.guide

Thank you for your interest in contributing to **DPS.guide** — a local-first AI study assistant for **Open eClass** and **Moodle**!

## Core Principles

- **Local-first & zero central server:** Course files, vaults, OCR, and scheduling stay on the user's device. Never add third-party telemetry, cloud sync servers, or unrequested external calls.
- **Privacy & security:** Never commit real university credentials, course files, API keys, recovery keys, pairing codes, Apple/Android signing keys, or vault backups. Always use synthetic fixtures under `fixtures/`.
- **Offline usability:** Core study features must remain usable without AI enabled.

## Development Setup

Requires **Node.js 22.15+** and **pnpm 10+**.

```bash
git clone https://github.com/train-cell/DPS.guide.git
cd DPS.guide
pnpm install
pnpm mobile:dev
```

## Checks Before Opening a Pull Request

Run the verification suite from the repository root:

```bash
pnpm typecheck
pnpm typecheck:tests
pnpm lint
pnpm test
pnpm test:smoke
pnpm check:ownership --lane W0
pnpm mobile:build
pnpm audit --prod
```

For end-to-end UI changes, also run `pnpm test:e2e` (first time: `pnpm exec playwright install chromium webkit`).
For native changes, run the Android and iOS checks listed in the [README](README.en.md#development-and-checks).

## Test Rules

- Every `expect(...)` needs a matcher; an assertion that cannot fail is a bug.
- Do not skip or remove tests, and do not use `@ts-ignore` or `@ts-nocheck`, to get a green run.
- Take today's date in tests from `topiki_imerominia_iso` (Europe/Athens), not from `toISOString().slice(0, 10)`, which is one day behind after midnight in Greece. Add days with `add_imeres`, not with multiples of 24 hours, which break when the clocks change.
- Tests must pass in a clean clone. Files that the build generates, such as those in `apps/mobile/public/pdf/`, are not there when CI runs the tests.
- Never regenerate the frozen backups in `apps/mobile/test-fixtures/backups/`. If they fail, the change breaks existing user backups.

## How to Contribute

1. Browse [open issues](https://github.com/train-cell/DPS.guide/issues) or join [GitHub Discussions](https://github.com/train-cell/DPS.guide/discussions) to propose an LMS connector, study workflow, or UI enhancement.
2. Fork the repository and create a focused branch from `main`.
3. Add or update unit/integration tests with synthetic fixtures for any behavior change.
4. Open a Pull Request and complete the PR checklist.
