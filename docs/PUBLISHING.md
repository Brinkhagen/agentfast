# Distribution and website deployment

## GitHub Release

See the [release controls](RELEASE.md) for the approved calendar, candidate SHA and archive checks. npm has a [separate manual process](NPM-PUBLISHING.md).

GitHub Releases: https://github.com/Brinkhagen/agentfast/releases

## Website

The `Publish Website Branch` workflow also mirrors the static site under `docs/` into `gh-pages`. **Recommended for initial activation:** GitHub repository Settings → Pages → **Deploy from a branch** → `main` / `/docs` → Save. This uses the checked-in source site directly. The mirrored `gh-pages` branch is an alternative, but automatic pushes created by `GITHUB_TOKEN` do not by themselves trigger a Pages build.

Until that setting is enabled and a deployment is verified, **do not claim the website is live**.

The default public Pages address, once enabled, is usually `https://brinkhagen.github.io/agentfast/`.

## Repository About, topics, and social preview

The public GitHub repository has separate administrative settings that are not set by committing files:

- Description: `Conservative, explainable test planning for AI-assisted code changes. Local-first, zero API keys, MIT.`
- Website: use the verified Pages URL
- Topics: `ai-coding`, `codex`, `claude-code`, `test-automation`, `developer-tools`, `typescript`, `git-diff`, `nodejs`, `open-source`
- Social preview: upload `docs/assets/agentfast-cover.jpg` from the source package in Settings → General → Social preview (GitHub requires a graphical upload for this setting).

## npm registry

npm publishing requires an authorized npm account that controls `@brinkhagen` and an appropriate publishing method. The GitHub Release artifact is installable without npm registry publication. No registry release is implied until it can be verified at npmjs.com.
