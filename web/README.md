# web

The companion app: English, left-to-right, mobile-first. Next.js 15 (App Router, TypeScript) on Vercel; Supabase for auth and data. Parents use it to approve what the TV may show.

## Pages
| Route | What |
|---|---|
| `/login` | Google sign-in (always with the account picker, `prompt=select_account`). Shows the database's message if the account isn't invited. |
| `/` | Library: tabs for Videos, Channels, Playlists (newest approval first). |
| `/add` | Search YouTube (biased to Hebrew and Israel, strict safe-search, embeddable videos only) or paste a link, then approve with one tap. |
| `/unavailable` | Items YouTube won't play on the TV (hidden there), with a re-check button and Remove. |
| `/pair` | Enter the code shown on the TV (or arrive from its QR with the code pre-filled); unpair. |
| `/settings` | Invite the one partner by Google email (owner only), cancel an invite, remove the partner, sign out. |

## API routes
| Route | Caller | Auth |
|---|---|---|
| `GET /api/search` | Add page | parent session |
| `POST /api/approve` | Add page | parent session; inserts the item as the parent (RLS) and its videos with the service role. A channel or playlist counts its latest 10 videos as just added; a single video is just added. |
| `POST /api/pair/start`, `/api/pair/poll` | TV | none (no session yet); CORS open; code valid 10 min, secret hashed, max 50 pending codes |
| `POST /api/pair/confirm`, `/api/pair/unpair` | Pair page | parent session; confirm creates the TV's own read-only Supabase user and mints its session, which the TV collects exactly once; the throwaway password is never stored |
| `POST /api/refresh` | TV on launch | the TV's access token; skipped if the household was refreshed within 15 minutes |
| `POST /api/recheck` | Unavailable page | parent session |
| `GET /api/cron/refresh` | Vercel Cron (daily, `vercel.json`) | `Authorization: Bearer $CRON_SECRET` |
| `/auth/callback`, `/auth/signout` | OAuth return, sign out | - |

`middleware.ts` keeps the Supabase session fresh and redirects signed-out visitors to `/login`, except `/login`, `/auth/*`, `/api/pair/start`, `/api/pair/poll`, `/api/refresh` and `/api/cron/*`. A new route that the TV or cron must reach has to be added to that list.

## Code map
- `lib/supabase/{client,server,admin}.ts`: browser, cookie-session and service-role clients (`admin` is server only).
- `lib/youtube.ts`: YouTube Data API helpers (search, link resolution, video details with playability).
- `lib/refresh.ts`: refreshes one household (new uploads get `added_at = now`, known videos keep theirs; single videos are re-checked; only a definite 404 hides a channel).
- `lib/pairing.ts`: CORS, code generation, hashing helpers for the TV routes.
- `components/`: `Nav`, `SignInButton`, `InviteForm`, `DeleteButton`, `PairClient`, `RecheckButton`.

## Environment variables (`.env.example`)
| Variable | Source |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | injected by the Supabase integration on Vercel; public by design |
| `SUPABASE_SERVICE_ROLE_KEY` | injected by the Supabase integration; server only |
| `YOUTUBE_API_KEY` | Google Cloud, restricted to YouTube Data API v3; server only |
| `CRON_SECRET` | `openssl rand -hex 32`; server only |

## Run locally
```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev
npx tsc --noEmit             # typecheck before every commit
NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=x SUPABASE_SERVICE_ROLE_KEY=x npm run build
```
For sign-in locally, add `http://localhost:3000/**` to the Supabase redirect URLs. Full setup: `../docs/SETUP.md`.

## Notes
- Access is limited to the owner and one partner; that is enforced in the database (`../supabase/README.md`), not here.
- The YouTube key never leaves the server. Search costs 100 quota units per call; refreshes cost about 2 per channel or playlist.
