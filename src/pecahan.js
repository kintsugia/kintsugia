// Pieces of the picture that have not arrived. Far behind the living piece, blank, turning slowly, read mostly by their edges.
import * as THREE from 'three';
import { pieceGeometry } from './papan3d.js';
//        piece  x     y     z    size  tilt speeds
// On a tall window only four remain, above and below the living piece.
const TALL = [[-.44, 1.06, .20], [.50, 1.16, .15], [.54, -.60, .17], [-.52, -.66, .21]];
const FAR = [[0, -1.42, .50, -1.05, .30, .11, .07], [17, 1.34, .62, -1.35, .34, -.08, .10], [12, -1.70, -.34, -1.55, .42, .07, -.09], [5, 1.72, -.16, -.95, .24, -.12, .08], [20, .88, -.66, -1.70, .30, .10, .06], [3, -.62, .86, -1.75, .26, -.07, -.11], [23, -1.02, -.80, -.90, .17, .13, .09]];

export function createShards(data, lacquer, scene) {
  const group = new THREE.Group(), list = FAR.map(([i, x, y, z, k, a, b], n) => {
    const dim = 1 + z * .34, m = new THREE.MeshStandardMaterial({ map: lacquer.map, color: new THREE.Color('#8d8078').multiplyScalar(dim), roughness: .5, flatShading: true, envMapIntensity: .95 * dim, transparent: true, opacity: 0 });
    const mesh = new THREE.Mesh(pieceGeometry(data.pieces[i].p, data).g, m); mesh.scale.setScalar(k); group.add(mesh); return { mesh, m, x, y, z, k, a, b, n };
  });
  group.visible = false;
  if (scene) scene.add(group);
  return { group, update(show, t, lean, aspect, P) {
    group.visible = show > .002; if (!group.visible) return; const wide = Math.min(1.12, aspect / 1.6);
    for (const { mesh, m, x: fx, y: fy, z, k, a, b, n } of list) {
      const tall = wide <= .7, [x, y, size] = tall ? TALL[n] || [0, 0, 0] : [fx * wide, fy, k];
      // Scrolling down pushes the nearer ones outward past the window; the cursor shifts them less the further they are.
      const near = 1 / (1 - z * .9), out = 1 + P * 3.4 * near; mesh.visible = size > 0; mesh.scale.setScalar(size || 1);
      mesh.position.set((x + Math.sin(t * .11 + n) * .05 - lean.x * near * 1.5) * out, (y + Math.sin(t * .17 + n * 2.1) * .045 - lean.y * near * 1.5) * out, z);
      mesh.rotation.set(.5 * Math.sin(t * a + n) - .25, .75 * Math.sin(t * b + n * 1.7), n * .9 + t * a * .35); m.opacity = show;
    }
  } };
}
