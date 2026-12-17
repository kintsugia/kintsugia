// Six folding lacquer panels behind the piece. The same light that crosses the brow rakes across them.
import * as THREE from 'three';
const W = 1.62, HT = 5.05, Z = -2.2, rad = THREE.MathUtils.degToRad;

export function createByobu(tex) {
  const u = { uTex: { value: tex }, uL: { value: new THREE.Vector3() }, uPow: { value: 0 }, uH: { value: 900 }, uLift: { value: 0 }, uDemo: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `varying vec2 vUv; varying vec3 vP, vN;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D uTex; uniform vec3 uL; uniform float uPow, uH, uLift, uDemo; varying vec2 vUv; varying vec3 vP, vN;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){
        float grain = dot(texture2D(uTex, vUv * vec2(.62, 2.1)).rgb, vec3(.333));
        vec3 d = uL - vP; vec2 q = d.xy * vec2(1., .55);
        float rake = pow(max(dot(normalize(vN), normalize(d)), 0.), 1.35) * exp(-dot(q, q) / 5.2);
        float hinge = min(vUv.x, 1. - vUv.x) * ${W.toFixed(2)}, end = min(vUv.y, 1. - vUv.y) * ${HT.toFixed(2)};
        float shade = mix(.62, 1., smoothstep(0., .34, hinge));
        // Display values: resting lacquer is the page ground, the sweep adds a warm lift and nothing gold.
        vec3 c = vec3(.086, .064, .056) * shade * (.86 + .5 * grain);
        c += vec3(.118, .084, .062) * rake * uPow * (.70 + 1.1 * grain) * mix(.5, 1., smoothstep(0., .10, hinge));
        c += vec3(.060, .045, .036) * (rake * uPow + .12) * smoothstep(.016, .004, abs(min(hinge, end) - .03));
        // Hero only: the screen is lifted out of the dark so the folds read and the dust has light to cross.
        float wide = pow(max(dot(normalize(vN), normalize(d)), 0.), 1.1) * exp(-dot(q, q) / 11.);
        c += uLift * uPow * shade * (vec3(.026, .020, .017) * (.5 + grain) + vec3(.112, .084, .066) * wide * (.65 + .9 * grain));
        // Captions sit on the lowest part of the window, so light stays off it there.
        c = mix(c, min(c, vec3(.112, .083, .072)), smoothstep(.24, .12, gl_FragCoord.y / uH));
        c = mix(c, c * vec3(.58, 1.02, 1.34) + vec3(0., .010, .018), uDemo);      // the season preview happens in another light
        gl_FragColor = vec4(c + (h(gl_FragCoord.xy) - .5) / 170., 1.);
      }` });
  const group = new THREE.Group(), geo = new THREE.PlaneGeometry(W, HT);
  const panels = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(geo, mat); group.add(m); return m; });
  return { group, u, open(e, cx, cy) {
    const t = rad(50 + (8 - 50) * e), dx = W * Math.cos(t), dz = W * Math.sin(t);
    panels.forEach((m, i) => { m.position.x = (i - 2.5) * dx; m.rotation.y = (i % 2 ? -1 : 1) * t; });
    group.position.set(cx, cy, Z - dz * .2);
  } };
}
