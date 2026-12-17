# Follow-up candidate review · 18 December 2026

**Keep AgentFast in beta.** This second pass challenged [the first validation](VALIDATION-2026-12-18.md) with additional two-consumer fixtures, independent resolver results and a partial CI history. It is an engineering self-review. It cannot provide independent maintainer approval or the required external project reports.

## Integration order

| Review | Baseline and checks |
| --- | --- |
| [#23](https://github.com/Brinkhagen/agentfast/pull/23) | [1033d7a](https://github.com/Brinkhagen/agentfast/commit/1033d7a) preserves site metadata, search terms and artwork. The macOS 20 [second attempt](https://github.com/Brinkhagen/agentfast/actions/runs/50166432924/job/154753870656) reported hosted runner capacity exhaustion before execution. [CI](https://github.com/Brinkhagen/agentfast/actions/runs/50166432924) passed on retry without changing the branch. |
| [#24](https://github.com/Brinkhagen/agentfast/pull/24) | [8a318a6](https://github.com/Brinkhagen/agentfast/commit/8a318a6) contains the original audit, planner fixes, trust boundary, schema and the wildcard validation follow-up. All five workflows passed including the [original matrix](https://github.com/Brinkhagen/agentfast/actions/runs/50179708451). |
| [#25](https://github.com/Brinkhagen/agentfast/pull/25) | [2022d29](https://github.com/Brinkhagen/agentfast/commit/2022d29) passed [CI](https://github.com/Brinkhagen/agentfast/actions/runs/50182100150), [parser](https://github.com/Brinkhagen/agentfast/actions/runs/50182100171), [Vitest](https://github.com/Brinkhagen/agentfast/actions/runs/50182100174), [CodeQL](https://github.com/Brinkhagen/agentfast/actions/runs/50182100214) and [benchmark](https://github.com/Brinkhagen/agentfast/actions/runs/50182100249). The local repeat passed all 146 tests with TypeScript. |
| [#26](https://github.com/Brinkhagen/agentfast/pull/26) | [20249b1](https://github.com/Brinkhagen/agentfast/commit/20249b1) corrects the cases below. [d69139a](https://github.com/Brinkhagen/agentfast/commit/d69139a) tightens release checks without changing CLI package inputs. Require the complete matrix on the final integration SHA. |

The later branches include earlier changes by ancestry. Integrate in order, preserving commits and retargeting the stacked PRs to main after their prerequisites land. Check branch protection and rerun required jobs after any retarget. Never use these PR checks as evidence of a release push to main.

## Findings and changes

Six of seven new targeted checks failed against 2022d29. In each fixture at least one consumer already had a recognized route. This prevents a false sense of coverage from the empty-selection fallback.

| Fixture | Before | Verified result |
| --- | --- | --- |
| [Root package import by name](../tests/workspaces-astro.test.js) | Only the relative consumer appeared | Node resolves the explicit self-reference to the same file. Both tests appear. |
| Conditional root export | The second import looked external | Full verification and a dependency graph diagnostic |
| Conflicting workspace source and main | The source field silently won | Full verification when entry fields disagree |
| [Overlapping path aliases](../tests/aliases.test.js) | Suffix length favored a different file | Both consumers now match the target selected by TypeScript 5.8.3. Exact keys win, then the longest prefix before the wildcard. |
| [Captured require](../tests/audit.test.js) | Only the direct test appeared | Full verification for an indirect dependency expression |
| Computed import.meta property | A bracketed glob loader was overlooked | Full verification for uncertain access |
| Missing static re-export | Full verification | Still full, with the original diagnostic |

The primary planner stays local, uses no mandatory npm dependency and runs no target tests. The TypeScript resolver in the synthetic test is an independent comparison only. Package and alias resolution report uncertainty to the policy layer. Unsupported entry points can increase the number of full recommendations. Static analysis still cannot model arbitrary loaders, bundler transforms or reflective calls. Continue to run protected CI.

## Roadmap review

| Stage | Result and outstanding evidence |
| --- | --- |
| 1 · Advice and parser trust | The original F1–F14 matrix, masked index state, both rename paths, disabled and tampered compilers and the failing Vitest consumer remain covered. The new checks above expand the corpus. Obtain a human review of the trust model. |
| 2 · Dependency graph | On the seven additional cases, both supported cases return the exact pair and the five uncertain cases require full verification. The existing limit, ambiguity, conflict, symlink, pnpm and Astro tests remain enabled. The symbol preview cannot exclude tests. |
| 3 · CLI stability | Keep the [v1 contract](CLI-CONTRACT.md) and check 0/1/2 exit behavior. Both parser profiles, locked toolchain, CLI install, package checks and measurements are described below. Repeat on the versioned candidate. |
| 4 · Distribution | Only signed-off releases with a calendar binding, protected environments, verified tags, full push matrix and matching archive are eligible. No release authorization was added. The missing settings and registry decisions below block this stage. |
| 5 · Acceptance | [#12](https://github.com/Brinkhagen/agentfast/issues/12) still lacks the three independent projects with nine conclusive edits. Counts for field misses, unsafe none, unnecessary full and inconclusive cases are unknown. Reproduce every discrepancy, rerun and resolve P0/P1 findings before the final version decision. |

## Test and install evidence

Windows x64, Node 24.18.0, npm 11.16.0 and Git 2.50.0.windows.1. With TypeScript 5.8.3 the 153 tests and both workspace demos passed. The [locked Vitest comparison](https://github.com/Brinkhagen/agentfast/actions/runs/50183395837) still detects the failing multiline consumer. The [parser matrix](https://github.com/Brinkhagen/agentfast/actions/runs/50183395900), [CodeQL](https://github.com/Brinkhagen/agentfast/actions/runs/50183395907) and [seven-scenario benchmark](https://github.com/Brinkhagen/agentfast/actions/runs/50183395867) passed for 20249b1.

| Package | SHA-256 |
| --- | --- |
| Published [v0.7.0](https://github.com/Brinkhagen/agentfast/releases/tag/v0.7.0), downloaded again and checked against the GitHub asset digest | `b5d2e63e8d8dfb05309be3c8f71ea74b8e3e73fb04b3ced263cb2619fe8ea024` |
| Development archive at 20249b1, 16 files, built from the working tree and independently from git archive | `fe25df818fcc63b29eb8605d00344630224ed96c89d67b1449d3e2638c37f5fb` |

The [Windows](https://github.com/Brinkhagen/agentfast/actions/runs/50183395785/job/154761904635), [Linux](https://github.com/Brinkhagen/agentfast/actions/runs/50183395785/job/154761905000) and [macOS](https://github.com/Brinkhagen/agentfast/actions/runs/50183395785/job/154761905146) packages all matched the second digest. Both archives also installed offline into separate temporary global prefixes containing spaces on Windows. The generated shims returned 0.7.0, help and doctor output. The development archive additionally passed clean consumer checks for all decisions and an invalid base. Never replace the public archive with the development build. The npm dry run warned about missing authentication as expected.

A fresh clone at d69139a without the compiler passed 141 of 153 tests and both demos. The twelve parser-only skips are listed in the [earlier report](VALIDATION-2026-12-18.md#verification-record). The pinned profile passed all 153 without skips. The comparison ran with both profiles. The pre-existing Markdown and HTML corpus contained 190 local file references in 45 files. All resolved on disk. This checks local paths, not external links, rendered layout, accessibility or public search ranking. The site assets, canonical pages and sitemap remain byte-identical to #23.

## Performance review

[Raw samples](../benchmarks/review-2026-12-18.jsonl) follow the [same protocol](VALIDATION-2026-12-18.md#performance) with build 0 at 14896f3 and build 1 at 20249b1. Each pair is wall time in ms and maximum CLI RSS in KiB. Run [scale.mjs](../benchmarks/scale.mjs) with the two trusted CLI paths, first with the default matrix and separately with `--preview`. Measure 30 samples per build and scenario after warm-up, alternating order. Repeat the two larger source-only cases with 60 pairs. The repeat used a temporary copy of the same harness restricted to those two sizes and the source scenario with `AGENTFAST_BENCH_ITERATIONS=60`. All 960 timed observations retained the expected primary plan. The optional consumer preview reported the module limit at 5,000 files.

| JS files | Scenario | Baseline p50 / p95 / peak | Candidate p50 / p95 / peak |
| ---: | --- | ---: | ---: |
| 100 | clean | 271 / 410 / 45684 | 207 / 296 / 42820 |
| 100 | docs | 271 / 302 / 45816 | 200 / 233 / 45628 |
| 100 | source | 270 / 382 / 45996 | 285 / 406 / 46328 |
| 1000 | clean | 415 / 592 / 50668 | 229 / 357 / 46272 |
| 1000 | docs | 403 / 582 / 50548 | 218 / 315 / 46340 |
| 1000 | source | 379 / 467 / 50588 | 402 / 620 / 52664 |
| 5000 | clean | 762 / 964 / 51172 | 216 / 326 / 47032 |
| 5000 | docs | 794 / 1185 / 51284 | 240 / 452 / 47196 |
| 5000 | source | 846 / 1064 / 51200 | 878 / 1276 / 57344 |
| 100 | source + preview | 670 / 919 / 79260 | 702 / 919 / 78948 |
| 1000 | source + preview | 1117 / 1660 / 82436 | 1275 / 1476 / 84792 |
| 5000 | source + preview | 1051 / 1577 / 83360 | 1116 / 1614 / 91604 |
| 1000 | source repeat | 381 / 620 / 50580 | 400 / 636 / 52624 |
| 5000 | source repeat | 813 / 1130 / 51208 | 861 / 1321 / 57556 |

**Threshold review.** For 1,000 files the source p95 rose from 467 to 620 ms, above the 20% review threshold. In the 60-pair repeat both p95 values were higher and much closer (620 and 636 ms). For 5,000 files the repeat still showed an increase from 1,130 to 1,321 ms. Candidate source medians were higher in all three sizes. The planner indexes tracked files, checks uncertainty and retains route evidence. These runs cannot separate those costs from filesystem, Git and host variability. Retain the checks and review again on the release runner. Clean and documentation-only plans avoided building the graph. The experiments measure local CLI latency, not end-to-end testing time or field accuracy.

## Release rehearsal and decisions

[GitHub job verification](../scripts/release-proof.mjs) now checks the identities, run IDs, head SHA and successful completion of all 23 mandatory jobs across the five workflows. A successful summary could previously conceal a skipped job. The original implementation failed the read-only simulation by allowing that case. The corrected implementation rejected it and five other inconsistent histories. The job-level validator also accepted the 23 recorded job responses from the successful #25 PR workflows. The outer verifier separately requires real main push runs for a release. All 16 release tests passed, including simulated network errors and mismatched archive bytes. The live calendar returned `publish=false`.

The [npm workflow](../.github/workflows/publish-npm.yml) hands the expected SHA-512 to a separate read-only consumer job. That job checks public metadata and the installed lockfile, requires a provenance declaration and runs [npm audit signatures](https://docs.npmjs.com/viewing-package-provenance/#verifying-provenance-attestations) before using the executable. If a post-publication check fails, treat the version as potentially public and investigate before any other action. Do not retry the publish command.

The final job's shell block was rehearsed under Git Bash with jq 1.8.2, a synthetic registry response, the real local tarball and a simulated signature result. The success case invoked the installed CLI. Changed integrity, missing provenance and a failed signature check each stopped the block. The test did not issue an npm upload, sign anything, prove real registry propagation or test a live OIDC exchange. actionlint 1.7.12 passed. Rerun the actual public verification only after separate authorization and an actual publication.

The following decisions remain with operators and independent reviewers.

1. Restrict changes to main, release tags and workflows. Create `github-release` and `npm-production` with the exact main-only branch policy and independent reviewers. Block self-review and verify bypass settings. The public environment inventory showed only GitHub Pages at review time.
2. Confirm control of the scope, account recovery, 2FA and the approved bootstrap method in [#13](https://github.com/Brinkhagen/agentfast/issues/13). Configure trusted publishing for the exact workflow, repository and environment only when authorized. Follow the [distribution and recovery procedure](NPM-PUBLISHING.md).
3. Review the [independent project reports](REACT-ASTRO-BETA.md), supported surface, outstanding risks and the migration notes in the [previous validation](VALIDATION-2026-12-18.md#migration-notes). Decide whether to prepare a corrective beta. Rebuild, test and approve the actual version separately. Never infer authorization from a scheduled date, a green branch or the presence of a workflow.
