(function () {
  var $ = function (id) { return document.getElementById(id); };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] || null; } },
                set: function (k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { mem[k] = v; } } }, mem = {};
  var code = (new URLSearchParams(location.search).get("code") || store.get("lumi.event") || "").trim().toLowerCase();
  var me = store.get("lumi.player"); if (!me) { me = Live.id(); store.set("lumi.player", me); }
  var ev, skew = 0, name, run = null, base = 0, baseAt = 0, wake = null, leftAt = 0, lastOK = 0, screen = "";
  var phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  function show(id) {
    screen = id;
    ["code", "desk", "join", "ready", "run"].forEach(function (s) { $(s).hidden = s !== id; });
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
      if (store.get(key("on")) && state() === "open") { start(); } else ready();
    });
  }
  $("code").querySelector("form").onsubmit = function (e) {
    e.preventDefault(); var err = this.querySelector(".err"), b = this.querySelector("button"); code = $("c").value.trim().toLowerCase(); err.textContent = ""; b.disabled = true;
    open().catch(function (x) { err.textContent = say(x); }).then(function () { b.disabled = false; });
  };
  $("join").querySelector("form").onsubmit = function (e) {
    e.preventDefault(); var err = this.querySelector(".err"), b = this.querySelector("button"); err.textContent = ""; b.disabled = true; $("n").blur();
    Live.call("live_join", { p_code: code, p_player: me, p_name: $("n").value }).then(function (n) { name = n; store.set(key("name"), n); ready(); })
      .catch(function (x) { err.textContent = say(x); }).then(function () { b.disabled = false; });
  };
  $("rename").onclick = function () { $("n").value = name; show("join"); $("n").focus(); };

  function ready() { show("ready"); words(); board(); }
  function words(mine) {
    var s = state(), prize = document.querySelector("#ready .prize");
    prize.hidden = !ev.prize; prize.textContent = ev.prize || "";
    $("start").hidden = s !== "open"; $("how").hidden = s === "closed"; $("rename").hidden = s === "closed" || !name;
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
    if (document.hidden || !ev || screen === "join" || screen === "desk") return;
    Live.call("live_board", { p_code: code, p_player: me }).then(function (r) {
      var mine = r.filter(function (x) { return x.is_me; })[0];
      if (screen === "run") { if (mine) $("place").textContent = "#" + mine.rank + " of " + r.length; return; }
      words(mine); $("count").textContent = r.length ? r.length + (r.length === 1 ? " person" : " people") : "";
      Live.rows($("rows"), r, 10);
      if (mine && mine.rank > 10) { var extra = document.createElement("div"); Live.rows(extra, [mine], 1); $("rows").appendChild(extra.firstChild); }
      if (!r.length) $("rows").innerHTML = "<p>Nobody's on the board yet.</p>";
    }).catch(function () {});
  }

  // The server keeps the clock. `run` is new every time the page comes back, so time away never counts.
  function start() { store.set(key("on"), "1"); $("note").textContent = "Put your phone down. Plug it in if you can."; show("run"); tick(); resume(); }
  function resume() { run = Live.id(); lastOK = Date.now(); beat(); setTimeout(board, 600); stayOn(); }
  function beat() {
    if (!run) return; var r = run, t = performance.now();
    Live.call("live_beat", { p_code: code, p_player: me, p_run: r, p_stop: false }).then(function (x) {
      if (run !== r) return; lastOK = Date.now(); base = x[0].seconds; baseAt = t;
      if ($("note").dataset.net) { $("note").textContent = ""; delete $("note").dataset.net; }
      if (x[0].state === "closed") finish();
    }).catch(function (e) {
      if (run !== r) return;
      if (e.message === "not joined") { run = null; store.set(key("on"), null); store.set(key("name"), null); return show("join"); }
      $("note").dataset.net = "1"; $("note").textContent = Date.now() - lastOK < 540000 ? "No signal right now. Keep this page open and your time still counts." : "No signal for a while. Check your wifi or your time will stop counting.";
    });
  }
  function halt() {
    var r = run; run = null; if (baseAt) { base += (performance.now() - baseAt) / 1000; baseAt = 0; }
    return r ? Live.call("live_beat", { p_code: code, p_player: me, p_run: r, p_stop: true }, true).catch(function () {}) : Promise.resolve();
  }
  function finish() { halt(); if (wake) { wake.release().catch(function () {}); wake = null; } store.set(key("on"), null); ready(); }
  $("start").onclick = start;
  $("stop").onclick = function () { this.disabled = true; var b = this; store.set(key("on"), null); halt().then(function () { b.disabled = false; if (wake) { wake.release().catch(function () {}); wake = null; } ready(); }); };

  function tick() {
    if (screen !== "run") return;
    var s = Math.floor(base + (baseAt ? (performance.now() - baseAt) / 1000 : 0));
    $("clock").textContent = Math.floor(s / 3600) + ":" + String(Math.floor(s / 60) % 60).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
    if (state() === "closed") finish();
  }
  function left() { if (screen === "run" && run) { leftAt = Date.now(); halt(); } }
  function back() {
    if (screen === "run" && !run && !document.hidden) {
      var s = Math.round((Date.now() - leftAt) / 1000);
      if (state() === "closed") return finish();
      $("note").textContent = "Welcome back. You were away " + (s < 90 ? s + " seconds" : Math.round(s / 60) + " minutes") + ", so your clock paused."; resume();
    } else if (!document.hidden && ev) board();
  }
  document.addEventListener("visibilitychange", function () { document.hidden ? left() : back(); });
  window.addEventListener("pagehide", left); window.addEventListener("pageshow", function (e) { if (e.persisted) back(); });

  function stayOn() {
    if (document.hidden || screen !== "run" || wake) return;
    var no = function () { if (screen === "run" && !wake) $("awake").hidden = false; };
    if (!("wakeLock" in navigator)) return no();
    navigator.wakeLock.request("screen").then(function (w) { wake = w; $("awake").hidden = true; w.addEventListener("release", function () { if (wake === w) wake = null; }); }).catch(no);
  }
  document.addEventListener("click", stayOn);

  setInterval(tick, 500); setInterval(function () { beat(); stayOn(); }, 20000); setInterval(board, 20000);
  if (code) open().catch(function (x) { show("code"); $("c").value = code; document.querySelector("#code .err").textContent = say(x); }); else show("code");
})();
