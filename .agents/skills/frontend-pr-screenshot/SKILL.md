---
name: frontend-pr-screenshot
description: >
  Capture screenshots of the Einbürgerungstest trainer and post them to the
  current GitHub pull request. Use for every PR that changes frontend source,
  including behaviour-only refactors (developer-tooling-only changes are
  exempt), and when a user asks to post a PR screenshot, show the UI in a PR
  comment, or verify visual changes in a PR.
---

# frontend-pr-screenshot

Captures live screenshots of the app with `agent-browser` and uploads them to
GitHub's native attachment storage via `gh pr comment --attach`
(`gh` ≥ 2.99.0).

## Hard rules

- Never commit screenshots or host them on a branch, gist, release asset, or
  external image host; `gh pr comment --attach` is the only destination, and
  captures live only in a temporary directory.

- Use synthetic data only — never capture the user's real progress. Progress
  lives in IndexedDB, so always use an isolated `agent-browser` session with a
  fresh profile.

## Workflow

1. **Ensure an open PR exists** for the current branch (`gh pr view`, or open
   the PR first with `gh pr create`).

2. **Build and serve the app** in the background: run `make build`, start a
   local preview server (for example `vp preview` on a free port), and wait
   until it responds before capturing. Stop the preview server and close the
   `agent-browser` session when done.

3. **Capture every affected state** with `agent-browser` in an isolated session
   (run `agent-browser skills get core` for current CLI syntax):

   - Select a **Bundesland** on first load so the dashboard renders beyond the
     state picker.

   - Capture both desktop and mobile viewports (for example `1280 × 900` and
     `390 × 844`), covering all affected states (such as dashboard, practice
     question, practice feedback, mock exam overview grid, submit dialog,
     results, and `#katalog`).

   - For realistic charts, answer a few sessions through the UI or import a
     synthetic backup under **Ihre Daten · Your data** (built with `toBackup`
     in `src/lib/backup.ts`; `src/lib/progress.ts` accepts a `now` timestamp
     for back-dated sessions).

   - `agent-browser wait --text` matches CSS-rendered text, so CSS-uppercased
     labels (`Warum · Why`) read as `WARUM · WHY`; wait on an un-uppercased
     label or button instead.

4. **Post and verify the PR comment**:

   - Start the comment body with `## Snapshots`, using before/after tables when
     changing existing UI.

   - Pass one `--attach '<path>#<alt text>'` per screenshot to
     `gh pr comment` and reference the exact same local path in the Markdown
     body (`![alt](<path>)`) so `gh` rewrites it to a GitHub `user-attachments`
     asset URL.

   - Verify the posted comment on the PR (via `gh pr view` or `gh api`) to
     confirm every image points to an uploaded GitHub asset URL rather than a
     local filesystem path.

   - Minimise any earlier `## Snapshots` comments on the PR as `OUTDATED` via
     GitHub's `minimizeComment` GraphQL mutation; never touch human discussion.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `gh pr view` fails | Open a PR for the current branch first. |
| `unknown flag: --attach` | Upgrade GitHub CLI to ≥ 2.99.0 (`gh --version`). |
| Image missing from the comment | Ensure the Markdown body path matches `--attach` exactly, and verify the live comment resolved to `user-attachments`. |
| Preview server exits immediately | Pick a free port rather than one already bound. |
| Dashboard shows only the state picker | Choose a Bundesland on first load before capturing. |
| Blank page or missing assets | Run `make build` before starting the preview server. |
| `wait --text` times out on a visible label | Wait on a button or non-uppercased label instead of a CSS-uppercased heading. |
