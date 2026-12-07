# CLAUDE.md (session recovery)

Read `docs/PLAN.md` first; it holds every decision made so far.

## Conventions
- Monorepo: `web/`, `tv/`, `supabase/`.
- Migrations live in `supabase/migrations/` and are applied by the Supabase GitHub integration. Never run them through a connector.
- Deliver code as commits to GitHub, not archives.
- Google sign-in must pass `prompt=select_account` (signInWithOAuth queryParams).
- Repo is public: no secrets in code. Config is injected at build time or set as env vars. The bootstrap owner email lives in the `app_settings` table, set once by hand.
- TV UI is Hebrew RTL; companion UI is English LTR (titles use dir=auto).
- The push connector's token cannot write `.github/workflows/`; workflow files are added by hand.
- Keep README.md and this file current when code changes.

## Status
- Done: schema, RLS, sign-up gate, pgTAP tests.
- Next: CI workflow (by hand), companion app (web/), TV app + desktop harness (tv/), cron refresh, deploy workflows.
