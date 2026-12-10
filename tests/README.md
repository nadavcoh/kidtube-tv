# tests

Headless browser tests for the TV app (`tv/`). The database tests live in `supabase/tests/`.

```bash
pip install playwright && playwright install chromium
python3 tests/tv/smoke.py    # demo mode: focus movement (right-to-left), playback, end screen, pairing screen + QR
python3 tests/tv/flow.py     # real mode with mocked network and a fake YouTube player
```

`flow.py` covers: pairing (code, polling, session stored), library rows and order, the player settings (no YouTube controls, no related videos), seek and pause, the end screen, the friendly error screen, session reuse on reload plus the launch-time refresh call, and the unpair case (a dead refresh token clears the session and returns to pairing).

Both start a throwaway `python3 -m http.server` on ports 8765 and 8766. They cannot test the real YouTube embed (blocked videos, end-screen suggestions) or a real TV; that needs the TV. The tests live outside `tv/` so they don't end up inside the `.ipk` (`ares-package --app-exclude` did not exclude a folder).
