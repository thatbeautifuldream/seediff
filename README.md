<div align="center">

<img src="https://seediff.milind.app/favicon.svg" width="96" height="96" alt="seediff logo">

# seediff

See your branch as a GitHub-style diff before you push.

</div>

<a href="https://seediff.milind.app/media/seediff-light.mp4">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://seediff.milind.app/media/seediff-dark.webp">
    <img alt="seediff showing a branch diff in split layout with a line note" src="https://seediff.milind.app/media/seediff-light.webp">
  </picture>
</a>

Watch the demo in [light](https://seediff.milind.app/media/seediff-light.mp4) or [dark](https://seediff.milind.app/media/seediff-dark.mp4).

```sh
npx seediff
```

seediff writes one self-contained HTML page to your temp folder and opens it. The page works offline and needs no server.

- A file tree with a filter, a +/− stat for each file, sticky file headers, and the list of commits on the branch
- Split or unified layout, line wrapping, and hiding whitespace
- Hidden lines around each change expand, like on GitHub
- Notes on any line: hover and click +, or tap a line number on a phone. Copy notes puts them all on your clipboard as Markdown, with each file, line, and the code, ready for a commit fixup or an agent
- A Viewed checkbox for each file. Viewed files collapse and stay viewed until their changes do
- Lockfiles, generated files, and very large diffs start collapsed
- Since last run shows only what changed since the previous time you ran seediff, so you can review an agent's follow-up fixes on their own
- Syntax highlighting for 190 languages, in light and dark, following your system until you switch it
- Smooth with hundreds of files, because only the visible lines are rendered

## Usage

```sh
seediff            # the branch, plus uncommitted and untracked files, vs where it was cut from main
seediff <base>     # vs another branch or commit, such as `seediff develop` or `seediff HEAD~3`
seediff --local    # only uncommitted changes, untracked files included
seediff --staged   # only staged changes
seediff -w         # start with whitespace changes hidden
seediff --no-open  # write the page without opening it
seediff -s         # also serve the page at http://localhost:4949 until Ctrl+C, for remote machines
```

With no base, seediff compares against the merge base with `origin/HEAD`, `origin/main`, `origin/master`, `main`, or `master`, whichever it finds first.

### Review specific files

Pass one or more files, directories, or quoted Git pathspecs relative to your current directory. The same arguments work with `gh seediff`.

```sh
gh seediff src/index.ts
seediff src/ README.md
seediff --local 'src/*.ts'
seediff --staged src/viewer.ts
seediff main -- src/ README.md
```

If the first argument names a branch or commit, seediff uses it as the base. Use `seediff -- main` for a file named `main`, or `seediff -- -example.txt` for a name starting with a dash. With `--local` or `--staged`, all positional arguments are paths.

Since last run keeps separate history for each path selection and working directory. Repeat the same command to see follow-up changes.

### GitHub CLI

seediff is also a [GitHub CLI](https://cli.github.com/) extension, [gh-seediff](https://github.com/thatbeautifuldream/gh-seediff):

```sh
gh extension install thatbeautifuldream/gh-seediff
gh seediff         # takes the same arguments as seediff
```

It runs the latest seediff from npm, so it stays up to date on its own.

### Keyboard

| Key | Action |
| --- | --- |
| `j` / `k` | Next / previous file |
| `v` | Mark the current file as viewed |
| `s` | Switch between split and unified |
| `⌘D` / `Ctrl+D` | Switch between light and dark |
| `?` | Show all shortcuts |

Needs Node.js 18.17 or later.

## Development

```sh
npm install
npm run dev
```

## License

MIT
