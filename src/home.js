import * as THREE from 'three';
import { meshes } from './model.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { U, texture, studio, printMaterial, goldMaterial } from './bahan.js';
import { createByobu } from './byobu.js';
import { createBoard } from './papan3d.js';
import { season } from './musim.js';
import { createDust } from './debu.js';
import { createShards } from './pecahan.js';
import { tagline } from './tulis.js';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
const $ = id => document.getElementById(id);
const { degToRad: rad, clamp, lerp, smoothstep } = THREE.MathUtils;
const asset = async n => { const r = await fetch('/aset/' + n); if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.arrayBuffer(); };
const still = matchMedia('(prefers-reduced-motion: reduce)');
const TAN = Math.tan(rad(13)), REST = -0.86;
const SNAP = .3, PULL = 1.4, REACH = 1.1;      // in board units, where one piece is about 1 wide: seats itself, is drawn in, seats when let go
// P: 0 is the living piece, 1 is the board. Only scroll moves it.
const s = { light: REST, gaze: 0, reveal: 0, glint: -0.3, paused: false, P: 0, far: 0, demo: 0, hand: 0, gust: 0 };
const home = window.__home;      // where the visitor was, when they come back from another page

function fallbackToStill(reason, renderer, canvas) {
  try { renderer?.dispose(); } catch {}
  try { canvas?.remove(); } catch {}
  $('snap')?.remove();
  const st = $('still');
  if (st) { st.hidden = false; st.style.opacity = ''; st.style.display = ''; st.style.visibility = ''; }
  const w = $('word');
  if (w) { w.style.clipPath = ''; w.style.opacity = ''; w.style.visibility = ''; }
  document.documentElement.classList.remove('intro', 'opening', 'hening');
  document.body.classList.remove('live', 'drawn', 'returned');
  window.__heroFallback = reason;
}

function proveLiveFrame(renderer) {
  try {
    const gl = renderer.getContext();
    if (!gl || gl.isContextLost()) return { ok: false, why: 'context-lost' };
    const bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight;
    if (bw < 32 || bh < 32) return { ok: false, why: 'empty-buffer', bw, bh };
    const { calls, triangles } = renderer.info.render;
    if (calls < 1 || triangles < 10) return { ok: false, why: 'no-geometry', calls, triangles };
    const px = new Uint8Array(4);
    let maxA = 0, maxRGB = 0, lit = 0;
    for (const fy of [.32, .44, .56, .66, .74]) {
      for (const fx of [.32, .42, .50, .58, .68]) {
        const x = Math.min(bw - 1, Math.max(0, (bw * fx) | 0));
        const y = Math.min(bh - 1, Math.max(0, (bh * fy) | 0));
        gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (px[3] > maxA) maxA = px[3];
        const lum = Math.max(px[0], px[1], px[2]);
        if (lum > maxRGB) maxRGB = lum;
        if (px[3] >= 200 && lum >= 30) lit++;
      }
    }
    const ok = maxA >= 200 && maxRGB >= 45 && lit >= 3;
    return { ok, bw, bh, calls, triangles, maxA, maxRGB, lit, why: ok ? 'proven' : 'blank-frame' };
  } catch (e) {
    return { ok: false, why: String(e?.message || e) };
  }
}

