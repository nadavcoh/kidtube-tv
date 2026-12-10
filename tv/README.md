# tv

The webOS TV app: Hebrew, right-to-left, bright and playful, D-pad only, built for 4K (declared 3840x2160 in `appinfo.json`). Plain HTML/CSS/JS with no build step.

## Files
| File | What |
|---|---|
| `index.html`, `style.css`, `app.js` | The app. `app.js` is one IIFE: session, library loading, pairing, home grid, player, end screen, keys. |
| `config.js` | Public values only: Supabase URL, anon key, companion app URL. Never put a secret here (the repo is public). |
| `demo.js` | Fake library for desktop testing. |
| `appinfo.json` | webOS app manifest (id `com.nadavcoh.kidtubetv`, `disableBackHistoryAPI` so the app handles Back). |
| `icon.png`, `largeIcon.png` | App icons. |
| `vendor/qrcode.js`, `fonts/` | QR generator (qrcode-generator 1.4.4) and the Rubik font (Hebrew and Latin, weights 500 and 800), bundled so nothing loads from a font server. |

## Behaviour
- **First launch:** shows a pairing code and a QR; the parent enters it in the companion app (TV tab). The TV then holds its own read-only Supabase session in `localStorage`. If that session is revoked (unpair), the app clears it and shows the code again.
- **Home:** a "Recently added" row, a row of individually picked videos, then one row per approved channel or playlist. It only reads items marked playable.
- **Launch refresh:** asks the server to look for new uploads and reloads quietly if anything changed.
- **Playback:** the YouTube embed with YouTube's own controls off (`controls=0`, `rel=0`, `disablekb=1`). A video that fails shows a short Hebrew message and returns to the grid.
- **End of video:** tiles for the next videos from the same row, plus Home. No autoplay.

## Keys
| Key | Home | Playing | End screen |
|---|---|---|---|
| Left / Right | next / previous tile (mirrored for right-to-left) | seek -10 s / +10 s | next / previous tile |
| Up / Down | change row (remembers the column per row) | - | - |
| OK | play | play / pause | open |
| Play, Pause, FF, Rewind | - | play, pause, +10 s, -10 s | - |
| Back (461, or Backspace/Escape on desktop) | exit the app | to home | to home |

## 4K
The UI is drawn on a fixed 1920x1080 canvas and scaled to the real screen (`fit()` in `app.js`; 2x on a 4K TV), so text stays sharp. Thumbnails load as `sddefault` from `i.ytimg.com`, with the stored thumbnail as fallback.

## Try it on the desktop
```bash
python3 -m http.server 8000 -d tv
# http://localhost:8000/index.html?demo=1      fake library; arrows, Enter, Esc
# http://localhost:8000/index.html?demo=pair   pairing screen
```
Automated tests: `../tests/README.md`.

## Shipping to the TV
There is no build step. `ares-package tv` produces the `.ipk`. In practice the shared Homebrew repo does it: `nadavcoh/webos-local-slideshow` (`deploy-repo.yml`) checks this repo out, packages `tv/` and adds it to `apps.json`. A push to `tv/**` here triggers it through `.github/workflows/deploy-notify.yml` (needs the `SLIDESHOW_DISPATCH_TOKEN` secret). Install or update from the Homebrew Channel. Details: `../docs/SETUP.md`.

## Not done yet
- Never run on a real TV.
- Fallback playback for videos that refuse to embed (a JS extractor on Vercel is the chosen approach; stream URLs are tied to the requesting IP, so it must be tested on the TV and may not work).
