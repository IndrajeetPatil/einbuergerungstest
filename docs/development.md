# Development

## Prerequisites

| Tool | Why |
| --- | --- |
| Node 26 and [Vite+](https://viteplus.dev) (`vp`) | Runtime and toolchain; provisions Node and pnpm |
| [uv](https://docs.astral.sh/uv/) | Python data pipeline and its tools (Ruff, ty, pyrefly, pytest) |
| poppler (`pdftotext`, `pdftoppm`) | Only for `make data` |
| [prek](https://github.com/j178/prek) | Git hooks (run through `uv tool run`) |
| typos, lychee, gitleaks | Spelling, links and secret scanning |
| [GitHub CLI](https://cli.github.com/) (`gh`, authenticated) | Installing and verifying `.github/workflows/actions.lock` via `gh actions-lock` |
| Docker | Pinned actionlint, gitleaks and Playwright images |

Run `make install` once, then `make hooks-install`.

## Make targets

Run `make` for the full list with descriptions.

| Group | Targets |
| --- | --- |
| App | `start`, `serve`, `open`, `dev`, `build`, `build-pages`, `social-card` |
| Quality | `qa`, `qa-js`, `qa-python`, `lint`, `lint-python`, `typecheck`, `typecheck-python`, `typecoverage-python`, `fallow`, `css-quality`, `file-naming`, `lint-markdown`, `lint-toml`, `lint-yaml`, `spell-check`, `link-check`, `format`, `fix`, `ci` |
| Tests | `test`, `test-unit`, `test-watch`, `test-scripts`, `test-e2e`, `lighthouse` |
| Security | `security`, `secret-scan`, `secret-scan-ci`, `workflow-lint`, `workflow-audit`, `actions-lock`, `actions-lock-verify`, `audit-js`, `audit-python` |
| Hooks | `hooks-install`, `hooks`, `hooks-push`, `hooks-update` |
| Data | `data`, `data-refresh` |
| Maintenance | `install`, `outdated`, `update`, `doctor`, `clean`, `distclean` |

| Port | Server |
| --- | --- |
| 5178 | `make dev` (hot reload) |
| 5179 | `make start` / `make serve` (production build) |
| 5189 | `make lighthouse` (Pages build at `/einbuergerungstest/`) |
| 5199 | End-to-end tests and screenshots (fresh browser storage per test) |

## Quality gates

The bar matches the [indrapatil.com](https://www.indrapatil.com/) website's: every rule on,
with narrow exceptions explained next to their configuration.

| Gate | Tool and policy | Make target |
| --- | --- | --- |
| File naming | ls-lint: kebab-case, PascalCase components, camelCase modules, snake_case Python | `file-naming` |
| Formatting | Oxfmt (80 columns, sorted imports); Ruff format; Tombi for TOML. Lists sit one entry per line: an array whose last item has a trailing comma stays expanded | `lint`, `lint-python`, `lint-toml` |
| TypeScript lint | Oxlint, type-aware, **every category as errors**, 12 plugins, complexity ≤ 5, warnings fail | `lint` |
| Types | TypeScript 7 with the strictest options (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, …) | `typecheck` |
| Boundaries | Zod schemas validate the catalogue, store inputs, IndexedDB documents, backup files and `localStorage` | — |
| Unit tests | Vitest, shuffled order, coverage floors that only rise | `test-unit` |
| Dead code and health | fallow: unused files, exports, and dependencies, duplication, cyclomatic and cognitive ≤ 5, CRAP ≤ 21, unit ≤ 60 lines, file ≤ 500 lines, security check, and health score ≥ 90 | `fallow` |
| CSS | Stylelint with every `@projectwallace/stylelint-plugin` rule as an error, each limit set to the measured value in `stylelint.config.ts` | `css-quality` |
| Python lint | Ruff `ALL` with preview, mccabe ≤ 5, lazy absolute imports required, no magic values of any type, Pylint size limits at the measured maxima | `lint-python` |
| Python types | ty with every rule; pyrefly 100% type coverage; `uv check` for the `hextools/sticker.py` uv script | `typecheck-python`, `typecoverage-python` |
| Python tests | pytest strict mode, warnings as errors | `test-scripts` |
| End to end | Playwright on desktop and mobile, axe WCAG 2.2 AA audit of every screen | `test-e2e` |
| Lighthouse | Lighthouse CI on the Pages build at its base path, five mobile-throttled runs with the median asserted: performance ≥ 90; accessibility, best practices, SEO, and agentic browsing 100; LCP ≤ 4 s, CLS ≤ 0.1, and TBT ≤ 200 ms | `lighthouse` |
| Markdown | rumdl | `lint-markdown` |
| TOML | Tombi format and lint, warnings fail | `lint-toml` |
| YAML | ryl, including Markdown front matter; flow sequences and mappings such as `[main]` are forbidden | `lint-yaml` |
| Spelling | typos, British English | `spell-check` |
| Links | lychee | `link-check` |
| Secrets | gitleaks over the whole history | `secret-scan` |
| Workflows | actionlint (syntax and shell), zizmor (security), `gh actions-lock` (action lockfile) | `workflow-lint`, `workflow-audit`, `actions-lock-verify` |
| Dependencies | pnpm audit, uv audit | `audit-js`, `audit-python` |

### CSS quality limits

`stylelint.config.ts` enables every rule of
[`@projectwallace/stylelint-plugin`](https://github.com/projectwallace/stylelint-plugin)
as an error and sets each limit to what `src/index.css` measures today, so any
growth fails `make css-quality`. It lints the source stylesheet, because the QA
tasks run it without building first and the built CSS carries hundreds of
generated Tailwind properties whose count would move with every dependency
update.

- When a limit fails, first remove the cause: share a value through a custom
  property, drop dead rules, or merge duplicates.

- Raise a limit only for a deliberate design change, and say why in the pull
  request. The average rules accept whole numbers only, so they sit at the next
  integer above the measured value; several count rules accept 1 at the least,
  so a kind the stylesheet does not use also sits at 1. The ratio and average
  specificity limits are the measured values rounded to four decimals in the
  permissive direction.

- Two exceptions are narrow and commented in place: `@theme` tokens are not
  reported as unused, because Tailwind turns them into utilities that the TSX
  uses, and `.dark` may redeclare the select chevron, an image that
  `light-dark()` cannot hold.

`make ci` runs everything the pull-request workflows run except end-to-end
tests, Lighthouse, and security, which have their own targets. If Lighthouse
fails, fix the page, never the threshold.

The `lighthouse` workflow runs on every pull request and manual dispatch via the
reusable `lighthouse.yaml` workflow. It builds for the deployed base path and audits only the main app
page. `.lighthouserc.json` owns the routes, five-run median, and budgets.
Native logs show actual values, limits, and samples in colour; HTML and JSON
reports are retained as `lighthouse-reports` artefacts for 14 days, including
after failures. Dependencies and the exact Node/Vite+ toolchain are cached;
measurements always run afresh. No status token or public report storage is
needed.

## Git workflow

```mermaid
flowchart LR
  Branch["Feature branch"] --> Hooks["prek hooks<br/>pre-commit · pre-push · commit-msg"]
  Hooks --> PR["Pull request"]
  PR --> CI["QA · Lighthouse · E2E · Docs · Data pipeline<br/>Hooks · Security · Commit conventions"]
  CI --> Merge["Squash merge<br/>into main"]
```

| Hook stage | Runs |
| --- | --- |
| pre-commit | Ruff, rumdl, Tombi, ryl, typos, ls-lint, Oxfmt + Oxlint, file hygiene |
| pre-push | TypeScript types; Ruff, ty, pyrefly, and `uv check`; `actions.lock` verification (when `.github/workflows/` changes; runs `gh actions-lock` via `scripts/actions-lock.sh`, regenerating via `make actions-lock`); unit tests |
| commit-msg | Conventional Commits (strict) |

| Rule | Detail |
| --- | --- |
| Commit messages and PR titles | Conventional Commits (`feat`, `fix`, `docs`, `refactor`, `test`, `build`, `ci`, `chore`, …) |
| `main` | `protected-main` ruleset: required PR checks, resolved review threads, squash merges only, no deletion or force-push, and no up-to-date requirement |
| Workflows | Pull requests, with manual dispatch for `lighthouse`; `Pages` deploys `main` to GitHub Pages; actions pinned to full commit SHAs; least-privilege tokens; no persisted credentials |
| Merge settings | Squash only, auto-merge allowed, branches deleted after merge |

## Versions

Each version has one source of truth.

| Tool | Declared in |
| --- | --- |
| Node | `.node-version` (and a compatible `engines` in `package.json`) |
| pnpm | `devEngines.packageManager` in `package.json` |
| Vite+ | `catalog` in `pnpm-workspace.yaml` |
| Python and its tools | `scripts/pyproject.toml`, locked in `scripts/uv.lock` |
| prek | `PREK_VERSION` in `makefiles/hooks.mk`, `minimum_prek_version` in `prek.toml`, `prek-action`'s `latest-known` version in CI |
| rumdl, Tombi, ryl, zizmor, actionlint, gitleaks | `makefiles/quality.mk`, `makefiles/security.mk`; Tombi and ryl also in `prek.toml` |
| Lighthouse CI (`@lhci/cli`) | `lighthouse` task in `vite.config.ts` |
| GitHub Actions | Commit SHA plus `# vX.Y.Z` comment in each workflow, locked in `.github/workflows/actions.lock` (`gh-actions-lock` pinned in `scripts/actions-lock.sh`) |

The [`update-deps` prompt](../.github/prompts/update-deps.md) walks through
upgrading all of them.

## Agent tooling

| Kind | Files |
| --- | --- |
| Conventions | [AGENTS.md](../AGENTS.md) |
| Skills | [`agent-browser`](../.agents/skills/agent-browser/SKILL.md), [`frontend-pr-screenshot`](../.agents/skills/frontend-pr-screenshot/SKILL.md) |
| Prompts | [`address-issues`](../.github/prompts/address-issues.md), [`address-review`](../.github/prompts/address-review.md), [`update-deps`](../.github/prompts/update-deps.md), [`simplify-codebase`](../.github/prompts/simplify-codebase.md) |

## Design

The interface follows [DESIGN.md](../DESIGN.md), which extends the
design of [indrapatil.com](https://www.indrapatil.com/):
warm paper background, Fraunces headings, Hanken Grotesk text, one teal accent
for interaction, flat surfaces without shadows, in light and dark modes.

## Publishing

`.github/workflows/pages.yml` deploys every push to `main` (or a manual run) to
GitHub Pages: it builds with `make build-pages`, which sets `PAGES_BASE` to
`/<repository>/`, and deploys `dist/` with the official Pages actions. The
account's custom domain serves it at
<https://www.indrapatil.com/einbuergerungstest/>. `index.html` loads the same
Google Analytics tag as the rest of that site, except on `localhost` and
`127.0.0.1`, so local runs and tests send nothing. Turn it
on once under **Settings → Pages → Source: GitHub Actions**.

To check a Pages build locally:

```sh
make build-pages
PAGES_BASE=/einbuergerungstest/ vp preview   # http://localhost:5179/einbuergerungstest/
```

## Search, AI and social sharing

The app renders in the browser, so everything crawlers, AI assistants and
social networks read is static and lives in `index.html` and `public/`.
`tests/e2e/seo.spec.ts` checks it.

| What | Where |
| --- | --- |
| Title, description, canonical URL, `robots`, `format-detection` | `index.html` head |
| Open Graph and Twitter card (`summary_large_image`) | `index.html` head, image `public/og-image.png` (1200 × 630) |
| `WebApplication` and `BreadcrumbList` structured data (JSON-LD) | `index.html` head |
| Summary for readers and crawlers without JavaScript | `<noscript>` in `index.html` |
| [llms.txt](https://llmstxt.org/) for AI assistants | `public/llms.txt`, linked with `rel="describedby"` |
| Sitemap | `public/sitemap.xml`, one URL: views are hash routes |
| Web app manifest and icons | `public/site.webmanifest`, `public/icon-*.png`, `public/apple-touch-icon.png` |
| Not-found page (`noindex`, links back to the app, `llms.txt` and the sitemap) | `404.html`, a second Vite entry with the app's stylesheet, which GitHub Pages serves with a 404 status |

`make social-card` renders the card and the icons from
`scripts/social-card.mjs` with Playwright's Chromium; rerun it and commit the
images after changing their copy, the favicon or the design tokens. Keep the head, the
`<noscript>` summary and `llms.txt` in step with the README's feature list.
Absolute URLs in the head point at <https://www.indrapatil.com/einbuergerungstest/>;
Vite prefixes root-relative links with the base path. `public/` is copied
verbatim, so the manifest uses relative URLs; `404.html` links to the app by
its absolute URL, since it answers for any path. The
structured data follows indrapatil.com's: the author is its `#person` node and
the page has no `dateModified`.

Crawlers read `robots.txt` only at the domain root, which
[indrapatil.com](https://www.indrapatil.com/)
publishes, so this app ships none.