async function start() {
  const opened = document.documentElement.classList.contains('opened');   // the opening has already brought the light up
  const settled = document.documentElement.classList.contains('settled'); // refresh or return: go straight to settled state
  const canvas = $('c');
  if (!canvas) { fallbackToStill('no-canvas', null, null); return; }
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    fallbackToStill('no-webgl', null, canvas); return;
  }
  const initGl = renderer.getContext();
  if (!initGl || initGl.isContextLost()) { fallbackToStill('no-webgl', renderer, canvas); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const tex = async (n, ...o) => texture(await asset(n), ...o);
  const [glb, print, normal, mask, ao, lacquer] = await Promise.all([asset('keping.glb'),
    tex('print.webp', true), tex('normal.webp'), tex('mask.webp'), tex('ao.webp'), tex('lacquer.webp', true, true)]);
  U.uMask.value = mask;
  const model = meshes(glb);

  const scene = new THREE.Scene(); scene.environment = studio(renderer);
  const camera = new THREE.PerspectiveCamera(26, 1, .1, 40);
  const body = new THREE.MeshPhysicalMaterial({ map: lacquer, color: '#ffffff', roughness: .4, clearcoat: .7, clearcoatRoughness: .14, envMapIntensity: 1.15 });
  const mats = { Face: printMaterial({ print, normal, ao }), Body: body, Seam: goldMaterial() };
  const piece = new THREE.Group(), part = {};
  for (const name of ['Face', 'Body', 'Seam']) {
    const m = part[name] = model[name]; m.material = mats[name]; m.castShadow = m.receiveShadow = true; piece.add(m);
  }
  const byobu = createByobu(lacquer); scene.add(piece, byobu.group);
  // look: a = approved background, d = lifted light and dust, e = d with the distant pieces
  const dust = createDust(scene); let look = 'e', air = home?.air || 0, shards = null;

  const key = new THREE.SpotLight('#ffd9a6', 1, 8, rad(21), 1, 2);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .004;
  key.shadow.camera.near = .6; key.shadow.camera.far = 5;
  const low = new THREE.PointLight('#f3c79a', 3.2, 6, 2); low.position.set(2, -.6, -.2);
  const under = new THREE.PointLight('#ffc78c', 1.8, 6, 2); under.position.set(.2, -1.9, -.1);
  // Wide raking light for the whole picture. It is dark in the hero, so the living piece keeps its approved light.
  const rake = new THREE.DirectionalLight('#ffdcae', 0);
  rake.castShadow = true; rake.shadow.mapSize.set(2048, 2048); rake.shadow.radius = 4; rake.shadow.bias = -.0008; rake.shadow.normalBias = .01;
  Object.assign(rake.shadow.camera, { left: -5, right: 6.4, top: 3.4, bottom: -3.4, near: 1, far: 16 });
  const fill = new THREE.HemisphereLight('#f6e6cb', '#3a2a20', 0);   // board only: keeps faces and colour out of the dark
  const payoffGlow = new THREE.PointLight('#ffd47e', 0, 5.2, 1.8);  // warm kintsugi bloom when visitor seats the loose piece
  scene.add(key, key.target, low, under, rake, rake.target, fill, payoffGlow);

  let board = null, show = null, dirty = true, clock = 0, last = 0, rx = 0, ry = 0, vx = 0, vy = 0, px = 0, py = 0, aim = null, idleAt = 0, wasFront = 0, drag = null, picked = false;
  let gazeTl = null, back = null, intro = null, trip = null;
  const touch = () => { dirty = true; }, cur = { x: 0, y: 0, lx: 0, ly: 0, on: false };
  const L = { narrow: false, w: 1, h: 1, hero: 1.98, view: 6, lift: 0, x: 1.35, cx: .545, cy: -.89, at: { unfit: { x: 5.3, y: -2 }, loose: { x: 5.3, y: 0 }, grow: 1, half: 5, line: .012 } };

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); byobu.u.uH.value = h * renderer.getPixelRatio();
    L.w = w; L.h = h; L.narrow = w / h < .8; L.hero = Math.max(1.98, 1.37 / camera.aspect);
    // The whole picture is always in view, in the space the words leave free: the tray stands beside it, or under it on a tall window.
    const top = $('head').offsetTop + $('head').offsetHeight + 8, foot = h - $('foot').offsetTop + 8, free = Math.max(160, h - top - foot);
    L.view = L.narrow ? Math.max(8.1 / camera.aspect, 7.6 * h / free) : Math.max(4.25 * h / free, 9.8 / camera.aspect);
    const unit = h / L.view; L.x = L.narrow ? L.cx : 1.35; L.at.grow = L.narrow ? clamp(104 / unit / 1.2, 1, 2.2) : 1; L.at.line = Math.max(.012, 1.7 / unit);
    L.lift = ((top + free / 2) / h - .5) * L.view - (L.narrow ? 1.55 : 0);
    L.at.half = L.view * camera.aspect / 2; L.at.side = L.narrow ? L.cx + L.view * camera.aspect / 2 + .3 : 0;
    dust.size(L.narrow, renderer.getPixelRatio()); touch();
  }

  // Signature moment: light crosses the face, and half a second later the sockets answer.
  function answer() {
    gazeTl?.kill();
    gazeTl = gsap.timeline().to(s, { gaze: 1, duration: .75, ease: 'power3.in' }, .5).to(s, { gaze: 0, duration: 3.2, ease: 'sine.inOut' }, '+=1.1');
  }
  const idle = gsap.timeline({ repeat: -1, repeatDelay: 2.6, paused: true })
    .to(s, { light: .62, duration: 3.6, ease: 'sine.inOut' }, 3.2)
    .fromTo(s, { glint: -.3 }, { glint: 1.3, duration: 2.4, ease: 'sine.inOut' }, 5.0)
    .to(s, { light: REST, duration: 5.2, ease: 'sine.inOut' }, 8.8);

  const tray = { p: new THREE.Vector3(), q: new THREE.Euler() };
  function pose(t) {
    const P = s.P, loose = 1 - smoothstep(P, .04, .62), breathe = still.matches ? 0 : loose, e = smoothstep(P, .02, .86), view = L.hero * Math.pow(L.view / L.hero, e);
    const at = L.at, side = L.narrow ? 0 : 5.28, two = s.demo; at.loose.x = L.narrow ? L.cx - two * 1.75 : side; at.unfit.x = L.narrow ? L.cx + 1.95 : side;
    at.loose.y = L.narrow ? L.cy - 3.6 : L.cy + lerp(.12, .95, two); at.unfit.y = L.narrow ? L.cy - 3.6 : L.cy - 1.1;
    const near = drag && drag.p.i !== 24 ? clamp(2 - (drag.d ?? 9), 0, 1) * .35 + .65 : picked ? 1 : 0;      // the outline lights up the moment a piece is in the hand
    camera.position.set(lerp(0, L.x, e), lerp(L.narrow ? -.10 : 0, L.cy + L.lift, e), view / 2 / TAN); camera.updateMatrixWorld(); board?.update(P, t, at, near);
    if (board && P < .05) { board.slots.show(0); board.group.visible = false; }
    // The living piece keeps its approved pose at the top of the page and becomes the one loose piece of the board below.
    const y = breathe * (Math.sin(t * .62) * .017 + Math.sin(t * .37 + 1.3) * .011), k = smoothstep(P, .05, .88), h = board?.hero.pose || { x: at.loose.x, y: at.loose.y, z: .34, rx: -.1, ry: -.16, rz: -.07 };
    piece.position.set(lerp(breathe * Math.sin(t * .29 + .6) * .010, h.x, k), lerp(.07 * loose + y, h.y, k), lerp(0, h.z, k) + .75 * Math.sin(Math.PI * k));      // it travels in front of the gathering picture
    piece.rotation.set(lerp((rad(-15) + rx) * loose + breathe * Math.sin(t * .47 + .8) * .022, h.rx, k), lerp((rad(-19) + ry) * loose + breathe * Math.sin(t * .33) * .030, h.ry, k),
      lerp(rad(-12) * loose + breathe * Math.sin(t * .41 + 2) * .014 - ry * .12 * loose, h.rz, k));
    piece.scale.setScalar(lerp(1, board?.hero.grow || at.grow, k));
    byobu.open(smoothstep(P, .06, .9), lerp(0, 1.1, e), lerp(0, L.cy, e));
    // Gold means a finished join. Leaving the hero, the piece is loose again, so its gold draws back until a neighbour is really there.
    const keep = P > 0 ? 1.01 * (1 - smoothstep(P, .02, .30)) : 1.01, own = board?.own.reach || 0; U.uKeep.value = Math.max(keep, own); U.uHeat.value = own > keep ? board.own.hot : 0; part.Seam.visible = U.uKeep.value > .001;
    dust.window(view, camera.aspect, L.h, camera.position.x, camera.position.y);
    const m = view / L.h; cur.wx = camera.position.x + cur.x * m; cur.wy = camera.position.y + cur.y * m;
    dust.u.uCur.value.set(cur.wx, cur.wy); dust.u.uLean.value.set(cur.lx * .045 * view, cur.ly * .045 * view - P * view * .55); dust.u.uBoard.value = smoothstep(P, .3, .7);
    shards?.update(look === 'e' ? s.far * s.reveal * (1 - smoothstep(P, .10, .42)) : 0, air * .9, { x: cur.lx * .06, y: cur.ly * .06 }, camera.aspect, P);
  }
  function light() {
    const p = s.light, a = p * 1.22, B = smoothstep(s.P, .2, .85);
    // Passes over the brow, never from the front, so relief always reads.
    key.position.set(Math.sin(a) * 2.35 - .05, .45 + Math.cos(a) * 1.45, .70); key.target.position.set(-.12, .14, 0);
    key.intensity = 18 * s.reveal * (1 - .62 * B); low.intensity = 3.2 * s.reveal; under.intensity = 1.8 * s.reveal; scene.environmentIntensity = .9 * s.reveal;
    rake.position.set(L.x + Math.sin(a) * 6.2, L.cy + 2.2 + Math.cos(a) * 1.6, 3.1); rake.target.position.set(L.x, L.cy, 0);
    mats.Seam.envMapIntensity = lerp(1.9, 2.7, B); fill.intensity = .55 * B * s.reveal; rake.intensity = 4.6 * B * s.reveal; rake.shadow.autoUpdate = B > 0;
    byobu.u.uL.value.set(lerp(0, L.x, B) + Math.sin(a) * lerp(2.5, 4.8, B), lerp(0, L.cy, B) + .75, -1.15); byobu.u.uPow.value = s.reveal; byobu.u.uDemo.value = s.demo;
    const hero = 1 - smoothstep(s.P, .03, .36); byobu.u.uLift.value = look === 'a' ? 0 : lerp(.45, 1, hero); dust.show(look === 'a' ? 0 : s.reveal);
    dust.u.uL.value.copy(byobu.u.uL.value); dust.u.uT.value = air; dust.u.uHand.value = s.hand * (1 - .8 * s.gaze);
    if (board) { const u = board.slots.u; u.uL.value.copy(byobu.u.uL.value); u.uCur.value.set(cur.wx, cur.wy); u.uHand.value = s.hand; u.uDemo.value = s.demo; }
    const glow = board?.trialPayoff?.glow || 0;
    if (board) payoffGlow.position.set(board.hero.seat.x, board.hero.seat.y, 1.05);
    payoffGlow.intensity = glow * 6.5 * B * s.reveal;
    const front = Math.exp(-(p * p) / .10);
    U.uOpen.value += (front - U.uOpen.value) * (front > U.uOpen.value ? .12 : .035);
    if (front > .8 && wasFront <= .8 && !still.matches) answer();
    wasFront = front; U.uGaze.value = s.gaze; U.uGlint.value = s.glint;
  }

  // Words follow the camera. Hidden words also leave the tab order.
  const heroText = $('hero'), boardText = $('papan'), credit = $('cap').firstElementChild;
  const written = tagline($('tulis'), $('kuas'));
  function words() {
    const a = 1 - smoothstep(s.P, .03, .24), b = smoothstep(s.P, .74, .93);
    for (const [el, v] of [[heroText, a], [boardText, b]]) { el.style.opacity = v; el.style.visibility = v > .01 ? 'visible' : 'hidden'; el.inert = v < .5; }
    if (b > .25 && written.state === 'waiting') { if (still.matches || s.paused || home) written.finish(); else written.write(); }
    credit.style.opacity = Math.max(1 - smoothstep(s.P, .25, .4), smoothstep(s.P, .8, .95));
    if (show?.on && s.P < .7) show.leave();      // the pieces leave on their own feet while the visitor scrolls on
  }
  // What the board last said, kept as a key so another language can say it too.
  let said = home?.said || ['real.count'];
  const table = () => JSON.parse($('kata').textContent);
  function say(key, vars = {}) { said = [key, vars]; $('status').textContent = (table()[key] || '').replace(/\{(\w+)\}/g, (_, k) => vars[k]); }
  document.addEventListener('bahasa', () => {
    say(...said); const { view, lift } = L; size(); if (still.matches) return;      // a translated line may need more room: the board glides there
    gsap.from(L, { view, lift, duration: .5, ease: 'sine.inOut', onUpdate: touch });
  });

  function ui() {
    const on = !!show?.on, calm = still.matches, tried = !on && !!board?.trial;
    $('papan').classList.toggle('demo', on);
    $('papan').classList.toggle('tried', tried);
    $('try').hidden = $('watch').hidden = on || !board;
    $('guessCta').hidden = !tried;
    $('watch').classList.toggle('main', !tried);
    $('set').hidden = !(on && show.waiting); $('leave').hidden = !on; $('next').hidden = !(on && calm && !show.waiting);
    // Fast epochs would flood a screen reader, so only the moments that need an answer are announced.
    $('status').setAttribute('aria-live', on && !show.waiting && show.epoch > 2 && show.epoch < 25 && !calm ? 'off' : 'polite');
    gsap.to(s, { demo: on ? 1 : 0, duration: calm ? 0 : 1.1, ease: 'sine.inOut', onUpdate: touch, overwrite: 'auto' }); touch();
  }
  let busy = false;
  // The piece fits and stays with a visible gold-seam + painting-fragment preview payoff and Guess CTA.
  // Pressing Try again lifts it back to the tray so it can be tried once more.
  function attempt() {
    if (busy || show.on) return; busy = true; picked = false; $('try').disabled = true; const out = board.trial, done = () => { busy = false; $('try').disabled = false; ui(); };
    say(out ? 'real.count' : 'real.fits');
    if (out) { board.lift(still.matches, false, done); ui(); }
    else {
      board.attempt(still.matches, done);
      ui();
      if (!still.matches) {
        gsap.fromTo($('guessCta'), { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .45, ease: 'power2.out', clearProps: 'transform,opacity' });
        gsap.fromTo($('status'), { opacity: .45 }, { opacity: 1, duration: .5, ease: 'power2.out', clearProps: 'opacity' });
      }
    }
    touch();
  }

  // Grab zones sit over the loose pieces. Only they stop a touch from scrolling the page.
  const grabs = [{ el: $('grab'), get: () => !busy && board?.loose }, { el: $('grabUnfit'), get: () => show?.on && !board.set.has(24) ? board.unfit : null, idle: true }];
  const v3 = new THREE.Vector3(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.45), hit = new THREE.Vector3();
  function zones() {
    for (const g of grabs) {
      const p = g.get(), on = p && s.P > .93 && (!show.on || g.idle || show.waiting); g.el.hidden = !on; if (!on) continue;
      v3.set(p.pose.x, p.pose.y, p.pose.z).project(camera); const k = L.h / L.view * (1 + p.pose.z / camera.position.z) * (p.grow || 1);
      g.el.classList.toggle('sat', !g.idle && board.trial); g.el.classList.toggle('held', drag?.p === p || Math.hypot(p.o.x, p.o.y) > .04);   // the label belongs to the tray, not to a piece in motion
      const w = Math.max(48, p.size.x * k), h = Math.max(48, p.size.y * k);
      g.el.style.width = w + 'px'; g.el.style.height = h + 'px'; g.el.style.transform = `translate(${(v3.x * .5 + .5) * L.w - w / 2}px,${(.5 - v3.y * .5) * L.h - h / 2}px)`;
    }
  }
  const world = e => {
    const r = canvas.getBoundingClientRect(); v3.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, 0);
    ray.setFromCamera(v3, camera); return ray.ray.intersectPlane(plane, hit);
  };
  const g0 = grabs[0], end = () => { drag = null; g0.el.classList.remove('held'); }, seat = () => show.on ? show.place() : attempt();
  g0.el.addEventListener('pointerdown', e => {
    const p = g0.get(); if (!p || drag || e.button) return; e.preventDefault(); g0.el.setPointerCapture(e.pointerId); gsap.killTweensOf(p.o);
    const sat = board.trial; if (sat) { board.lift(false, true); ui(); } picked = false;
    const w = world(e), { x, y } = p.pose; drag = { p, sat, armed: !sat, cx: e.clientX, cy: e.clientY, far: 0, dx: x - w.x, dy: y - w.y, sx: x - p.o.x, sy: y - p.o.y, x, y, pull: 0 }; g0.el.classList.add('held'); touch();
  });
  g0.el.addEventListener('pointermove', e => {
    if (!drag) return; const w = world(e), { p } = drag; let x = w.x + drag.dx, y = w.y + drag.dy; drag.d = Math.hypot(x - p.seat.x, y - p.seat.y); drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy));
    if (drag.d > SNAP * 2) drag.armed = true;      // a piece that was just lifted out must leave its place before the magnet takes it again
    const pull = drag.pull = drag.armed && drag.d < PULL ? (1 - drag.d / PULL) ** 2 * .9 : 0; drag.x = lerp(x, p.seat.x, pull); drag.y = lerp(y, p.seat.y, pull); touch();
    if (drag.armed && drag.d < SNAP) { end(); seat(); }
  });
  g0.el.addEventListener('pointerup', () => {
    if (!drag) return; const { p, d, far, sat } = drag; end();
    if (far < 8) { if (sat) seat(); else { board.home(p); picked = true; say('pick'); touch(); } return; }      // a tap picks the piece; the next tap, on the outline, places it
    if (d < REACH) seat(); else { board.home(p); say('miss'); }
  });
  addEventListener('click', e => {
    if (!picked || e.target.closest?.('a,button,summary,.grab')) return; picked = false; touch();
    const p = g0.get(), w = p && s.P > .93 && world(e); if (w && Math.hypot(w.x - p.seat.x, w.y - p.seat.y) < REACH) seat();
  });
  g0.el.addEventListener('pointercancel', () => { if (drag) { const { p } = drag; end(); board.home(p); } });
  function hold(dt) {
    if (!drag) return;
    const { p, pull } = drag, k = 1 - Math.exp(-dt * 22), tx = drag.x - drag.sx, ty = drag.y - drag.sy, lean = clamp((tx - p.o.x) * .9, -.3, .3);
    p.o.x += (tx - p.o.x) * k; p.o.y += (ty - p.o.y) * k; p.o.ry += (lean * (1 - pull) - p.o.ry) * k * .5; p.o.rz += (pull * .11 - p.o.rz) * k * .5; touch();
  }
  $('try').onclick = attempt; $('watch').onclick = () => { if (busy) return; show.start(); $(still.matches ? 'next' : 'leave').focus({ preventScroll: true }); };
  $('set').onclick = () => { show.place(); $(still.matches ? 'next' : 'leave').focus({ preventScroll: true }); }; $('next').onclick = () => { show.step(); if (show.waiting) $('set').focus(); };
  $('leave').onclick = () => { show.leave(); $('watch').focus({ preventScroll: true }); };

  function frame(now) {
    if (!liveOk) return;
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, .05); last = now; hold(dt);
    if (document.hidden || ((s.paused || still.matches) && !dirty)) return;
    if (!s.paused && !still.matches) {
      clock += dt; air += dt * (1 + s.gust) * (1 - .9 * s.gaze * (1 - s.P)); if (dust.watch(dt)) size();
      // A heavy object on a soft spring: it starts late and settles late.
      vx += ((px - rx) * 9 - vx * 4.6) * dt; rx += vx * dt; vy += ((py - ry) * 9 - vy * 4.6) * dt; ry += vy * dt;
      cur.lx += (py / .30 - cur.lx) * (1 - Math.exp(-dt * 2.6)); cur.ly += (-px / .20 - cur.ly) * (1 - Math.exp(-dt * 2.6)); s.hand += ((cur.on && now - idleAt < 3200 ? 1 : 0) - s.hand) * (1 - Math.exp(-dt * 3.2));
      if (aim !== null) {
        s.light += (aim - s.light) * (1 - Math.exp(-dt * 2.1));
        if (now - idleAt > 2600) { aim = null; px = py = 0; back = gsap.to(s, { light: REST, duration: 3, ease: 'sine.inOut', onComplete: () => idle.restart() }); }
      }
      U.uBoil.value = Math.floor(clock * 9) % 997;
    }
    dirty = false; pose(clock); light(); zones(); renderer.render(scene, camera);
  }
  addEventListener('pointermove', e => {
    if (s.paused || still.matches || s.reveal < 1) return;
    const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1;
    px = y * .20; py = x * .30;
    if (e.pointerType === 'mouse') { cur.x = e.clientX - L.w / 2; cur.y = L.h / 2 - e.clientY; cur.on = true; }
    if (aim === null) { idle.pause(); back?.kill(); gsap.killTweensOf(s, 'light,glint'); gsap.to(s, { glint: -.3, duration: .3 }); }
    aim = clamp(x * 1.15, -.95, .95); idleAt = performance.now();
  }, { passive: true });

  // Pausing stops the light, the ink, the air and the preview. Scrolling and trying the piece still answer.
  const toggle = $('toggle'), word = $('word');
  function label() { toggle.textContent = table()[s.paused ? 'play' : 'pause']; }
  document.addEventListener('bahasa', label);
  function setPaused(v) { s.paused = v; document.body.classList.toggle('diam', v); for (const t of [idle, gazeTl, back, intro]) t?.paused(v); show?.pause(v); label(); touch(); }
  toggle.onclick = () => setPaused(!s.paused);
  function mode() {
    toggle.hidden = still.matches; trip?.scrollTrigger?.kill(); trip?.kill();
    const range = { trigger: '#track', start: 'top top', end: 'bottom bottom' };
    if (still.matches) {
      setPaused(false); for (const t of [gazeTl, back, intro]) t?.kill(); gsap.killTweensOf(s); idle.pause();
      Object.assign(s, { light: REST, gaze: 0, reveal: 1, glint: -.3, far: board ? 1 : 0, hand: 0, gust: 0, demo: show?.on ? 1 : 0 }); rx = ry = cur.lx = cur.ly = 0; U.uOpen.value = 0; U.uBoil.value = 0; clock = 0; gsap.set(word, { clearProps: 'all' });
      const cutTo = t => { const P = t.progress > .5 ? 1 : 0; if (P !== s.P) { s.P = P; words(); touch(); } };
      trip = { scrollTrigger: ScrollTrigger.create({ ...range, onUpdate: cutTo, onRefresh: cutTo }), kill() {} };
    } else {
      trip = gsap.fromTo(s, { P: 0 }, { P: 1, ease: 'none', onUpdate: () => { words(); touch(); }, scrollTrigger: { ...range, scrub: .6 } });
      s.reveal = 1;
      gsap.set(word, { clearProps: 'clipPath,opacity,visibility' });
      if (home || settled) { trip.scrollTrigger.refresh(); trip.scrollTrigger.getTween?.()?.progress(1); trip.progress(trip.scrollTrigger.progress); s.gust = 0; }
      else intro = gsap.timeline().fromTo(s, { gust: opened ? 6 : 12 }, { gust: 0, duration: 2.2, ease: 'power2.out' }, 0);
      document.documentElement.classList.remove('hening');
      idle.restart();
    }
    words(); touch();
  }
  still.addEventListener('change', () => { show?.leave(true); mode(); ScrollTrigger.refresh(); ui(); });
  $('see').onclick = e => {
    e.preventDefault(); const y = ScrollTrigger.maxScroll(window), done = () => $('title').focus({ preventScroll: true });
    if (still.matches) { scrollTo(0, y); setTimeout(done, 80); } else gsap.to(window, { scrollTo: { y, autoKill: true }, duration: 2.8, ease: 'power2.inOut', onComplete: () => setTimeout(done, 700) });
  };
  let liveOk = true;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); liveOk = false; fallbackToStill('context-lost', renderer, canvas); });

  // Leaving: keep the frame and the place on the page for the way back. A preview is not kept; the board behind it is.
  let kept = 0;
  function keep() {
    if (performance.now() - kept < 400 || document.hidden) return; kept = performance.now(); if (show?.on) { show.leave(true); s.demo = 0; gsap.killTweensOf(s, 'demo'); }
    said = ['real.count']; pose(clock); light(); renderer.render(scene, camera); const out = document.createElement('canvas'), k = Math.min(1, 1600 / canvas.width); out.width = canvas.width * k; out.height = canvas.height * k;
    const g = out.getContext('2d'); g.fillStyle = '#17110F'; g.fillRect(0, 0, out.width, out.height); g.drawImage(canvas, 0, 0, out.width, out.height);
    const m = { live: true, y: scrollY, w: innerWidth, h: innerHeight, P: s.P, img: out.toDataURL('image/webp', .9), a: heroText.style.opacity, b: boardText.style.opacity, said, light: s.light, clock, air, open: U.uOpen.value };
    try { sessionStorage.setItem('home', JSON.stringify(m)); } catch { delete m.img; m.live = false; try { sessionStorage.setItem('home', JSON.stringify(m)); } catch {} }
  }
  document.addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (a && !a.hreflang && a.origin === location.origin && a.pathname !== location.pathname) keep(); }, true);
  addEventListener('pagehide', keep);
  addEventListener('pageshow', e => { if (e.persisted) sessionStorage.removeItem('home'); });
  $('logo').addEventListener('click', e => { e.preventDefault(); if (still.matches) scrollTo(0, 0); else gsap.to(window, { scrollTo: { y: 0, autoKill: true }, duration: Math.min(2, .4 + scrollY / 900), ease: 'power2.inOut' }); });
  function ready() { document.body.classList.remove('returned'); if (window.__asked) { $(window.__asked).click(); window.__asked = null; } clear(); }
  function clear() { const p = $('snap'); if (p) { p.classList.add('gone'); setTimeout(() => p.remove(), 500); } }
  if (home) { s.light = home.light ?? REST; clock = home.clock || 0; U.uOpen.value = home.open || 0; }

  document.body.classList.add('live'); size(); addEventListener('resize', size); document.fonts.ready.then(size);
  mode(); pose(0); light(); renderer.compile(scene, camera); renderer.render(scene, camera);
  const proof = proveLiveFrame(renderer);
  if (!proof.ok) { fallbackToStill(proof.why, renderer, canvas); return; }
  const stillEl = $('still'); if (stillEl) stillEl.hidden = true;
  document.body.classList.add('drawn');
  window.__piece = { s, U, L, camera, dust, written, proof, look: v => { look = v; touch(); }, info: renderer.info, get board() { return board; }, get show() { return show; },
    gl: () => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } };
  requestAnimationFrame(t => { if (!liveOk) return; last = t; frame(t); if (s.P < .03) clear(); addEventListener('scroll', clear, { once: true }); });

  // The board arrives after the hero is already alive; compiled off-scene so zero outlines or pieces ever flash in the hero.
  async function loadBoard() {
    if (!liveOk) return;
    $('retry').hidden = true; if (!home) say('loading');
    try {
      const [cut, bytes] = await Promise.all([asset('papan.json'), asset('papan.webp')]), data = JSON.parse(new TextDecoder().decode(cut)), map = await texture(bytes, true); renderer.initTexture(map);
      const warmRoot = new THREE.Group();
      const b = createBoard({ data, map, lacquer: body, gold: mats.Seam, scene: warmRoot, touch }), far = createShards(data, body, warmRoot);
      b.update(1, 0, L.at, 0); const cool = b.warm(); far.update(1, 0, { x: 0, y: 0 }, 1.6, 0);
      try {
        await renderer.compileAsync(warmRoot, camera, scene);
      } finally {
        cool(); b.slots.show(0); b.group.visible = false; far.update(0, 0, { x: 0, y: 0 }, camera.aspect, 0);
      }
      if (!liveOk) return;
      scene.add(b.group, far.group);
      board = b; shards = far; show = season({ board, say, still: () => still.matches, changed: ui });
      size(); b.update(s.P, clock, L.at, 0); if (s.P < .05) { b.slots.show(0); b.group.visible = false; }
      ui(); say(...(home?.said || ['real.count']));
      if (still.matches || home || settled) s.far = 1; else gsap.to(s, { far: 1, duration: 2.2, ease: 'sine.out' });
      touch();
    } catch (e) { say('lost'); $('retry').hidden = false; }
    ready();
  }
  $('retry').onclick = loadBoard; (window.requestIdleCallback || setTimeout)(loadBoard);
}
window.__door.then(start).catch(e => { console.error(e); fallbackToStill('start-error', null, $('c')); });
