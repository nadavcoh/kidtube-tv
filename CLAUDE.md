# CLAUDE.md (session recovery)

Read `docs/PLAN.md` first; it holds every decision made so far.

## Conventions
- Monorepo: `web/`, `tv/`, `supabase/`.
- Migrations live in `supabase/migrations/` and are applied by the Supabase GitHub integration. Never run them through a connector.
- Deliver code as commits to GitHub, not archives.
- Google sign-in must pass `prompt=select_account` (signInWithOAuth queryParams).
- Repo is public: no secrets in code. Config is injected at build time or set as env vars. The bootstrap owner email lives in the `app_settings` table, set once by hand.
- TV UI is Hebrew RTL; companion UI is English LTR (titles use dir=auto).
- The push connector only writes workflow files named `deploy*.yml` under `.github/workflows/`, so CI lives in `deploy-ci.yml`.
- The connector's commit tool fails on a repo with no commits; this repo already has `main`.
- Keep README.md and this file current when code changes.

## Infrastructure
- Supabase project `kidtube-tv` (ref `kehshwvkdnfuoyocoduq`, eu-central-1, free plan). URL: https://kehshwvkdnfuoyocoduq.supabase.co. It lives in the Vercel-managed Supabase org, so linking it to the Vercel project injects the Supabase env vars automatically.
- Vercel project `kidtube-tv` (team nadav-cohen-s-projects), root directory `web`, linked to this repo; pushes to `main` deploy. Production domain: https://kidtube-tv.vercel.app. Vercel Auth (SSO protection) is disabled.
- Env vars on Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (set by hand). `SUPABASE_SERVICE_ROLE_KEY` should arrive via the Supabase integration; `YOUTUBE_API_KEY` is added by hand (sensitive); `CRON_SECRET` (any long random string; Vercel Cron sends it as a Bearer token).
- Pending in the Supabase dashboard: GitHub integration for this repo (applies the migrations; none applied yet), Google provider (needs a Google OAuth client), Site URL and redirect URLs (`https://kidtube-tv.vercel.app/auth/callback`), and the bootstrap owner row in `app_settings`.

## Status
- Done: schema, RLS, sign-up gate, pgTAP tests, CI workflow (first run not yet checked).
- Done: web/ with Google sign-in, Library tabs, Add (YouTube search/link resolve), approve route, Pair page, Settings (invites, remove parent), pairing API (start/confirm/poll/unpair; TV user gets its own session, handed over once). Typechecks and builds; not yet run against a real Supabase project or YouTube key.
- Done: refresh (lib/refresh.ts): daily Vercel cron `/api/cron/refresh` (needs `CRON_SECRET`; Hobby crons are daily), TV launch `/api/refresh` (TV access token, 15 min throttle), parent `/api/recheck`; Hidden page lists unplayable items. Typechecks and builds.
- Done: tv/ app (pairing with QR, Hebrew RTL home grid, playback, end screen, background refresh), 4K via a 1920x1080 canvas scaled 2x (appinfo resolution 3840x2160), demo mode (`?demo=1`, `?demo=pair`) and `tv/test/smoke.py` (passes headless). `tv/config.js` holds public values only. Not yet run on a real TV.
- Next: deploy workflows (Homebrew repo dispatch), then run on the real TV, then the fallback-playback spike.
