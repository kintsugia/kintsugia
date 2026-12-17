// The board: 24 carved places, the pieces, the Unfit Piece, the seams. State and poses only; input lives in home.js.
// Two modes. "real": only receipts may set a piece, so it starts empty; a tried piece rests in its place until the visitor
// takes it out again, and is never counted or joined in gold. "demo": the season preview.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import gsap from 'gsap';

const T = .17, BEV = .007, CLEAR = .004, UNFIT = 24;
const { lerp, smoothstep, clamp } = THREE.MathUtils;
const ZERO = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }, KEYS = Object.keys(ZERO);
let seed = 24; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const wide = () => rnd() * 2 - 1, OXIDE = new THREE.Color(1.1, .22, .13);

export function pieceGeometry(points, d) {
  const pts = [];
  for (const [x, y] of points) { const l = pts.at(-1); if (!l || Math.hypot(l.x - x, l.y - y) > .011) pts.push(new THREE.Vector2(x, y)); }
  if (pts[0].distanceTo(pts.at(-1)) < .011) pts.pop();
  const c = new THREE.Box2().setFromPoints(pts), size = c.getSize(new THREE.Vector2()), mid = c.getCenter(new THREE.Vector2());
  let g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: T - 2 * BEV, bevelThickness: BEV, bevelSize: BEV, bevelOffset: -BEV - CLEAR, bevelSegments: 2, steps: 1, curveSegments: 1 });
  const uv = g.attributes.uv, pos = g.attributes.position, cap = g.groups[0];
  for (let i = cap.start; i < cap.start + cap.count; i++) uv.setXY(i, (pos.getX(i) * d.s + d.cx) / d.view[0], (d.cy - pos.getY(i) * d.s) / d.view[1]);
  g.translate(-mid.x, -mid.y, BEV - T / 2);
  g = toCreasedNormals(g, .7);
  return { g, c: mid, size };
}

// Raised repair line along a shared edge, uneven like the hero's own.
function seamGeometry(points) {
  const v = points.map(p => new THREE.Vector2(...p)), len = [0];
  for (let i = 1; i < v.length; i++) len.push(len[i - 1] + v[i].distanceTo(v[i - 1]));
  const total = len.at(-1), n = Math.max(8, Math.round(total / .012)), path = [];
  for (let i = 0, j = 0; i <= n; i++) {
    const s = total * i / n; while (j < v.length - 2 && len[j + 1] < s) j++;
    path.push(v[j].clone().lerp(v[j + 1], (s - len[j]) / (len[j + 1] - len[j] || 1)));
  }
  const knots = Array.from({ length: Math.ceil(n / 7) + 3 }, wide), K = 10, pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = path[Math.min(n, i + 2)].clone().sub(path[Math.max(0, i - 2)]).normalize(), k = i / 7, f = k % 1, e = f * f * (3 - 2 * f);
    const r = .0215 + .0042 * lerp(knots[k | 0], knots[(k | 0) + 1], e) + .0008 * wide();
    for (let j = 0; j <= K; j++) {
      const a = Math.PI * (j / K * 1.12 - .06), o = Math.cos(a) * r * 1.15;
      pos.push(path[i].x - t.y * o, path[i].y + t.x * o, T / 2 - .004 + Math.sin(a) * r); uv.push(i / n, j / K);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function faceMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: .6, roughness: .74, envMapIntensity: .07 });
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `vec4 ink = texture2D(map, vMapUv);
      diffuseColor *= vec4(ink.rgb, 1.);   // the tone rule is baked into this print`);
  };
  m.customProgramCacheKey = () => 'board-face';
  return m;
}

