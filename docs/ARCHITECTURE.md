# Architecture

The CLI runs locally using Node and Git. The production package has no mandatory npm dependencies. No target test, compiler plugin or project configuration is evaluated by the primary planner.

1. `bin/agentfast.js` delegates to `src/cli.js`. `src/git.js` reads NUL-delimited status records and the optional committed comparison.
2. `src/analyze.js` inventories regular files, evaluates old and new names, and skips import scanning for empty or passive-only diffs. `src/astro.js` extracts supported script regions. `src/imports.js` reads a conservative subset of module tokens.
3. `src/resolution.js` enumerates candidates for relative paths, aliases and workspaces. `src/aliases.js` and `src/workspaces.js` restrict config grammar and report uncertainty.
4. The graph holds edges in both directions. A traversal from changed paths collects candidates. A second traversal from those tests records a route for each changed source. Cycles use visited sets. `decide` applies policy independently of I/O.
5. The optional trusted TypeScript parser in `src/symbols.js` and `src/symbol-consumers.js` augments JSON after the decision. It reuses the primary inventory and excludes changed paths outside the regular files discovered there. A truncated inventory prevents consumer hints. It cannot remove a candidate.
6. `src/report.js` renders text and Markdown. The CLI writes JSON and uses exclusive creation for files.

See the [contract and supported input](CLI-CONTRACT.md), [security model](../SECURITY.md), [benchmarks](BENCHMARKS.md) and [audit](ENGINEERING-AUDIT-2026-12-17.md). Full CI remains independent.
