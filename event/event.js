(function () {
  var $ = function (id) { return document.getElementById(id); };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] || null; } },
                set: function (k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { mem[k] = v; } } }, mem = {};
  var q = new URLSearchParams(location.search);
  // ?tap=4FDA: this phone just touched that Lumi's head (404.html sends /tap/<id> here). Used once, so a reload doesn't tap again.
  var tap = (q.get("tap") || "").toUpperCase(); if (!/^[0-9A-F]{4}$/.test(tap)) tap = "";
  var code = (q.get("code") || store.get("lumi.event") || "").trim().toLowerCase();
  if (tap) history.replaceState(null, "", "/event/" + (code ? "?code=" + encodeURIComponent(code) : ""));
  var me = store.get("lumi.player"); if (!me) { me = Live.id(); store.set("lumi.player", me); }
  var ev, skew = 0, name, run = null, base = 0, baseAt = 0, lastOK = 0, screen = "", hello = false;
  var phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  function show(id) {
    screen = id;
    ["code", "desk", "join", "ready", "run", "back"].forEach(function (s) { $(s).hidden = s !== id; });
    document.body.className = id === "run" ? "lock" : ""; window.scrollTo(0, 0);
    document.querySelectorAll(".ev").forEach(function (e) { e.textContent = ev ? ev.name : ""; });
  }
  function now() { return Date.now() + skew; }
  function state() {
    if (ev.opens_at && now() < Date.parse(ev.opens_at)) return "soon";
    if (ev.closes_at && now() >= Date.parse(ev.closes_at)) return "closed";
    return ev.state === "closed" ? "closed" : ev.opens_at ? "open" : ev.state;
  }
  var key = function (k) { return "lumi." + k + "." + code; };
  var say = function (e) {
    return { "name taken": "Someone already has that name. Add a letter or your surname.", "event closed": "This event has finished.", "event full": "This board is full.",
             "no such event": "That code doesn't match an event. Check the spelling." }[e.message] || "Couldn't connect. Check your signal and try again."; };

  function open() {
    return Live.call("event_live", { p_code: code }).then(function (r) {
      if (!r.length) throw new Error("no such event");
      ev = r[0]; code = ev.code; skew = Date.parse(ev.server_now) - Date.now();
      store.set("lumi.event", code); name = store.get(key("name"));
      if (!phone) { $("deskurl").textContent = location.host + (code === "groundzero" ? "/groundzero" : "/event/?code=" + code);
        $("deskboard").href = "/event/board/?code=" + code; return show("desk"); }
      if (!name) { if (state() === "closed") { name = ""; return ready(); } return show("join"); }
      if (store.get(key("run"))) back(); else if (state() === "open" && tap) start(); else ready();
    });
  }
  $("code").querySelector("form").onsubmit = function (e) {
    e.preventDefault(); var err = this.querySelector(".err"), b = this.querySelector("button"); code = $("c").value.trim().toLowerCase(); err.textContent = ""; b.disabled = true;
    open().catch(function (x) { err.textContent = say(x); }).then(function () { b.disabled = false; });
  };
  $("join").querySelector("form").onsubmit = function (e) {
    e.preventDefault(); var err = this.querySelector(".err"), b = this.querySelector("button"); err.textContent = ""; b.disabled = true; $("n").blur();
    Live.call("live_join", { p_code: code, p_player: me, p_name: $("n").value }).then(function (n) { name = n; store.set(key("name"), n); if (tap && state() === "open") start(); else ready(); })
      .catch(function (x) { err.textContent = say(x); }).then(function () { b.disabled = false; });
  };
  $("rename").onclick = function () { $("n").value = name; show("join"); $("n").focus(); };

  function ready() { show("ready"); words(); board(); }
  function words(mine) {
    var s = state(), prize = document.querySelector("#ready .prize");
    prize.hidden = !ev.prize; prize.textContent = ev.prize || "";
    $("start").hidden = s !== "open"; $("tap").hidden = s === "closed";
    $("tapsub").textContent = s === "soon" ? "That locks you in, once it starts." : /Android/i.test(navigator.userAgent) ? "Lumi buzzes and you're locked in." : "Lumi buzzes, then press the banner at the top of your screen."; $("how").hidden = s === "closed"; $("rename").hidden = s === "closed" || !name;
    if (s === "closed") {
      $("hi").textContent = mine && mine.rank === 1 ? "You won, " + name + "!" : "That's a wrap";
      $("when").textContent = mine ? "You finished #" + mine.rank + " with " + Live.hm(mine.seconds) + " locked in." + (mine.rank === 1 ? " Show this screen to the host." : "") : "The board is final.";
    } else {
      $("hi").textContent = s === "soon" ? "You're in, " + name : mine && mine.seconds >= 60 ? "Nice, " + Live.hm(mine.seconds) + " so far" : "Ready, " + name + "?";
      $("when").textContent = s === "soon" ? "Starts " + Live.day(ev.opens_at) + " at " + Live.time(ev.opens_at) + ". Keep this page and come back then."
        : ev.closes_at ? "Longest total by " + Live.time(ev.closes_at) + " wins. Stop and start as often as you like." : "Stop and start as often as you like.";
    }
  }
  function board() {
    if (document.hidden || !ev || screen === "join" || screen === "desk" || screen === "back") return;
    Live.call("live_board", { p_code: code, p_player: me }).then(function (r) {
      var mine = r.filter(function (x) { return x.is_me; })[0];
      if (screen === "run") { if (mine) { $("place").textContent = "#" + mine.rank + " of " + r.length; if (!run && mine.seconds > base) base = mine.seconds; } return; }
      words(mine); $("count").textContent = r.length ? r.length + (r.length === 1 ? " person" : " people") : "";
      Live.rows($("rows"), r, 10);
      if (mine && mine.rank > 10) { var extra = document.createElement("div"); Live.rows(extra, [mine], 1); $("rows").appendChild(extra.firstChild); }
      if (!r.length) $("rows").innerHTML = "<p>Nobody's on the board yet.</p>";
    }).catch(function () {});
  }

  var DOWN = "Now lock your phone and put it down next to Lumi. Your time keeps counting.";
  // The server keeps the clock, and a run counts until it is stopped, with the phone locked or not (0031).
  // The page can't see whether a phone that went away was locked or in another app, so it asks on the way back.
  function start() {
    hello = !!tap; tap = ""; base = 0; baseAt = 0; run = Live.id(); store.set(key("run"), run); store.set(key("left"), null); counting();
    if (hello) { $("face").src = "/event/lumi-hearts.png"; $("run").className = "hello"; $("note").textContent = "Lumi felt that! You're locked in. " + DOWN;
      setTimeout(function () { $("face").src = "/event/lumi-zen.png"; $("run").className = ""; hello = false; }, 3500); }
  }
  function counting() { show("run"); lastOK = Date.now(); delete $("note").dataset.net; $("face").src = "/event/lumi-zen.png"; $("run").className = ""; $("note").textContent = DOWN; tick(); beat(); setTimeout(board, 600); }
  function forget() { run = null; store.set(key("run"), null); store.set(key("left"), null); }
  function beat() {
    if (!run || document.hidden) return; var r = run, t = Date.now();
    Live.call("live_beat", { p_code: code, p_player: me, p_run: r, p_stop: false }).then(function (x) {
      if (run !== r) return; lastOK = Date.now(); base = x[0].seconds; baseAt = t;
      if ($("note").dataset.net) { $("note").textContent = DOWN; delete $("note").dataset.net; }
      if (x[0].state === "closed") finish();
    }).catch(function (e) {
      if (run !== r) return;
      if (e.message === "not joined") { forget(); store.set(key("name"), null); return show("join"); }
      $("note").dataset.net = "1"; $("note").textContent = "No signal right now. Your time still counts.";
    });
  }
  function halt() {
    var r = run; forget(); if (baseAt) { base += (Date.now() - baseAt) / 1000; baseAt = 0; }
    return r ? Live.call("live_beat", { p_code: code, p_player: me, p_run: r, p_stop: true }, true).catch(function () {}) : Promise.resolve();
  }
  function finish() { halt().then(ready); }
  $("start").onclick = function () { tap = ""; start(); };
  $("stop").onclick = function () { var b = this; b.disabled = true; halt().then(function () { b.disabled = false; ready(); }); };

  function tick() {
    if (screen !== "run") return;
    var s = Math.floor(base + (baseAt ? (Date.now() - baseAt) / 1000 : 0));
    $("clock").textContent = Math.floor(s / 3600) + ":" + String(Math.floor(s / 60) % 60).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
    if (run && state() === "closed") finish();
  }
  // Leaving: bank the time so far and remember when. The run stays open on the server, so it keeps counting.
  function left() {
    if (screen !== "run" || !run) return; var r = run; run = null; store.set(key("left"), String(Date.now()));
    Live.call("live_beat", { p_code: code, p_player: me, p_run: r, p_stop: false }, true).catch(function () {});
  }
  function back() {
    if (document.hidden || !ev) return;
    if (!store.get(key("run"))) return board();
    if (run || screen === "back") return;
    var s = Math.round((Date.now() - Number(store.get(key("left")) || 0)) / 1000);
    if (s < 10) return answer(true);
    $("away").textContent = store.get(key("left")) ? "You were away for " + (s < 90 ? s + " seconds" : s < 3600 ? Math.round(s / 60) + " minutes" : Live.hm(s)) + "." : "";
    document.querySelector("#back .err").textContent = ""; show("back");
  }
  function answer(locked) {
    var r = store.get(key("run")), b = document.querySelectorAll("#back button"), busy = function (v) { b.forEach(function (x) { x.disabled = v; }); }; busy(true);
    return Live.call("live_back", { p_code: code, p_player: me, p_run: r, p_locked: locked }).then(function (x) {
      busy(false); base = x[0].seconds; baseAt = Date.now(); tap = "";
      if (x[0].state === "closed") { forget(); return ready(); }
      run = r; store.set(key("left"), null); counting();
    }).catch(function (e) {
      busy(false); if (e.message === "not joined") { forget(); store.set(key("name"), null); return show("join"); }
      if (screen !== "back") { $("away").textContent = ""; show("back"); }
      document.querySelector("#back .err").textContent = say(e);
    });
  }
  $("yes").onclick = function () { answer(true); }; $("no").onclick = function () { answer(false); };
  document.addEventListener("visibilitychange", function () { document.hidden ? left() : back(); });
  window.addEventListener("pagehide", left); window.addEventListener("pageshow", function (e) { if (e.persisted) back(); });

  setInterval(tick, 500); setInterval(beat, 20000); setInterval(board, 20000);
  if (code) open().catch(function (x) { show("code"); $("c").value = code; document.querySelector("#code .err").textContent = say(x); }); else show("code");
})();
