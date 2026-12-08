# web

Companion app (Next.js 15, English, mobile-first). See docs/PLAN.md.

Built so far: Google sign-in (account picker), session middleware, Library tabs (Videos/Channels/Playlists), Add page (YouTube search biased to Hebrew/IL with strict safe-search, or paste a link) and the approve route.
Also built: Pair page and pairing API (`/api/pair/start|confirm|poll|unpair`), Settings with email invites.
Also built: refresh (daily cron, TV launch, re-check button) and the Hidden (unavailable) page.
Next: nothing queued here; the TV app is the next big piece.

Server env vars (see `.env.example`): `SUPABASE_SERVICE_ROLE_KEY`, `YOUTUBE_API_KEY`.

## Run
```
cd web
cp .env.example .env.local   # fill the two NEXT_PUBLIC_SUPABASE_* values
npm install
npm run dev
```
Supabase: enable the Google provider and add `<origin>/auth/callback` to the redirect URLs.
