"""Real-mode flow test for the TV app with mocked network and a fake YouTube player:
pairing -> library -> playback -> end screen -> error screen -> session reuse.
Run from the repo root: python3 tests/tv/flow.py   (needs: pip install playwright && playwright install chromium)"""
import base64, json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tv")
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8766", "-d", root], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)

def b64(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
JWT = f"{b64({'alg':'HS256'})}.{b64({'exp': int(time.time()) + 3600})}.sig"
ITEMS = [
    {"id": "i-chan", "type": "channel", "title": "ערוץ החיות", "approved_at": "2026-12-08T10:00:00Z"},
    {"id": "i-vid", "type": "video", "title": "סרטון בודד", "approved_at": "2026-12-07T10:00:00Z"},
]
def v(i, item, title, recent=True, pub="2026-12-01T00:00:00Z"):
    return {"id": f"v{i}", "item_id": item, "youtube_video_id": f"yt{i}", "title": title, "thumbnail_url": "", "published_at": pub, "added_at": f"2026-12-08T10:0{i}:00Z", "show_in_recent": recent}
VIDEOS = [v(1, "i-chan", "אריה"), v(2, "i-chan", "פיל", pub="2026-11-30T00:00:00Z"), v(3, "i-chan", "זברה", False, "2026-11-29T00:00:00Z"), v(4, "i-vid", "סרט שנבחר")]

FAKE_YT = """
window.YT = { PlayerState: { ENDED: 0 }, Player: function (id, opts) {
  window.__yt = { opts: opts, state: 1, seeked: null, destroyed: false };
  var self = window.__yt;
  var api = { playVideo: function () { self.state = 1; }, pauseVideo: function () { self.state = 2; },
    getPlayerState: function () { return self.state; }, getCurrentTime: function () { return 5; },
    getDuration: function () { return 100; }, seekTo: function (t) { self.seeked = t; }, destroy: function () { self.destroyed = true; } };
  setTimeout(function () { opts.events.onReady({ target: api }); }, 30);
  return api;
} };
if (window.onYouTubeIframeAPIReady) window.onYouTubeIframeAPIReady();
"""

calls = {"token": 0, "poll": 0, "refresh": 0, "items": 0}
state = {"fail_refresh": False}
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}

def handle(route, request):
    url = request.url
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS)
    def ok(body, status=200):
        route.fulfill(status=status, content_type="application/json", body=json.dumps(body), headers=CORS)
    if "/api/pair/start" in url: return ok({"code": "ABC234", "pollSecret": "sekret", "expiresIn": 600})
    if "/api/pair/poll" in url:
        calls["poll"] += 1
        return ok({"status": "pending"}) if calls["poll"] < 2 else ok({"status": "paired", "session": {"access_token": JWT, "refresh_token": "r1"}})
    if "/auth/v1/token" in url:
        calls["token"] += 1
        if state["fail_refresh"]: return ok({"error": "invalid_grant"}, 400)
        return ok({"access_token": JWT, "refresh_token": "r2"})
    if "/rest/v1/items" in url:
        calls["items"] += 1
        assert "Bearer " + JWT in request.headers.get("authorization", ""), "REST call must carry the TV's token"
        return ok(ITEMS)
    if "/rest/v1/videos" in url: return ok(VIDEOS)
    if "/api/refresh" in url:
        calls["refresh"] += 1
        return ok({"skipped": True})
    if "youtube.com/iframe_api" in url:
        return route.fulfill(status=200, content_type="application/javascript", body=FAKE_YT)
    return route.fulfill(status=404, body="")

try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.route("**/*", lambda route, request: handle(route, request) if not request.url.startswith("http://localhost") else route.continue_())
        url = "http://localhost:8766/index.html"

        # 1. First launch: pairing screen, then paired after the second poll (~3s each)
        pg.goto(url)
        pg.wait_for_selector(".code")
        assert pg.inner_text(".code") == "ABC234"
        pg.wait_for_selector(".rows", timeout=15000)
        assert pg.evaluate("!!localStorage.getItem('kidtube.session')"), "session must be stored"

        # 2. Library: Recently added, picked videos, then one row per channel
        titles = pg.evaluate("[...document.querySelectorAll('.row h2')].map(h => h.textContent)")
        assert titles == ["נוספו לאחרונה", "נבחרו במיוחד בשבילך", "ערוץ החיות"], titles
        counts = pg.evaluate("[...document.querySelectorAll('.track')].map(t => t.children.length)")
        assert counts == [3, 1, 3], counts   # recent: v1,v2,v4 (v3 not recent); channel row: all 3 by date
        assert pg.evaluate("document.querySelector('.tile.focus .tt').textContent") == "אריה"

        # 3. Play the first tile with the (fake) YouTube player
        pg.keyboard.press("Enter")
        pg.wait_for_selector(".player")
        pg.wait_for_function("window.__yt && window.__yt.opts")
        opts = pg.evaluate("window.__yt.opts.playerVars")
        assert pg.evaluate("window.__yt.opts.videoId") in ("yt4", "yt1", "yt2"), "videoId passed to the player"
        assert opts["controls"] == 0 and opts["rel"] == 0 and opts["disablekb"] == 1, opts
        pg.wait_for_timeout(200)          # let the fake player fire onReady
        pg.keyboard.press("ArrowRight")   # seek +10 (from the fake current time of 5)
        assert pg.evaluate("window.__yt.seeked") == 15
        pg.keyboard.press("Enter")        # pause
        assert pg.evaluate("window.__yt.state") == 2

        # 4. Video ends: tiles for more from the row, plus Home
        pg.evaluate("window.__yt.opts.events.onStateChange({ data: 0 })")
        pg.wait_for_selector(".end")
        assert pg.evaluate("document.querySelectorAll('.end .home-tile').length") == 1
        assert pg.evaluate("document.querySelectorAll('.end .tile').length") >= 1
        pg.keyboard.press("ArrowLeft"); pg.keyboard.press("ArrowRight")
        pg.keyboard.press("Escape")       # Back from the end screen -> home
        pg.wait_for_selector(".rows")

        # 5. Playback error: friendly message, then back to the grid by itself
        pg.keyboard.press("Enter")
        pg.wait_for_function("window.__yt && window.__yt.opts")
        pg.evaluate("window.__yt.opts.events.onError({ data: 150 })")
        pg.wait_for_selector(".big")
        assert "לא מתנגן" in pg.inner_text(".big")
        pg.wait_for_selector(".rows", timeout=8000)

        # 6. Reload: the stored session is reused (no pairing, valid token not refreshed)
        pg.reload()
        pg.wait_for_selector(".rows", timeout=10000)
        assert calls["token"] == 0, calls
        assert calls["refresh"] >= 1, "TV should ask the server to refresh on launch"
        # 7. Parent unpairs: the TV user is deleted, so refreshing its expired token fails
        #    and the app must fall back to the pairing screen on its own.
        state["fail_refresh"] = True
        expired = f"{b64({'alg':'HS256'})}.{b64({'exp': int(time.time()) - 100})}.sig"
        pg.evaluate("t => localStorage.setItem('kidtube.session', JSON.stringify({access_token: t, refresh_token: 'dead'}))", expired)
        pg.reload()
        pg.wait_for_selector(".code", timeout=10000)
        assert pg.evaluate("localStorage.getItem('kidtube.session')") is None, "dead session must be cleared"
        b.close()
    assert not errors, errors
    print("flow ok", calls)
finally:
    srv.terminate()
