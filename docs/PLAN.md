# kidtube-tv plan

## Product
- Parent approves videos, channels, playlists (existing YouTube playlists). Channel/playlist uploads appear on the TV automatically.
- TV home: a Recently added row (new uploads and recent approvals, newest first; a newly approved channel's latest ~10 videos count), then rows by source in fixed order, newest approval first. Videos approved individually sit in their own row.
- TV: Hebrew RTL, bright and playful, D-pad only, one TV. Playback controls: play/pause and Back. Back goes up a level; on home it exits the app. No search, no browsing.
- When a video ends: a choose-next screen with More from this row and Home (no autoplay, no watch-again).
- Unplayable videos are hidden; the companion app has an Unavailable list. Fallback playback (JS extractor on Vercel) is a swappable module tested last on the real TV; it may fail because stream URLs are IP-locked.

## Companion app (English, mobile-first PWA)
- Google sign-in with account picker. Invite-only: owner plus a second parent invited by email in-app.
- Library tabs per type; Add via YouTube search (biased to Hebrew, region IL) or pasted link; approve straight from results; Unavailable list; Pairing; Settings.

## Architecture
- Next.js on Vercel (`web/`), Supabase project dedicated to this app, YouTube Data API key server-side only.
- Households: owner, parent, tv roles. The TV is a dedicated read-only Supabase user created at pairing; it reads Supabase directly under RLS. Only the owner and one partner can sign in (invite-only sign-up, owner-only invites, at most one partner), enforced in the database.
- Pairing: short code plus QR, 10 minute expiry, rate limited; unpair deletes the TV user.
- Cron (Vercel) refreshes channels/playlists and re-checks playability; also on TV launch.

## Deploy and testing
- TV .ipk ships through the shared webOS Homebrew repo hosted by `nadavcoh/webos-local-slideshow` (deploy-repo.yml builds both apps). kidtube-tv pushes to `tv/**` send a dispatch event with a fine-grained token.
- CI runs pgTAP row-level-security tests (`supabase start` then `supabase test db`). TV app gets a desktop browser harness (fake data, arrow keys).
- Rollout: RLS tests, companion on phone, TV in desktop harness, real TV, automation, fallback spike, then a trial with the kid.

## Where the build differs from, or settles, the plan
- **4K:** the TV app is declared 3840x2160 and draws on a 1920x1080 canvas scaled 2x.
- **TV config:** `tv/config.js` is committed with public values only (the Supabase anon key is public by design). No build-time secret injection is needed for this app.
- **Playback controls:** play/pause, 10 second seek (right/left) and Back; no next-video button (decided later). The end screen offers more from the row and Home.
- **Search:** strict safe-search, Hebrew/Israel bias, embeddable videos only.
- **Refresh:** a daily Vercel cron (Hobby plan limit), plus a refresh when the TV launches (15 minute throttle) and a re-check button for parents.
- **Pairing:** the server creates the TV's own Supabase user and hands its session over exactly once; unpairing deletes that user, which cuts the TV off immediately.
- **Testing:** pgTAP tests in CI; a demo mode and a mocked real-mode flow test for the TV (`tests/`). Not yet tested end to end with real Google sign-in, a real YouTube key or a real TV.
- **Shared Homebrew repo:** built and published by `nadavcoh/webos-local-slideshow` because each deploy replaces the whole site; `deploy-repo.yml` there builds both apps.
- **Still open:** the fallback for videos that refuse to embed (spike on the real TV), and the kid trial.
