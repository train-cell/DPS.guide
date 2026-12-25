## What & Why

<!-- Describe your change and link any related issue (e.g., Closes #10). -->

## Checklist

- [ ] `pnpm typecheck` and `pnpm typecheck:tests` pass
- [ ] `pnpm lint` passes
- [ ] `pnpm test` and `pnpm test:smoke` pass
- [ ] `pnpm check:ownership --lane W0` passes
- [ ] `pnpm mobile:build` succeeds (if mobile/PWA code changed)
- [ ] `pnpm test:e2e` passes (if UI flows changed)
- [ ] No real credentials, API keys, recovery keys, signing keys, or private course files in the diff
- [ ] Both `README.md` (EL) and `README.en.md` (EN) updated if user-facing behavior changed
