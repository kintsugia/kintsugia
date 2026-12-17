// Air of the room: fine paper dust, tumbling paper chips, a few fibres, and soft grains close to the lens.
// Four depths move at four speeds. Light makes them visible: the sweeping lamp, and the cursor as a small lantern.
// Grey bone on purpose: a warmer tone would read as gold under this light, and gold means a finished join.
import * as THREE from 'three';
const FINE = [170, 64], CHIPS = [52, 20], NEAR = [8, 3], FIBRES = [5, 2], STEPS = 14, PALE = new THREE.Color('#CFC6B8');
const common = `
  uniform vec3 uL, uCam; uniform vec2 uBox, uCur, uLean; uniform float uT, uPx, uShow, uDist, uBoard, uHand; varying float vA;
  float edge(float v, float m){ return 1. - smoothstep(m * .84, m, abs(v)); }
  // Positions live in the window, wrap inside it and fade at its border, so nothing pops in or out. Nearer things lean further.
  vec3 drift(vec3 b, vec2 v, out float keep){ vec2 box = uBox * (1. - b.z / uDist); float near = 1. / (1. - b.z * .9);
    vec2 p = b.xy * box + v * uT * uPx * near - uLean * near; p = mod(p + box, 2. * box) - box; keep = edge(p.x, box.x) * edge(p.y, box.y); return vec3(p + uCam.xy * (1. - b.z / uDist) , b.z); }
  float light(vec2 p){ vec2 q = (uL.xy - p) * vec2(1., .62) / uBox.y, h = (uCur - p) / (265. * uPx); return .34 + .80 * exp(-dot(q, q) * 1.1) + .75 * uHand * exp(-dot(h, h) * 1.6); }
  float words(vec4 c){ float y = c.y / c.w; return mix(smoothstep(-.62, -.36, y), .42 * (1. - smoothstep(.50, .66, abs(y))), uBoard); }`;
const tint = `uniform vec3 uInk; varying float vA;`;

