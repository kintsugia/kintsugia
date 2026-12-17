// Five languages on a small folding screen. Choosing one dries the old ink away and writes the new words in place:
// the page, the scroll position and the living scene are not reloaded. Without this script the panels are plain links.
(() => {
  const box = document.querySelector('.lang') || document.createElement('details'), calm = matchMedia('(prefers-reduced-motion: reduce)'); let busy = false;
  const close = focus => { if (!box.open) return; box.open = false; if (focus) box.firstElementChild.focus(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(true); });
  document.addEventListener('pointerdown', e => { if (!box.contains(e.target)) close(); });
  box.addEventListener('focusout', e => { if (e.relatedTarget && !box.contains(e.relatedTarget)) close(); });

  const MASK = 'linear-gradient(100deg,#000 0 42%,#0000 58% 100%)';
  // Ink leaves and returns in reading order. A wide soft edge passes each line once.
  const ink = (list, write) => Promise.all(list.map((el, i) => {
    const s = el.style; s.maskImage = MASK; s.maskSize = '260% 100%'; s.maskRepeat = 'no-repeat';
    return el.animate({ maskPosition: write ? ['100% 0', '0% 0'] : ['0% 0', '100% 0'] }, { duration: write ? 380 : 190, delay: Math.min(i * (write ? 22 : 9), write ? 170 : 70), easing: write ? 'cubic-bezier(.3,.1,.3,1)' : 'ease-in', fill: 'both' }).finished;
  })).then(() => { if (write) for (const el of list) { el.getAnimations().forEach(a => a.cancel()); for (const k of ['maskImage', 'maskSize', 'maskRepeat']) el.style[k] = ''; } });
  const seen = () => [...document.querySelectorAll('[data-t],#status,#toggle')].filter(e => { if (e.closest('.lang,[hidden]') || e.querySelector('[data-t]')) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight; }).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);

  async function change(link) {
    if (busy) return; busy = true; const to = link.hreflang, hash = location.hash;
    try {
      const page = new DOMParser().parseFromString(await (await fetch(link.href)).text(), 'text/html'), root = document.documentElement; if (page.documentElement.lang !== to) throw 0;
      // The new letters are fetched before the old ones leave, but never waited for longer than 1.2 s.
      const text = page.body.textContent, probe = document.createElement('p'); probe.lang = to; probe.className = 'vh'; probe.innerHTML = '<b class="a"></b><i class="h"></i>'; document.body.append(probe);
      const faces = [...probe.children].map(e => getComputedStyle(e).fontFamily); probe.remove();
      await Promise.race([Promise.all(faces.map(f => document.fonts.load(`16px ${f}`, text))), new Promise(r => setTimeout(r, 1200))]);
      const anchor = [...document.querySelectorAll('main section[id]')].find(x => x.getBoundingClientRect().bottom > 120), y = anchor?.getBoundingClientRect().top;
      close(true); if (!calm.matches) await ink(seen(), false);
      const pair = (sel, fn) => { const a = document.querySelectorAll(sel), b = page.querySelectorAll(sel); if (a.length === b.length) a.forEach((x, i) => fn(x, b[i])); };
      const old = seen(); pair('[data-t]', (a, b) => { a.innerHTML = b.innerHTML; }); for (const k of ['alt', 'aria-label', 'data-label', 'data-none', 'data-done']) pair(`[${k}]:not(#leaves *,dialog *)`, (a, b) => a.setAttribute(k, b.getAttribute(k)));
      pair('a[href]:not(dialog *)', (a, b) => a.setAttribute('href', b.getAttribute('href'))); pair('.lang a', (a, b) => { const c = b.getAttribute('aria-current'); c ? a.setAttribute('aria-current', c) : a.removeAttribute('aria-current'); });
      const k = document.getElementById('kata'); if (k) k.textContent = page.getElementById('kata').textContent;
      root.lang = to; document.title = page.title; document.querySelector('.lang summary [data-now]').textContent = page.querySelector('.lang summary [data-now]').textContent;
      for (const s of ['meta[name=description]', 'link[rel=canonical]']) { const a = document.querySelector(s), b = page.querySelector(s); if (a && b) a.replaceWith(b); }
      history.replaceState(history.state, '', new URL(link.href).pathname + hash); document.dispatchEvent(new Event('bahasa'));
      if (anchor && scrollY > 80) scrollBy({ top: anchor.getBoundingClientRect().top - y, behavior: 'instant' });
      for (const el of old) { el.getAnimations().forEach(a => a.cancel()); for (const k of ['maskImage', 'maskSize', 'maskRepeat']) el.style[k] = ''; }
      if (!calm.matches) await ink(seen(), true);
    } catch { location.href = link.href; } finally { busy = false; }
  }
  box.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); if (a.getAttribute('aria-current')) close(true); else change(a); });

  // Copying always gives the full address, whatever is shown.
  document.addEventListener('click', async e => { const b = e.target.closest('[data-copy]'); if (!b) return; const was = b.textContent; try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = b.dataset.done; setTimeout(() => { b.textContent = was; }, 1600); } catch { getSelection().selectAllChildren(document.querySelector('[data-address]')); } });
})();
