# Changelog

All notable changes to seediff. Run the latest with `npx seediff@latest`.

## [0.0.2](https://github.com/thatbeautifuldream/seediff/releases/tag/v0.0.2) · 2026-12-11

### Added

- Renders the branch, or `--local` or `--staged` changes, as one offline GitHub-style diff page and opens it.
- Compares against the merge base with `origin/HEAD`, `origin/main`, `origin/master`, `main`, or `master`, or a base you pass.
- File tree, per-file +/− stats, sticky headers, collapse, split or unified layout, and wrapping.
- Viewed checkboxes that persist until a file's changes do. A progress ring in the header shows how many files you have viewed.
- Lockfiles, generated files, and large diffs start collapsed. Binary, empty, and renamed files are labeled.
- Keyboard shortcuts: `j`/`k` for files, `v` for viewed, `s` for split, `⌘D` or `Ctrl+D` for the theme, `?` for a list of shortcuts.
- Light and dark themes that follow the system. `⌘D` or `Ctrl+D` switches the theme and remembers it.

### Performance

- Virtualized rendering keeps 200-file diffs smooth, and the page is about 1.6 MB.

## [0.0.1](https://github.com/thatbeautifuldream/seediff/releases/tag/v0.0.1) · 2026-12-11

### Added

- Placeholder release to reserve the name.
