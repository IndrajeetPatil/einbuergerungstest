# AGENTS.md

Bilingual (German | English) trainer for the Einbürgerungstest: a static React
app that keeps progress in the browser's IndexedDB and is published on GitHub
Pages. Start with the [README](README.md).

## Guidance by area

| Work | Read |
| --- | --- |
| Components, request flow, API | [Architecture](docs/architecture.md) |
| Stored progress, scoring, backups | [Progress database](docs/progress-database.md) |
| Commands, quality gates, hooks, CI, versions, metadata | [Development](docs/development.md) |
| UI and styling | [DESIGN.md](DESIGN.md) |
| Question data, pictures, time-dependent answers | [Question data](docs/question-data.md) |
| Quiz rules (exam draw, smart mix, mastery) | [Quiz design](docs/quiz-design.md) |
| Dependency, hook, or Action upgrades | [`update-deps` prompt](.github/prompts/update-deps.md) |

## Setup and commands

On a fresh machine, install the Vite+ CLI, put `~/.vite-plus/bin` on `PATH`,
and run `vp env setup && vp env on` so Node and pnpm come from Vite+, not the
system.
The data pipeline needs Python 3.15 through uv. Then run `make install` and
`make hooks-install`. `make` lists every target.

| Command | Run it |
| --- | --- |
| `make ci` | Before every push: every static gate, unit tests, and the build |
| `make test-e2e` | For UI changes: Playwright with axe audits |
| `make lighthouse` | For UI, asset, or `index.html` changes: Lighthouse category and Web Vitals gates |
| `make hooks` and `make hooks-push` | Before opening a pull request |
| `make security` | When workflows or dependencies change |
| `make link-check` | When links change |
| `make fix` | To write formatting and safe lint fixes |

Fix failures rather than weakening a check: coverage floors only rise, and an
exception is narrow, commented, and only for a rule that contradicts another
or forbids a core idiom. Never bypass hooks unless the user asks.

### Fast feedback loop

While iterating on JavaScript or TypeScript changes, run `vp install` if dependencies change, `vp check --fix` to apply formatting and safe lint fixes, `vp run <script>` (or `vpr <script>`) for package tasks, and `vp test run --since-last-run` (or `vp test run` when selection is uncertain or empty) to verify affected tests quickly. Use `--last-failed` only to retry known failures, never after a new edit. Run `make ci`, `make hooks`, and `make hooks-push` before opening or pushing a PR.

## Lighthouse

Keep audits in `lighthouse.yml` named `lighthouse` and pinned to the reusable
`IndrajeetPatil/workflows/.github/workflows/lighthouse.yaml` workflow. Exclude
privacy pages, use native LHCI assertion output for coloured values, and retain
report artefacts after failures. Cache dependencies and the exact Node/Vite+
toolchain, but always collect fresh measurements. Do not introduce a custom
reporter. Build Lighthouse assets with `vp build --logLevel warn`.

## Invariants

These are not caught by the gates, or the reason matters when they fire.

- `src/data/catalogue.json` and `public/img/` are generated: change
  `scripts/build_data.py` and run `make data`. The build cross-checks the BAMF
  PDF, answer key, and explanations, and must keep failing loudly on
  mismatches.

- There is no server. Progress goes only through `api` in `src/lib/api.ts`;
  changes are pure functions in `src/lib/progress.ts`, which judges every
  answer against the official key (never a caller's or a backup's `correct`),
  applied in one IndexedDB transaction by `progressDb.ts`.

- The build stays static and base-path aware: no absolute `/…` URLs (use
  `import.meta.env.BASE_URL`), hash routes only.

- The React Compiler memoises every component and hook, so write no
  `useCallback`, `useMemo`, or `memo`. The build fails on code it cannot
  compile, such as `try` with `finally` inside a component or hook; move that
  code into a plain async function.

- Never change the meaning of a stored field: bump `progress.version` or
  `DB_VERSION` and keep reading older documents and backups.

- Tests and screenshots use a fresh browser profile, never someone's real
  progress.

