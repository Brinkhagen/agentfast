# AgentFast roadmap

AgentFast is a public experimental beta focused on explainable, risk-aware test planning, not replacing required tests.

See the [delivery plan](#delivery-plan), [engineering review in German](ENGINEERING-AUDIT-2026-12-17.md) and [reproduction notes](AUDIT-EVIDENCE-2026-12-17.md) for the 17 December 2026 assessment.

## Shipped: v0.1.0 — November 4, 2026

- Git-aware diff analysis, including untracked and structural changes
- Static local JS/TS import graph for affected test candidates
- Text and JSON output, plus conservative security/configuration fallback
- GitHub release, CI for Windows, Linux, macOS and CodeQL

## v0.2.0 — November 5, 2026

- GitHub-flavored Markdown output for Pull Requests and Actions summaries
- Safe report export, refusing to overwrite existing files
- Explicit `--format` while preserving the previous `--json` flag
- Example integration workflow and new regression tests
- Version-aware release automation gated on complete CI success

## v0.3.0 — November 6, 2026

- Conservative tsconfig/jsconfig single-wildcard and exact path-alias resolution
- JSONC configuration parsing, ambiguity checks, strict repository boundary enforcement
- Regression coverage for supported and unsupported configurations
- Portable Codex/Claude verification skill released with full CI checks

## v0.4.0 — November 8, 2026

- Static Astro frontmatter and inline-script imports included in the dependency graph
- Conservative npm/yarn workspace package imports with explicit local source entry points
- Reproducible React/Astro workspace demo and new safety regression tests

## v0.4.1 — November 8, 2026

- Reproducible synthetic CLI benchmark scenarios and raw metrics workflow
- Extra alias regression tests for nested paths and import cycles
- Maintainer-controlled npm OIDC workflow prepared; initial registry publication still pending
- React/Astro beta-testing guide and symbol-aware impact RFC

## v0.5.0 — November 8, 2026

- Optional TypeScript AST-based preview of directly changed exported declarations
- Strict JSON-only `--symbol-impact` option, with no effect on conservative test selection
- Safe diagnostics for unsupported syntax and an optional TypeScript integration test workflow

## v0.6.0 — November 12, 2026

- Simple pnpm workspace package import resolution with strict YAML subset and full-suite fallback
- Seven new regression scenarios and executable pnpm Git fixture in CI
- Clear npm/yarn/pnpm compatibility documentation

## v0.7.0 — November 19, 2026

- Opt-in AST consumer-evidence preview for named imports and re-export chains, without test selection narrowing
- Bounded scans and explicit uncertainty reporting with regression fixtures
- npm release preflight hardening; registry ownership and publication still pending
- Continued outreach for independent external beta evidence, not yet verified

## Road to v1.0.0 — planned, not shipped

Dates are public **engineering targets**, not claims that the code already exists. The [release calendar and complete quality gates](RELEASE.md) determine when each milestone is eligible.

| Target (Berlin) | Milestone | Intended focus | Gate |
| --- | --- | --- | --- |
| 27 Nov 2026 | **v0.7.1 — Quality & Polish** | Optional bugfixes, CLI UX, verified regressions (past target; not shipped) | Only if concrete fixes exist |
| 11 Dec 2026 | **v0.8.0 — Deep Analysis** | Better dependency edge diagnostics, JS/TS import coverage, unknown-edge safety (past target; not shipped) | Proven test fixtures and CI |
| 8 Jan 2027 | **v0.9.0 — Stability Candidate** | Compatibility review, integration examples, external beta evidence | Safety, reproducibility, clear limitations |
| 5 Feb 2027 | **v1.0.0 — Stable Milestone** | Stable supported surface and documented long-term expectations | Independent beta validation, no unresolved high-risk regressions, explicit review |

**No auto-published empty versions.** Future releases remain in planned state until implementation, verification, release notes and a human approval are in place. A missed target remains open until the release is verified or the milestone is dropped.

## Delivery plan

See the [18 December validation record](VALIDATION-2026-12-18.md) and [follow-up candidate review](CANDIDATE-REVIEW-2026-12-18.md) for the candidate commits, measurements, CI links and outstanding operator decisions. Checked items describe evidence on the development branches. They confer no approval. Repeat applicable checks on the actual release SHA.

**As of 17 December 2026, the 0.7.1 and 0.8.0 target dates have passed.** Both remain planned in the [calendar](../config/release-calendar.json). The January and February dates remain conditional. The following acceptance criteria are proposed engineering gates. They grant no approval and change no release date. Keep the existing [release process](RELEASE.md), previous tags and downloads intact.

Steps 1–3 build on each other. Start recruiting beta projects and preparing release controls immediately. Evaluate beta outcomes on the hardened candidate. If the optional patch is skipped, carry all its gates into 0.8.0. Keep full CI independent of every advisory result.

### 1. Contain incorrect advice and parser trust risks · P0 · 0.7.1 or first corrective release

CLI and analysis maintainers address A1–A4 and S1 with security review.

- [x] Turn [F1–F7, F9 and F10](AUDIT-EVIDENCE-2026-12-17.md#entscheidungsfälle) into failing regression tests before fixing them. Retain the README-only, simple source and auth controls. Assert mode, reason, risk, candidates and exit status, including `--fail-on-full`.
- [x] Evaluate both path names and the index separately from the worktree. Across the regression matrix, zero high or critical risks yield `none` or `targeted`, zero deleted paths appear as test candidates and zero unaccounted source changes receive a partial recommendation.
- [x] Add the [two-consumer Vitest case](AUDIT-EVIDENCE-2026-12-17.md#vitest). Establish both baseline tests pass and only b fails after the edit. The plan must include b or require `full`. Accept a conservative fallback until step 2.
- [x] Remove implicit parser loading from the target project. Test a trusted compiler, no compiler and an untrusted resolution context. Assert zero loads from the target tree, explicit preview status and identical primary decisions and candidates across all three.

**To close this step,** attach the before/after fixture results, reviewed trust model and green full CI to the corrective change. Defer feature work that could narrow selection until this gate passes.

### 2. Make supported imports and uncertainty explicit · P1 · 0.8.0

After step 1, analysis and test maintainers address A2, A5–A6 and T1.

- [x] Publish a support table and run all 14 cases from the review. For multiline and compact static imports select both tests exactly. Ignore imports in comments, distinguish literal from computed calls and report every unsupported local edge in the negative fixtures.
- [x] Add paired positive and negative cases for re-exports, CommonJS, exact and wildcard aliases, ambiguous JS/TS targets, package exports, pnpm declarations and Astro scripts. Cover cycles, unreadable directories, ignored tracked tests, symlinks, conflicts and missing Git history.
- [x] Test at and immediately above each applicable bound, including 12,000 files, 512 KiB per script, 128 changed modules, 1,024 preview modules and 12,000 preview edges. Verify a bounded diagnostic and `full` for incomplete primary source analysis. Preview limits must leave the primary plan unchanged.
- [x] Record the path from each changed module to its candidate tests or the reason for broader verification. On the supported positive corpus require exact expected sets. On the uncertainty corpus require zero unsafe narrow decisions. Report counts for both groups separately so always returning `full` cannot pass.

**To close this step,** publish fixture inputs, expected outcomes, actual results and runner versions with the PR. Keep the [symbol preview](SYMBOL-IMPACT-RFC.md) advisory throughout 1.0. Any future narrowing requires separate validation under [issue #14](https://github.com/Brinkhagen/agentfast/issues/14).

### 3. Stabilize the CLI and operating limits · P1 · 0.9.0 candidate

After step 2, CLI, CI and documentation maintainers address S2–S3, T1, L1, D1–D2 and R3.

- [x] Publish a JSON schema, reason-code list, error contract and support policy. Validate stored v1 examples and fresh reports for all three modes, both JSON flags, preview states and exits 0/1/2. Test text and Markdown escaping, `NO_COLOR`, `doctor`, repeat `init`, output collisions and redaction of synthetic sensitive input. No silent breaking field or exit-code changes.
- [x] Run required Linux, Windows and macOS jobs on Node 22, 24 and 26, with the old minimum checked until a documented support change. Exercise both parser profiles for every candidate SHA. Require zero failed tests, zero skipped parser cases in the enabled job and a successful symlink test on at least one platform. Track skipped tests by name.
- [x] Fix the Windows npm launcher in the comparison. Run its four cases and the failing-test counterexample on Windows and Linux with a locked toolchain. Check all shipped scripts for syntax. Verify current install examples, security support table, citation, calendar, website and active guides agree. Preserve historical notes.
- [x] Define aggregate scan limits for bytes, edges, diagnostics and elapsed time. Record CLI p50, p95 and peak RSS for clean, docs-only and source changes at 100, 1,000 and 5,000 files. Collect at least 30 measured runs per case on the same runner for baseline and candidate. Investigate any p95 or peak RSS increase above 20% and require a fix or documented review before promotion. Measure parser mode separately.

**To close this step,** archive the matrix, schema checks, skips and raw samples against a commit SHA. The Windows numbers in the audit are exploratory and cannot serve as thresholds on a different runner.

### 4. Prove distribution integrity · P0 before npm, P1 before the next GitHub release

The release maintainer and authorized npm scope owner can address R1–R3 and S3 in parallel with step 1. Each release must pass its applicable earlier gates.

- [x] Bind approval, CI, CodeQL, tag and archive digest to the same candidate. Verify existing tags independently. Rehearse an early date, no approval, changed SHA, tag mismatch, failed or pending checks, missing notes, registry error, duplicate version and digest mismatch. All negative cases must stop before publication. Test the positive path with a simulated publisher.
- [ ] Pin Actions by verified commit and release tools by version. Run installation and tests without publication permissions. Use a protected publishing job for the verified tarball only. Before npm dispatch, require a published GitHub release, its validated tag, successful checks and matching digest. The code is in place. Both protected environments still require administrator setup.
- [x] Inspect `npm pack --json` against an explicit file list. Install the same tarball in empty projects on all three operating systems. Invoke the installed binary for version, help, doctor, targeted, full and invalid-base cases, checking JSON and exit codes. Verify the package name, license, bin and lockfile agree.
- [ ] For [#13](https://github.com/Brinkhagen/agentfast/issues/13), record legitimate scope ownership and the approved first-publish route. After separately authorized publication, verify an exact-version public lookup, matching `dist.integrity` and clean installation. Verify the trusted publisher configuration and provenance on its first OIDC release. Document how to deprecate a bad version and restore a known-good install without rewriting tags.

**To close this step,** submit a release record with SHA, approvals, job links, digest and installation results. An npm dry run cannot establish registry availability. If npm remains blocked, keep its status pending and explicitly review distribution scope before considering 1.0.

### 5. Validate independently and decide on 1.0 · P1 · 0.9.0 to 1.0.0

The beta coordinator and release maintainer validate the candidate after steps 1–3 and check distribution evidence from step 4.

- [ ] Collect at least three independent, redacted project reports under [#12](https://github.com/Brinkhagen/agentfast/issues/12). Include a TypeScript application and a workspace, with React or Astro represented. Each report must cover an ordinary edit, a sensitive change and an uncertain or structural change, for at least nine observations overall.
- [ ] Record base SHA, versions, expected affected tests, AgentFast decision, native runner selection where available and independent full-suite outcome. Establish a passing baseline and isolate pre-existing failures. Count missing affected tests in targeted plans, unsafe `none` outcomes, unnecessary full recommendations and inconclusive cases separately. Include counts and denominators. A passing full suite alone cannot establish the expected test set.
- [ ] Require zero unresolved P0/P1 findings, zero known missed failing tests in the supported validation set and zero unsafe `none` results. Reproduce each discrepancy in a sanitized fixture and rerun after a fix. Mark unknown outcomes as inconclusive and replace them before counting the minimum reports.
- [ ] Review the final support matrix, migration notes, changelog, known limitations, distribution evidence and recovery procedure. Attach fresh results for the exact release commit. Require explicit maintainer approval under the calendar policy. Delay the release if any required gate lacks evidence.

**Version 1.0 targets a local, explainable file-level advisory with a documented CLI and JSON contract.** Claims about production speedups, universal recall or symbol-level exclusion require separate evidence.
