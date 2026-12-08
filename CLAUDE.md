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

## Status
- Done: schema, RLS, sign-up gate, pgTAP tests, CI workflow (first run not yet checked).
- Done: web/ with Google sign-in, session middleware, Library tabs, Add page (YouTube search/link resolve) and approve route. Typechecks and builds; not yet run against a real Supabase project or YouTube key.
- Next: Unavailable list, pairing, invites, cron refresh, then TV app + desktop harness (tv/), deploy workflows.
