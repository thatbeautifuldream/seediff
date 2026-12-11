---
name: make-release
description: Release a new version of seediff to npm by bumping the version, tagging, and pushing so the publish workflow runs. Use when asked to release, publish, ship, or bump the version of this package.
---

# Make release

Releases go through `.github/workflows/publish.yml`. Pushing a `v*` tag publishes to npm with trusted publishing (OIDC) and provenance, then creates a GitHub release for the tag whose notes list every commit since the previous tag. Never run `npm publish` locally and never ask for an npm token.

## 1. Check the state

Stop and report if any check fails.

- The current branch is `main` and `git status --short` is empty.
- `main` matches `origin/main`: run `git fetch origin`, then `git status -sb` must not show ahead or behind.
- `npm run build` succeeds.
- `npm pack --dry-run` lists only `LICENSE`, `README.md`, `package.json`, and files under `dist/`, `dist/index.js`.
- `npm view seediff version` shows the latest published version. It should match `version` in `package.json`. If the package is not on npm yet, tell the user that the first release needs `npm login && npm publish` from their terminal, plus a trusted publisher on npmjs.com (`thatbeautifuldream`, `seediff`, `publish.yml`). Then stop.

## 2. Choose the bump

Use the bump the user asked for. Otherwise use `patch`. List the commits since the last tag with `git log --oneline $(git describe --tags --abbrev=0)..HEAD`. If they include a `feat:` commit, suggest `minor`, and confirm before continuing.

## 3. Update the changelog

Add a section for the new version at the top of `CHANGELOG.md`, below the intro, in the same format as the others: a heading that links to the GitHub release for the tag, then the date. Group the changes under `Added`, `Changed`, `Fixed`, or `Performance`, written for people who use seediff. Leave out `docs:`, `ci:`, and `chore:` commits that don't change the tool. Commit it with `docs: update changelog for <version>` and push it before tagging, so the release includes it.

## 4. Tag and push

```sh
npm version <patch|minor|major> -m "chore: release %s"
git push --follow-tags
```

`npm version` updates `package.json` and `package-lock.json`, commits with a lowercase message such as `chore: release 0.0.2`, and creates the matching `v` tag. Don't add a co-author or attribution trailer to the commit.

If the push is rejected over SSH, push over HTTPS with the GitHub CLI's credentials:

```sh
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push --follow-tags
```

## 5. Confirm the publish

- Find the run with `gh run list --workflow publish.yml --limit 1`. Report its URL and result.
- If it fails, read `gh run view <id> --log-failed`. Report the cause. Don't retag or force-push. A version that already reached npm can't be published again, so fix forward with a new bump.
- When it succeeds, `npm view seediff version` returns the new version. The registry can lag a minute; check `https://registry.npmjs.org/seediff` if it still shows the old one.
- `gh release view <tag>` shows the GitHub release with the commit list. If the publish succeeded but the release is missing, create it with the same notes:

  ```sh
  prev=$(git describe --tags --abbrev=0 "<tag>^" 2>/dev/null || true)
  git log --pretty='- %s (%h)' ${prev:+$prev..}<tag> > notes.md
  gh release create <tag> --title <tag> --notes-file notes.md --verify-tag
  ```

- Report the version, the tag, the GitHub release URL, and the npm page: https://www.npmjs.com/package/seediff
