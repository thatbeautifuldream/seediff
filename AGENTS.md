# AGENTS.md

seediff is a Node CLI, published to npm, that renders the changes on the current branch (or local changes) as one self-contained GitHub-style diff page at `os.tmpdir()/seediff.html`.

## Layout

- `src/index.ts`: the CLI. Runs git, builds the patch (untracked files are read directly), and fills the placeholders in the template (`"__DATA__"`, `/*__CSS__*/`, `/*__VIEWER__*/`).
- `src/template.html`: the page markup.
- `src/viewer.ts`: the page script. Renders the patch with `@pierre/diffs` `CodeView` (virtualized), plus the file tree, Viewed state, and keyboard shortcuts. Bundled separately as an IIFE.
- `src/themes.ts`: replaces the Highlights theme catalog so only `pierre-light` and `pierre-dark` are bundled.
- `src/styles.css`: Tailwind CSS v4 styles and design tokens, shared with ls-skills.
- `website`: the website at seediff.milind.app. Cloudflare Pages runs `npm run build:website` and publishes this folder on every push to `main` that changes it, `CHANGELOG.md`, or `scripts`. Reference its files with relative paths.
- `scripts/changelog.mjs`: renders `CHANGELOG.md` into `website/changelog.html` (gitignored) for `/changelog`, reusing everything outside `<main>` in `website/index.html`. Homepage-only scripts belong inside `<main>`.
- `website/fonts`: Allo and Paper Mono, used by the website and inlined into the CLI's page.

## Commands

```sh
npm run build   # Tailwind, type check, and bundles into dist/
npm run dev     # build, then run the CLI
npm run build:website  # writes website/changelog.html
```

## Page size

The viewer uses the `highlights` backend of `@pierre/diffs` (one WebAssembly lexer for every language). The build marks `shiki` and `@pierre/theming/themes` external and aliases the Highlights theme loader to `src/themes.ts`, which keeps the bundle near 1.2 MB instead of 11 MB. Check `dist/viewer.js` size after upgrading `@pierre/diffs`.

## Conventions

- Commit and push straight to `main`. Commit messages are lowercase Conventional Commits on one line, such as `fix: handle detached head`.
- Release with the `make-release` skill in `.claude/skills/make-release`. It updates the changelog, tags the version, and lets `.github/workflows/publish.yml` publish to npm. Never run `npm publish` locally.
