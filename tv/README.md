# tv

webOS TV app: Hebrew right-to-left, bright and playful, D-pad only, built for 4K (3840x2160).
The UI is drawn on a 1920x1080 canvas and scaled to the real screen (2x on a 4K TV), so text stays sharp.

## What it does
- First launch: shows a pairing code and QR; the parent enters it in the companion app (TV tab).
- Home: a Recently added row, a row of individually picked videos, then one row per approved channel/playlist.
- Left/Right move within a row (mirrored for right-to-left), Up/Down change row, OK plays.
- Playback (YouTube embed, no YouTube controls): OK or the play/pause keys toggle, Right/Left seek 10 s.
- When a video ends: tiles for more from the same row, and Home. Back goes up a level; Back on home exits.
- On launch it asks the server to look for new uploads and reloads quietly if anything changed.

## Config
`config.js` holds public values only (Supabase URL and anon key, companion app URL). Never put secrets there.

## Test on the desktop
```
python3 -m http.server 8000 -d tv
# open http://localhost:8000/index.html?demo=1      fake library, arrow keys, Enter, Esc
# open http://localhost:8000/index.html?demo=pair   pairing screen
pip install playwright && playwright install chromium
python3 tests/tv/smoke.py                           headless smoke test (demo mode)
python3 tests/tv/flow.py                            real-mode flow with mocked network and a fake YouTube player:
                                                    pairing, library, playback, end screen, error, session reuse, unpair
```

## Not done yet
- Packaging into the Homebrew repo (deploy workflow dispatch).
- Fallback playback for videos that refuse to embed (spike, tested last on the real TV).
- Not yet run on a real TV.
