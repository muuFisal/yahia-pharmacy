// Pre-paint theme: runs before the first paint (a classic, render-blocking script in <head>), so a visitor who
// chose dark mode never sees a light frame while the app boots. ThemeProvider owns the value afterwards.
// External file on purpose: a strict CSP can allow it with script-src 'self' (no inline hash or nonce needed).
(function () {
  try {
    if (window.localStorage.getItem('theme') === 'dark') {
      var root = document.documentElement;
      root.classList.remove('light');
      root.classList.add('dark');
    }
  } catch (e) {
    // Storage blocked (privacy mode): keep the light default.
  }
})();
