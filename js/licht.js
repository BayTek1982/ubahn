// Vorberechnetes Licht in drei Gruppen: 0 = ruhige Röhren und Tageslicht, 1 = Flackergruppe A, 2 = Flackergruppe B.
// Jede Gruppe hat eine Lichtkarte (große Flächen) und ein Lichtgitter (alles andere). Das Spiel zählt sie zusammen und dreht nur die Stärke.
import * as THREE from 'three';
import { Fn, vec3, float, uniform, texture, texture3D, uv, positionWorld, normalWorld, normalWorldGeometry, select, pow, max, dot, mix } from 'three/tsl';
import { GITTER, LICHTKARTE } from './stoffe.js';

export const staerke = [uniform(1), uniform(1), uniform(1)], indirekt = uniform(1);

export async function lichtLaden() {
  const hol = async n => { const a = await fetch('licht/' + n); if (!a.ok) throw new Error('Licht fehlt: ' + n + ''); return a; }, roh = n => n === 'karte-uv.bin' ? hol(n).then(a => a.arrayBuffer()) : hol(n + '.gz').then(a => new Response(a.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const [info, uvs, ...daten] = await Promise.all([hol('licht.json').then(a => a.json()), roh('karte-uv.bin'), ...[0, 1, 2].flatMap(i => [roh(`karte-${i}.bin`), roh(`gitter-${i}.bin`)])]);
  const [nx, ny, nz] = info.gitter.zahl, karten = [], gitter = [];
  for (let i = 0; i < 3; i++) {
    const k = new THREE.DataTexture(new Uint32Array(daten[i * 2]), info.groesse, info.groesse, THREE.RGBFormat, THREE.UnsignedInt5999Type); k.minFilter = k.magFilter = THREE.LinearFilter; k.channel = 1; k.needsUpdate = true; karten.push(k);
    const g = new THREE.Data3DTexture(new Uint16Array(daten[i * 2 + 1]), nx, ny, nz * 6); g.format = THREE.RGBAFormat; g.type = THREE.HalfFloatType; g.minFilter = g.magFilter = THREE.LinearFilter; g.needsUpdate = true; gitter.push(g);
  }
  return { info, uv: new Float32Array(uvs), karten, gitter };
}

const PI = Math.PI;
// Wie eine Kamera mit großem Umfang: grelle Stellen unter den Lampen etwas zurück, dunkle Ecken etwas hoch. 0 = Rechnung unverändert.
export const ausgleich = uniform(0.3), mitte = 0.11;
const weich = l => { const hell = dot(l, vec3(0.2126, 0.7152, 0.0722)).toVar(); return mix(vec3(hell), l, 0.4).mul(pow(max(hell, 0.0015).div(mitte), ausgleich.negate())); };   // 0,4: Farbstich vom grünen Lack im Widerschein gedämpft
const seiten = l => {   // Licht aus sechs Richtungen an diesem Ort, alle Gruppen schon zusammengezählt
  const [nx, ny, nz] = GITTER.zahl, von = vec3(...GITTER.von), weite = vec3(...GITTER.bis.map((b, i) => b - GITTER.von[i]));
  const p = positionWorld.add(normalWorldGeometry.mul(0.15)).sub(von).div(weite).clamp(0, 1).mul(vec3(nx - 1, ny - 1, nz - 1)).add(0.5).toVar();
  return seite => { const q = vec3(p.x.div(nx), p.y.div(ny), p.z.add(seite.mul(nz)).div(nz * 6)); return l.gitter.map((g, i) => texture3D(g, q).level(0).rgb.mul(staerke[i])).reduce((a, b) => a.add(b)); };
};
export const gitterLicht = l => Fn(() => {
  const n = normalWorld, lies = seiten(l), q = n.mul(n);
  return weich(lies(select(n.x.greaterThan(0), float(0), float(1))).mul(q.x).add(lies(select(n.y.greaterThan(0), float(2), float(3))).mul(q.y)).add(lies(select(n.z.greaterThan(0), float(4), float(5))).mul(q.z)).toVar()).mul(PI).mul(indirekt);
})();
export const karteLicht = l => Fn(() => weich(l.karten.map((k, i) => texture(k, uv(1)).rgb.mul(staerke[i])).reduce((a, b) => a.add(b)).toVar()).mul(PI).mul(indirekt))();
export function lichtAnlegen(materialien, l) {
  for (const [n, m] of Object.entries(materialien)) m.lightMapNode = LICHTKARTE.includes(n) ? karteLicht(l) : gitterLicht(l);
}
