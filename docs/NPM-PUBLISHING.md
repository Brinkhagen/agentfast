# npm publishing runbook

**Pending.** Public lookup of `@brinkhagen/agentfast` returned E404 on 17 December 2026. A successful dry run cannot demonstrate scope ownership, registry availability or a valid OIDC configuration. Keep [#13](https://github.com/Brinkhagen/agentfast/issues/13) open until live evidence is available.

## Operator prerequisites

1. Verify ownership of the exact npm scope and package, 2FA and recovery access with the legitimate owner. Do not send credentials to an agent or store a publishing token in this repository.
2. Enforce required reviews on main, restrict tag changes and configure the GitHub environments `github-release` and `npm-production` for main only with required independent reviewers. An environment name in YAML does not enforce approval by itself. Set required reviewers, block self-review and allow exactly one selected deployment branch named `main` in each environment. Disable administrator bypass where available. The read-only job checks the [environment](https://docs.github.com/en/rest/deployments/environments#get-an-environment) and its [deployment branch policies](https://docs.github.com/en/rest/deployments/branch-policies#list-deployment-branch-policies) before it schedules a publisher. A missing environment, permissive policy or API failure blocks the workflow. Review repository rules and any bypass permissions separately.
3. Use a candidate prepared by the [release process](RELEASE.md). The new proof requires an approval-only commit, five successful main push workflows and a stable GitHub release. Earlier tags, including v0.7.0, lack this evidence. Do not recreate historical tags.
4. Keep publication separate from PR checks and the daily scheduler. Never promote an unapproved version to test credentials.

## Rehearsal

From a clean checkout with Node 24.18.0, npm 11.16.0 and Git, use a new empty directory outside the checkout for the tarball.

```sh
npm ci --ignore-scripts
npm run verify
node --test tests/release-gate.test.js tests/release-proof.test.js
node scripts/release-gate.mjs
node scripts/package-smoke.mjs /path/to/empty-directory
npm publish /path/to/verified.tgz --ignore-scripts --access public --dry-run
```

Replace the archive placeholder with the generated file. The smoke check compares the 16 allowed paths and package metadata, installs offline into a temporary consumer and checks the binary, help, doctor, all decision modes and invalid-base handling. The development version remains 0.7.0 and may contain different bytes from the historical release. Never distribute it as a replacement.

## Initial publication

The authorized scope owner must confirm the currently available bootstrap route on npm. If interactive publication is necessary, independently verify the approved GitHub archive against its SHA-256 and the candidate commit, check the exact version is absent and authenticate interactively with 2FA. Publish the exact reviewed tarball with lifecycle scripts disabled and public access only after explicit authorization. Stop on any unexpected registry response. Never regenerate a package from a moving branch or retry a version that may already exist.

## Subsequent manual releases

Configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for GitHub owner `Brinkhagen`, repository `agentfast`, workflow `publish-npm.yml` and environment `npm-production`. This workflow requires explicit direct publish permission. A stage-only configuration requires a different, reviewed workflow. Schedule setup close to the approved release. Under the [npm expiry rule](https://docs.npmjs.com/trusted-publishers/#trusted-publisher-configuration-expiry), a new registration expires without a successful first publish within two days. Recreate an expired registration when ready. Never accelerate a release to meet this window.

1. Dispatch [Publish npm](../.github/workflows/publish-npm.yml) from main with the approved version, without a leading v. The read-only job verifies the tag, release, approval parent, workflow history and absence of the version. It reconstructs the package with scripts disabled and compares its bytes with the downloaded archive.
2. The environment reviewer checks the version, original tag SHA, run SHA, digest and evidence before approval. The isolated OIDC job has no project checkout or dependency installation. It rechecks the tag, main and asset digest, publishes the transferred archive with provenance and passes its SHA-512 integrity to the verification job.
3. The final job has no publishing permissions. It checks the public version, SHA-512 and SLSA provenance metadata, installs in a new consumer with lifecycle hooks disabled and compares the lockfile with the approved archive. It runs [npm audit signatures](https://docs.npmjs.com/viewing-package-provenance/#verifying-provenance-attestations) before invoking the installed CLI. A failure at this stage can mean the version is already public. Inspect the registry, preserve logs and rerun only the failed read-only check after diagnosis. Never repeat the upload as a verification step.
4. Record the public URL, exact version, dist-tag, integrity, attestation and clean installation. Check the provenance references the expected workflow run. Retain the release commit and the separate dispatch SHA in the release record. Never claim provenance on a manual bootstrap without evidence.

## Recovery

If a post-publication check fails, query the exact version and integrity before taking any action. Suspend further dispatches. Distinguish delayed indexing from unexpected bytes. Preserve logs, disable compromised publisher access if suspected and follow [SECURITY.md](../SECURITY.md) for private reporting. The authorized owner can deprecate the affected version with an upgrade notice and restore a verified prior dist-tag if one exists. Pin consumers to the last verified version or GitHub archive. Ship a corrected new version through the same review process. Never overwrite the original tag, archive or version.
