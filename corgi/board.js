/* Live Focus Cup board for Corgi Cafe (5 Dec 2026). Reads cafe_board_day() (today, London time; 11 Dec 2026) with Lumi's public key,
   the same call the apps make signed out. Only rank, nickname, minutes and sessions come back. */
(function () {
  var URL = "https://rsrqocfnejafcpjlessl.supabase.co/rest/v1/rpc/cafe_board_day";
  var KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJzcnFvY2ZuZWphZmNwamxlc3NsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxNjM4NDEsImV4cCI6MjEwNzczOTg0MX0.tMzpEn2I_k0X1MTVrud-Aj7Xo21GQ2zMfbWk0d0xX3A";
  function hours(m) { return m >= 60 ? Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m" : m + "m"; }
  function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
  function load() {
    var list = document.getElementById("rows"), limit = +(list.dataset.limit || 10);
    fetch(URL, { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
                 body: JSON.stringify({ p_venue: "corgi", p_days_ago: 0, p_player: null }) })
      .then(function (r) { if (!r.ok) throw r; return r.json(); })
      .then(function (rows) {
        if (!rows.length) { list.innerHTML = '<p class="empty">Nobody’s on the board yet today. Finish a session to take #1.</p>'; return; }
        list.innerHTML = rows.slice(0, limit).map(function (r) {
          return '<div class="row' + (r.rank <= 3 ? ' top t' + r.rank : '') + '"><span class="rk">' + r.rank + '</span><span class="nm">' +
                 esc(r.nickname) + '</span><span class="hr">' + hours(r.minutes) + '</span></div>';
        }).join("");
      })
      .catch(function () { if (!list.querySelector(".row")) list.innerHTML = '<p class="empty">Couldn’t load the board. It’ll try again in a moment.</p>'; });
  }
  load(); setInterval(load, 30000);
})();
