# Changelog

All notable changes to seediff. Run the latest with `npx seediff@latest`.

## [0.0.10](https://github.com/thatbeautifuldream/seediff/releases/tag/v0.0.10) · 2026-12-24

### Fixed

- Header controls no longer overlap on small screens. On phones, the All changes and Since last run switch now has its own row.
- The image and demo videos in the README load on npm again.

## [0.0.9](https://github.com/thatbeautifuldream/seediff/releases/tag/v0.0.9) · 2026-12-23

### Added

- Limit a review to files, directories, or Git pathspecs. Try `gh seediff src/index.ts` for one file or `seediff main -- src/ README.md` for multiple paths. Paths also work with `--local` and `--staged`.
- Since last run keeps separate history for each path selection and working directory.

## [0.0.8](https://github.com/thatbeautifuldream/seediff/releases/tag/v0.0.8) · 2026-12-18

### Changed

- The diff viewer footer now links to the [seediff website](https://seediff.milind.app) in place of the source repository.

## [0.0.7](https://github.com/thatbeautifuldream/seediff/releases/tag/v0.0.7) · 2026-12-18

### Added

- `seediff -s` (`--serve`) also serves the page at `http://localhost:4949` until you press Ctrl+C, for browsers that only open web addresses, like on a remote machine. Running seediff again updates the page; reload to see it.

## [0.0.6](https://github.com/thatbeautifuldream/seediff/releases/tag/v0.0.6) · 2026-12-17

### Added

- Since last run: after you run seediff again, switch to Since last run to see only what changed since the previous run, such as a coding agent's fixes for your notes.
- A filter menu next to the file search hides files by extension, with a count for each, and can hide viewed files. Marking a file as viewed then moves on to the next one.

### Changed

- The ask about this diff button has a new icon and a tooltip that explains what it copies.

## [0.0.5](https://github.com/thatbeautifuldream/seediff/releases/tag/v0.0.5) · 2026-12-15

### Added

- Ask about this diff: a button on each file copies a prompt with the file's diff, ready to paste into an AI assistant or coding agent.
- Hide or show the file tree on wide screens with the sidebar button or `⌘B` (`Ctrl+B`). The choice is remembered.

### Changed

- Copy notes starts with an instruction to address each note, so the copied text works as a prompt for a coding agent.
- The file tree button is icon-only.

### Fixed

- The branch name and comparison in the header now line up with the buttons beside them.

## [0.0.4](https://github.com/thatbeautifuldream/seediff/releases/tag/v0.0.4) · 2026-12-14

### Added

- seediff is also a GitHub CLI extension. Install it with `gh extension install thatbeautifuldream/gh-seediff` and run `gh seediff`.

## [0.0.3](https://github.com/thatbeautifuldream/seediff/releases/tag/v0.0.3) · 2026-12-12

### Added

- Expand hidden lines around each change, like on GitHub. Hunk separators show the `@@` header with the function name.
- Notes on any line: hover and click +, or tap a line number on a phone. Copy notes copies them all as Markdown with each file, line, and the code.
- Hide whitespace, in a new settings popover with the layout and wrapping. `-w` starts the page with whitespace hidden.
- Filter the file tree and the diff list with `/`.
- A list of the branch's commits, including uncommitted changes.
- Load diff on files that start collapsed, Alt-click a chevron to collapse or expand every file, and a check when every file is viewed.
- A theme button in the header, and a shortcuts button where the file tree is hidden.

### Changed

- Lucide icons, GitHub's colours for modified and renamed files, and the copy button next to the path.
- Long file names in the tree keep their ending visible, and mode changes show the old and new mode.

### Fixed

- Clicking a file near the end of the tree made the last file current, so `v` marked the wrong file.
- Per-file counts over 999 now have thousands separators.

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
