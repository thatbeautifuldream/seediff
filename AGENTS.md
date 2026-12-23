# AGENTS.md

seediff is a Node CLI, published to npm, that renders the changes on the current branch (or local changes) as one self-contained GitHub-style diff page at `os.tmpdir()/seediff.html`.

## Layout

- `src/index.ts`: the CLI. Runs git, builds the patch (untracked files are read directly), and fills the placeholders in the template (`"__DATA__"`, `/*__CSS__*/`, `/*__VIEWER__*/`).
- `src/template.html`: the page markup.
- `src/viewer.ts`: the page script. Renders the patch with `@pierre/diffs` `CodeView` (virtualized), plus the file tree, Viewed state, and keyboard shortcuts. Bundled separately as an IIFE.
- `src/themes.ts`: replaces the Highlights theme catalog so only `pierre-light` and `pierre-dark` are bundled.
- `src/styles.css`: Tailwind CSS v4 styles and design tokens, shared with ls-skills.
- `website/public`: the website at seediff.milind.app. Cloudflare Pages runs `npm run build:website` and publishes this folder on every push to `main` that changes `website`, `CHANGELOG.md`, `src`, `package.json`, or `package-lock.json`. Reference its files with relative paths, and from `README.md` with full URLs, because the npm page keeps old READMEs.
- `website/scripts/changelog.mjs`: renders `CHANGELOG.md` into `website/public/changelog.html` (gitignored) for `/changelog`, reusing everything outside `<main>` in `website/public/index.html`. Homepage-only scripts belong inside `<main>`.
- `website/scripts/demo.mjs`: runs the built CLI twice on a fresh clone of this repo at a fixed change and saves the page as `website/public/demo.html` (gitignored) for `/demo`.
- `website/scripts/media.mjs`: records `website/public/demo.html` into the README image and videos in `website/public/media`. Run it by hand after a visible UI change: `npm run build:website && node website/scripts/media.mjs` (needs `ffmpeg` and `cwebp`).
- `src/fonts`: Allo and Paper Mono, inlined into the CLI's page. The website build copies them to `website/public/fonts` (gitignored).

## Commands

```sh
npm run build   # Tailwind, type check, and bundles into dist/
npm run dev     # build, then run the CLI
npm test        # build, then test the CLI and the viewer in Chromium (once: npx playwright install chromium)
npm run build:website  # builds the CLI, then writes the changelog, demo, and fonts into website/public
```

## Page size

The viewer uses the `highlights` backend of `@pierre/diffs` (one WebAssembly lexer for every language). The build marks `shiki` and `@pierre/theming/themes` external and aliases the Highlights theme loader to `src/themes.ts`, which keeps the bundle near 1.2 MB instead of 11 MB. Check `dist/viewer.js` size after upgrading `@pierre/diffs`.

## Conventions

- Commit and push straight to `main`. Commit messages are lowercase Conventional Commits on one line, such as `fix: handle detached head`.
- Release with the `make-release` skill in `.claude/skills/make-release`. It updates the changelog, tags the version, and lets `.github/workflows/publish.yml` publish to npm. Never run `npm publish` locally.
