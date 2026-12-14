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
pnpm lint
pnpm test
pnpm check:ownership
pnpm mobile:build
pnpm audit --prod
```

For end-to-end UI changes, also run `pnpm test:e2e`.

## How to Contribute

1. Browse [open issues](https://github.com/train-cell/DPS.guide/issues) or join [GitHub Discussions](https://github.com/train-cell/DPS.guide/discussions) to propose an LMS connector, study workflow, or UI enhancement.
2. Fork the repository and create a focused branch from `main`.
3. Add or update unit/integration tests with synthetic fixtures for any behavior change.
4. Open a Pull Request and complete the PR checklist.
