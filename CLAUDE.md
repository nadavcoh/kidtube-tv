# CLAUDE.md (session recovery)

Read `docs/PLAN.md` first; it holds every decision made so far.

## Conventions
- Monorepo: `web/`, `tv/`, `supabase/`.
- Migrations live in `supabase/migrations/` and are applied by the Supabase GitHub integration. Never run them through a connector.
- Deliver code as commits to GitHub, not archives.
- Google sign-in must pass `prompt=select_account` (signInWithOAuth queryParams).
- Repo is public: no secrets in code. Config is injected at build time or set as env vars. The bootstrap owner email lives in the `app_settings` table, set once by hand.
- TV UI is Hebrew RTL; companion UI is English LTR (titles use dir=auto).
- Access: only the owner and one partner can sign in. Enforced in the database: invite-only sign-up (guard_new_user), owner-only invites, at most one partner (limit_partners). Do not loosen these.
- The push connector only writes workflow files named `deploy*.yml` under `.github/workflows/`, so CI lives in `deploy-ci.yml`.
- The connector's commit tool fails on a repo with no commits; this repo already has `main`.
- Keep README.md and this file current when code changes.

## Infrastructure
- Supabase project `kidtube-tv` (ref `kehshwvkdnfuoyocoduq`, eu-central-1, free plan). URL: https://kehshwvkdnfuoyocoduq.supabase.co. It lives in the Vercel-managed Supabase org, so linking it to the Vercel project injects the Supabase env vars automatically.
- Vercel project `kidtube-tv` (team nadav-cohen-s-projects), root directory `web`, linked to this repo; pushes to `main` deploy. Production domain: https://kidtube-tv.vercel.app. Vercel Auth (SSO protection) is disabled.
- Env vars on Vercel: the Supabase integration injects `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and friends (preview and production). Still to add by hand: `YOUTUBE_API_KEY` and `CRON_SECRET` (sensitive; `openssl rand -hex 32`).
- Supabase: GitHub integration is connected and both migrations are applied; the bootstrap owner row is set in `app_settings` (owner = the repo owner's Google account). Still pending in the dashboard: Google provider (needs a Google OAuth client; redirect URI `https://kehshwvkdnfuoyocoduq.supabase.co/auth/v1/callback`) and Auth URL config (Site URL `https://kidtube-tv.vercel.app`, redirect `https://kidtube-tv.vercel.app/**`).

## Status
- Done: schema, RLS, sign-up gate, pgTAP tests, CI workflow (first run not yet checked).
- Done: web/ with Google sign-in, Library tabs, Add (YouTube search/link resolve), approve route, Pair page, Settings (invites, remove parent), pairing API (start/confirm/poll/unpair; TV user gets its own session, handed over once). Typechecks and builds; not yet run against a real Supabase project or YouTube key.
- Done: refresh (lib/refresh.ts): daily Vercel cron `/api/cron/refresh` (needs `CRON_SECRET`; Hobby crons are daily), TV launch `/api/refresh` (TV access token, 15 min throttle), parent `/api/recheck`; Hidden page lists unplayable items. Typechecks and builds.
- Done: tv/ app (pairing with QR, Hebrew RTL home grid, playback, end screen, background refresh), 4K via a 1920x1080 canvas scaled 2x (appinfo resolution 3840x2160), demo mode (`?demo=1`, `?demo=pair`) and `tests/tv/smoke.py` (demo mode) and `tests/tv/flow.py` (real-mode flow with mocked network and a fake YouTube player; covers pairing, library, playback, end screen, error, session reuse and unpair), both passing headless. `tv/config.js` holds public values only. Not yet run on a real TV.
- Done: deploy wiring. `webos-local-slideshow/.github/workflows/deploy-repo.yml` also builds and publishes this TV app (shared Homebrew repo, two apps); `.github/workflows/deploy-notify.yml` here dispatches `kidtube-tv-updated` to it on pushes to `tv/**`.
- Next: add the `SLIDESHOW_DISPATCH_TOKEN` secret here (fine-grained token, Contents read/write on webos-local-slideshow; without it the notify step only warns), run on the real TV, then the fallback-playback spike.
