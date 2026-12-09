(function () {
  "use strict";
  var C = window.APP_CONFIG;
  var DEMO = new URLSearchParams(location.search).get("demo"); // "1" library, "pair" pairing screen
  var app = document.getElementById("app");

  var T = {
    recent: "נוספו לאחרונה", picked: "נבחרו במיוחד בשבילך", more: "עוד מהשורה הזו", home: "הביתה",
    pairTitle: "בואו נחבר את הטלוויזיה",
    pairStep: "בטלפון פותחים את האפליקציה, נכנסים ללשונית TV ומקלידים את הקוד, או סורקים את הקוד",
    empty: "עוד אין כאן סרטונים. ההורים יוסיפו בקרוב!",
    offline: "אין חיבור כרגע. מנסים שוב עוד רגע...", cantPlay: "הסרטון הזה לא מתנגן כרגע", loading: "רגע, טוענים..."
  };

  function $e(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // The UI is drawn on a 1920x1080 canvas and scaled to the real screen (4K = 2x).
  function fit() {
    var s = Math.min(innerWidth / 1920, innerHeight / 1080);
    app.style.transform = "scale(" + s + ")";
  }
  addEventListener("resize", fit);
  fit();

  // ---- session (the TV's own Supabase user, handed over once at pairing) ----
  var SKEY = "kidtube.session";
  var sess = {
    get: function () { try { return JSON.parse(localStorage.getItem(SKEY)); } catch (e) { return null; } },
    set: function (s) { localStorage.setItem(SKEY, JSON.stringify(s)); },
    clear: function () { localStorage.removeItem(SKEY); }
  };
  function jwtExp(t) {
    try { return JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp * 1000; } catch (e) { return 0; }
  }
  async function accessToken() {
    var s = sess.get();
    if (!s) throw new Error("no session");
    if (jwtExp(s.access_token) - Date.now() > 60000) return s.access_token;
    var r = await fetch(C.SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: { apikey: C.SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    });
    if (!r.ok) { if (r.status === 400 || r.status === 401) sess.clear(); throw new Error("auth " + r.status); }
    var d = await r.json();
    sess.set({ access_token: d.access_token, refresh_token: d.refresh_token });
    return d.access_token;
  }
  async function rest(path) {
    var t = await accessToken();
    var r = await fetch(C.SUPABASE_URL + "/rest/v1/" + path, { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: "Bearer " + t } });
    if (!r.ok) throw new Error("rest " + r.status);
    return r.json();
  }

  // ---- library: Recently added, then individually picked videos, then one row per channel/playlist ----
  async function loadLibrary() {
    var res = await Promise.all([
      rest("items?select=id,type,title,approved_at&playable=eq.true&order=approved_at.desc"),
      rest("videos?select=id,item_id,youtube_video_id,title,thumbnail_url,published_at,added_at,show_in_recent&playable=eq.true&order=added_at.desc&limit=1000")
    ]);
    var items = res[0], videos = res[1];
    var known = {};
    items.forEach(function (i) { known[i.id] = i; });
    var out = [];
    var recent = videos.filter(function (v) { return v.show_in_recent && known[v.item_id]; }).slice(0, 20);
    if (recent.length) out.push({ title: T.recent, videos: recent });
    var singles = [];
    items.filter(function (i) { return i.type === "video"; }).forEach(function (i) {
      var v = videos.find(function (x) { return x.item_id === i.id; });
      if (v) singles.push(v);
    });
    if (singles.length) out.push({ title: T.picked, videos: singles });
    items.filter(function (i) { return i.type !== "video"; }).forEach(function (i) {
      var vs = videos.filter(function (v) { return v.item_id === i.id; })
        .sort(function (a, b) { return (b.published_at || "").localeCompare(a.published_at || ""); }).slice(0, 30);
      if (vs.length) out.push({ title: i.title, videos: vs });
    });
    return out;
  }

  // ---- state ----
  var state = "boot", rows = [], tiles = [], pos = { r: 0, c: 0 }, memory = [];
  var ctx = null, player = null, tickT = null, ovT = null, errT = null, endItems = [], endTiles = [], endPos = 0, pairRun = 0;

  function screen(cls) {
    app.innerHTML = "";
    var s = $e("div", "screen " + cls);
    app.appendChild(s);
    return s;
  }
  function message(text) { var s = screen("center"); s.appendChild($e("div", "big", text)); }

  async function boot() {
    state = "boot";
    message(T.loading);
    if (DEMO === "pair") return pair();
    if (DEMO) { rows = window.DEMO_ROWS(); return renderHome(); }
    if (!sess.get()) return pair();
    try { await accessToken(); } catch (e) { return sess.get() ? retryLater() : pair(); }
    loadHome(true);
    backgroundRefresh();
  }
  function retryLater() { state = "boot"; message(T.offline); setTimeout(boot, 10000); }

  async function loadHome(first) {
    var next;
    try { next = await loadLibrary(); } catch (e) {
      if (!sess.get()) return pair();
      return first ? retryLater() : undefined;
    }
    var sig = JSON.stringify(next.map(function (r) { return [r.title, r.videos.map(function (v) { return v.id; })]; }));
    if (!first && sig === loadHome.sig) return;
    loadHome.sig = sig;
    rows = next;
    if (first || state === "home") { pos = { r: 0, c: 0 }; memory = []; renderHome(); }
  }
  // Ask the server to look for new uploads; reload quietly if anything changed.
  async function backgroundRefresh() {
    try {
      var t = await accessToken();
      var r = await fetch(C.WEBAPP_URL + "/api/refresh", { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: "{}" });
      var d = await r.json();
      if (d.ok && state === "home") loadHome(false);
    } catch (e) { /* offline: keep what is on screen */ }
  }

  // ---- pairing ----
  async function pair() {
    state = "pair";
    var run = ++pairRun;
    message(T.loading);
    var start;
    if (DEMO === "pair") start = { code: "KQ7M2X", pollSecret: "demo" };
    else {
      try {
        var r = await fetch(C.WEBAPP_URL + "/api/pair/start", { method: "POST" });
        if (!r.ok) throw new Error("start " + r.status);
        start = await r.json();
      } catch (e) { message(T.offline); await sleep(8000); if (run === pairRun) pair(); return; }
    }
    var s = screen("center");
    s.appendChild($e("div", "big", T.pairTitle));
    s.appendChild($e("div", "mid", T.pairStep));
    var row = $e("div", "pairrow");
    var code = $e("div", "code", start.code);
    code.dir = "ltr";
    row.appendChild(code);
    var qrBox = $e("div", "qr");
    try {
      var qr = qrcode(0, "M");
      qr.addData(C.WEBAPP_URL + "/pair?code=" + start.code);
      qr.make();
      qrBox.innerHTML = qr.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
    } catch (e) { /* the code alone is enough */ }
    row.appendChild(qrBox);
    s.appendChild(row);
    if (DEMO) return;
    while (state === "pair" && run === pairRun) {
      await sleep(3000);
      try {
        var p = await fetch(C.WEBAPP_URL + "/api/pair/poll", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: start.code, pollSecret: start.pollSecret }) });
        if (p.status === 410 || p.status === 404) { if (run === pairRun) pair(); return; }
        var d = await p.json();
        if (d.status === "paired") { sess.set(d.session); if (run === pairRun) boot(); return; }
      } catch (e) { /* keep polling */ }
    }
  }

  // ---- home grid ----
  function thumbUrl(v) { return DEMO ? v.thumbnail_url : "https://i.ytimg.com/vi/" + v.youtube_video_id + "/sddefault.jpg"; }
  function makeTile(v) {
    var d = $e("div", "tile");
    var img = $e("img");
    img.alt = "";
    img.onerror = function () { if (v.thumbnail_url && img.src !== v.thumbnail_url) img.src = v.thumbnail_url; };
    img.src = thumbUrl(v);
    d.appendChild(img);
    var t = $e("div", "tt", v.title);
    t.dir = "auto";
    d.appendChild(t);
    return d;
  }
  function renderHome() {
    state = "home";
    var s = screen("rows");
    tiles = [];
    if (!rows.length) { s.className = "screen center"; s.appendChild($e("div", "big", T.empty)); return; }
    rows.forEach(function (row) {
      var sec = $e("section", "row");
      sec.appendChild($e("h2", "", row.title));
      var track = $e("div", "track");
      var line = [];
      row.videos.forEach(function (v) { var t = makeTile(v); track.appendChild(t); line.push(t); });
      tiles.push(line);
      sec.appendChild(track);
      s.appendChild(sec);
    });
    pos.r = Math.min(pos.r, rows.length - 1);
    setFocus(pos.r, Math.min(pos.c, rows[pos.r].videos.length - 1), false);
  }
  function setFocus(r, c, smooth) {
    var old = app.querySelector(".tile.focus");
    if (old) old.classList.remove("focus");
    var t = tiles[r][c];
    t.classList.add("focus");
    t.scrollIntoView({ block: "center", inline: "center", behavior: smooth === false ? "auto" : "smooth" });
    pos = { r: r, c: c };
    memory[r] = c;
  }
  // Right-to-left: the LEFT arrow goes to the next tile, RIGHT to the previous one.
  function moveHome(dir) {
    var r = pos.r, c = pos.c;
    if (dir === "left") c = Math.min(c + 1, rows[r].videos.length - 1);
    else if (dir === "right") c = Math.max(c - 1, 0);
    else if (dir === "up" && r > 0) { r--; c = Math.min(memory[r] || 0, rows[r].videos.length - 1); }
    else if (dir === "down" && r < rows.length - 1) { r++; c = Math.min(memory[r] || 0, rows[r].videos.length - 1); }
    setFocus(r, c);
  }

  // ---- playback ----
  function loadYT() {
    return new Promise(function (res, rej) {
      if (window.YT && window.YT.Player) return res();
      var done = false;
      window.onYouTubeIframeAPIReady = function () { done = true; res(); };
      var sc = document.createElement("script");
      sc.src = "https://www.youtube.com/iframe_api";
      sc.onerror = function () { rej(new Error("yt api")); };
      document.head.appendChild(sc);
      setTimeout(function () { if (!done) rej(new Error("yt timeout")); }, 12000);
    });
  }
  function ytPlayer(box, videoId, onEnd, onFail) {
    var p = null, ready = false;
    loadYT().then(function () {
      var holder = $e("div"); holder.id = "yt"; box.appendChild(holder);
      p = new YT.Player("yt", {
        width: "1920", height: "1080", videoId: videoId, host: "https://www.youtube-nocookie.com",
        playerVars: { autoplay: 1, controls: 0, disablekb: 1, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3, fs: 0, hl: "he" },
        events: {
          onReady: function (e) { ready = true; e.target.playVideo(); window.focus(); },
          onStateChange: function (e) { if (e.data === 0) onEnd(); },
          onError: function () { onFail(); }
        }
      });
    }).catch(onFail);
    return {
      toggle: function () { if (ready) { p.getPlayerState() === 1 ? p.pauseVideo() : p.playVideo(); } },
      seek: function (d) { if (ready) p.seekTo(Math.max(0, p.getCurrentTime() + d), true); },
      playing: function () { return ready && p.getPlayerState() === 1; },
      time: function () { return ready ? p.getCurrentTime() : 0; },
      dur: function () { return ready ? p.getDuration() : 0; },
      destroy: function () { try { if (p && p.destroy) p.destroy(); } catch (e) { /* ignore */ } }
    };
  }
  function demoPlayer(box, v, onEnd) {
    var d = $e("div", "demo", v.title);
    box.appendChild(d);
    var t = 0, run = true;
    var iv = setInterval(function () { if (run) { t += 0.5; if (t >= 4) { clearInterval(iv); onEnd(); } } }, 500);
    return {
      toggle: function () { run = !run; }, seek: function (x) { t = Math.max(0, t + x / 10); },
      playing: function () { return run; }, time: function () { return t; }, dur: function () { return 4; },
      destroy: function () { clearInterval(iv); }
    };
  }
  function stopPlayer() { if (player) player.destroy(); player = null; clearInterval(tickT); clearTimeout(ovT); }

  function play(r, c) {
    var v = rows[r].videos[c];
    ctx = { r: r, c: c };
    state = "player";
    clearTimeout(errT);
    var s = screen("player");
    var box = $e("div", "pbox");
    s.appendChild(box);
    var ov = $e("div", "ov"), bar = $e("div", "bar"), fill = $e("i");
    bar.appendChild(fill); s.appendChild(ov); s.appendChild(bar);
    player = DEMO ? demoPlayer(box, v, endScreen) : ytPlayer(box, v.youtube_video_id, endScreen, fail);
    play.show = function (icon) {
      ov.textContent = icon; ov.classList.add("show"); bar.classList.add("show");
      clearTimeout(ovT);
      ovT = setTimeout(function () { ov.classList.remove("show"); bar.classList.remove("show"); }, 1800);
    };
    tickT = setInterval(function () {
      if (!player) return;
      var d = player.dur();
      fill.style.width = (d ? Math.min(100, (player.time() / d) * 100) : 0) + "%";
    }, 400);
  }
  function onPlayerKey(k, dir) {
    if (!player) return false;
    if (k === 13 || k === 415 || k === 19) { player.toggle(); play.show(player.playing() ? "▶" : "⏸"); return true; }
    if (dir === "right" || k === 417) { player.seek(10); play.show("⏩"); return true; }
    if (dir === "left" || k === 412) { player.seek(-10); play.show("⏪"); return true; }
    return false;
  }
  function fail() {
    stopPlayer();
    state = "error";
    message(T.cantPlay);
    errT = setTimeout(goHome, 3500);
  }
  function goHome() { stopPlayer(); clearTimeout(errT); renderHome(); }

  // ---- end of video: more from this row, or home ----
  function endScreen() {
    stopPlayer();
    state = "end";
    var r = ctx.r, c = ctx.c;
    var s = screen("center end");
    var next = rows[r].videos.slice(c + 1, c + 4).map(function (v, i) { return { v: v, c: c + 1 + i }; });
    if (next.length) s.appendChild($e("div", "heading", T.more));
    var line = $e("div", "endrow");
    endItems = next.concat([{ home: true }]);
    endTiles = endItems.map(function (it) {
      var t = it.home ? $e("div", "home-tile", T.home) : makeTile(it.v);
      line.appendChild(t);
      return t;
    });
    s.appendChild(line);
    endPos = 0;
    endFocus();
  }
  function endFocus() {
    endTiles.forEach(function (t, i) { t.classList.toggle("focus", i === endPos); });
  }

  // ---- keys ----
  function exitApp() { try { window.close(); } catch (e) { /* ignore */ } }
  function onBack() {
    if (state === "player" || state === "end" || state === "error") goHome();
    else exitApp();
  }
  addEventListener("keydown", function (e) {
    var k = e.keyCode, handled = true;
    var dir = k === 37 ? "left" : k === 39 ? "right" : k === 38 ? "up" : k === 40 ? "down" : null;
    if (k === 461 || k === 8 || k === 27) onBack();
    else if (state === "home" && rows.length) {
      if (dir) moveHome(dir);
      else if (k === 13) play(pos.r, pos.c);
      else handled = false;
    } else if (state === "player") handled = onPlayerKey(k, dir);
    else if (state === "end") {
      if (dir === "left") { endPos = Math.min(endPos + 1, endItems.length - 1); endFocus(); }
      else if (dir === "right") { endPos = Math.max(endPos - 1, 0); endFocus(); }
      else if (k === 13) { var it = endItems[endPos]; if (it.home) goHome(); else { pos = { r: ctx.r, c: it.c }; play(ctx.r, it.c); } }
      else handled = false;
    } else handled = false;
    if (handled) e.preventDefault();
  });

  boot();
})();
