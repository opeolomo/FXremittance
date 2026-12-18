// Applies the saved theme before first paint, so dark-mode users never see a white flash.
// Kept as an external file because the Content-Security-Policy forbids inline scripts.
(function () {
  try {
    var pref = localStorage.getItem('fxr.theme') || 'system';
    var dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    root.classList.toggle('dark', dark);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#060c0d' : '#f4f7f7');
  } catch (e) {
    /* storage blocked: fall back to light */
  }
})();
