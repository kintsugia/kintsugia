// Coins at the edge: five animated interlocking puzzle pieces, shared by Behind and App.
// Names come from strangers and are only ever written as text. Pictures come from our own server,
// which has checked them; without one the coin shows its initials inside the piece.
import gsap from 'gsap';

const NS = 'http://www.w3.org/2000/svg';
const el = (t, s, c) => { const e = document.createElement(t); if (s) e.textContent = s; if (c) e.className = c; return e; };
const svgEl = (t, attrs = {}) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); return e; };
const fill = (s, v) => s.replace(/\{(\w)\}/g, (_, k) => v[k] ?? ''), utc = s => `${s.slice(0, 10)} ${s.slice(11, 16)} UTC`, short = a => `${a.slice(0, 6)}…${a.slice(-4)}`;
const ago = (w, at) => { const m = Math.max(1, Math.round((Date.now() - Date.parse(at)) / 60e3)); return m < 60 ? fill(w.m, { n: m }) : m < 2880 ? fill(w.h, { n: Math.round(m / 60) }) : fill(w.d, { n: Math.round(m / 1440) }); };
const initials = s => { const a = [...s.replace(/[^\p{L}\p{N}]/gu, '')]; return a.slice(0, a[0] > '⺀' ? 1 : 2).join('').toUpperCase(); };
const valid = d => d && Array.isArray(d.coins) && d.coins.length <= 5 && d.coins.every(c => /^0x[0-9a-f]{40}$/.test(c.token) && typeof c.name === 'string' && typeof c.symbol === 'string' && Number.isFinite(c.filled) && (c.image == null || /^\/api\/coin-image\/0x[0-9a-f]{40}\?c=[0-9a-f]{10}$/.test(c.image)));

// Exact interlocking piece contours for a 5-piece horizontal row (desktop viewBox 0 0 220 280, body x:24..196 y:10..270).
// Neighboring pieces share complementary tab/socket curves so piece i locks cleanly into piece i+1.
function desktopPiecePath(i) {
  const rightOut = i < 4 && i % 2 === 0;
  const rightIn = i < 4 && i % 2 === 1;
  const leftIn = i > 0 && (i - 1) % 2 === 0;
  const leftOut = i > 0 && (i - 1) % 2 === 1;

  let d = 'M 24 10 L 196 10';
  if (rightOut) {
    d += ' L 196 106 C 203 106 205 111 204 117 C 203 122 217 121 217 140 C 217 159 203 158 204 163 C 205 169 203 174 196 174 L 196 270';
  } else if (rightIn) {
    d += ' L 196 106 C 189 106 187 111 188 117 C 189 122 175 121 175 140 C 175 159 189 158 188 163 C 187 169 189 174 196 174 L 196 270';
  } else {
    d += ' L 196 270';
  }
  d += ' L 24 270';
  if (leftIn) {
    d += ' L 24 174 C 31 174 33 169 32 163 C 31 158 45 159 45 140 C 45 121 31 122 32 117 C 33 111 31 106 24 106 Z';
  } else if (leftOut) {
    d += ' L 24 174 C 17 174 15 169 16 163 C 17 158 3 159 3 140 C 3 121 17 122 16 117 C 15 111 17 106 24 106 Z';
  } else {
    d += ' Z';
  }
  return d;
}

// Exact interlocking piece contours for a 5-piece vertical stack (mobile viewBox 0 0 360 132, body x:6..354 y:14..118).
function mobilePiecePath(i) {
  const topIn = i > 0 && (i - 1) % 2 === 0;
  const topOut = i > 0 && (i - 1) % 2 === 1;
  const botOut = i < 4 && i % 2 === 0;
  const botIn = i < 4 && i % 2 === 1;

  let d = 'M 6 14';
  if (topIn) {
    d += ' L 154 14 C 154 19 158 21 163 20 C 167 19 166 29 180 29 C 194 29 193 19 197 20 C 202 21 206 19 206 14 L 354 14';
  } else if (topOut) {
    d += ' L 154 14 C 154 9 158 7 163 8 C 167 9 166 2 180 2 C 194 2 193 9 197 8 C 202 7 206 9 206 14 L 354 14';
  } else {
    d += ' L 354 14';
  }
  d += ' L 354 118';
  if (botOut) {
    d += ' L 206 118 C 206 123 202 125 197 124 C 193 123 194 130 180 130 C 166 130 167 123 163 124 C 158 125 154 123 154 118 L 6 118 Z';
  } else if (botIn) {
    d += ' L 206 118 C 206 113 202 111 197 112 C 193 113 194 103 180 103 C 166 103 167 113 163 112 C 158 111 154 113 154 118 L 6 118 Z';
  } else {
    d += ' L 6 118 Z';
  }
  return d;
}

