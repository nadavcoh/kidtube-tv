# kidtube-tv

A kid-safe webOS TV YouTube player that only shows videos a parent approved, plus an English companion PWA to manage them.

- `web/` companion app (Next.js on Vercel, Google sign-in via Supabase Auth) - not built yet
- `tv/` webOS app (static, Hebrew RTL, D-pad only, 4K) with a desktop demo mode and smoke test
- `supabase/` migrations, config and pgTAP security tests
- `docs/PLAN.md` all product and architecture decisions

Status: schema, companion app and TV app built; deploy wiring and real-TV testing next.
