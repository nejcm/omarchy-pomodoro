# Contributing

## Development

No build step and no npm dependencies. Four checks run on every pull request
and on pushes to `master` ([.github/workflows/checks.yml](.github/workflows/checks.yml)),
all runnable locally:

```bash
node Model.test.js
node Release.test.js
node Comments.test.js
```

`Model.js` holds the pure logic (formatting, validation, history parsing and
capping) and `Model.test.js` is a plain `assert` self-check — no framework.
`Release.js` holds the version-bump logic used by the release workflow, with
`Release.test.js` as its self-check in the same shape. `Comments.test.js` limits
code comments (see [Comments](#comments)). The last check parses
`manifest.json`, which catches a typo that would otherwise make the plugin
silently undiscoverable.

The QML is not linted or covered by tests. `qmllint` was tried and removed:
Quickshell is AUR-only and `qs.*` is omarchy-shell's own module namespace, so
neither resolves on a stock runner, and every type in the QML files comes from
one of them — the run produced 317 warnings, none of them real. See
[improvements.md](improvements.md) for the measurement and the upgrade path.

## Panel notes

- Build glyphs with `String.fromCharCode`; pasted private-use characters are
  invisible in review. Stay in U+F0xx to U+F2xx, which Nerd Fonts v3 kept.
- The wheel changes the duration only while idle, so a brushed touchpad cannot
  change a live countdown.

## Comments

Write no new comments. Record a decision in an [ADR](docs/adr/), and open an
issue for a workaround. The only comments that belong in the code warn about a
trap that is not visible at that line, such as an order that must not change.

`Comments.test.js` holds the number of comment lines allowed in each file; every
other file is allowed none. Adding a comment fails the check, and so does
removing one until you lower the number. Raise a number only for a trap, in one
or two lines, and say why in the pull request.

The check covers JS, QML and YAML. It counts lines, so it does not notice an
allowed comment being reworded or replaced, and in YAML it sees only comments on
their own line.

## Dev setup

Clone the repo directly into the plugin directory (see [README.md](README.md#install)
for the full install flow), then edit in place:

```bash
git clone https://github.com/nejcm/omarchy-pomodoro.git ~/.config/omarchy/plugins/io.github.nejcm.pomodoro
omarchy plugin validate ~/.config/omarchy/plugins/io.github.nejcm.pomodoro
omarchy-shell shell rescanPlugins
```

`omarchy plugin validate` rejects a symlinked plugin folder, so a working copy
has to live at that path — there is no separate "link a local checkout" mode.
Re-run `omarchy-shell shell rescanPlugins` after editing `Service.qml`,
`BarWidget.qml` or `Panel.qml` to pick up changes; `Model.js` and `Release.js` changes are covered
by the test commands above instead of a manual reload.

## Releases

`version` in `manifest.json` is bumped automatically on every push to `master`
([.github/workflows/release.yml](.github/workflows/release.yml)) — **do not edit
it by hand.** The workflow reads the conventional-commit subjects since the last
`vX.Y.Z` tag, takes the highest bump level, writes the new version, commits it as
`chore(release): vX.Y.Z`, tags it, and publishes a GitHub Release with
auto-generated notes.

| Commit | Bump |
|---|---|
| `type!:` in the subject, or `BREAKING CHANGE:` in the body | major |
| `feat:` | minor |
| `fix:`, `perf:`, `revert:`, `chore:`, `refactor:` | patch |
| anything else (`docs:`, `ci:`, `style:`, `test:`, `build:`) | no release |

A push containing only `docs`/`ci` commits ships nothing: the job runs, reports
that there is no release-worthy commit, and succeeds. Release commits are skipped
by the workflow's own guard, so it cannot loop.
