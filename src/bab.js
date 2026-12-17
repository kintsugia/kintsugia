// Docs index: a click slides to the chapter, and the index follows the reader.
(() => {
  const links = [...document.querySelectorAll('.index a')], parts = links.map(a => document.querySelector(a.getAttribute('href'))), calm = matchMedia('(prefers-reduced-motion: reduce)'); let run = 0;
  const line = () => document.getElementById('bar').offsetHeight + 24;
  let lastK = -1;
  function mark() {
    const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4; let k = 0; parts.forEach((p, i) => { if (p.getBoundingClientRect().top <= line() + innerHeight * .22) k = i; }); if (end && !run) k = parts.length - 1;
    links.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    if (k !== lastK) { lastK = k; document.dispatchEvent(new CustomEvent('docs:chapter', { detail: { index: k, id: parts[k]?.id || '' } })); }
  }
  let due = false; addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; mark(); }); } }, { passive: true }); addEventListener('resize', mark); document.addEventListener('bahasa', mark); mark();
  links.forEach((a, i) => a.addEventListener('click', e => {
    e.preventDefault(); const p = parts[i], from = scrollY, to = Math.min(from + p.getBoundingClientRect().top - line(), document.documentElement.scrollHeight - innerHeight), ms = Math.min(900, 420 + Math.abs(to - from) * .16), t0 = performance.now(), id = ++run;
    const done = () => { run = 0; history.replaceState(null, '', '#' + p.id); p.querySelector('h2').focus({ preventScroll: true }); mark(); };
    if (calm.matches) { scrollTo(0, to); return done(); }
    const stop = () => { if (run === id) run = 0; }; for (const ev of ['wheel', 'touchstart']) addEventListener(ev, stop, { once: true, passive: true });
    (function go(now) { if (run !== id) return; const k = Math.min(1, Math.max(0, (now - t0) / ms)), q = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; scrollTo(0, from + (to - from) * q); k < 1 ? requestAnimationFrame(go) : done(); })(t0);
  }));
})();
