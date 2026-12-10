# Setup checklist

Everything that cannot be done from code. Tick them in order. Project facts: Supabase project ref `kehshwvkdnfuoyocoduq` (eu-central-1), Vercel project `kidtube-tv` (root directory `web`), production URL `https://kidtube-tv.vercel.app`.

## Already done
- Supabase project created; GitHub integration connected; all migrations applied.
- Bootstrap owner row set in `app_settings`.
- Vercel project created and linked to the repo; Vercel Auth disabled; Supabase integration injects the Supabase env vars.
- Homebrew workflow in `nadavcoh/webos-local-slideshow` also builds this app.

## 1. Google sign-in (needed before anyone can log in)
1. Google Cloud Console: create or pick a project.
2. OAuth consent screen: set it up, add the owner's account, and **publish to production** (in testing mode only listed test users can sign in and refresh tokens expire after 7 days; basic scopes need no review).
3. Credentials, Create credentials, OAuth client ID, type **Web application**, authorized redirect URI:
   `https://kehshwvkdnfuoyocoduq.supabase.co/auth/v1/callback`
4. Supabase dashboard, Authentication, Providers, Google: paste the client ID and secret, enable it.
5. Supabase dashboard, Authentication, URL Configuration: Site URL `https://kidtube-tv.vercel.app`; allowed redirect `https://kidtube-tv.vercel.app/**` (add `http://localhost:3000/**` for local work).

## 2. YouTube API key
1. Same Google Cloud project: APIs & Services, Library, enable **YouTube Data API v3**.
2. Credentials, Create credentials, API key. Restrict it to YouTube Data API v3 (no application restriction, Vercel's IPs change).
3. Vercel, project `kidtube-tv`, Settings, Environment Variables: add `YOUTUBE_API_KEY` (Sensitive, Production and Preview).

## 3. Cron secret
`openssl rand -hex 32` (PowerShell 7: `[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))`). Add it in Vercel as the Sensitive variable `CRON_SECRET`. Vercel Cron sends it as a Bearer token to `/api/cron/refresh`; without it the route refuses to run.

Then **redeploy** (environment variable changes only apply to new deployments).

## 4. Homebrew dispatch token
So that pushes to `tv/**` rebuild the shared Homebrew repo: create a fine-grained GitHub token limited to `nadavcoh/webos-local-slideshow` with Contents read and write, and add it to this repo as the Actions secret `SLIDESHOW_DISPATCH_TOKEN`. Without it `deploy-notify.yml` only logs a warning; you can still run the workflow in the slideshow repo by hand.

## 5. First sign-in
Open `https://kidtube-tv.vercel.app` and sign in with the owner's Google account (the one in `app_settings`). The first sign-in creates the household with you as owner. Then Settings: enter your partner's Google email (only one partner is allowed; only the owner can invite).

## 6. Put the app on the TV
1. Check the runs: Actions in this repo (database tests) and in `webos-local-slideshow` (`deploy-repo.yml`, which should list both apps in `apps.json`).
2. On the TV, open the Homebrew Channel, refresh the repository, install KidTube.
3. Launch it: it shows a code and QR. In the companion app, open the TV tab and enter the code (or scan the QR). Pairing a new TV replaces the old one; Unpair cuts it off immediately.

## 7. Later
- Test on the real TV: focus, playback, blocked videos, end screen, Back and exit.
- Fallback playback for videos that refuse to embed (planned spike, see `docs/PLAN.md`).