export function createDust(scene) {
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const u = { uL: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector2(2, 1.1) }, uCur: { value: new THREE.Vector2(99, 99) }, uLean: { value: new THREE.Vector2() }, uT: { value: 0 }, uPx: { value: .002 },
    uHand: { value: 0 }, uShow: { value: 0 }, uDist: { value: 4.3 }, uBoard: { value: 0 }, uDpr: { value: 1 }, uInk: { value: PALE.clone().convertLinearToSRGB() } };
  const opts = { uniforms: u, transparent: true, depthWrite: false, toneMapped: false };
  const far = () => -.3 - r() * 1.3;

  function points(n, near) {
    const base = new Float32Array(n * 3), kind = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { base.set([r() * 2 - 1, r() * 2 - 1, near ? .5 + r() * .3 : far()], i * 3); kind.set([near ? 15 + r() * 13 : 1.7 + r() * r() * 2.9, 4 + r() * 9, -(3 + r() * 7), r()], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(base, 3)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 4));
    return new THREE.Points(g, new THREE.ShaderMaterial({ ...opts,
      vertexShader: `attribute vec4 kind; uniform float uDpr; ${common}
        void main(){ float k; vec3 p = drift(position, kind.yz, k); p.xy += uPx * 7. * vec2(sin(uT * .31 + kind.w * 40.), cos(uT * .27 + kind.w * 60.));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = (kind.x + .6) * uDpr;
          vA = uShow * k * words(gl_Position) * min(1., light(p.xy)) * ${near ? '.17 * smoothstep(.45, .8, abs(gl_Position.x / gl_Position.w)) * (1. - uBoard)' : '(.42 + .30 * kind.w)'}; }`,
      fragmentShader: `${tint} void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uInk, vA * (1. - smoothstep(${near ? '.1' : '.45'}, 1., d))); }` }));
  }
  const fine = points(FINE[0]), soft = points(NEAR[0], true);

  // Chips: torn bits of paper, five-sided, turning slowly. Edge-on they vanish; facing the light they flash pale.
  const chip = new THREE.InstancedBufferGeometry(); chip.setAttribute('position', new THREE.Float32BufferAttribute([-.52, -.30, 0, .34, -.46, 0, .56, .12, 0, .06, .50, 0, -.44, .26, 0], 3)); chip.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4]);
  const cb = [], ck = [], cs = []; for (let i = 0; i < CHIPS[0]; i++) { cb.push(r() * 2 - 1, r() * 2 - 1, i % 6 === 0 ? .25 + r() * .2 : far()); ck.push(6 + r() * r() * 13, 6 + r() * 11, -(5 + r() * 9), r() * 6.28); cs.push(.35 + r() * .75, .25 + r() * .6); }
  chip.setAttribute('base', new THREE.InstancedBufferAttribute(new Float32Array(cb), 3)); chip.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(ck), 4)); chip.setAttribute('spin', new THREE.InstancedBufferAttribute(new Float32Array(cs), 2));
  const chips = new THREE.Mesh(chip, new THREE.ShaderMaterial({ ...opts, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 base; attribute vec4 kind; attribute vec2 spin; ${common}
      void main(){ float k; vec3 p = drift(base, kind.yz, k); p.x += uPx * 16. * sin(uT * .45 + kind.w); float a = uT * spin.x + kind.w, b = uT * spin.y + kind.w * 2.;
        mat3 X = mat3(1., 0., 0., 0., cos(a), sin(a), 0., -sin(a), cos(a)), Z = mat3(cos(b), sin(b), 0., -sin(b), cos(b), 0., 0., 0., 1.); vec3 n = Z * X * vec3(0., 0., 1.);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + Z * X * position * kind.x * uPx, 1.);
        float face = pow(abs(dot(n, normalize(vec3(.35, .55, .75)))), 2.2); float clear = base.z > 0. ? smoothstep(.52, .8, abs(gl_Position.x / gl_Position.w)) : 1.;
        vA = uShow * k * clear * words(gl_Position) * min(1.15, light(p.xy)) * (.10 + .74 * face); }`,
    fragmentShader: `${tint} void main(){ gl_FragColor = vec4(uInk, min(vA, .85)); }` }));

  const at = [], par = [], idx = [];
  for (let f = 0; f < FIBRES[0]; f++) {
    const b = [r() * 2 - 1, r() * 2 - 1, -.3 - r() * .5], q = [9 + r() * 8, 4 + r() * 5, -(3 + r() * 4), r() * 6.28], spin = (r() < .5 ? -1 : 1) * (.07 + r() * .07), bend = .5 + r() * .8;
    for (let i = 0; i <= STEPS; i++) for (const s of [-1, 1]) { at.push(...b); par.push(i / STEPS * 2 - 1, s, ...q, spin, bend); }
    for (let i = 0; i < STEPS; i++) { const k = (f * (STEPS + 1) + i) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const h = new THREE.BufferGeometry(), all = new THREE.InterleavedBuffer(new Float32Array(par), 8); h.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); h.setIndex(idx);
  h.setAttribute('one', new THREE.InterleavedBufferAttribute(all, 4, 0)); h.setAttribute('two', new THREE.InterleavedBufferAttribute(all, 4, 4));
  const fibres = new THREE.Mesh(h, new THREE.ShaderMaterial({ ...opts, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 one, two; ${common}
      void main(){ float k, t = one.x, a = two.y + uT * two.z; vec3 p = drift(position, vec2(one.w, two.x), k);
        vec2 c = vec2(t, two.w * .42 * (1. - t * t) + .10 * sin(t * 5.)) * one.z, n = normalize(vec2(two.w * .84 * t - .5 * cos(t * 5.), 1.));
        c += n * one.y * .6; p.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * c * uPx;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); vA = uShow * k * words(gl_Position) * min(1., light(p.xy)) * .46 * (1. - smoothstep(.7, 1., abs(t))); }`,
    fragmentShader: `${tint} void main(){ gl_FragColor = vec4(uInk, vA); }` }));
  const layers = [fine, chips, fibres, soft]; for (const m of layers) { m.frustumCulled = false; m.renderOrder = 3; scene.add(m); }

  let quality = 1, slow = 0, phone = 0;
  return { u, get quality() { return quality; },
    size(narrow, dpr) { phone = narrow ? 1 : 0; u.uDpr.value = dpr; fine.geometry.setDrawRange(0, FINE[phone] * quality | 0); soft.geometry.setDrawRange(0, NEAR[phone] * quality | 0); chip.instanceCount = CHIPS[phone] * quality | 0; h.setDrawRange(0, FIBRES[phone] * STEPS * 6); },
    window(view, aspect, height, x, y) { u.uPx.value = view / height; u.uBox.value.set(view * aspect * .60, view * .60); u.uDist.value = view / 2 / Math.tan(.2269); u.uCam.value.set(x, y, 0); },
    show(v) { u.uShow.value = v; for (const m of layers) m.visible = v > .002 && quality > 0; },
    // Below 45 frames a second for two seconds: half the dust, then none.
    watch(dt) { slow = dt > 1 / 45 ? slow + dt : Math.max(0, slow - dt * 2); if (slow > 2 && quality) { quality = quality > .5 ? .5 : 0; slow = 0; return true; } return false; },
  };
}
