// Reads our own keping.glb: plain named meshes, one primitive each, no extensions. The general loader of three.js would
// bring materials, animation and decoders that this file does not have.
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
const KIND = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, NAME = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv' };
export function meshes(buffer) {
  const v = new DataView(buffer), n = v.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, n))), bin = 28 + n;
  const read = i => { const a = g.accessors[i], b = g.bufferViews[a.bufferView], size = SIZE[a.type], at = bin + (b.byteOffset || 0) + (a.byteOffset || 0), T = KIND[a.componentType]; return new BufferAttribute(new T(buffer.slice(at, at + a.count * size * T.BYTES_PER_ELEMENT)), size); };
  return Object.fromEntries(g.meshes.map(m => { const p = m.primitives[0], o = new BufferGeometry(); for (const k in p.attributes) if (NAME[k]) o.setAttribute(NAME[k], read(p.attributes[k])); o.setIndex(read(p.indices)); const mesh = new Mesh(o); mesh.name = m.name; return [m.name, mesh]; }));
}
