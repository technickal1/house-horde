// A small reader for animated .glb runners: one skeleton, a few skinned parts, vertex colours or a texture, named clips.
import * as THREE from './three.module.min.js';
const TYPE = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export async function readGlb(buf) {
  const v = new DataView(buf), n = v.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))), bin = 28 + n;
  const read = i => {
    const a = j.accessors[i], b = j.bufferViews[a.bufferView], T = TYPE[a.componentType], k = SIZE[a.type], at = bin + (b.byteOffset || 0) + (a.byteOffset || 0), w = T.BYTES_PER_ELEMENT, step = b.byteStride || w * k;
    if (step === w * k) return { data: new T(buf.slice(at, at + a.count * w * k)), k, norm: !!a.normalized };
    const out = new T(a.count * k); for (let q = 0; q < a.count; q++) out.set(new T(buf.slice(at + q * step, at + q * step + w * k)), q * k); return { data: out, k, norm: !!a.normalized };
  };
  const attr = i => { const r = read(i); return new THREE.BufferAttribute(r.data, r.k, r.norm); };
  const pics = await Promise.all((j.images || []).map(async im => { const b = j.bufferViews[im.bufferView], url = URL.createObjectURL(new Blob([new Uint8Array(buf, bin + (b.byteOffset || 0), b.byteLength)], { type: im.mimeType })), t = await new THREE.TextureLoader().loadAsync(url); URL.revokeObjectURL(url); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.magFilter = THREE.NearestFilter; return t; }));
  const seen = {}, names = j.nodes.map((q, i) => { const n = q.name || 'n'; return seen[n] ? n + '_' + i : (seen[n] = n); }); // a bone keeps its plain name, so one runner's moves fit another
  const at = j.nodes.findIndex(q => q.mesh !== undefined && q.skin !== undefined), skin = at < 0 ? null : j.skins[j.nodes[at].skin], parts = [];
  for (const p of skin ? j.meshes[j.nodes[at].mesh].primitives : []) {
    const g = new THREE.BufferGeometry(), A = p.attributes, m = j.materials[p.material] || {}, pbr = m.pbrMetallicRoughness || {};
    g.setAttribute('position', attr(A.POSITION)); g.setAttribute('normal', attr(A.NORMAL)); g.setAttribute('skinIndex', attr(A.JOINTS_0)); g.setAttribute('skinWeight', attr(A.WEIGHTS_0));
    if (A.TEXCOORD_0 !== undefined) g.setAttribute('uv', attr(A.TEXCOORD_0)); if (A.COLOR_0 !== undefined) g.setAttribute('color', attr(A.COLOR_0)); g.setIndex(attr(p.indices));
    parts.push({ g, name: m.name || '', map: pbr.baseColorTexture ? pics[j.textures[pbr.baseColorTexture.index].source] : null, color: pbr.baseColorFactor || [1, 1, 1] });
  }
  const inv = skin && read(skin.inverseBindMatrices).data, bind = skin ? skin.joints.map((_, i) => new THREE.Matrix4().fromArray(inv, i * 16)) : [];
  const PATH = { translation: ['position', THREE.VectorKeyframeTrack], rotation: ['quaternion', THREE.QuaternionKeyframeTrack], scale: ['scale', THREE.VectorKeyframeTrack] }, clips = {};
  for (const a of j.animations || []) clips[a.name] = new THREE.AnimationClip(a.name, -1, a.channels.filter(c => PATH[c.target.path]).map(c => { const s = a.samplers[c.sampler], [prop, K] = PATH[c.target.path], q = new K(names[c.target.node] + '.' + prop, read(s.input).data, read(s.output).data); if (s.interpolation === 'STEP') q.setInterpolation(THREE.InterpolateDiscrete); return q; }));
  // a fresh skeleton for everyone who wears this model; the shapes and clips are shared
  const nodes = () => {
    const o = j.nodes.map((q, i) => { const b = new THREE.Bone(); b.name = names[i]; if (q.matrix) new THREE.Matrix4().fromArray(q.matrix).decompose(b.position, b.quaternion, b.scale); if (q.translation) b.position.fromArray(q.translation); if (q.rotation) b.quaternion.fromArray(q.rotation); if (q.scale) b.scale.fromArray(q.scale); return b; });
    j.nodes.forEach((q, i) => (q.children || []).forEach(c => o[i].add(o[c]))); const root = new THREE.Group(); for (const i of j.scenes[j.scene || 0].nodes) root.add(o[i]);
    return { root, skeleton: new THREE.Skeleton(skin.joints.map(i => o[i]), bind.map(m => m.clone())) };
  };
  return { parts, clips, nodes };
}
