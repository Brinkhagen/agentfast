# Security Policy

## Supported versions

| Version | Security maintenance |
| --- | --- |
| Current pre-1.0 release line (0.7.x) | Best-effort security maintenance during beta |
| Older releases | Upgrade to the latest reviewed release |

## Private disclosure

Please **do not publish exploitable vulnerabilities** in GitHub issues. Email **info@brinkhagen.de** with subject `AgentFast security report`, or use GitHub private vulnerability reporting if enabled in repository settings.

Include a minimal proof of concept, affected revision, impact, and a contact method. Do not send credentials, real customer data, or unredacted proprietary source code. We will acknowledge reports as capacity allows and coordinate disclosure and fixes responsibly; response times are not guaranteed.

## Threat model

Use a trusted CLI and Git installation, trusted Git configuration and a stable filesystem. Leave the optional preview disabled on untrusted targets with released v0.7.0. The development branch restricts the compiler to a digest-checked file outside the target. See [parser setup](docs/SYMBOL-PREVIEW.md).

- Tool runs locally and reads project files; it does not send files to remote servers.
- Git is invoked with argument arrays (`shell: false`) to avoid shell interpretation.
- Repository traversal skips symlinked directories, dependency folders, and build outputs.
- Repo content is untrusted and **is not executed** by AgentFast's analysis.
- We do not execute proposed tests, evaluate source code, or install dependencies.
- Static import analysis is incomplete. If paths are unresolved, recommend broad tests instead of claiming completeness.

The tool is currently an advisory preflight helper, not a formal security scanner.