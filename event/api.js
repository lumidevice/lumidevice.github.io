/* Lumi live event board (16 Dec 2026, migration 0030). Lumi's public key: it can only call the event functions. */
var Live = (function () {
  var local = /^(localhost|127\.)/.test(location.hostname);
  var URL_ = (local ? location.origin : "https://rsrqocfnejafcpjlessl.supabase.co") + "/rest/v1/rpc/";
  var KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJzcnFvY2ZuZWphZmNwamxlc3NsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxNjM4NDEsImV4cCI6MjEwNzczOTg0MX0.tMzpEn2I_k0X1MTVrud-Aj7Xo21GQ2zMfbWk0d0xX3A";
  function call(name, args, keepalive) {
    return fetch(URL_ + name, { method: "POST", keepalive: !!keepalive, body: JSON.stringify(args),
      headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" } })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) throw new Error((j && j.message) || "server"); return j; }); });
  }
  function id() {
    if (crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    var h = Array.from(b, function (x) { return x.toString(16).padStart(2, "0"); }).join("");
    return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
  }
  function hm(s) { var m = Math.floor(s / 60); return m >= 60 ? Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m" : m + "m"; }
  function time(iso) { return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }); }
  function day(iso) { return new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" }); }
  function rows(box, list, limit) {
    box.textContent = "";
    list.slice(0, limit).forEach(function (r) {
      var d = document.createElement("div"); d.className = "row t" + r.rank + (r.is_me ? " me" : "") + (r.locked_in ? " in" : "");
      [["rk", r.rank], ["nm", r.nickname], ["dot", ""], ["hr", hm(r.seconds)]].forEach(function (c) {
        var s = document.createElement("span"); s.className = c[0]; s.textContent = c[1];
        if (c[0] === "dot" && r.locked_in) { s.setAttribute("role", "img"); s.setAttribute("aria-label", "locked in now"); }
        d.appendChild(s); });
      box.appendChild(d);
    });
  }
  return { call: call, id: id, hm: hm, time: time, day: day, rows: rows };
})();
