# AGENTS.md

<!-- once-ui-agent-harness:start -->
## Once UI codegen harness

Before generating Once UI code, load the vendored harness (Cursor cannot read `node_modules`):

1. Read `.cursor/once-ui-ai/manifest.json`
2. Load bootstrap: `.cursor/once-ui-ai/rules.compact.md` + `.cursor/once-ui-ai/catalog.json`
3. Match intent via `.cursor/once-ui-ai/tasks/index.json` → fetch task bundle + component slices
4. Validate: `npx once-ui-validate-ai-code path/to/file.tsx`

Source: `@once-ui-system/core@1.8.4` (`node_modules/@once-ui-system/core/ai`). Refresh after upgrading.

Remote fallback: https://docs.once-ui.com/ai/manifest.json
<!-- once-ui-agent-harness:end -->


## iamankurj.com: site context

Ankur Jain's personal site and portfolio (Next.js on Once UI). Live at iamankurj.com; treat `main` as live.

### Layout

| Path | What |
|---|---|
| `content/writing/*.md` | Articles and deep-dives (`/writing/<slug>`), Markdown with frontmatter |
| `content/projects/*.md` | Project case studies (`/tech/projects/<slug>`) |
| `src/resources/experience.ts` | The `/tech/experience` page content (career history, metrics, testimonials) |
| `src/resources/seo.js` | Page titles and descriptions |
| `docs/content.md` | Frontmatter fields and the body-link contract: read before writing content |
| `docs/tracker.md` | The site's to-do list |

### Commands

```sh
npm test        # Vitest; content, resources and components
npx tsc --noEmit -p .
npm run build   # must pass before pushing: it builds every page
```

### Writing and publishing

- **New articles start with `draft: true`.** Commit as "Draft: <title>", then "Publish: <title>" when Ankur approves.
- **Every claim must be true and checkable.** Facts about CourseCorrect come from its code and docs, with real
  numbers and dates. Some sources are public (the `backend-public` and `frontend-public` repos); others are private
  and deliberately not named here, so take the full list from Ankur's private agent context. If you can't reach a
  source, say which claims you couldn't check instead of publishing them.
- **Career claims match Ankur's current résumé** and the experience page. The résumé is private and not in this
  repo; if your context doesn't say where it is, ask Ankur.
- Never mention confidential client or contract work beyond what the résumé says.
- On-site links are root-relative paths (`/tech/projects/coursecorrect`), never `.md` file paths (`docs/content.md`).
  A single `~` renders as text.
- Plain, concrete language; numbers with units; no hype.

### Rules

- **Public repo.** No secrets, personal data or private material.
- Push to `main` only when Ankur has asked: treat it as the live site.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
