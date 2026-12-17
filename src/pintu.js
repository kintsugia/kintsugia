// Doors between pages. Home, App, Behind, Docs and Contracts are neighbouring panels of one screen; anything else lies past the last panel.
// Another language is the same panel, so it never folds.
(() => {
  const order = ['/', '/app/', '/behind/', '/docs/', '/contracts/'];
  const place = u => {
    const i = order.indexOf(new URL(u, location.href).pathname.replace(/index\.html$/, '').replace(/^\/(ko|ja|zh-hk|vi)(?=\/)/, ''));
    return i < 0 ? order.length : i;
  };
  const FLAG = 'kintsugia_intro_seen';
  window.__door = Promise.resolve();

  const isHome = place(location.href) === 0;
  if (isHome) {
    const navEntry = performance.getEntriesByType?.('navigation')?.[0];
    const isReload = navEntry ? navEntry.type === 'reload' : performance.navigation?.type === 1;
    let seen = false, storageOk = false;
    try {
      seen = !!(sessionStorage.getItem('intro') || sessionStorage.getItem(FLAG) || sessionStorage.getItem('home'));
      storageOk = true;
    } catch {
      // Blocked sessionStorage fallback: window.name survives reload within the tab without throwing.
      try { seen = String(window.name || '').includes(FLAG); } catch { seen = true; }
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const playIntro = !!document.currentScript?.src && !location.hash && !isReload && !seen && !reduced;
    if (playIntro) {
      // Write the seen flag at intro start so any refresh (even mid-intro) goes straight to the settled page.
      if (storageOk) {
        try { sessionStorage.setItem('intro', '1'); sessionStorage.setItem(FLAG, '1'); } catch {}
      } else {
        try { if (!String(window.name || '').includes(FLAG)) window.name = (window.name ? window.name + ' ' : '') + FLAG; } catch {}
      }
      document.documentElement.classList.add('intro');
    } else {
      document.documentElement.classList.add('settled');
    }
  }

  addEventListener('pagereveal', e => {
    const t = e.viewTransition; if (!t) return;
    const from = window.navigation?.activation?.from?.url, a = from ? place(from) : 0, b = place(location.href);
    if (a === b) { t.skipTransition(); return; }
    t.types.add(b > a ? 'ahead' : 'back');
    window.__door = t.finished.catch(() => {});     // heavy work waits until the panel lies flat
  });
})();
