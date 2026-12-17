# AgentFast candidate validation · 18 December 2026

**Decision: continue the beta.** This is a development record. It grants no release approval. The package still identifies itself as 0.7.0. Only use the [published release](https://github.com/Brinkhagen/agentfast/releases/tag/v0.7.0) for historical reproduction. Never distribute these development bytes under that version.

## Recovered state

- [Main 14896f3](https://github.com/Brinkhagen/agentfast/tree/14896f3) is the baseline of the [assessment](ENGINEERING-AUDIT-2026-12-17.md) and [original observations](AUDIT-EVIDENCE-2026-12-17.md). Both documents are preserved by 2a51dae.
- [#23](https://github.com/Brinkhagen/agentfast/pull/23) at 1033d7a is an ancestor of [#24](https://github.com/Brinkhagen/agentfast/pull/24). [#25](https://github.com/Brinkhagen/agentfast/pull/25) builds on #24. Review in that order. Keep the #23 commit history when integrating the stack, then retarget #25 to main and rerun checks. No change to the MIT license, calendar, artwork, static pages, sitemap or package keywords from #23.
- At resumption #25 pointed to d3b184c. Ten modified files and the untracked discovery test were still local. Commit 4cb992f secured all eleven files and the 141-test checkpoint. The interrupted performance repeat completed before the next change.
- 8a318a6 on #24 fixed explicit root base URL handling and wildcard validation. 682aa9c brought the changes into #25. The CLI code and package inputs used for the final measurements are at [81bbe1d](https://github.com/Brinkhagen/agentfast/tree/81bbe1d6ab5e518e8241c7bb3a4dae311295c84b). Later test, workflow, benchmark and documentation changes are outside the archive.

## Selection and security

The [audit fixtures](../tests/audit.test.js) started with 21 failures in 22 variants before the planner fixes. The already conservative computed `import(path)` control passed. All 22 variants passed after the fixes. Each row describes the asserted result on the corrected planner. Cases use temporary repositories or direct calls to the planner. Some cases combine related assertions.

| Cases | Observed policy | Evidence |
| --- | --- | --- |
| F1–F4 | Full | Four risk variants under docs, executable content without a test, a rename from an auth path and an index edit masked by a worktree revert. The passive README control remains none. |
| F5–F8 | Full | Missing second route, deleted candidate, unresolved test import, unconfirmed setup helper. The deleted test is absent. |
| F9, F12, CommonJS and re-export controls | Targeted | Both consumers in five exact-set checks including compact and multiline syntax. |
| F10 | Full | Concatenated import, concatenated require and variable import. |
| F11 | Targeted | Only the real consumer. Comments and strings create no edges. |
| F13–F14 | Full | Tracked test excluded from inventory, ambiguous JS and TS candidates. |

Across these 22 fixture variants, six require exact targeted sets and sixteen require broad verification on their principal input. The six returned the expected sets. No broad case returned a narrow plan. This measures the named fixtures only. The [contract](CLI-CONTRACT.md) lists unsupported inputs. A known limitation is that unknown bare names may belong to a project-specific resolver.

- **A1–A6.** The policy evaluates both names, staged and unstaged state, per-source paths and uncertain resolution. The [alias regression](../tests/aliases.test.js) reproduced two failures after the first pass. A local bare import at an explicit root base URL now raises uncertainty and an invalid wildcard mapping is diagnosed. [Git conflicts and missing history](../tests/audit.test.js) cannot yield targeted advice.
- **S1–S2.** [Compiler tests](../tests/symbols.test.js) cover the trusted CLI, the target tree, missing and altered compiler bytes and oversized history. Only the exact TypeScript 5.8.3 file in a separate trusted CLI is eligible. The [preview](SYMBOL-PREVIEW.md) reuses the bounded inventory. Its absence cannot narrow a primary plan. Keep the CLI installation, Git configuration and filesystem stable. JSON still contains local paths and requires redaction before sharing.
- **T1, D1–D2.** [Vitest](../benchmarks/vitest-selection.mjs) starts green. After the change a.test.js alone passes, both the changed run and full suite fail only on b.test.js. AgentFast includes both. The Windows runner found a short versus long temporary path mismatch at 9d6d06a. [Canonicalization and a regression](../tests/reporter-paths.test.js) landed in d3b184c. [Discovery tests](../tests/discovery.test.js) cover metadata and artwork references. They cannot establish indexing or ranking.
- **Cross-platform follow-up.** [Run 50179535118](https://github.com/Brinkhagen/agentfast/actions/runs/50179535118) exposed an incorrect fixture expectation. An untracked native link may itself take priority as a high-risk change. Windows may require a junction and omit it in Git status. [The test](../tests/agentfast.test.js) requires full verification, no traversal and a diagnostic, then independently tests a source-only diff for the incomplete-graph reason. No risk rule was relaxed.

## Performance

The [scale harness](../benchmarks/scale.mjs) alternates fresh CLI processes after one warm-up per build and scenario. Each cell below uses 30 measurements per build. Values are nearest-rank p50 and p95 wall time in ms and maximum CLI RSS in KiB. Timing includes startup, Git, the RSS hook and JSON output. RSS excludes Git child processes. Inputs contain the stated number of JS files plus harness and documentation files. Each source edit must recommend exactly x.test.js. The large preview must decline consumer hints above 1,024 scripts.

Windows x64, Intel Core i5-11400H, Node 24.18.0, Git 2.50.0.windows.1, npm 11.16.0 and optional TypeScript 5.8.3. The final two series ran sequentially without concurrent local test suites. Ordinary background activity, PowerShell and file caching were uncontrolled. Compare builds within each row. This is a synthetic workload without test execution or production timing claims.

| 5,000-file source preview | Baseline p50 / p95 / peak | Candidate p50 / p95 / peak |
| --- | ---: | ---: |
| Initial run with other activity | 1130 / 2152 / 89076 | 1319 / 2608 / 105964 |
| Isolated repeat before optimization | 1138 / 1600 / 83388 | 1218 / 2012 / 100848 |
| Intermediate optimization experiment | 991 / 1178 / 83400 | 1071 / 1233 / 91588 |
| Final candidate | 1238 / 1938 / 83572 | 1329 / 1868 / 91636 |

The first repeat confirmed the 20% review trigger for both p95 and RSS. Inspection found a second inventory traversal and a full compiler-sized buffer allocated for digest verification. The optimization streams verification through a 64 KiB buffer, shares the inventory and constructs each index path once per resolution. The intermediate run predated the final check for changed files outside the inventory. The final 5,000-file preview still had higher median latency and peak RSS than the baseline. This comparison cannot attribute a specific number of milliseconds to any one change.

| JS files | Change | 14896f3 p50 / p95 / peak | 81bbe1d p50 / p95 / peak |
| ---: | --- | ---: | ---: |
| 100 | source + preview | 560 / 705 / 79316 | 622 / 732 / 78896 |
| 1000 | source + preview | 906 / 1265 / 82364 | 1036 / 1419 / 84844 |
| 5000 | source + preview | 1238 / 1938 / 83572 | 1329 / 1868 / 91636 |
| 100 | clean | 295 / 372 / 45616 | 207 / 273 / 43076 |
| 100 | docs | 278 / 310 / 45848 | 205 / 327 / 45644 |
| 100 | source | 283 / 341 / 45780 | 287 / 417 / 46652 |
| 1000 | clean | 398 / 592 / 50624 | 216 / 346 / 46144 |
| 1000 | docs | 399 / 499 / 50524 | 227 / 311 / 46256 |
| 1000 | source | 391 / 553 / 50552 | 410 / 520 / 52648 |
| 5000 | clean | 823 / 1132 / 51256 | 225 / 296 / 47156 |
| 5000 | docs | 854 / 1068 / 51288 | 238 / 393 / 47080 |
| 5000 | source | 811 / 1128 / 51536 | 826 / 1153 / 57348 |

**Second threshold review.** For the 100-file source case the p95 rose from 341 to 417 ms. The two slowest candidate observations were 417 and 479 ms. At 30 samples the second slowest observation determines p95. The slowest pair was elevated on both builds (464 and 479 ms). A separate 60-pair run of only this case gave 317 / 462 / 45724 on the baseline and 312 / 489 / 46192 on the candidate. The original 22% p95 increase did not repeat at that magnitude. Keep both runs. Tail latency remains variable and merits rechecking on the actual release host. There is no basis here for removing tracked-file checks, weakening uncertainty handling or promising a speedup.

[Raw samples](../benchmarks/measurements-2026-12-18.jsonl) contain one JSON object per series, size, change and build. Each sample is a pair of elapsed ms and peak KiB in acquisition order. Build 0 is 14896f3 throughout. Build 1 uses the 9cbf437 planner for `scale`, the d3b184c runtime for `preview` and `repeat`, the working optimization described above for `optimized`, and 81bbe1d for both `final-*` series and `short-repeat`. The two early large repeats used only the 5,000-file source preview. The last small repeat used the same harness restricted to size 100 and source with `AGENTFAST_BENCH_ITERATIONS=60`. All 1,680 timed observations exclude warm-ups.

## Verification record

| Revision | Result |
| --- | --- |
| [#24 at 8a318a6](https://github.com/Brinkhagen/agentfast/commit/8a318a6) | All five PR workflows passed. The [earlier CI matrix](https://github.com/Brinkhagen/agentfast/actions/runs/50179708451) covered Node 20 and 22 plus one pack job. Windows with TypeScript passed 130 tests with one link-permission skip. |
| [#25 at 81bbe1d](https://github.com/Brinkhagen/agentfast/commit/81bbe1d) | [15 CI jobs](https://github.com/Brinkhagen/agentfast/actions/runs/50180232511) passed on Ubuntu, Windows and macOS with Node 20, 22, 24 and 26 plus the three package jobs. [Parser matrix](https://github.com/Brinkhagen/agentfast/actions/runs/50180232470), [CodeQL](https://github.com/Brinkhagen/agentfast/actions/runs/50180232491), [seven synthetic decisions](https://github.com/Brinkhagen/agentfast/actions/runs/50180232497) and [Linux and Windows Vitest](https://github.com/Brinkhagen/agentfast/actions/runs/50180232503) passed. Local parser run passed 144/144 and both workspace demos. |
| [#25 at e9a869e](https://github.com/Brinkhagen/agentfast/commit/e9a869e) | Windows Node 24.18.0 with TypeScript 5.8.3 passed 146/146. A fresh clone without the compiler passed 134 with 12 parser-only skips. Both profiles passed syntax checks, both demos and the locked Vitest 5.1.0 comparison. Ajv validated the legacy sample, all three modes and unavailable, preview, partial and inconclusive symbol reports. actionlint 1.7.12 passed. |

[Ubuntu](https://github.com/Brinkhagen/agentfast/actions/runs/50180232511/job/154750899609), [Windows](https://github.com/Brinkhagen/agentfast/actions/runs/50180232511/job/154750899572) and [macOS](https://github.com/Brinkhagen/agentfast/actions/runs/50180232511/job/154750899239) produced and installed the same 16-file development archive. Each smoke check runs the installed CLI in a clean consumer and checks help, version, doctor, all modes and an invalid base. SHA-256 was `eaec4aed5471cbc0db0460f45461faae6757802b4b08b4f4c5e47e6e22228deb`. A version bump changes the bytes and requires a fresh proof.

A local rebuild using `git -c core.autocrlf=false archive 81bbe1d bin src schema package.json README.md LICENSE` and `npm pack --ignore-scripts --offline` matched the working tree and the CI digest. `npm publish --dry-run --ignore-scripts --access public` succeeded with an expected authentication warning. The real calendar returned `publish=false`. Both root and private benchmark lockfiles returned zero findings from `npm audit` on this date. These queries do not assess optional tooling installed separately or runner security.

Reproduce the two profiles in separate trusted checkouts with Node 24.18.0 and Git. The comparison installs its locked fixture using registry access. Run from the repository root.

```sh
npm ci --ignore-scripts
npm run verify
npm run compare:vitest
node scripts/package-smoke.mjs
node scripts/release-gate.mjs
npm install --ignore-scripts --no-save --package-lock=false typescript@5.8.3
npm run verify
npm run compare:vitest
node --test --experimental-test-coverage --test-coverage-include="bin/**" --test-coverage-include="src/**" --test-coverage-include="scripts/**"
```

With the parser enabled, Node reported 95.20% lines, 87.04% branches and 97.39% functions for loaded files matching the filters. This includes the CLI, src, release gate and release proof. It excludes YAML execution and scripts outside the test process. The optional profile exercised all twelve cases skipped in the clean install.

<details>
<summary>Default-profile skips at e9a869e</summary>

- optional preview respects changed module, file and edge boundaries
- preview respects a truncated primary inventory and never broadens the scan
- consumers are only research hints, and use imported original symbol names
- default imports map to default export as possible consumer
- computed imports and unresolved aliases produce diagnostics, never exclusion claims
- cyclic barrel imports terminate and do not invent missing tests
- symbol preview recognizes a changed exported declaration and preserves file-level selection
- changed internal helper never becomes a claim of zero test impact
- reexports are inconclusive rather than silently treated as safe
- parse errors return explicit diagnostics
- add/remove exported identifiers and full risk remain separate
- oversized base blob is not fed to the compiler

</details>

## Release controls and remaining decisions

The [calendar](../config/release-calendar.json) still has no approved version. [Release proof](../scripts/release-proof.mjs) checks the first parent, calendar-only approval, exact push checks, current main and lightweight tag. [Tests](../tests/release-proof.test.js) create a real two-commit history, simulate API replies, block invalid evidence and pass synthetic candidates only to an in-memory publisher. The protected jobs have not been run with write credentials. See the [operator runbook](NPM-PUBLISHING.md) and [approval procedure](RELEASE.md).

| Gate | Evidence and next decision |
| --- | --- |
| Corrective change | Obtain independent review of the parser boundary, import heuristics and [workflow changes](../.github/workflows). Require fresh checks on the final merge result. Successful analysis jobs cannot certify an absence of findings. |
| Repository policy | The public [environments](https://api.github.com/repos/Brinkhagen/agentfast/environments) query on 18 December returned only github-pages. The visible [rulesets](https://api.github.com/repos/Brinkhagen/agentfast/rulesets) showed one default-branch rule blocking deletion and non-fast-forward pushes. Required reviews, checks and tag protection were not established by this query. An administrator must enforce them, provision github-release and npm-production and verify reviewer independence and bypass restrictions. |
| Distribution | [#13](https://github.com/Brinkhagen/agentfast/issues/13) remains pending. Scope control, 2FA, bootstrap route and subsequent OIDC registration require the authorized owner. After separate approval, verify registry integrity, provenance where applicable, a clean public install and recovery steps. An offline install and a dry run do not establish these facts. |
| Real projects | No independent reports were visible in [#12](https://github.com/Brinkhagen/agentfast/issues/12). The outstanding evidence is three independent projects, including a TS app and a workspace with React or Astro represented, each with three conclusive changes. Use the [protocol](REACT-ASTRO-BETA.md) and [redacted form](../.github/ISSUE_TEMPLATE/beta-feedback.yml). Count missed tests, unsafe none, unnecessary full and inconclusive outcomes separately with denominators. With zero qualifying reports, field accuracy is unknown. |
| Version decision | Choose a corrective milestone only after review. The optional patch and 0.8.0 dates passed. Preserve previous tags. A candidate needs versioned release notes, a fresh verified digest and explicit owner approval. Leave [#14](https://github.com/Brinkhagen/agentfast/issues/14) as research. No symbol-based exclusion is proposed. |

## Migration notes

Keep required CI independent of the CLI. Existing JSON v1 consumers should tolerate additive fields and new reason codes, including structural changes. Handle process errors separately from a full recommendation. Empty and passive-only changes skip the import graph. Check `summary.graphScanned` before using counters. Consumers that treated every script under tests as a test should expect broader advice for unconfirmed helpers. Use a separate trusted CLI checkout for optional compiler hints. Never overwrite an existing report or expose unredacted JSON in public logs.
