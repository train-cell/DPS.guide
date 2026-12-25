# Coverage Report — `apps/mobile/src` (vitest + V8)

**Date:** 2026-12-26
**Command:** `node scripts/test-lock.mjs vitest run apps/mobile --coverage --coverage.provider=v8 --coverage.reportOnFailure --coverage.reporter=json-summary --pool=forks --maxWorkers=10` (from the repository root)

## Summary

| Metric | 2026-11-10 | 2026-12-26 |
|---|---|---|
| Test files | 79 | 113 |
| Tests | 996 | 1508 |
| Source files | 90 | 99 (79 non-empty) |
| **Statements** | 2917 / 3989 = 73% | **5078 / 5406 = 93.9%** |
| **Branches** | 962 / 1274 = 76% | **3633 / 4112 = 88.4%** |
| Functions | — | 1166 / 1225 = 95.2% |
| Lines | — | 4700 / 4927 = 95.4% |
| Non-empty files at 100% statements and branches | 52 / 71 | 39 / 79 |

Coverage shows which code ran, not whether a test would notice a defect. For the second question see the mutation results in the [hardening report](../../docs/requests/REPORT-HARDENING-20261225.md).

This run finished with 1507 passed and 1 failed: the known time-of-day defect of one test, described in the same report. The run was made between 00:00 and 02:00 Greek time.

## Files with the most uncovered statements

| File | Statements | Missing | Branches | Missing |
|---|---|---|---|---|
| `ypiresies/syndesi-eclass.ts` | 82.1% | 42 | 73.4% | 73 |
| `vault/vault-gate.tsx` | 86.5% | 24 | 92.2% | 8 |
| `othoni/tutor/tutor.tsx` | 91.6% | 22 | 83.9% | 36 |
| `ypiresies/profil.ts` | 86.0% | 22 | 81.7% | 31 |
| `othoni/rythisies/rythisies-ai.tsx` | 90.3% | 15 | 89.1% | 14 |
| `vault/vault.ts` | 97.5% | 15 | 93.9% | 20 |
| `othoni/simera/simera.tsx` | 91.6% | 14 | 86.0% | 21 |
| `eidopoiiseis/rythisies-eidopoiseon.tsx` | 89.6% | 13 | 82.6% | 12 |
| `vault/syngrouseis.ts` | 80.6% | 13 | 65.0% | 14 |
| `apothiki/apothiki-ypiresies.ts` | 91.9% | 12 | 83.5% | 21 |

The next useful additions are the error paths of `syndesi-eclass.ts`, `syngrouseis.ts` and `profil.ts`, because they handle credentials and user data.

---

The sections below are the record of the 2026-11-10 session and are kept as history.

## Decisions (2026-11-10)

1. **Dead code is removed from production code** — the branches that are guaranteed-invariant paths were removed (regex-group defaults in `programma-vohthia.ts`, `parapompi.ts`, `xromata.ts`; `URLSearchParams` branch in `browser-http.ts`; `synolo > 0` ternary in `exetasi-simulator.ts`). Every removal was verified against the regex/loop that guarantees it.
2. **V8 coverage artifacts are accepted** — the duplicate statement at `sindesi.ts` L60 is a known V8 artifact of the `setTimeout` arrow closure.
3. **React UI files are deferred** — they need jsdom rendering, routing, context providers, and interaction flows (large effort, no blocking test failures).
4. **`vault.ts` dead-code branches** — chunk-boundary and multi-chunk paths are structurally unreachable without changing production code.
5. **`vault-gate.tsx` guards restored** — a sub-agent removed `if (backupFile === null)` and `if (selectedSession === null)` as "dead code", which produced tsc errors. Restored (see QA findings).

## QA findings (2026-11-10)

### Repaired in that session
| File | Problem | Evidence | Fix |
|---|---|---|---|
| `vault-gate.tsx` | 2 tsc errors (`File \| null` → `Blob`, `VaultSession \| null` → `VaultSession`) | `tsc --noEmit` reported both | Restored the null guards |
| `browser-http.test.ts` | Missing test for network failure path | New untracked test file | `δεν περνάει σφάλμα δικτύου` (passes — handled by `anakateuthinsi`) |
| `vault-gate.test.tsx` | `vi.mock` hoisting error | `Cannot access before initialization` | `vi.hoisted()` before imports |

### Verified safe (no behavioral regression)
| File | Change | Verification |
|---|---|---|
| `programma-vohthia.ts` | Removed `tairiasma === null` guard | `einai_iso_imerominia()` pre-validates with the same regex |
| `syndesi-eclass.ts` | `else` branch → comment | `connectorType === 'unsupported'` returns earlier (L71) |
| `browser-http.ts` | Removed redundant `.catch()` + `URLSearchParams` branch | `anakateuthinsi` already catches → `apotyxia('DIKTYO')`; `body` is pre-computed as `string` |
| `fwnitiki-exetasi.ts` | `Required<FwnitikiEpilogi>` + no `??` | Constructor always initializes with defaults |
| `exetasi-simulator.ts` | `stats.synolo > 0` ternary removed | `ennoiesStats.set(q.ennoia, {synolo: prev.synolo + 1})` guarantees ≥ 1 |
| `xromata.ts` | `analyse_hex`/`analyse_rgb` no undefined checks | Regexes guarantee groups `([0-9a-f]{6})` and `(\d+)` × 4 |
| `parapompi.ts` | `tairiasma[1]!` / `tairiasma[2]!` | Regex groups 1 and 2 are required (`[A-Za-z0-9._-]+`, `\d+`) |
| `topiko-ocr.ts` | `closeDocument?.()?.catch(...)` | Fixed `closeDocument?.().catch()` → `undefined.catch()` TypeError |
| `mnemonika.tsx` | `e.preventDefault()` unguarded | Used as `onSubmit` handler → React always passes an event |

### Changed with sub-agent review needed
| File | Change | Impact |
|---|---|---|
| `main.tsx` | `import.meta.env.PROD` → `process.env.NODE_ENV === 'production'` | Vite sets NODE_ENV per mode; equivalent for `vite build`/`dev` |
| `apothiki-typoi.ts` + `apothiki-ypiresies.ts` | New `tropos`/`yfos_exigisis` fields | Feature additions (default `yfos_exigisis: YFOS_EXIGISIS_PROEPILOGI`) |
| `design/eikonidia-panepistimion.tsx` | `typos_lms === 'custom'` → `'auto'` | New mapping, exported `lms_apo_core` |
