// Reaching this page means iOS handed the HTTPS tag to a browser.
// Preserve event precedence. A user tap from the shop host can open the app
// even when Safari would keep a same-host link in the current tab.
(() => {
  const match = location.pathname.match(/^\/tap\/([0-9a-f]{4}(?:[0-9a-f]{2})?)(?:\.html|\/)?$/i);
  if (!match) return;
  const id = match[1].toUpperCase();
  let code;
  try { code = localStorage.getItem('lumi.event'); } catch {}
  code ||= (window.LumiEvents || {})[id];
  if (id.length === 4 && code) {
    location.replace('/event/?tap=' + id + '&code=' + encodeURIComponent(code));
  } else if (new URLSearchParams(location.search).get('open') === '1') {
    // No associated app after a deliberate "Open Lumi". Never bounce back.
    location.replace('https://apps.apple.com/app/lumi-focus/id6822820825');
  } else {
    location.replace('https://get-lumi.com/pages/app#lumi-tap-' + id);
  }
})();
