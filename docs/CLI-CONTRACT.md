# AgentFast check contract

This describes the development branch. [Released v0.7.0](https://github.com/Brinkhagen/agentfast/releases/tag/v0.7.0) predates the per-source checks and parser restrictions.

Use Git with porcelain v2 support and a committed baseline. `--base` accepts a single ref or commit. With HEAD, AgentFast reads the staged and unstaged columns of Git status and includes untracked files. Another base adds the committed diff to HEAD. Overlapping states can broaden verification even when edits cancel out. For PR automation use an explicit fetched comparison SHA. An unborn branch or an unavailable ref fails the command.

## Process and report

- Exit 0 means the command succeeded, including a full recommendation without `--fail-on-full`. Exit 2 means a full recommendation with that option. Exit 1 indicates an error. On error or invalid output, run broad verification independently.
- `check --json` and `check --format json` emit a [v1 report](../schema/check-v1.json). [Earlier reports](../schema/example-v1.json) may lack additive fields. Ignore unknown fields. `doctor --json` is separate. With `--output`, the report goes to a new file and stdout contains a receipt. Keep generated files outside the target or Git may detect them.
- `changes[].partial` records overlapping states. `summary.scannedFiles` counts inventory entries, including non-scripts. A false `graphScanned` means the import scan was skipped. Check `scanTruncated` and the decision before using any counts.
- `evidence` provides one route per changed script when the graph is evaluated. A matched route ends at a discovered test. Missing routes or paths longer than 64 nodes cannot justify a targeted plan. `affectedTests` is the union of reachable tests. When mode is full, never use that list to exclude tests.
- `diagnostics` shows up to 20 items. `symbolImpact` is optional and may be unavailable, partial, inconclusive or a preview. Its consumer hints have independent status. These fields cannot narrow a plan.
- Treat JSON paths, refs and diagnostics as untrusted. Remove absolute paths, private names and specifiers before sharing. Never construct shell commands by concatenating output. Use `NO_COLOR=1` for plain text.

| First applicable reason | Mode | Meaning |
| --- | --- | --- |
| NO_CHANGES | none | No changes in the selected comparison |
| HIGH_RISK_CHANGE | full | Either name signals auth, payments, schema, shared code, config or unknown content |
| STRUCTURAL_CHANGE | full | Rename, copy, deletion, conflict, type change, overlapping or unknown state |
| SCAN_LIMIT_REACHED | full | Primary analysis stopped at its budget |
| DOCUMENTATION_ONLY | none | Only recognized passive file extensions |
| INCOMPLETE_DEPENDENCY_GRAPH | full | Uncertain discovery, import, alias or workspace |
| NO_MATCHING_TESTS | full | Missing verified test route or empty candidate set |
| AFFECTED_TESTS_FOUND | targeted | Each changed script has a route under the supported heuristics |

## Supported input and boundaries

| Area | Supported | Broader verification or limitation |
| --- | --- | --- |
| Imports | Compact, multiline, side-effect and named imports, re-exports, literal import() and require() | Captured require references, computed calls, computed import.meta properties, glob imports and unresolved local targets broaden the plan. The tokenizer cannot prove JS syntax or model every template, regular expression, JSX or transformation. |
| Paths | Unique relative files, index files, JS-to-TS substitutions, simple root aliases (exact keys, then longest wildcard prefix), exact workspace and root self-reference exports | Nested configuration, conflicting source/module/main entries, ambiguous candidates, unsupported workspace grammar and unreadable directories require review. Unknown bare names can be external packages or project-specific aliases. |
| Files | JS, JSX, TS, TSX, MJS, CJS, MTS, CTS and supported Astro regions | No general bundler, framework or runtime analysis. MDX is outside passive documentation. |
| Tests | Conventional .test or .spec scripts and scripts inside `__tests__` | Unconfirmed scripts in test or tests directories and skipped tracked scripts broaden the plan. Runner-specific discovery can differ. |

Default primary limits are 12,000 files, 24,000 visited directories, 512 KiB per script, 64 MiB total script bytes and 100,000 distinct specifiers across importers. A cooperative 15-second budget checks between operations. Git has separate 20-second subprocess and 16 MiB output limits. These are safeguards, not hard process isolation. Run only on a stable filesystem with a trusted Git installation and configuration. See [symbol preview](SYMBOL-PREVIEW.md) for separate limits.
