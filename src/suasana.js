// Ambient lacquer atmosphere and page-specific choreography for inner pages (App, Behind, Docs, Contracts).
// Respects prefers-reduced-motion (renders static final state, 0 rAF wakes) and the footer pause control.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

(() => {
  const body = document.body;
  if (!body.classList.contains('inner')) return;

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(pointer: fine)');
  let paused = false;
  const activeTimelines = new Set();

  // ---- Footer pause/play motion control (WCAG / R-39) ----
  const toggle = document.getElementById('ambientToggle');
  function syncToggle() {
    if (!toggle) return;
    toggle.hidden = calm.matches;
    toggle.textContent = paused ? toggle.dataset.play : toggle.dataset.pause;
    toggle.setAttribute('aria-pressed', String(paused));
  }

  // ---- 1. Fine gold dust drifting canvas ----
  const dust = document.createElement('canvas');
  dust.id = 'ambientDust';
  dust.setAttribute('aria-hidden', 'true');
  body.prepend(dust);
  const ctx = dust.getContext('2d');

  let W = 0, H = 0, dpr = 1, motes = [], raf = 0, lastT = 0;
  function seedMotes() {
    const count = W < 760 ? 18 : 36;
    motes = Array.from({ length: count }, (_, i) => {
      const seed = (i + 1) * 1.6180339;
      return {
        x: ((seed * 397.3) % 1) * W,
        y: ((seed * 731.7) % 1) * H,
        r: 0.65 + ((seed * 19.1) % 1) * 1.15,
        vy: 3.5 + ((seed * 41.3) % 1) * 7.5,
        vx: (((seed * 83.7) % 1) - 0.5) * 4.5,
        phase: (seed * 6.283) % 6.283,
        speed: 0.45 + ((seed * 13.7) % 1) * 0.7,
        alpha: 0.14 + ((seed * 29.3) % 1) * 0.28,
        warm: i % 3 === 0 ? [242, 206, 122] : [217, 164, 65],
      };
    });
  }
  function resizeDust() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.5);
    dust.width = Math.round(W * dpr); dust.height = Math.round(H * dpr);
    if (!motes.length) seedMotes();
    drawDust(0);
  }
  function drawDust(dt) {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const m of motes) {
      if (dt > 0) {
        m.phase += dt * m.speed;
        m.y -= m.vy * dt;
        m.x += (m.vx + Math.sin(m.phase) * 5.2) * dt;
        if (m.y < -12) { m.y = H + 12; m.x = (m.x + W * 1.37) % W; }
        if (m.x < -12) m.x = W + 12;
        if (m.x > W + 12) m.x = -12;
      }
      const shimmer = 0.62 + 0.38 * Math.sin(m.phase * 1.3);
      const a = m.alpha * shimmer;
      const [r, g, b] = m.warm;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`;
      ctx.fill();
    }
  }
  function tickDust(now) {
    if (paused || calm.matches || document.hidden) { raf = 0; return; }
    const dt = lastT ? Math.min((now - lastT) / 1000, 0.05) : 0.016;
    lastT = now;
    drawDust(dt);
    raf = requestAnimationFrame(tickDust);
  }
  function startDust() {
    if (raf || paused || calm.matches || document.hidden) return;
    lastT = 0;
    raf = requestAnimationFrame(tickDust);
  }
  function stopDust() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  resizeDust();
  addEventListener('resize', resizeDust, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopDust(); else startDust(); });

  // ---- 2. Cursor seam light following slowly (fine pointer only) ----
  const seamLight = document.createElement('div');
  seamLight.id = 'seamLight';
  seamLight.setAttribute('aria-hidden', 'true');
  body.prepend(seamLight);

  let idleTimer = 0;
  const moveX = gsap.quickTo(seamLight, 'x', { duration: 0.95, ease: 'power3.out' });
  const moveY = gsap.quickTo(seamLight, 'y', { duration: 0.95, ease: 'power3.out' });
  const fadeSeam = v => gsap.to(seamLight, { opacity: v, duration: 0.7, ease: 'sine.out', overwrite: 'auto' });

  addEventListener('pointermove', e => {
    if (!finePointer.matches || paused || calm.matches || e.pointerType !== 'mouse') return;
    moveX(e.clientX);
    moveY(e.clientY);
    fadeSeam(1);
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => fadeSeam(0), 2800);
  }, { passive: true });
  document.addEventListener('pointerleave', () => fadeSeam(0));

  // ---- 3. Byobu hinge gold arrival whisper ----
  function playArrivalHinge() {
    if (calm.matches || paused) return;
    const hinge = document.createElement('div');
    hinge.className = 'byobu-hinge-glint';
    hinge.setAttribute('aria-hidden', 'true');
    body.append(hinge);
    gsap.fromTo(hinge, { xPercent: -100, opacity: 0.75 }, {
      xPercent: 100, opacity: 0, duration: 0.75, ease: 'power2.inOut',
      onComplete: () => hinge.remove(),
    });
  }

  // ---- 4. Docs: silhouette parallax, gold section lines drawing in, sliding left index marker ----
  function setupDocs() {
    if (!body.classList.contains('page-docs')) return;

    // Gold section lines drawing in on scroll
    const rules = gsap.utils.toArray('.docs section .seam-rule');
    if (calm.matches) {
      if (rules.length) gsap.set(rules, { scaleX: 1, opacity: 1 });
    } else {
      for (const rule of rules) {
        gsap.fromTo(rule, { scaleX: 0 }, {
          scaleX: 1, duration: 0.95, ease: 'power2.out',
          scrollTrigger: { trigger: rule.parentElement, start: 'top 88%', once: true },
        });
      }
    }

    // Piece silhouette parallax
    const sils = gsap.utils.toArray('.doc-sil');
    if (!calm.matches && sils.length) {
      for (const sil of sils) {
        const speed = Number(sil.dataset.speed) || -10;
        gsap.to(sil, {
          yPercent: speed,
          rotation: speed > 0 ? 2.4 : -2.2,
          ease: 'none',
          scrollTrigger: { trigger: '#isi', start: 'top top', end: 'bottom bottom', scrub: 0.75 },
        });
      }
    }

    // Left menu sliding gold marker
    const indexNav = document.querySelector('.docs .index');
    const ul = indexNav?.querySelector('ul');
    if (ul) {
      let marker = ul.querySelector('.index-marker');
      if (!marker) {
        marker = document.createElement('span');
        marker.className = 'index-marker';
        marker.setAttribute('aria-hidden', 'true');
        ul.prepend(marker);
      }
      const positionMarker = (instant = false) => {
        if (innerWidth <= 980) { marker.style.opacity = '0'; return; }
        const active = ul.querySelector('a[aria-current="true"]') || ul.querySelector('a');
        if (!active) return;
        const y = active.offsetTop + 9;
        const h = Math.max(20, active.offsetHeight - 18);
        if (instant || calm.matches || paused) {
          gsap.set(marker, { y, height: h, opacity: 1 });
        } else {
          gsap.to(marker, { y, height: h, opacity: 1, duration: 0.42, ease: 'power3.out', overwrite: 'auto' });
        }
      };
      positionMarker(true);
      document.addEventListener('docs:chapter', () => positionMarker(false));
      addEventListener('resize', () => positionMarker(true), { passive: true });
      document.fonts?.ready.then(() => positionMarker(true));
    }
  }

  // ---- 5. Behind: receipts ink-soak reveal ----
  function revealReceipts() {
    if (!body.classList.contains('page-behind')) return;
    const rows = gsap.utils.toArray('#book tr');
    if (!rows.length) return;
    if (calm.matches || paused) {
      gsap.set(rows, { clearProps: 'all' });
      return;
    }
    gsap.fromTo(rows,
      { clipPath: 'inset(0 100% 0 0)', opacity: 0.18, y: 4 },
      {
        clipPath: 'inset(0 0% 0 0)', opacity: 1, y: 0,
        duration: 0.72, ease: 'power2.out', stagger: 0.065,
        clearProps: 'clipPath,transform,opacity',
        scrollTrigger: { trigger: '#book', start: 'top 92%', once: true },
      }
    );
  }

  // ---- 6. App: board pieces breathing light & gold seam pulse ----
  let boardTl = null;
  function syncBoardBreath() {
    if (!body.classList.contains('page-app')) return;
    if (boardTl) { boardTl.kill(); activeTimelines.delete(boardTl); boardTl = null; }
    const board = document.getElementById('board');
    if (!board) return;
    const shut = [...board.querySelectorAll('#cut .shut path')];
    const open = [...board.querySelectorAll('#cut .open path')];
    const goldOn = [...board.querySelectorAll('#gold path.on')];
    const allPaths = [...shut, ...open, ...goldOn];
    if (allPaths.length) gsap.set(allPaths, { clearProps: 'strokeOpacity,opacity' });
    if (calm.matches || paused || !allPaths.length) return;

    const tl = gsap.timeline({ repeat: -1, yoyo: true });
    if (shut.length) {
      tl.fromTo(shut, { strokeOpacity: 0.42 }, { strokeOpacity: 0.78, duration: 3.4, ease: 'sine.inOut', stagger: { each: 0.14, from: 'center' } }, 0);
    }
    if (open.length) {
      tl.fromTo(open, { strokeOpacity: 0.72 }, { strokeOpacity: 1, duration: 2.2, ease: 'sine.inOut', stagger: 0.12 }, 0.2);
    }
    if (goldOn.length) {
      tl.fromTo(goldOn, { strokeOpacity: 0.74 }, { strokeOpacity: 1, duration: 2.1, ease: 'sine.inOut', stagger: 0.16 }, 0);
    }
    boardTl = tl;
    activeTimelines.add(tl);
  }

  // ---- 7. Contracts: museum-label hover gold sweep ----
  function setupContracts() {
    if (!body.classList.contains('page-contracts')) return;
    const rows = document.querySelectorAll('.book tbody tr');
    for (const tr of rows) {
      tr.classList.add('museum-plaque');
      const sweep = () => {
        if (calm.matches || paused) return;
        gsap.fromTo(tr, { '--sweep': '-110%' }, { '--sweep': '135%', duration: 0.85, ease: 'power2.out', overwrite: 'auto' });
      };
      tr.addEventListener('pointerenter', sweep);
      tr.addEventListener('focusin', sweep);
    }
  }

  // ---- Pause / Reduced motion coordination ----
  function setPaused(next) {
    paused = !!next;
    body.classList.toggle('diam', paused);
    syncToggle();
    if (paused || calm.matches) {
      stopDust();
      fadeSeam(0);
      for (const tl of activeTimelines) tl.pause();
    } else {
      startDust();
      for (const tl of activeTimelines) tl.play();
    }
    document.dispatchEvent(new CustomEvent('ambient:motion', { detail: { paused: paused || calm.matches } }));
  }

  if (toggle) {
    toggle.addEventListener('click', () => setPaused(!paused));
  }
  calm.addEventListener('change', () => {
    syncToggle();
    if (calm.matches) {
      stopDust();
      fadeSeam(0);
      if (boardTl) { boardTl.kill(); boardTl = null; }
      const rules = document.querySelectorAll('.docs section .seam-rule');
      if (rules.length) gsap.set(rules, { scaleX: 1, opacity: 1 });
      const bookRows = document.querySelectorAll('#book tr');
      if (bookRows.length) gsap.set(bookRows, { clearProps: 'all' });
    } else if (!paused) {
      startDust();
      syncBoardBreath();
    }
    document.dispatchEvent(new CustomEvent('ambient:motion', { detail: { paused: paused || calm.matches } }));
  });

  document.addEventListener('behind:receipts', revealReceipts);
  document.addEventListener('app:board', syncBoardBreath);

  syncToggle();
  if (!calm.matches) startDust();
  setupDocs();
  revealReceipts();
  syncBoardBreath();
  setupContracts();
  requestAnimationFrame(() => (window.__door || Promise.resolve()).then(playArrivalHinge));

  window.__ambient = {
    isPaused: () => paused || calm.matches,
    revealReceipts,
    syncBoardBreath,
  };
})();
