# AGENTS.md

seediff is a Node CLI, published to npm, that renders the changes on the current branch (or local changes) as one self-contained GitHub-style diff page in `os.tmpdir()`.

## Layout

- `src/index.ts`: the CLI.

## Commands

```sh
npm run build   # type check and bundle into dist/
npm run dev     # build, then run the CLI
```

## Conventions

- Commit and push straight to `main`. Commit messages are lowercase Conventional Commits on one line, such as `fix: handle detached head`.
- Release with the `make-release` skill in `.claude/skills/make-release`. It updates the changelog, tags the version, and lets `.github/workflows/publish.yml` publish to npm. Never run `npm publish` locally.
