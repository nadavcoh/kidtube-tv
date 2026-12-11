# CLAUDE.md (session recovery)

Read `docs/PLAN.md` first; it holds every decision made so far. `docs/SETUP.md` is the manual setup checklist; `README.md` is the overview.

## Conventions
- Monorepo: `web/`, `tv/`, `supabase/`.
- Migrations live in `supabase/migrations/` and are applied by the Supabase GitHub integration. Never run them through a connector.
- Deliver code as commits to GitHub, not archives.
- Google sign-in must pass `prompt=select_account` (signInWithOAuth queryParams).
- Repo is public: no secrets in code. Config is injected at build time or set as env vars. The bootstrap owner email lives in the `app_settings` table, set once by hand.
- TV UI is Hebrew RTL; companion UI is English LTR (titles use dir=auto).
- Access: only the owner and one partner can sign in. Enforced in the database: invite-only sign-up (guard_new_user), owner-only invites, at most one partner (limit_partners). Do not loosen these.
- The push connector only writes workflow files named `deploy*.yml` under `.github/workflows/`, so CI lives in `deploy-ci.yml`.
- The push connector (`gh-push-mcp`) can now create the first commit of an empty repo (fixed 2026-12-10 in `059cf99`; not yet confirmed on a truly empty repo). Before that it failed with "Git Repository is empty", which is why this repo's first push used real git. This repo already has `main`.
- Keep README.md, this file and the READMEs next to the code (`web/`, `tv/`, `supabase/`, `tests/`) current when code changes.

## Gotchas already hit (don't re-diagnose)
- Middleware redirects signed-out requests to `/login`. The TV's routes (`/api/pair/start`, `/api/pair/poll`, `/api/refresh`) and `/api/cron/*` must stay in its open list, or the TV and cron get a redirect instead of JSON.
- TV keys are mirrored for right-to-left: LEFT goes to the next tile, RIGHT to the previous. During playback LEFT/RIGHT seek -10/+10 s.
- `ares-package --app-exclude` does not exclude folders, so TV tests live in `tests/tv/`, outside `tv/`.
- Environment variable changes on Vercel only apply to new deployments; redeploy after changing them.
- `git_credentials` tokens last about an hour. `could not read Username` from git means the token expired; request a new one and push right away. They are Contents-only, so workflow files go through the connector (`deploy*.yml` names only).
- Supabase `sb_publishable_*` keys exist, but the app uses the legacy anon key; keep it that way unless the client libraries are upgraded and tested.
- The pgTAP tests insert fixtures with triggers off (`session_replication_role = replica`), then switch back to test the sign-up gate.
- Search costs 100 YouTube quota units; don't call it on every keystroke.

## Infrastructure
- Supabase project `kidtube-tv` (ref `kehshwvkdnfuoyocoduq`, eu-central-1, free plan). URL: https://kehshwvkdnfuoyocoduq.supabase.co. It lives in the Vercel-managed Supabase org, so linking it to the Vercel project injects the Supabase env vars automatically.
- Vercel project `kidtube-tv` (team nadav-cohen-s-projects), root directory `web`, linked to this repo; pushes to `main` deploy. Production domain: https://kidtube-tv.vercel.app. Vercel Auth (SSO protection) is disabled.
- Env vars on Vercel: the Supabase integration injects `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and friends (preview and production). Still to add by hand: `YOUTUBE_API_KEY` and `CRON_SECRET` (sensitive; `openssl rand -hex 32`).
- Supabase: GitHub integration is connected and both migrations are applied; the bootstrap owner row is set in `app_settings` (owner = the repo owner's Google account). Still pending in the dashboard: Google provider (needs a Google OAuth client; redirect URI `https://kehshwvkdnfuoyocoduq.supabase.co/auth/v1/callback`) and Auth URL config (Site URL `https://kidtube-tv.vercel.app`, redirect `https://kidtube-tv.vercel.app/**`).

## Status
- Done: schema, RLS, sign-up gate, owner-and-one-partner rules (3 migrations, all applied), pgTAP tests, CI workflow `deploy-ci.yml` (results not yet checked).
- Done: web/ with Google sign-in, Library tabs, Add (YouTube search/link resolve), approve route, Pair page, Settings (invites, remove parent), pairing API (start/confirm/poll/unpair; TV user gets its own session, handed over once). Typechecks and builds; not yet run against a real Supabase project or YouTube key.
- Done: refresh (lib/refresh.ts): daily Vercel cron `/api/cron/refresh` (needs `CRON_SECRET`; Hobby crons are daily), TV launch `/api/refresh` (TV access token, 15 min throttle), parent `/api/recheck`; Hidden page lists unplayable items. Typechecks and builds.
- Done: tv/ app (pairing with QR, Hebrew RTL home grid, playback, end screen, background refresh), 4K via a 1920x1080 canvas scaled 2x (appinfo resolution 3840x2160), demo mode (`?demo=1`, `?demo=pair`) and `tests/tv/smoke.py` (demo mode) and `tests/tv/flow.py` (real-mode flow with mocked network and a fake YouTube player; covers pairing, library, playback, end screen, error, session reuse and unpair), both passing headless. `tv/config.js` holds public values only. Not yet run on a real TV.
- Done: deploy wiring. `webos-local-slideshow/.github/workflows/deploy-repo.yml` also builds and publishes this TV app (shared Homebrew repo, two apps); `.github/workflows/deploy-notify.yml` here dispatches `kidtube-tv-updated` to it on pushes to `tv/**`.
- Next, in order: (1) Google OAuth client plus Supabase Auth URLs, `YOUTUBE_API_KEY`, `CRON_SECRET`, then redeploy (`docs/SETUP.md`); (2) add the `SLIDESHOW_DISPATCH_TOKEN` secret here; (3) check the CI run and the slideshow repo's `deploy-repo.yml` run (both apps in `apps.json`); (4) install on the real TV and test; (5) fallback playback spike (JS extractor on Vercel, may fail because stream URLs are IP-bound); (6) trial with the kid.
- Related repos: `nadavcoh/webos-local-slideshow` (hosts the shared Homebrew deploy) and `nadavcoh/gh-push-mcp` (the push connector, see its CLAUDE.md for the fixed-issue history and its unit tests).
