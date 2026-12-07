# web

Companion app (Next.js 15, English, mobile-first). See docs/PLAN.md.

Built so far: Google sign-in (account picker), session middleware, read-only Library with Videos/Channels/Playlists tabs.
Next: YouTube search and approve, Unavailable list, pairing, settings with invites.

## Run
```
cd web
cp .env.example .env.local   # fill the two NEXT_PUBLIC_SUPABASE_* values
npm install
npm run dev
```
Supabase: enable the Google provider and add `<origin>/auth/callback` to the redirect URLs.
