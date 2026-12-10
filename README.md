# kidtube-tv

A kid-safe YouTube player for an LG webOS TV that only shows videos a parent approved, plus an English companion web app to manage them.

- **TV app** (`tv/`): Hebrew, right-to-left, bright and playful, D-pad only, 4K. Pairs with a code and QR, shows approved content, plays through the YouTube embed. No search, no browsing, no YouTube suggestions.
- **Companion app** (`web/`): Next.js on Vercel, Google sign-in. Search YouTube (or paste a link) and approve videos, channels and playlists; pair the TV; invite one partner; see what YouTube won't play.
- **Backend** (`supabase/`): Postgres with row-level security, auth, migrations and security tests.

Only the owner and one partner can ever sign in. Everyone else is blocked in the database.

## How it fits together

```
 parent's phone                         Vercel (web/)                     Supabase
 ┌──────────────┐  Google sign-in   ┌───────────────────┐   service role ┌────────────────┐
 │ companion    │ ────────────────► │ pages + API routes│ ─────────────► │ Postgres + RLS │
 │ web app      │ ◄──────────────── │ YouTube Data API  │                │ auth           │
 └──────────────┘                   └───────────────────┘                └────────────────┘
                                          ▲  pairing / refresh                  ▲
                                          │  (TV has no cookies)                │ read-only, own user
                                    ┌─────┴──────┐                              │
                                    │  webOS TV  │ ─────────────────────────────┘
                                    │  tv/ app   │ ──► YouTube iframe player
                                    └────────────┘
```

The TV gets its own read-only Supabase user at pairing and reads the library directly under row-level security. The server only handles pairing and refreshing.

## Repo layout

| Path | What |
|---|---|
| `web/` | Companion app (Next.js 15, TypeScript). See `web/README.md`. |
| `tv/` | webOS TV app (plain HTML/CSS/JS, no build step). See `tv/README.md`. |
| `supabase/` | Migrations, config and pgTAP tests. See `supabase/README.md`. |
| `tests/` | Headless browser tests for the TV app. See `tests/README.md`. |
| `docs/PLAN.md` | Product and architecture decisions, and where the build deviated from the plan. |
| `docs/SETUP.md` | The manual setup steps (Google, Supabase dashboard, Vercel, GitHub, TV). |
| `CLAUDE.md` | Notes for a new Claude session: conventions, gotchas, current status. |
| `.github/workflows/` | `deploy-ci.yml` (database tests), `deploy-notify.yml` (tells the Homebrew repo to rebuild). |

## Status

Built and tested in isolation: the database rules and gate, the companion app (typechecks, builds), the TV app (headless tests with mocked network and a fake YouTube player). **Not yet run end to end**: sign-in against real Google, a real YouTube key, and the app on a real TV. The fallback for videos that refuse to embed is not built; it is a planned spike to be tested on the TV.

## Quick start (local)

```bash
# companion app
cd web && cp .env.example .env.local   # fill in the values
npm install && npm run dev

# TV app in a desktop browser, with fake data
python3 -m http.server 8000 -d tv      # then open http://localhost:8000/index.html?demo=1

# tests
pip install playwright && playwright install chromium
python3 tests/tv/smoke.py && python3 tests/tv/flow.py
```

The database tests run in CI (`supabase start` then `supabase test db`). Everything else needed to go live is in `docs/SETUP.md`.

## Deploying

- **Companion app:** Vercel project with root directory `web`; every push to `main` deploys. A daily Vercel cron refreshes channels and playlists.
- **Database:** the Supabase GitHub integration applies `supabase/migrations/` on push. Never run migrations by hand.
- **TV app:** ships as a webOS Homebrew package. The shared Homebrew repo is built by `nadavcoh/webos-local-slideshow` (`deploy-repo.yml`), which builds both that app and this one. A push to `tv/**` here sends it a dispatch event through `deploy-notify.yml`. Install or update from the Homebrew Channel on the TV.

## Rules worth knowing

- The repo is public: no secrets in code. `tv/config.js` holds public values only; secrets live in Vercel and GitHub.
- Access is limited to the owner plus one partner, enforced in the database (`guard_new_user`, owner-only invites, `limit_partners`). Don't loosen it.
- Google sign-in always passes `prompt=select_account`.
