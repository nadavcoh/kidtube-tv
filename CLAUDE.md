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
- Supabase project `kidtube-tv` (ref `kehshwvkdnfuoyocoduq`, eu-central-1, free plan). URL: https://kehshwvkdnfuoyocoduq.supabase.co
- Vercel project `kidtube-tv` (team nadav-cohen-s-projects), root directory `web`, linked to this repo. Pushes to `main` deploy.
- Env vars already set on Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Still to add by hand: `SUPABASE_SERVICE_ROLE_KEY`, `YOUTUBE_API_KEY` (sensitive), later `CRON_SECRET`.
- Still to do in the Supabase dashboard: GitHub integration for this repo (applies the migration), Google provider (needs a Google OAuth client), redirect URLs, and the bootstrap owner row in `app_settings`.
- Vercel Auth (SSO protection) is on for .vercel.app URLs; the second parent cannot open the app until it is disabled or a custom domain is added.

## Status
- Done: schema, RLS, sign-up gate, pgTAP tests, CI workflow (first run not yet checked).
- Done: web/ with Google sign-in, session middleware, Library tabs, Add page (YouTube search/link resolve) and approve route. Typechecks and builds; not yet run against a real Supabase project or YouTube key.
- Next: Unavailable list, pairing, invites, cron refresh, then TV app + desktop harness (tv/), deploy workflows.
