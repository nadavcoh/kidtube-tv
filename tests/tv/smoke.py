"""Desktop smoke test for the TV app (demo mode): focus movement, playback, end screen, pairing.
Run from the repo root: python3 tests/tv/smoke.py   (needs: pip install playwright && playwright install chromium)"""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tv")
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8765", "-d", root], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        base = "http://localhost:8765/index.html"
        focused = lambda: pg.evaluate("document.querySelector('.tile.focus .tt').textContent")

        pg.goto(base + "?demo=1")
        pg.wait_for_selector(".tile.focus")
        first = focused()
        pg.keyboard.press("ArrowLeft")          # right-to-left: LEFT is the next tile
        second = focused()
        assert second != first, "ArrowLeft should move to the next tile"
        pg.keyboard.press("ArrowRight")
        assert focused() == first, "ArrowRight should go back"
        pg.keyboard.press("ArrowDown")
        assert focused() != first, "ArrowDown should change row"
        pg.keyboard.press("ArrowUp")
        assert focused() == first, "ArrowUp should return to the remembered tile"
        pg.screenshot(path="/tmp/tv-home.png")

        pg.keyboard.press("Enter")
        pg.wait_for_selector(".player")
        pg.keyboard.press("Enter")              # pause
        pg.keyboard.press("Enter")              # resume
        pg.wait_for_selector(".end", timeout=15000)
        assert pg.evaluate("document.querySelectorAll('.end .tile').length") >= 1, "end screen should offer more from the row"
        pg.screenshot(path="/tmp/tv-end.png")
        pg.keyboard.press("Escape")             # Back from the end screen goes home
        pg.wait_for_selector(".rows")

        pg.goto(base + "?demo=pair")
        pg.wait_for_selector(".qr svg")
        assert pg.evaluate("document.querySelector('.code').textContent") == "KQ7M2X"
        pg.screenshot(path="/tmp/tv-pair.png")

        b.close()
    assert not errors, errors
    print("smoke ok")
finally:
    srv.terminate()
