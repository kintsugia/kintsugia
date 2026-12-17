// Materials of the living piece, unchanged from the approved proof.
import * as THREE from 'three';

export const U = { uOpen: { value: 0 }, uGaze: { value: 0 }, uBoil: { value: 0 }, uGlint: { value: -0.3 }, uMask: { value: null }, uKeep: { value: 1.01 }, uHeat: { value: 0 } };

export async function texture(bytes, srgb, repeat) {
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { colorSpaceConversion: 'none' });
  const t = new THREE.Texture(bitmap);
  t.flipY = false; t.anisotropy = 8; t.needsUpdate = true;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Soft boxes seen only in reflections: they draw the lacquer walls and the gold.
export function studio(renderer) {
  const room = new THREE.Scene();
  const box = (x, y, z, w, h, color, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  box(-4, 2, 2, 1.4, 2.2, '#ffdcae', 7);
  box(4, -.8, -.9, .7, 2.6, '#f2cfa2', 5);
  box(.4, -4, -.4, 3, .5, '#f0d3ad', 3.6);
  box(2, 2.4, 4, .28, 2.0, '#ffe0b0', 6);
  const gen = new THREE.PMREMGenerator(renderer), map = gen.fromScene(room, .03).texture;
  gen.dispose(); return map;
}

export function printMaterial(maps) {
  const m = new THREE.MeshStandardMaterial({ map: maps.print, normalMap: maps.normal, normalScale: new THREE.Vector2(.8, .8), roughness: .74, aoMap: maps.ao, aoMapIntensity: 1, envMapIntensity: .07 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uMask; uniform float uOpen, uGaze, uBoil;
      float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`)
    .replace('#include <map_fragment>', `
      vec4 mk = texture2D(uMask, vMapUv);
      // Boiling ink: only printed lines wander, by about one printed-line width at most.
      vec2 q = vMapUv * 46. + uBoil * vec2(17.3, 9.1);
      vec2 wob = (vec2(vn(q), vn(q + 31.7)) - .5) * .0046 * mk.r;
      vec4 ink = texture2D(map, vMapUv + wob);
      float press = 1. - mk.r * (.16 + .26 * vn(vMapUv * 90. + uBoil * 5.7));
      // Contrast around the brow's own paper tone: stains, fibre and ink hold up under the light.
      float tone = clamp(pow(dot(ink.rgb, vec3(.2126, .7152, .0722)) / 0.408, .85), .55, 1.2);
      diffuseColor *= vec4(ink.rgb * press * tone, 1.);
      // Sockets: the print stays underneath. Light passing lets a little of it show, then it sinks.
      float deep = clamp(mk.b * 1.12, 0., 1.);
      float hollow = smoothstep(.10, .70, mk.g) * mix(.985, 1., deep);
      float seen = mix(.020, .046, uOpen) * (1. - .97 * uGaze);
      vec3 bowl = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .12) * vec3(.94, .97, 1.12);
      diffuseColor.rgb = mix(diffuseColor.rgb, bowl * seen, hollow);
      // While the gaze closes, shade also gathers around the rims.
      float around = textureLod(uMask, vMapUv, 6.2).g;
      diffuseColor.rgb *= 1. - .62 * uGaze * smoothstep(.02, .55, around);`)
    // No sheen inside the hollows: a dielectric highlight is what turned them brown.
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directSpecular *= 1. - .985 * hollow;
      reflectedLight.indirectSpecular *= 1. - .985 * hollow;`);
  };
  return m;
}

export function goldMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#E2B036', metalness: 1, roughness: .2, envMapIntensity: 1.9 });
  m.defines = { USE_UV: '' };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uGlint: U.uGlint, uKeep: U.uKeep, uHeat: U.uHeat });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlint, uKeep, uHeat;')
      // The gold edge draws back to its middle and out again. At full length nothing is cut, so the approved hero is untouched.
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat away = abs(vUv.x - .5) * 2.;\nif (away > uKeep) discard;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vec3(1., .66, .16) * .02;`)
      // The glint lifts the reflections already there, so the seam keeps its round form.
      .replace('#include <opaque_fragment>', `outgoingLight *= 1. + 1.5 * exp(-pow((vUv.x - uGlint) / .075, 2.)) + uHeat * (.35 + 2.2 * smoothstep(uKeep - .22, uKeep, away));
        #include <opaque_fragment>`);
  };
  return m;
}