function seamMaterial(base) {
  const m = new THREE.MeshStandardMaterial({ color: base.color, metalness: 1, roughness: base.roughness, envMapIntensity: 2.7, side: THREE.DoubleSide });
  const u = { uFrom: { value: .5 }, uReach: { value: 0 }, uHot: { value: 0 } };
  m.defines = { ...m.defines, USE_UV: '' }; m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFrom, uReach, uHot;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat away = abs(vUv.x - uFrom) / max(uFrom, 1. - uFrom);\nif (away > uReach) discard;')
      .replace('#include <opaque_fragment>', 'outgoingLight *= 1. + uHot * (.35 + 2.2 * smoothstep(uReach - .22, uReach, away));\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'board-seam';
  return m;
}

// Empty places: a dark floor and one thin carved edge. The edge is drawn only by light: the side facing the lamp shows, and the cursor is a second, smaller lamp.
function carve(outlines, lacquer, scene) {
  const u = { uTex: { value: lacquer.map }, uL: { value: new THREE.Vector3() }, uCur: { value: new THREE.Vector2(99, 99) }, uHand: { value: 0 }, uOn: { value: 0 }, uW: { value: .012 }, uPick: { value: -1 }, uNear: { value: 0 }, uDemo: { value: 0 } };
  const opts = { uniforms: u, transparent: true, depthWrite: true, toneMapped: false, side: THREE.DoubleSide };
  const lamp = `uniform vec3 uL; uniform vec2 uCur; uniform float uOn, uHand, uPick, uNear, uDemo; varying vec2 vP; varying float vId;`;
  const fp = [], fid = [], fi = [], rp = [], rn = [], rid = [], ri = [];
  outlines.forEach((pts, id) => {
    const v = pts.map(q => new THREE.Vector2(...q)), shape = new THREE.ShapeGeometry(new THREE.Shape(v)), at = fp.length / 3, sp = shape.attributes.position;
    for (let i = 0; i < sp.count; i++) { fp.push(sp.getX(i), sp.getY(i), -T / 2 - (id === UNFIT ? -.004 : 0)); fid.push(id); } for (const k of shape.index.array) fi.push(at + k); shape.dispose();
    const n = v.length, b0 = rid.length;
    v.forEach((q, i) => { const t = v[(i + 1) % n].clone().sub(v[(i + n - 1) % n]).normalize(); for (const s of [0, 1]) { rp.push(q.x, q.y, -T / 2 + .012); rn.push(t.y, -t.x, s); rid.push(id); } const a = b0 + i * 2, b = b0 + (i + 1) % n * 2; ri.push(a, b, a + 1, b, b + 1, a + 1); });
  });
  const geo = (p, id, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('slot', new THREE.Float32BufferAttribute(id, 1)); g.setIndex(idx); return g; };
  const floor = new THREE.Mesh(geo(fp, fid, fi), new THREE.ShaderMaterial({ ...opts,
    vertexShader: `attribute float slot; varying vec2 vP; varying float vId; void main(){ vP = position.xy; vId = slot; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D uTex; ${lamp} void main(){
      float grain = clamp(1. + (dot(texture2D(uTex, vP * vec2(.13, .52) + vId * .17).rgb, vec3(.333)) / .0072 - 1.) * 2.6, .3, 2.); vec2 q = (uL.xy - vP) * vec2(1., .7), h = uCur - vP;
      float tone = .5 + .5 * fract(sin(vId * 12.9) * 43.7);
      vec3 c = vec3(.066, .047, .040) * (.82 + .36 * tone) * (.8 + .25 * grain) + vec3(.092, .064, .050) * exp(-dot(q, q) / 6.) * (.4 + .6 * grain) + vec3(.070, .054, .044) * uHand * exp(-dot(h, h) / .7) * (.5 + .5 * grain);
      c += vec3(.17, .145, .115) * uNear * step(abs(vId - uPick), .5); c = mix(c, c * vec3(.62, .98, 1.22), uDemo); gl_FragColor = vec4(c, uOn); }` }));
  const rg = geo(rp, rid, ri); rg.setAttribute('edge', new THREE.Float32BufferAttribute(rn, 3));
  const rim = new THREE.Mesh(rg, new THREE.ShaderMaterial({ ...opts,
    vertexShader: `attribute float slot; attribute vec3 edge; uniform float uW, uPick, uNear; varying vec2 vP, vN; varying float vId; void main(){ vP = position.xy; vN = edge.xy; vId = slot;
      float w = uW * (1. + 2.2 * uNear * step(abs(slot - uPick), .5));      // the place that is being aimed at gets a broader edge
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy + edge.xy * -w * edge.z, position.z, 1.); }`,
    fragmentShader: `${lamp} varying vec2 vN; void main(){
      vec2 d = uL.xy - vP, h = uCur - vP; float face = abs(dot(normalize(vN), normalize(d))), near = exp(-dot(d * vec2(1., .7), d * vec2(1., .7)) / 9.);
      float l = .20 + .62 * pow(face, 2.) * near + .55 * uHand * exp(-dot(h, h) / .55); float pick = step(abs(vId - uPick), .5);
      l = max(l, pick * mix(.62, 1., uNear)); gl_FragColor = vec4(vec3(.914, .882, .827), l * uOn); }` }));
  // The wall on the lamp's side throws a soft shadow into its own place, so each one reads as a hollow.
  const shade = new THREE.Mesh(rg, new THREE.ShaderMaterial({ ...opts, depthWrite: false,
    vertexShader: `attribute float slot; attribute vec3 edge; varying vec2 vP, vN; varying float vId, vIn; void main(){ vP = position.xy; vN = edge.xy; vIn = edge.z; vId = slot; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy - edge.xy * .11 * edge.z, position.z - .008, 1.); }`,
    fragmentShader: `${lamp} varying vec2 vN; varying float vIn; void main(){ float s = max(0., dot(normalize(vN), normalize(uL.xy - vP))); gl_FragColor = vec4(.016, .010, .008, uOn * (.12 + .75 * s) * (1. - vIn) * (1. - vIn)); }` }));
  floor.renderOrder = 1; shade.renderOrder = 2; rim.renderOrder = 3; rim.material.depthWrite = false;
  floor.visible = rim.visible = shade.visible = false;
  scene.add(floor, shade, rim);
  return { u, show: v => { u.uOn.value = v; floor.visible = rim.visible = shade.visible = v > .002; } };
}

export function createBoard({ data, map, lacquer, gold, scene, touch }) {
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const pieces = [], seams = new Map(), HERO = data.hero, total = data.pieces.length;
  const set = new Set(), down = new Set(), log = { refused: [], complete: false, tried: 0 }, own = { reach: 0, hot: 0 };      // own: the gold edge modelled on the hero piece itself
  // Trial payoff (real board preview when visitor seats the loose piece): seals gold around all 4 edges + softly reveals adjacent painting fragments.
  const trialPayoff = { seam: 0, hot: 0, glow: 0 };
  const trialSeams = [];
  let mode = 'real', loose = null, trial = false;      // trial: the hero piece rests in its place as the visitor's own try

  data.pieces.concat({ p: data.gap }).forEach((d, i) => {
    const b = new THREE.Box2().setFromPoints(d.p.map(q => new THREE.Vector2(...q))), base = { i, no: 0, grow: 1, part: 1, phase: rnd() * 6.28, o: { ...ZERO }, pose: { ...ZERO } };
    if (i === HERO) { pieces.push({ ...base, size: b.getSize(new THREE.Vector2()), seat: { ...ZERO } }); return; }
    const wall = lacquer.clone(); wall.roughness = .68; wall.specularIntensity = .35;   // matte cut walls, or flat facets flash white
    const { g, c, size } = pieceGeometry(d.p, data), mesh = new THREE.Mesh(g, [faceMaterial(map), wall]);
    mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; group.add(mesh);
    const dx = c.x - .58, dy = c.y, dist = Math.hypot(dx, dy) || 1, unit = { x: dx / dist, y: dy / dist };
    // Where a piece waits unseen, and where it hangs when the whole picture gathers for a moment: near its place, never in it.
    pieces.push({ ...base, mesh, size, dist, unit, seat: { ...ZERO, x: c.x, y: c.y }, wait: { z: .55 + rnd() * .5, rx: wide() * .6, ry: wide() * .7, rz: wide() * .6 }, hang: { x: .58 + dx * 1.07, y: dy * 1.07, z: .12 + rnd() * .14, rx: wide() * .07, ry: wide() * .08, rz: wide() * .035 } });
  });
  const rank = pieces.filter(p => p.mesh && p.i < UNFIT).sort((a, b) => a.dist - b.dist), hero = pieces[HERO], unfit = pieces[UNFIT];
  const tray = { ...ZERO, z: .34, rx: -.10, ry: -.16, rz: -.07 }, trayU = { ...ZERO, z: .4, rx: -.16, ry: -.34, rz: .34 };
  const slots = carve(data.pieces.map(p => p.p).concat([data.gap]), lacquer, group);
  rank.forEach((p, k) => { p.late = k / rank.length; });
  let half = 5, side = 0, was0 = 0, gather = { v: 0 }; loose = hero;

  // Every new piece touches one that is already set, so from the second piece on each join can be gold.
  const near = i => data.edges.flatMap(e => e.a === i ? [e.b] : e.b === i ? [e.a] : []);
  const heroNeighbors = new Set(near(HERO));
  const heroEdges = data.edges.filter(e => e.a === HERO || e.b === HERO);
  function ensureTrialSeams() {
    if (trialSeams.length) return;
    for (const e of heroEdges) {
      // Skip HERO-(HERO+1) because the hero piece carries its own modelled 3D gold edge along that side.
      if (e.a === HERO && e.b === HERO + 1) continue;
      const m = new THREE.Mesh(seamGeometry(e.p), seamMaterial(gold));
      m.castShadow = true; m.visible = false;
      group.add(m);
      trialSeams.push(m);
    }
  }
  function clearTrialPayoff(instant) {
    gsap.killTweensOf(trialPayoff);
    if (instant) { trialPayoff.seam = trialPayoff.hot = trialPayoff.glow = 0; touch(); return; }
    gsap.to(trialPayoff, { seam: 0, hot: 0, glow: 0, duration: .45, ease: 'power2.in', onUpdate: touch });
  }
  function playTrialPayoff(instant) {
    ensureTrialSeams();
    gsap.killTweensOf(trialPayoff);
    if (instant) { trialPayoff.seam = 1.01; trialPayoff.hot = .22; trialPayoff.glow = 1; touch(); return; }
    gsap.timeline({ onUpdate: touch })
      .to(trialPayoff, { seam: 1.01, duration: .9, ease: 'power2.inOut' }, 0)
      .fromTo(trialPayoff, { hot: 1 }, { hot: .22, duration: 1.1, ease: 'sine.out' }, .18)
      .to(trialPayoff, { glow: 1, duration: .95, ease: 'power2.out' }, .12);
  }
  function next() {
    for (const i of [HERO, HERO + 1, HERO + 6]) if (!set.has(i)) return pieces[i];
    return rank.find(p => !set.has(p.i) && near(p.i).some(j => set.has(j)));
  }
  // Pieces come out of the dark around the picture, each from its own side. On a tall window only from left and right, so they never cross the words.
  function away(p) {
    if (!p.unit) return { ...ZERO, x: 5.3 * (side ? 0 : 1) + side, y: -6 };
    if (side) return { ...p.wait, x: p.unit.x < 0 ? p.seat.x - half * 1.15 : p.seat.x + half * 1.15, y: p.seat.y + p.unit.y * .5 };
    const k = Math.min(p.unit.x ? 5.4 / Math.abs(p.unit.x) : 99, p.unit.y ? 4.1 / Math.abs(p.unit.y) : 99); return { ...p.wait, x: .58 + p.unit.x * Math.max(k, p.dist + 2.2), y: p.unit.y * Math.max(k, p.dist + 2.2) };
  }
  const tried = p => trial && p === hero;
  const rest = p => set.has(p.i) || tried(p) ? p.seat : p === loose ? tray : p === unfit && mode === 'demo' ? trayU : away(p);
  const keep = p => { const r = rest(p); for (const k of KEYS) p.o[k] = p.pose[k] - r[k]; };   // stay put while the resting place changes
  const settle = (p, vars) => gsap.to(p.o, { ...ZERO, overwrite: true, onUpdate: touch, ...vars });
  // A piece that goes home floats: it lifts, drifts along a wide curve, turns a little and settles. Never a jump, however far it is.
  function float(p, { delay = 0, done } = {}) {
    gsap.killTweensOf(p.o); const a = { ...p.o }, d = Math.hypot(a.x, a.y), side = a.x > 0 ? -1 : 1, up = Math.min(.75, .18 + d * .12), bow = Math.min(.8, d * .16); p.o.u = 0;
    return gsap.to(p.o, { u: 1, delay, duration: clamp(1.1 + d * .36, 1.2, 3), ease: 'sine.inOut', onUpdate() {
      const u = p.o.u, e = 1 - u, arc = Math.sin(Math.PI * u), far = d || 1; for (const k of KEYS) p.o[k] = a[k] * e;
      p.o.x += -a.y / far * bow * arc * side; p.o.y += a.x / far * bow * arc * side; p.o.z += up * arc * (1 - u * .35); p.o.rz += arc * .17 * side; p.o.ry += arc * .26 * side; p.o.rx += Math.sin(Math.PI * 2 * u) * .07; touch();
    }, onComplete() { Object.assign(p.o, ZERO); touch(); done?.(); } });
  }
  const change = (p, fn) => { gsap.killTweensOf(p.o); fn(); keep(p); };

  // Gold waits for both pieces to have landed: in a fast season the neighbour may still be in the air.
  function ignite(i, instant) {
    down.add(i);
    for (const e of data.edges) {
      if ((e.a !== i && e.b !== i) || !down.has(e.a) || !down.has(e.b)) continue;
      const id = `${e.a}-${e.b}`; if (seams.has(id)) continue;
      const mine = e.a === HERO && e.b === HERO + 1, m = mine ? null : new THREE.Mesh(seamGeometry(e.p), seamMaterial(gold));
      if (m) { m.castShadow = true; group.add(m); }
      const s = { e, m, reach: instant ? 1.01 : 0, hot: 0 }; seams.set(id, s);
      if (instant) continue;
      gsap.to(s, { reach: 1.01, duration: .82, ease: 'power2.inOut', onUpdate: touch });
      gsap.fromTo(s, { hot: 1 }, { hot: 0, duration: .62, delay: .82, ease: 'sine.out', onUpdate: touch, overwrite: false, immediateRender: true });
    }
  }
  function drop(s) { gsap.killTweensOf(s); if (s.m) { group.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); } }
  const seated = i => set.has(i) && Math.hypot(pieces[i].pose.x - pieces[i].seat.x, pieces[i].pose.y - pieces[i].seat.y, pieces[i].pose.z) < .02;

  const api = {
    group, pieces, set, seams, log, unfit, hero, next, data, slots, own, trialPayoff, HERO,
    get mode() { return mode; }, get loose() { return loose; },
    // Seams need a material compiled before the first join, or that join would stutter.
    warm() { group.visible = true; const m = new THREE.Mesh(seamGeometry(data.edges[0].p), seamMaterial(gold)); m.castShadow = true; group.add(m); for (const p of pieces) if (p.mesh) p.mesh.visible = true; return () => { group.remove(m); m.geometry.dispose(); m.material.dispose(); for (const p of pieces) if (p.mesh) p.mesh.visible = false; slots.show(0); group.visible = false; }; },
    get trial() { return trial; },
    // Real board: the piece fits and stays where the visitor put it, with a visible gold-seam & fragment-glow preview payoff.
    // On-chain state stays honest: set.size remains 0 until a real epoch finishes.
    attempt(instant, done) {
      if (mode !== 'real' || trial) return; log.tried++; const p = hero; change(p, () => { trial = true; });
      if (instant) { Object.assign(p.o, ZERO); playTrialPayoff(true); touch(); done?.(); return; }
      const d = Math.hypot(p.o.x, p.o.y);
      gsap.timeline({ onUpdate: touch, onComplete: () => { playTrialPayoff(false); done?.(); } })
        .to(p.o, { ...ZERO, z: .20, duration: clamp(.14 + d * .3, .14, 1.4), ease: d > .3 ? 'sine.inOut' : 'power3.out' })
        .to(p.o, { z: 0, duration: .11, ease: 'power3.out' });
    },
    // The visitor lifts the tried piece out again. With `carry` it stays under the hand, otherwise it floats to the tray.
    lift(instant, carry, done) {
      if (!trial) return; clearTrialPayoff(instant); change(hero, () => { trial = false; }); if (carry) return;
      if (instant) { Object.assign(hero.o, ZERO); touch(); done?.(); } else float(hero, { done });
    },
    // The season opens with the whole picture: every piece comes out of the dark, almost meets its neighbours, and leaves again. Then epoch 1.
    gather(instant) { gsap.killTweensOf(gather); gather.v = 0; if (!instant) gsap.timeline({ onUpdate: touch }).to(gather, { v: 1, duration: 1.9, ease: 'sine.out' }).to(gather, { v: 0, duration: 1.5, ease: 'sine.in' }, '+=.45'); },
    begin() { if (trial) { clearTrialPayoff(true); change(hero, () => { trial = false; }); float(hero); } mode = 'demo'; change(unfit, () => {}); settle(unfit, { duration: 1.2, delay: .5, ease: 'power2.out' }); touch(); },
    // Demo: bring the next piece to the tray, for the visitor.
    offer(instant) { const p = next(); change(p, () => { loose = p; }); if (instant) Object.assign(p.o, ZERO); else settle(p, { duration: 1.0, ease: 'power2.out' }); touch(); return p; },
    place(p, instant, quick = 1) {
      if (mode !== 'demo' || !p || set.has(p.i) || (p === unfit && !log.complete)) return false;
      change(p, () => { set.add(p.i); if (loose === p) loose = null; }); log.complete = [...set].filter(i => i < UNFIT).length === total;
      if (instant) { Object.assign(p.o, ZERO); ignite(p.i, true); touch(); return true; }
      const far = Math.hypot(p.o.x, p.o.y) > .3;
      gsap.timeline({ onUpdate: touch }).to(p.o, { ...ZERO, z: far ? .22 : .02, duration: far ? 1.05 * quick : .06, ease: 'sine.inOut' }).to(p.o, { z: 0, duration: .11, ease: 'power3.out', onComplete: () => ignite(p.i) });
      touch(); return true;
    },
    refuse(slot, instant) {
      log.refused.push(slot); gsap.killTweensOf([unfit.o, unfit]); unfit.no = 0;
      if (instant) { Object.assign(unfit.o, ZERO); touch(); return; }
      const at = pieces[slot].seat, r = rest(unfit), tilt = -r.rz;
      gsap.timeline({ onUpdate: touch }).to(unfit.o, { x: at.x - r.x, y: at.y - r.y, z: .42 - r.z, rx: -r.rx, ry: -r.ry, rz: tilt, duration: .42, ease: 'power2.inOut' })
        .to(unfit.o, { z: .24 - r.z, duration: .10, ease: 'power2.in' }).to(unfit.o, { rz: tilt + .26, duration: .09 }).to(unfit, { no: .85, duration: .12 }, '<').to(unfit.o, { rz: tilt - .12, duration: .08 })
        .to(unfit.o, { z: .8 - r.z, duration: .16, ease: 'power3.out' }).to(unfit.o, { ...ZERO, duration: .7, ease: 'power2.inOut' }, '+=.18').to(unfit, { no: 0, duration: .6 }, '<');
    },
    home(p) { float(p); },
    // Leaving the preview: gold draws back first, then the pieces lift away and the real, empty board is left.
    end(instant) {
      const was = [...set]; log.refused.length = 0; log.complete = false;
      for (const s of seams.values()) instant ? drop(s) : gsap.to(s, { reach: 0, hot: 0, duration: .5, overwrite: true, ease: 'power2.in', onUpdate: touch, onComplete: () => drop(s) });
      if (instant) seams.clear(); else { const old = [...seams.values()]; gsap.delayedCall(.6, () => { for (const [k, s] of seams) if (old.includes(s)) seams.delete(k); touch(); }); }
      gsap.killTweensOf(gather); if (instant) gather.v = 0; else gsap.to(gather, { v: 0, duration: .6, onUpdate: touch });
      unfit.no = 0; gsap.killTweensOf(unfit); for (const p of pieces) { gsap.killTweensOf(p.o); }
      const poses = pieces.map(p => ({ ...p.pose })), out = [...was, UNFIT, HERO, loose?.i]; set.clear(); down.clear(); loose = hero; mode = 'real';
      pieces.forEach((p, i) => { p.pose = poses[i]; if (instant) { Object.assign(p.o, ZERO); return; } if (!out.includes(i)) return; keep(p); if (p === hero) { float(p, { delay: .1 }); return; } const k = was.indexOf(p.i); settle(p, { duration: 1.25, delay: .45 + (k < 0 ? 0 : (was.length - k) * .03), ease: 'power2.in' }); });
      touch();
    },
    // Every gold line on show, and whether both of its pieces are really seated. The automated test reads this.
    gold: () => [...seams.values()].filter(s => s.reach > .001).map(s => ({ a: s.e.a, b: s.e.b, ok: seated(s.e.a) && seated(s.e.b) })),
    update(P, clock, at, reach) {
      half = at.half; side = at.side; trayU.x = at.unfit.x; trayU.y = at.unfit.y; tray.x = at.loose.x; tray.y = at.loose.y;
      group.visible = P > .08 || gather.v > .002;
      slots.show(P > .40 ? smoothstep(P, .40, .80) : 0); slots.u.uW.value = at.line; slots.u.uPick.value = loose && !tried(loose) ? loose.i : -1; slots.u.uNear.value = reach;
      // Every few seconds the loose piece leans toward its place.
      const lean = loose && !tried(loose) && !reach && Math.hypot(loose.o.x, loose.o.y) < .02 ? Math.max(0, Math.sin(clock * 1.25)) ** 6 * .09 : 0, fade = smoothstep(P, .62, .86);
      // Scrolling from the living piece to the board, the picture gathers out of the dark, hangs open for a moment, and parts. What stays is empty places.
      const pass = smoothstep(P, .14, .50) * (1 - smoothstep(P, .56, .86)), near = Math.max(pass, gather.v), dt = clamp(clock - was0, 0, .1); was0 = clock;
      for (const p of pieces) {
        // A piece that was just released joins the others gently, it does not snap to them.
        const loner = p.late === undefined || set.has(p.i) || p === loose; p.part = loner ? 0 : Math.min(1, p.part + dt / 1.6);
        const ready = loner ? 0 : clamp(near * 1.35 - p.late * .35, 0, 1), g = smoothstep(ready, 0, 1) * smoothstep(p.part, 0, 1);
        const r = rest(p), q = p.pose, here = p === loose || (p === unfit && mode === 'demo'), free = here && !set.has(p.i) && !tried(p), from = tried(p) ? tray : r;
        for (const n of KEYS) q[n] = (g ? lerp(r[n], p.hang[n], g) : r[n]) + p.o[n];
        if (g) { q.z = lerp(r.z, lerp(.10, p.hang.z, g), Math.min(1, g * 8)) + p.o.z; q.y += g * Math.sin(clock * .8 + p.phase) * .012; q.rz += g * Math.sin(clock * .6 + p.phase) * .008; }
        if (free) { q.y += Math.sin(clock * .7 + p.phase) * .013; q.rz += Math.sin(clock * .5 + p.phase) * .010; }
        if (p === loose && lean) { const l = Math.hypot(p.seat.x - q.x, p.seat.y - q.y) || 1; q.x += (p.seat.x - q.x) / l * lean; q.y += (p.seat.y - q.y) / l * lean; }
        // Shown closer to the eye in the tray; true size over the picture.
        const big = p === unfit ? at.grow * 1.5 : at.grow; p.grow = set.has(p.i) ? 1 : 1 + (big - 1) * (1 - smoothstep(Math.hypot(q.x - (here ? from.x : q.x), q.y - (here ? from.y : q.y)), .1, 1.2)) * (here ? 1 : 0);
        if (!p.mesh) continue;
        const moving = Math.hypot(p.o.x, p.o.y) > .02;
        const echo = mode === 'real' && heroNeighbors.has(p.i) && trialPayoff.glow > .005 && P > .62;
        p.mesh.visible = g > .004 || echo || (P > .62 && (set.has(p.i) || here || moving)); if (!p.mesh.visible) continue;
        if (echo) {
          p.mesh.scale.setScalar(1);
          p.mesh.position.set(p.seat.x, p.seat.y, -.018 * (1 - trialPayoff.glow));
          p.mesh.rotation.set(0, 0, 0);
          const halo = trialPayoff.glow * fade * (.78 + .1 * Math.sin(clock * 2.1 + p.phase));
          p.mesh.material[0].color.setRGB(halo * 1.12, halo * 1.02, halo * .86);
          p.mesh.material[1].color.setScalar(halo * .85);
          p.mesh.material[1].envMapIntensity = halo * .9;
          p.mesh.material[1].clearcoat = .25 * trialPayoff.glow;
          continue;
        }
        p.mesh.scale.setScalar(p.grow); p.mesh.position.set(q.x, q.y, q.z); p.mesh.rotation.set(q.rx, q.ry, q.rz);
        // Light belongs to the picture: a piece brightens as it comes in from the dark and dims as it goes.
        const joined = set.has(p.i), out = p.unit ? Math.hypot(q.x - p.seat.x, q.y - p.seat.y) : 0, lit = g ? g * g * g * .92 : here ? fade * 1.1 : fade * (1 - smoothstep(out, .5, 3.1));
        p.mesh.material[0].color.setScalar(lit); p.mesh.material[1].color.setScalar(lit);
        p.mesh.material[1].envMapIntensity = (joined ? 1 : .32) * lit; p.mesh.material[1].clearcoat = joined ? .35 : 0;
        if (p === unfit && p.no) p.mesh.material[0].color.lerp(OXIDE, p.no);
      }
      own.reach = own.hot = 0;
      for (const s of seams.values()) { if (!s.m) { own.reach = s.reach; own.hot = s.hot; continue; } const u = s.m.material.userData.u; u.uReach.value = s.reach; u.uHot.value = s.hot; s.m.visible = s.reach > .001 && P > .5; }
      if (mode === 'real' && trialPayoff.seam > .001 && P > .5) {
        own.reach = Math.max(own.reach, trialPayoff.seam);
        own.hot = Math.max(own.hot, trialPayoff.hot);
        for (const m of trialSeams) { const u = m.material.userData.u; u.uReach.value = trialPayoff.seam; u.uHot.value = trialPayoff.hot; m.visible = true; }
      } else {
        for (const m of trialSeams) m.visible = false;
      }
    },
  };
  return api;
}
