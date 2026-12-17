// Coming home: show the exact picture the visitor left, before the scene is alive again.
(() => {
  let m = null; try { m = JSON.parse(sessionStorage.getItem('home')); sessionStorage.removeItem('home'); } catch {}
  const nav = performance.getEntriesByType('navigation')[0]?.type;
  const inside = document.referrer && new URL(document.referrer).origin === location.origin;
  if (!m || nav === 'reload' || !(inside || nav === 'back_forward')) return;
  history.scrollRestoration = 'manual'; window.__home = m;
  if (m.w !== innerWidth || m.h !== innerHeight || !m.live) return;
  const $ = id => document.getElementById(id), snap = new Image();
  snap.id = 'snap'; snap.alt = ''; snap.decoding = 'sync'; snap.src = m.img; $('c').after(snap);
  document.body.classList.add('live', 'returned'); scrollTo(0, m.y);
  const show = (el, v) => { el.style.opacity = v; el.style.visibility = v > .01 ? 'visible' : 'hidden'; };
  show($('hero'), m.a); show($('papan'), m.b); $('status').textContent = JSON.parse($('kata').textContent)[m.said[0]]; $('toggle').hidden = false;
  for (const id of ['try', 'watch']) { $(id).hidden = false; $(id).onclick = () => { window.__asked = id; }; }
})();
// The scene file is fetched early but runs only when the folding panel lies flat, so the fold never stalls.
requestAnimationFrame(() => window.__door.then(() => import(document.getElementById('scene').href)).catch(e => { console.error(e); document.getElementById('snap')?.remove(); document.getElementById('c')?.remove(); const st = document.getElementById('still'); if (st) { st.hidden = false; st.style.opacity = ''; st.style.display = ''; } document.body.classList.remove('live', 'drawn', 'returned'); document.documentElement.classList.remove('intro', 'opening', 'hening'); }));
