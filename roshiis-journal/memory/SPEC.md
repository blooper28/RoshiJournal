# Roshii's Journal — spec & seed facts

Editorial journal (React 19 + Vite) on the farm-ts template. Essays live on the server behind
`/api/journal/*` (frontend/server/journal-api.ts; Netlify Blobs or Cloudflare KV in production, a JSON
file under `yarn dev`), so everything the owner publishes is visible to every reader. Bookmarks and
the theme stay in each reader's localStorage. The FastAPI backend is the untouched template and is
not used by the UI.

## API (all JSON, under /api/journal)
GET /articles (published) · GET|POST|DELETE /session · GET|POST /admin/articles ·
PUT|PATCH|DELETE /admin/articles/:id · POST /admin/import. Admin routes need the session cookie
(HttpOnly, SameSite=Strict, 7 days); changes must be same-origin, with JSON bodies.
Local only: POST /api/journal/__dev/reset (wipes the dev store; used by Playwright).

## Routes
| Path | Page |
|---|---|
| `/` | Home: hero, featured (newest) essay, five category rows, latest 4 essays |
| `/category/:categorySlug` | One shelf; unknown slug → empty state |
| `/article/:slug` | Essay with reading tools (text size 16–24px, bookmark, copy link), TOC, prev/next, related |
| `/search` | Text search (title, subtitle, body, tags), category filter, sort latest/oldest/A–Z |
| `/bookmarks` | Saved essays (published only) |
| `/about` | About page |
| `/admin/login` | Owner login, checked on the server; password masked with a show/hide toggle |
| `/admin` | Studio: stats, publish/unpublish, edit, delete (confirm), export/import JSON backup (import replaces the server archive) |
| `/admin/new`, `/admin/edit/:id` | Editor with toolbar + live preview |
| `*` | 404 |

## Categories (slug → name)
philosophy → Philosophy · science → Science · religion → Religion & Belief ·
behaviour → Human Behaviour · people → Remarkable Lives

## Seed data (src/lib/journal-data.ts) — written to the store on the first request when it is empty
7 sample essays (all `sample: true`): 6 published + 1 draft.
- Newest published: "The Art of Not Knowing" (`the-art-of-not-knowing`, 2026-11-28)
- "What the Telescope Taught Patience" (2026-11-14), "The Small Architecture of Habit" (2026-10-30),
  "Why Rituals Outlive Their Reasons" (2026-10-12), "Ramanujan's Notebooks" (2026-09-25),
  "On Boredom, Briefly" (2026-09-03, oldest; first A–Z)
- Draft: "Notes Toward an Essay on Sleep" (`sample-notes-on-sleep`) — never visible to readers
- Behaviour shelf has 3 published essays.

## localStorage keys (per reader)
`roshii.cache.v2` (last published list, for instant repeat visits), `roshii.bookmarks.v1`,
`roshii.theme` — dark unless it is "light". Corrupt values are ignored.
An emptied archive stays empty on the server (samples don't return).

## Rules
- Drafts need a title; publishing needs title + ≥1 category + content.
- Slugs are unique (`-2`, `-3`…); editing a title does not change an existing slug.
- Deleting an essay also removes its bookmark.
- Uploaded images ≤ 1.5 MB, stored as data URLs. Links in content are limited to http(s)/mailto/relative.
- Backups: `{ app: "roshiis-journal", version: 1, exportedAt, articles, bookmarks }`; wrong files are rejected without touching the archive.
