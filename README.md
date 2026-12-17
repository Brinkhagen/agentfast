# AgentFast

**Ship faster. Verify smarter.**  
Risk-aware Git diff analysis and test impact recommendations for JavaScript, TypeScript and AI-assisted development.

[![CI](https://github.com/Brinkhagen/agentfast/actions/workflows/ci.yml/badge.svg)](https://github.com/Brinkhagen/agentfast/actions/workflows/ci.yml) [![CodeQL](https://github.com/Brinkhagen/agentfast/actions/workflows/codeql.yml/badge.svg)](https://github.com/Brinkhagen/agentfast/actions/workflows/codeql.yml) [![GitHub release](https://img.shields.io/github/v/release/Brinkhagen/agentfast)](https://github.com/Brinkhagen/agentfast/releases/latest) [![MIT](https://img.shields.io/badge/license-MIT-0D9488)](LICENSE) [![Node.js](https://img.shields.io/badge/Node.js-20%2B-334155)](package.json)

[![AgentFast: an abstract visualization of a Git change branching into focused feedback or broader verification](docs/assets/agentfast-cover.jpg)](https://brinkhagen.github.io/agentfast/)

[Website](https://brinkhagen.github.io/agentfast/) · [Get started](#quick-start) · [Documentation](#documentation) · [Releases](https://github.com/Brinkhagen/agentfast/releases) · [Contribute](CONTRIBUTING.md)

## Know which tests to run next

AgentFast is an open-source, local-first command-line tool that inspects Git changes, traces supported static imports, and recommends a test scope with explicit risk signals. It is designed for developers, maintainers and teams working with coding agents such as Codex and Claude Code, as well as conventional development workflows.

Use targeted tests for quick local feedback when the analysis supports them. Run the full suite when the change involves sensitive code, configuration, structural changes or unresolved dependencies.

| Capability | What it delivers |
| --- | --- |
| Git-aware test impact analysis | Committed-to-base, staged, unstaged, untracked, renamed and deleted files |
| Explainable decisions | Stable reason codes, risk signals and candidate test files |
| Supported source analysis | JS/TS imports, simple aliases, npm/yarn/pnpm workspaces and static Astro imports |
| Developer and CI workflows | Text, versioned JSON and Markdown reports |
| Local-first architecture | No API key, telemetry or source upload; zero runtime dependencies |
| Conservative fallback | Full-suite recommendations when the supported analysis is incomplete |

**AgentFast advises; it does not execute tests, prove coverage, replace required CI, or certify code security.** It is an experimental pre-1.0 tool.

## Quick start

**Requirements:** Git and Node.js 20 or newer. The current documented GitHub release is [v0.7.0](https://github.com/Brinkhagen/agentfast/releases/tag/v0.7.0).

Install the versioned GitHub release archive:

```bash
npm install -g https://github.com/Brinkhagen/agentfast/releases/download/v0.7.0/brinkhagen-agentfast-0.7.0.tgz
agentfast --help
```

From inside a Git repository:

```bash
agentfast check --base HEAD
```

For changes relative to a branch, use `agentfast check --base origin/main` after fetching the required history.

The npm package is configured as `@brinkhagen/agentfast`, but public npm registry distribution is **not confirmed**. Use the GitHub release or install from source:

```bash
git clone https://github.com/Brinkhagen/agentfast.git
cd agentfast
npm ci
npm run verify
npm link
```

Run `agentfast check --root /path/to/your-project --base HEAD` to analyze another repository.

## See the decision, not just a list of tests

<table>
<tr><td width="50%"><img src="docs/assets/cli-targeted.png" alt="Demo output: targeted tests for a math module change, reason AFFECTED_TESTS_FOUND"></td><td width="50%"><img src="docs/assets/cli-full.png" alt="Demo output: full suite for an authentication change, reason HIGH_RISK_CHANGE"></td></tr>
<tr><td><strong>Focused source change</strong></td><td><strong>Authentication-sensitive change</strong></td></tr>
</table>

These are formatted renderings of actual output from the included disposable Git fixture, reproduced with Node.js 24.24.0 on Linux. They demonstrate recommendations, not performance or independent adoption.

```bash
node examples/demo.mjs
npm run demo:workspaces
npm run demo:pnpm
```

## Work with your existing tools

```bash
agentfast check --format json            # Automation and coding agents
agentfast check --format markdown        # Pull request and CI summaries
agentfast check --format markdown --output report.md
agentfast check --fail-on-full           # Exit 2 when full tests are advised
agentfast doctor                         # Inspect the local environment
agentfast init                           # Create an AGENTFAST.md workflow guide
```

`--output` creates a new file without overwriting an existing one. JSON reports use schema version 1; `--json` remains supported.

| Recommendation | How to use it |
| --- | --- |
| `targeted` | Run related candidates for local feedback, then required full CI |
| `full` | Run the complete relevant suite |
| `none` | No code tests suggested for empty/docs-only changes; required CI remains enabled |

### GitHub Actions

```yaml
- name: AgentFast advisory
  run: agentfast check --base origin/main --format markdown >> "$GITHUB_STEP_SUMMARY"
- name: Required tests
  run: npm test
```

Install AgentFast first and ensure the base ref exists. See the [complete CI example](examples/github-actions-summary.yml), [coding-agent integration](docs/AGENT-INTEGRATION.md) and [optional verification skill](docs/AGENT-SKILL.md). The skill is independent, not an official vendor integration.

## Safety and scope

Authentication, payments, schema changes, configuration, shared code and uncertain dependency edges can trigger full verification. Supported local imports are analyzed heuristically. Complex configurations, computed imports and unsupported workspace patterns require conservative handling.

Version 0.7.0 also offers an **experimental**, JSON-only symbol and consumer evidence preview with a locally installed TypeScript compiler:

```bash
agentfast check --base HEAD --format json --symbol-impact
```

For the development branch, follow the [trusted compiler setup](docs/SYMBOL-PREVIEW.md). Leave the preview disabled on untrusted checkouts with released v0.7.0. See the [CLI contract](docs/CLI-CONTRACT.md) for supported imports and decision rules.

This preview never narrows test selection and is not symbol-accurate impact analysis. AgentFast complements native Vitest/Jest features rather than claiming superiority. Full protected CI remains mandatory.

## Documentation

| Start here | Technical reference |
| --- | --- |
| [Coding-agent and CI workflows](docs/AGENT-INTEGRATION.md) | [Architecture and limits](docs/ARCHITECTURE.md) |
| [10-minute beta guide](docs/BETA-TESTING.md) | [TypeScript symbol preview](docs/SYMBOL-PREVIEW.md) |
| [React/Astro workspace guide](docs/V04-WORKSPACES-ASTRO.md) | [pnpm workspace support](docs/PNPM-WORKSPACES.md) |
| [Verification skill](docs/AGENT-SKILL.md) | [Reproducible benchmark protocol](docs/BENCHMARKS.md) |
| [Engineering article](https://brinkhagen.github.io/agentfast/articles/which-tests-after-ai-code.html) | [Symbol-aware research RFC](docs/SYMBOL-IMPACT-RFC.md) |
| [Roadmap](docs/ROADMAP.md) · [Release policy](docs/RELEASE.md) | [npm distribution guide](docs/NPM-PUBLISHING.md) |

## Open engineering, quality-gated releases

The current development baseline is v0.7.0. The next milestones cover deeper analysis, regression testing, ecosystem compatibility and independent beta feedback. Planned releases are not shipped capabilities; historical target dates are not delivery guarantees.

[Changelog](CHANGELOG.md) · [v0.7.0 release notes](.github/RELEASE_NOTES_v0.7.0.md) · [Release history](https://github.com/Brinkhagen/agentfast/releases) · [CI runs](https://github.com/Brinkhagen/agentfast/actions)

We welcome reproducible bug reports, honest beta feedback, documentation improvements and regression fixtures. Start with the [contribution guide](CONTRIBUTING.md) or [report feedback](https://github.com/Brinkhagen/agentfast/issues/new?template=beta-feedback.yml). Read the [security policy](SECURITY.md) before reporting security issues.

**MIT licensed.** Maintained by [BRINKHAGEN](https://github.com/Brinkhagen). Independent community tooling; not affiliated with or endorsed by OpenAI, Anthropic, GitHub, Vitest or Jest.

[Governance](MAINTAINERS.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [License](LICENSE)