- Validate every external value (catalogue, store inputs, IndexedDB
  documents, backup files, `localStorage`) with the Zod schemas in
  `src/lib/schemas.ts` rather than asserting its type.

- `EXAM` in `src/lib/quiz.ts` is the real exam format: 30 general + 3 state
  questions, 60 minutes, 17 to pass.

- Picture and number options keep catalogue order (`keepOrder`); other
  options are shuffled per session.

- Quiz actions read the session through `latest()`, not the render's closure,
  so fast key presses build on each other.

- Third-party ("©") photos from the BAMF PDF never ship: add a free stand-in
  or a `WITHOUT_PICTURE` entry in `scripts/photos.py` and credit it in
  `THIRD-PARTY-NOTICES.md`.

- `index.html` carries the indrapatil.com Google Analytics tag, skipped on
  `localhost` and `127.0.0.1`; keep it in step with that site. Answers and
  progress are never sent anywhere.

- Every visible German string has an English counterpart
  (`Deutsch · English`) in British spelling; question text keeps the official
  wording.

- Follow [DESIGN.md](DESIGN.md) (fonts, the single teal accent, fixed state
  hues, no shadows, no opacity to de-emphasise text, no emoji in UI chrome)
  and keep its front matter in sync with `src/index.css`.

- Never put information in a native `title` attribute; its tooltip is
  hover-only.

- Lists sit one entry per line. Tombi (`tombi.toml`) formats TOML and keeps
  an array expanded when its last item has a trailing comma; ryl (`.ryl.toml`)
  forbids YAML flow sequences and mappings such as `[main]`.

- Pure logic lives in `src/lib/` with unit tests. Each module ends with a
  single `export { … }` block, and relative imports carry the `.ts`
  extension.

- Keep `docs/` in sync with behaviour changes; the README stays a short
  overview.

## Learn from mistakes

When a check failure, review finding, or mistake exposes missing, ambiguous,
or wrong guidance in `AGENTS.md`, a skill, its scripts or templates, a prompt,
or a doc, fix the general rule in the same pull request rather than documenting
the incident.

## Pull requests

- Write every commit message and PR title as a Conventional Commit,
  `type(scope): description`, lowercase and imperative, with an allowed type
  (`build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`,
  `revert`, `style`, `test`). Keep the PR title and body in sync with the
  net diff.

- Open every PR ready for review with `gh pr create`, never as a draft.

- Never add agent or tool attribution to commits, PRs, or comments.

- This repository is public. Never name or link a private repository in PR
  titles, bodies, comments, commit messages, code, or docs; describe what
  changed, not where it came from.

- A PR that changes frontend source (`src/`, `index.html`), even a
  behaviour-only refactor, needs screenshots from the
  [`frontend-pr-screenshot` skill](.agents/skills/frontend-pr-screenshot/SKILL.md),
  checked to render on the PR.

- After opening or pushing, wait for hosted CI to finish. Inspect failed jobs,
  fix the cause, run `make ci` and `make hooks`, push, and repeat. Skipped,
  queued, or failing required checks are not success.

- If an automatic AI review (Codex, for the owner) runs on the PR, wait for
  its result instead of requesting one. Fix merited findings, reply to and
  resolve addressed threads, and continue until the review approves the
  current head with no unresolved findings; if Codex chooses not to re-review
  a small follow-up push, an earlier Codex thumbs-up with no findings still
  counts. Never write `@codex` anywhere in a PR, even in backticks: it cancels
  the automatic review. Say "a Codex review request" instead.

- If Codex reports exhausted usage, leave the PR open and report it; no other
  reviewer or silence counts as approval. Once usage refreshes, comment
  `@codex review` once; only this case needs the comment.

- Once CI is green and the review gate is met, squash-merge. Recheck the head,
  threads, and checks immediately before merging, and never bypass branch
  protections.

- Update a PR branch from `main` only to resolve conflicts or pick up a change
  the PR depends on, never just to bring it up to date. To catch up, rebase
  onto `origin/main` and push with `--force-with-lease`.

- Report local validation, hosted CI, review, and merge state separately. If
  an external blocker stops completion, leave the PR open and say so.
