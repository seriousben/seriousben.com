# AGENTS.md

## Shared page chrome

Every page — posts, links, tools, learning — renders through `themes/seriousben/layouts/_default/baseof.html`. The header comes from `themes/seriousben/layouts/partials/header.html` and the compiled `assets/scss/style.scss`, so the header and nav are identical everywhere. Never copy header markup or header CSS into a tool or an artifact.

`baseof.html` links any `*.css` and defers any `*.js` found in the page's own bundle resources, and adds the annotation assets when a page has `annotations: true` in its params.

## Tools Section

A tool is a Hugo page bundle in `content/tools/<slug>/`:

- `content/tools/<slug>/index.md` — front matter only (title, date, summary, tags). `layouts/tools/single.html` renders the title and date and wraps the app.
- `layouts/partials/tools/<slug>.html` — the app markup, rendered inside `<div class="tool-scope">` by `layouts/tools/single.html`.
- `content/tools/<slug>/style.css` — the app styles. Scope every rule under `.tool-scope`: the site stylesheet is on the same page, so an unscoped reset or `body` rule breaks the header.
- `content/tools/<slug>/script.js` — the app script. Read CSS variables from `.tool-scope`, not `document.documentElement`.
- `content/tools/_index.md` — section listing page at `/tools/` (`layouts/tools/list.html`).

The site palette is on `:root` as `--bg-color`, `--text-color`, `--text-heading`, `--border-color`, `--code-bg`, `--post-item-border`, `--link-border`.

### Adding a new tool

```bash
./new-tool <name>
# e.g. ./new-tool color-picker
```

Creates the content bundle, the app partial, a starter `style.css` and an empty `script.js`. Fill in `summary` and `tags` in `index.md`.

### Dates

- **Created** comes from the `date` front matter field.
- **Updated** comes from git (via `enableGitInfo` in config). Hugo reads the last commit that touched the content file.
- Updated only displays when it differs from Created.

### Validation

```bash
./validate-tools
```

Checks that every `content/tools/<slug>/index.md` has a matching `layouts/partials/tools/<slug>.html`.

## Learning Section

A learning artifact is a Hugo page bundle in `content/learning/<slug>/` and uses the theme's default single page: title, date, table of contents (set `toc: true`), `.article-content`.

- `content/learning/<slug>/index.md` — the article in Markdown. Quotes are blockquotes with the source on the last line.
- `content/learning/<slug>/style.css` and `script.js` — the artifact's own assets, linked automatically. Style only the artifact's parts; blog typography comes from the site stylesheet.
- `layouts/shortcodes/` — interactive pieces as shortcodes (`tx-diagram`, `tx-demo`, `tx-quiz` for the Token Exchange artifact).
- `{{< annotate >}}` — the shared notes and annotation UI (`layouts/partials/learning/annotate.html`). The shared script `static/js/learning-annotations.js` and `static/css/learning-annotations.css` are added when the page has `annotations: true`, set by cascade in `content/learning/_index.md`.
- `content/learning/_index.md` — listing page at `/learning/` (`layouts/learning/list.html`).

Artifacts match the site style: same header and nav, serif body, table of contents, intro, blockquotes for quotes, links to sources, and mobile support.

## Feeds

Hugo publishes one RSS feed per section: `/posts/index.xml`, `/links/index.xml`, `/tools/index.xml`, `/learning/index.xml`, and `/index.xml` for everything. No feed files are written by hand; adding a page to a section adds it to that feed. `baseof.html` points each page's `<link rel="alternate">` at its own section feed (the page's own output when it has one, otherwise `.CurrentSection`).
