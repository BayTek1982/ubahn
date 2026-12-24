// Pfützen auf dem Bahnsteig: Maske (wo steht Wasser), echte Spiegelung (die Station wird gespiegelt noch einmal gezeichnet) und Tropfenringe.
import * as THREE from 'three';
import { Fn, vec2, vec3, vec4, float, reflector, positionWorld, positionLocal, cameraPosition, cameraWorldMatrix, attribute, uv, time, texture, select, length, dot, fract, floor, pow, exp, sin, clamp, smoothstep, abs, mix, interleavedGradientNoise, screenCoordinate } from 'three/tsl';

// x, z, halbe Breite, halbe Länge
export const PFUETZEN = [[1.6, -6.5, 0.9, 1.3], [2.4, -10.2, 0.6, 0.8], [-1.8, -14.5, 1.0, 1.6], [1.9, -19, 0.8, 1.1], [-2.3, -24, 0.7, 1.4], [1.2, -31, 1.1, 1.5], [-1.6, -43, 0.9, 1.7], [2.3, -49, 0.8, 1.0],
  [-2.2, -58, 1.0, 1.3], [1.5, -63.5, 0.7, 1.6], [-1.4, -72, 1.1, 1.4], [2.1, -79, 0.9, 1.2], [-2.0, -90, 0.8, 1.5], [1.4, -96, 1.0, 1.2], [-1.2, -104, 1.2, 1.6], [2.6, -106.5, 0.6, 0.9]];

export const pfuetzenMaske = (T, v) => Fn(() => {   // xy = Mitte der nächsten Pfütze, z = Tiefe (über 0 = Wasser)
  const n = texture(T.fleck, v.div(3.1).add(0.21)), f = texture(T.fleck, v.div(0.9)), q = n.w.sub(0.5).mul(1.15).add(f.x.sub(0.5).mul(0.3)).toVar(), b = vec3(0, 0, -9).toVar();
  for (const [x, z, bx, bz] of PFUETZEN) { const d = float(1).sub(length(v.sub(vec2(x, -z)).div(vec2(bx, bz)))).toVar(); b.assign(select(d.greaterThan(b.z), vec3(x, -z, d), b)); }
  return vec3(b.xy, b.z.add(q));
})();
const fresnel = (n, basis) => { const c = clamp(dot(cameraPosition.sub(positionWorld).normalize(), n), 0, 1); return basis.add(basis.oneMinus().mul(pow(c.oneMinus(), 4.2))); };

// Der Asphalt bekommt das Spiegelbild als eigenes Leuchten dazu; "vorher" ist das Leuchten, das er schon hat (Lampenglanz).
export function wasserAnlegen(S, T, szene) {
  const m = S.asphalt, r = reflector({ resolutionScale: 0.5, bounces: false, generateMipmaps: true }); r.target.rotation.x = -Math.PI / 2; r.target.position.set(0, 0.001, -55); szene.add(r.target);
  const v = vec2(positionWorld.x, positionWorld.z.negate()), p = m.pfuetze, d = v.sub(p.mitte);
  const takt = time.div(fract(p.mitte.x.mul(7.7)).mul(2.5).add(2.2)).add(fract(p.mitte.y.mul(3.3))), ph = fract(takt), versatz = vec2(sin(floor(takt).mul(12.9)), sin(floor(takt).mul(7.1))).mul(0.3), e = d.sub(versatz), le = length(e).max(0.001);
  const ring = sin(le.sub(ph.mul(0.9)).mul(75)).mul(exp(pow(le.sub(ph.mul(0.9)).div(0.075), 2).negate())).mul(ph.oneMinus()).mul(0.5);
  const welle = e.div(le).mul(ring).add(texture(T.fleck, v.div(1.4).add(time.mul(0.006))).yz.sub(0.5).mul(0.05));
  // Wasser spiegelt scharf; der feuchte Asphalt ringsum spiegelt auch, aber vom Korn zerstreut und in die Länge gezogen
  const weit = length(positionWorld.sub(cameraPosition)), nahe = float(1).div(weit.mul(0.3).add(1)), wurf = interleavedGradientNoise(screenCoordinate.add(time.mul(61))).sub(0.5);
  const scharf = r.sample(r.uvNode.add(vec2(welle.x, welle.y).mul(0.035))).level(0).rgb.mul(fresnel(vec3(0, 1, 0), float(0.05))), rau = r.sample(r.uvNode.add(vec2(p.korn.x.mul(0.10), abs(p.korn.y).mul(0.10).add(wurf.mul(0.11))).mul(nahe.add(0.25)))).level(2.6).rgb.mul(fresnel(vec3(0, 1, 0), float(0.045)).mul(0.62)).mul(p.h.mul(0.8).add(0.3)).mul(p.naesse);
  const bild = mix(rau, scharf, p.nass).mul(vec3(0.95, 0.98, 0.95));
  m.emissiveNode = m.glanzNode ? m.glanzNode.mul(p.nass.oneMinus()).add(bild) : bild; m.needsUpdate = true; S.spiegel = r; return r;
}

// Staub in der Luft: kleine Körner um die Kamera, beleuchtet vom Lichtgitter (nur nahe einer Lampe zu sehen)
export function staubAnlegen(szene, lichtNode) {
  const zahl = 2600, g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), a = new Float32Array(zahl * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('korn', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = zahl;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), k = attribute('korn', 'vec4'), raum = vec3(11, 3.6, 11);
  const zug = vec3(sin(time.mul(0.21).add(k.w.mul(40))).mul(0.2).add(time.mul(0.03)), sin(time.mul(0.17).add(k.x.mul(50))).mul(0.15).sub(time.mul(0.008)), sin(time.mul(0.19).add(k.y.mul(60))).mul(0.2));
  const mitte = fract(k.xyz.add(zug.sub(cameraPosition).div(raum))).sub(0.5).mul(raum).add(cameraPosition), gr = k.w.mul(k.w).mul(0.004).add(0.002);
  m.positionNode = mitte.add(cameraWorldMatrix.mul(vec4(positionLocal.xy, 0, 0)).xyz.mul(gr));
  const c = uv().sub(0.5), nah = length(positionWorld.sub(cameraPosition)); m.colorNode = lichtNode.mul(vec3(0.9, 0.95, 0.9)).mul(0.5); m.opacityNode = smoothstep(0.5, 0.1, length(c)).mul(0.2).mul(smoothstep(0.35, 1.0, nah)).mul(smoothstep(5.5, 3.5, nah));
  const n = new THREE.Mesh(g, m); n.frustumCulled = false; n.name = 'staub'; szene.add(n); return n;
}