// Hairline interior fractures visible on almost-bonded pieces, glowing subtly before the seam completes.
const DESKTOP_CRACKS = [
  'M 196 42 L 176 58 L 166 76 M 176 58 L 156 54',
  'M 24 224 L 46 212 L 58 196 M 46 212 L 66 222',
  'M 148 10 L 140 30 L 128 38',
];
const MOBILE_CRACKS = [
  'M 314 14 L 298 30 L 284 36 M 298 30 L 310 46',
  'M 68 118 L 82 102 L 96 98',
];

let uid = 0;
function buildPieceSvg(i, { pct, migrated, blank, mobile }) {
  const id = `kp${++uid}`, vb = mobile ? '0 0 360 132' : '0 0 220 280';
  const d = mobile ? mobilePiecePath(i) : desktopPiecePath(i);
  const svg = svgEl('svg', {
    class: mobile ? 'piece-svg piece-svg-m' : 'piece-svg piece-svg-d',
    viewBox: vb,
    preserveAspectRatio: 'none',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  const defs = svgEl('defs');
  const bg = svgEl('linearGradient', { id: `${id}b`, x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
  const c1 = i % 2 ? '#16100e' : '#2a1f1a', c2 = i % 2 ? '#231a16' : '#18120f';
  bg.append(svgEl('stop', { offset: '0%', 'stop-color': c1 }), svgEl('stop', { offset: '100%', 'stop-color': c2 }));
  const gold = svgEl('linearGradient', { id: `${id}g`, x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
  gold.append(
    svgEl('stop', { offset: '0%', 'stop-color': '#B5822D' }),
    svgEl('stop', { offset: '38%', 'stop-color': '#F2CE7A' }),
    svgEl('stop', { offset: '70%', 'stop-color': '#D9A441' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#9E6E21' })
  );
  defs.append(bg, gold);
  svg.append(defs);

  // Lacquer body
  svg.append(svgEl('path', { d, fill: `url(#${id}b)`, class: 'piece-body' }));
  // Etched dark seam groove
  svg.append(svgEl('path', { d, fill: 'none', stroke: '#4a3b2e', 'stroke-width': mobile ? '2' : '2.2', 'stroke-linejoin': 'round', class: 'piece-groove' }));

  if (!blank) {
    // Almost-bonded interior fracture cracks (glowing & pulsing until migrated)
    if (!migrated) {
      const cracks = mobile ? MOBILE_CRACKS : DESKTOP_CRACKS;
      for (const cd of cracks) {
        svg.append(svgEl('path', { d: cd, fill: 'none', stroke: '#F0C76E', 'stroke-width': '1.25', 'stroke-linecap': 'round', class: 'piece-crack' }));
      }
    }
    // Gold seam filling the perimeter according to bonding curve progress (pathLength=100)
    const seam = svgEl('path', {
      d,
      fill: 'none',
      stroke: `url(#${id}g)`,
      'stroke-width': migrated ? (mobile ? '3.4' : '3.6') : (mobile ? '3.2' : '3.4'),
      'stroke-linejoin': 'round',
      'stroke-linecap': 'round',
      pathLength: '100',
      'stroke-dasharray': '100',
      'stroke-dashoffset': String(migrated ? 0 : Math.max(0, 100 - pct)),
      class: migrated ? 'piece-gold settled' : 'piece-gold almost',
    });
    seam.dataset.targetOffset = String(migrated ? 0 : Math.max(0, 100 - pct));
    svg.append(seam);
  }
  return svg;
}

// Kintsugi gold-seam fracture meter for the in-app detail dialog (replaces generic flat progress bar).
function buildDialogSeam(pct, migrated) {
  const id = `ks${++uid}`;
  const wrap = el('div', '', `coin-seam${migrated ? ' settled' : ' almost'}`);
  wrap.setAttribute('aria-hidden', 'true');
  const svg = svgEl('svg', { viewBox: '0 0 360 28', width: '360', height: '28', focusable: 'false' });
  const defs = svgEl('defs');
  const g = svgEl('linearGradient', { id, x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
  g.append(
    svgEl('stop', { offset: '0%', 'stop-color': '#9E6E21' }),
    svgEl('stop', { offset: '45%', 'stop-color': '#F2CE7A' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#D9A441' })
  );
  defs.append(g);
  svg.append(defs);
  const crack = 'M 4 14 L 44 12 L 76 18 L 118 10 L 164 16 L 208 11 L 252 17 L 296 12 L 332 15 L 356 14';
  svg.append(svgEl('path', { d: crack, fill: 'none', stroke: '#4a3b2e', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  svg.append(svgEl('path', {
    d: crack,
    fill: 'none',
    stroke: `url(#${id})`,
    'stroke-width': migrated ? '3.5' : '3.2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    pathLength: '100',
    'stroke-dasharray': '100',
    'stroke-dashoffset': String(migrated ? 0 : Math.max(0, 100 - pct)),
    class: 'dialog-seam-fill',
  }));
  wrap.append(svg);
  return wrap;
}

// Coin mark inside the puzzle piece: verified image from our own server, or folded-lacquer initials.
function mark(c) {
  const m = el('span', '', 'mark'), letters = () => { const b = el('span', initials(c.symbol)); b.dir = 'auto'; m.className = 'mark plain'; m.replaceChildren(b); }; m.setAttribute('aria-hidden', 'true');
  if (!c.image) letters(); else { const i = new Image(96, 96); i.alt = ''; i.onerror = letters; i.src = c.image; m.append(i); } return m;
}

export function openLeaves({ list, read, words, locale = () => document.documentElement.lang }) {
  let last = { state: 'loading', coins: [] }, shown = null, tries = 0, pulseTl = null;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(pointer: fine)');
  const box = el('dialog', '', 'coin'); box.setAttribute('aria-labelledby', 'coinName'); document.body.append(box);
  box.addEventListener('click', e => { if (e.target === box || e.target.closest('[data-close]')) box.close(); });
  box.addEventListener('close', () => { const t = shown; shown = null; box.replaceChildren(); list.querySelector(`[data-token="${t}"]`)?.focus(); });
  const state = (w, c) => c.kind === 'migrated' ? fill(w.left, { a: ago(w, c.at) }) : fill(w.filled, { p: c.filled });

  function detail(c) {
    const w = words(), close = el('button', w.close, 'plainly'), h = el('h2', c.symbol), copy = el('button', w.copy, 'copy'), go = el('a', w.explorer), addr = el('code', c.token);
    const pct = Math.min(100, Math.max(0, Number(c.filled) || 0)), migrated = c.kind === 'migrated';
    shown = c.token; box.lang = locale();
    close.type = copy.type = 'button'; close.dataset.close = ''; h.id = 'coinName'; h.dir = 'auto'; copy.dataset.copy = c.token; copy.dataset.done = w.copied; addr.dataset.address = ''; go.href = `https://robinhoodchain.blockscout.com/token/${c.token}`; go.rel = 'noopener nofollow ugc'; go.target = '_blank';
    const name = el('p', c.name === c.symbol ? '' : c.name); name.dir = 'auto';
    const top = el('div', '', 'coin-top'), side = el('div');
    side.append(el('p', migrated ? w.migrated : w.almost, 'dim'), h, ...(name.textContent ? [name] : []));
    top.append(mark(c), side);
    const seam = buildDialogSeam(pct, migrated);
    const at = el('div', '', 'coin-address'); at.append(el('p', w.address, 'dim'), addr, copy);
    box.replaceChildren(top, seam, el('p', `${state(w, c)}. ${migrated ? '' : fill(w.born, { a: ago(w, c.at) }) + '.'}`.trim()), at, ...(c.image ? [] : [el('p', w.nopic, 'dim')]), el('p', w.notours), el('div', '', 'coin-ways'));
    box.lastChild.append(close, go);
    if (!box.open) box.showModal();
  }

  // Interactive 3D hover lift & tilt with grounded shadow on fine-pointer desktop
  function attachTilt(li) {
    const rotX = gsap.quickTo(li, 'rotationX', { duration: 0.36, ease: 'power3.out' });
    const rotY = gsap.quickTo(li, 'rotationY', { duration: 0.36, ease: 'power3.out' });
    const liftY = gsap.quickTo(li, 'y', { duration: 0.36, ease: 'power3.out' });
    const scX = gsap.quickTo(li, 'scaleX', { duration: 0.36, ease: 'power3.out' });
    const scY = gsap.quickTo(li, 'scaleY', { duration: 0.36, ease: 'power3.out' });

    li.addEventListener('pointermove', e => {
      if (!finePointer.matches || calm.matches || window.__ambient?.isPaused?.() || e.pointerType !== 'mouse' || innerWidth <= 760) return;
      const r = li.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      rotY(nx * 10);
      rotX(-ny * 8);
      liftY(-9);
      scX(1.035);
      scY(1.035);
      li.style.setProperty('--gx', `${Math.round(((nx + 1) / 2) * 100)}%`);
      li.style.setProperty('--gy', `${Math.round(((ny + 1) / 2) * 100)}%`);
    });
    li.addEventListener('pointerleave', () => {
      rotX(0); rotY(0); liftY(0); scX(1); scY(1);
    });
  }

  function animateSeams() {
    pulseTl?.kill(); pulseTl = null;
    const isOff = calm.matches || window.__ambient?.isPaused?.();
    const seams = [...list.querySelectorAll('.piece-gold')];
    const cracks = [...list.querySelectorAll('.piece-crack')];
    const almostSeams = [...list.querySelectorAll('.piece-gold.almost')];

    if (isOff) {
      for (const s of seams) s.setAttribute('stroke-dashoffset', s.dataset.targetOffset || '0');
      if (cracks.length) gsap.set(cracks, { opacity: 0.45 });
      if (almostSeams.length) gsap.set(almostSeams, { opacity: 0.95 });
      return;
    }

    // Gold seam fill entrance
    for (const s of seams) {
      const target = Number(s.dataset.targetOffset || 0);
      gsap.fromTo(s, { strokeDashoffset: 100 }, { strokeDashoffset: target, duration: 1.05, ease: 'power2.out', overwrite: 'auto' });
    }
    // Almost-bonded cracked glowing pulse (migrated stays calm & settled)
    if (cracks.length || almostSeams.length) {
      pulseTl = gsap.timeline({ repeat: -1, yoyo: true });
      if (cracks.length) {
        pulseTl.fromTo(cracks, { opacity: 0.24 }, { opacity: 0.88, duration: 1.55, ease: 'sine.inOut', stagger: 0.12 }, 0);
      }
      if (almostSeams.length) {
        pulseTl.fromTo(almostSeams, { opacity: 0.72 }, { opacity: 1, duration: 1.55, ease: 'sine.inOut', stagger: 0.14 }, 0);
      }
    }
  }

  document.addEventListener('ambient:motion', animateSeams);
  calm.addEventListener('change', animateSeams);

  function draw() {
    const w = words(), d = last, rows = d.coins || []; list.setAttribute('aria-busy', d.state === 'loading');
    read.textContent = d.state === 'loading' ? w.loading : d.state === 'failed' ? w.failed : (d.state === 'stale' ? w.stale : (rows.length ? '' : w.none + ' ') + w.read).replace(/\{(\w)\}/g, (_, k) => k === 'b' ? d.block : utc(d.readAt));
    const held = document.activeElement?.dataset?.token;
    list.replaceChildren(...Array.from({ length: 5 }, (_, i) => {
      const c = rows[i];
      if (!c) {
        const li = el('li', '', 'puzzle-piece blank');
        li.setAttribute('aria-hidden', 'true');
        li.append(buildPieceSvg(i, { pct: 0, migrated: false, blank: true, mobile: false }), buildPieceSvg(i, { pct: 0, migrated: false, blank: true, mobile: true }));
        return li;
      }
      const migrated = c.kind === 'migrated', pct = Math.min(100, Math.max(0, Number(c.filled) || 0));
      const li = el('li', '', `puzzle-piece ${migrated ? 'gone' : 'almost'}`);
      li.style.setProperty('--fill', `${pct}%`);
      li.append(
        buildPieceSvg(i, { pct, migrated, blank: false, mobile: false }),
        buildPieceSvg(i, { pct, migrated, blank: false, mobile: true })
      );
      const b = el('button', '', 'piece-btn');
      b.type = 'button'; b.dataset.token = c.token; b.setAttribute('aria-haspopup', 'dialog');
      b.setAttribute('aria-label', `${fill(w.see, { s: c.symbol })}. ${migrated ? w.migrated : w.almost}. ${state(w, c)}`);
      const name = el('b', c.symbol); name.dir = 'auto';
      const full = el('span', c.name === c.symbol ? '' : c.name, 'full'); full.dir = 'auto';
      const core = el('span', '', 'piece-core');
      core.append(
        el('span', migrated ? w.migrated : w.almost, 'kind'),
        mark(c),
        name,
        ...(full.textContent ? [full] : []),
        el('span', state(w, c), 'how')
      );
      b.append(core);
      b.onclick = () => detail(c);
      li.append(b);
      attachTilt(li);
      return li;
    }));
    animateSeams();
    if (held) list.querySelector(`[data-token="${held}"]`)?.focus();
    const open = box.open && rows.find(c => c.token === shown); if (open) detail(open);
  }

  async function load() {
    try { const r = await fetch('/api/coins'), d = await r.json(); if (!r.ok || !valid(d)) throw 0; last = d; } catch { last = { state: 'failed', coins: [] }; }
    const waiting = last.state === 'loading' || last.coins.some(c => c.imageState === 'loading'); if (waiting && tries++ < 4) setTimeout(load, 4000); else if (last.state === 'loading') last = { state: 'failed', coins: [] }; draw();
  }
  draw(); load(); document.addEventListener('bahasa', draw);
}
export { el, fill, utc, short };
