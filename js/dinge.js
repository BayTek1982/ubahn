// Zug und Kleinteile: zwei abgestellte Wagen, Abfalleimer, Kabel, Plakattafeln, Namensschilder, Uhr, Signale, Schutt und Papier.
import * as THREE from 'three';
import { M, zufall } from './masse.js';
import { AUSBRUECHE } from './schaeden.js';

const G = M.gleis, SUED = -M.laenge, TS = SUED - M.tunnel.laenge, TN = M.tunnel.laenge;
export const NAME = 'Erlengrund';
// Beschriftungen und Zifferblatt malt main.js auf Flächen an diesen Stellen: [Art, x, y, z, Breite, Höhe, Drehung um die Hochachse]
export const TAFELN = [], SIGNALE = [], EIMER = [];

function wagen(b, zx, z0, z1, stirnNord, stirnSued) {
  const zg = M.zug, hb = zg.breite / 2, unten = zg.boden - 0.15, oben = zg.dach - 0.3, zm = (z0 + z1) / 2, L = z1 - z0;
  // Dach: flach gewölbtes Blech mit runden Schultern
  { const f = new THREE.Shape(), n = 16, P = []; for (let i = 0; i <= n; i++) { const w = Math.PI * i / n, c = Math.cos(w), q = Math.sin(w); P.push([Math.sign(c) * Math.pow(Math.abs(c), 0.62) * hb, oben + 0.36 * Math.pow(q, 0.72)]); } P.forEach(([x, y], i) => i ? f.lineTo(x, y) : f.moveTo(x, y)); f.closePath(); b.dazu('wagendach', new THREE.ExtrudeGeometry(f, { depth: L, bevelEnabled: false }), new THREE.Matrix4().makeTranslation(zx, 0, z0)); }
  for (let z = z0 + 1.6; z < z1 - 1; z += 2.7) { b.box('gestell', zx, oben + 0.37, z, 0.5, 0.09, 0.8); for (let k = -3; k <= 3; k++) b.box('gestell', zx, oben + 0.42, z + k * 0.1, 0.52, 0.02, 0.03); }   // Lüfter
  const tueren = [2.2, 6.5, 10.8], fenster = [[0.45, 1.5], [2.95, 5.75], [7.25, 10.05], [11.5, 12.55]], WD = 0.06, F0 = 0.95, F1 = 1.85;
  b.box('innen', zx, (unten - 0.03 + zg.boden) / 2 + 0.03, zm, zg.breite - 2 * WD, 0.12, L - 0.02);   // Fußboden
  b.box('innen', zx, oben - 0.02, zm, zg.breite - 2 * WD, 0.03, L - 0.02);
  for (const s of [-1, 1]) {
    const x = zx + s * (hb - WD / 2), xi = zx + s * (hb - WD - 0.008), oeff = [...fenster.map(([a, e]) => [a, e]), ...tueren.flatMap(t => [[t - 0.51, t - 0.11], [t + 0.11, t + 0.51]])].sort((p, q) => p[0] - q[0]);
    const wand = (ya, yb, za, zb) => { b.box('wagen', x, (ya + yb) / 2, z0 + (za + zb) / 2, WD, yb - ya, zb - za); b.box('innen', xi, (ya + yb) / 2, z0 + (za + zb) / 2, 0.012, yb - ya, zb - za); };
    wand(unten, F0, 0, L); wand(F1, oben, 0, L); let z = 0; for (const [a, e] of oeff) { wand(F0, F1, z, a); z = e; } wand(F0, F1, z, L);
    const scheibe = (za, zb) => { b.box('scheibe', x, (F0 + F1) / 2, z0 + (za + zb) / 2, 0.008, F1 - F0, zb - za); for (const y of [F0, F1]) b.box('kabel', x + s * 0.024, y, z0 + (za + zb) / 2, 0.026, 0.035, zb - za + 0.03); for (const q of [za, zb]) b.box('kabel', x + s * 0.024, (F0 + F1) / 2, z0 + q, 0.026, F1 - F0, 0.035); };
    for (const [a, e] of oeff) scheibe(a, e);
    for (const [a, e] of fenster) if (e - a > 2) { b.box('rahmen', x + s * 0.02, (F0 + F1) / 2, z0 + (a + e) / 2, 0.03, F1 - F0, 0.05); b.box('rahmen', x + s * 0.02, F1 - 0.26, z0 + (a + e) / 2, 0.028, 0.03, e - a); }
    for (const t of tueren) { for (const k of [-1, 1]) { const zt = z0 + t + k * 0.31; b.box('wagen', x + s * (WD / 2 + 0.006), 0.45, zt, 0.014, 0.92, 0.58); b.box('wagen', x + s * (WD / 2 + 0.006), 1.95, zt, 0.014, 0.14, 0.58); b.box('kabel', x + s * (WD / 2 + 0.004), 0.98, zt + k * 0.305, 0.014, 2.06, 0.018); b.rohr('handlauf', [x + s * (WD / 2 + 0.035), 0.85, zt - k * 0.235], [x + s * (WD / 2 + 0.035), 1.15, zt - k * 0.235], 0.011, 0.011, 8); }
      b.box('kabel', x + s * (WD / 2 + 0.008), 0.98, z0 + t, 0.014, 2.06, 0.03); b.box('gestell', x + s * (WD / 2 + 0.05), unten + 0.02, z0 + t, 0.1, 0.03, 1.3);
      for (const k of [-1, 1]) b.rohr('handlauf', [zx + s * (hb - 0.32), zg.boden + 0.07, z0 + t + k * 0.72], [zx + s * (hb - 0.32), oben - 0.03, z0 + t + k * 0.72], 0.016, 0.016, 8); }
    for (const [a, e] of [[0.25, 1.5], [2.95, 5.75], [7.25, 10.05], [11.5, 12.75]]) { const q = zx + s * (hb - 0.32), m = z0 + (a + e) / 2; b.box('sitz', q, 0.42, m, 0.46, 0.09, e - a); b.box('sitz', q + s * 0.2, 0.68, m, 0.07, 0.46, e - a, 0, 0, -s * 0.12); b.box('gestell', q, 0.2, m, 0.36, 0.36, e - a - 0.1); }   // Längsbänke
    b.rohr('handlauf', [zx + s * 0.62, oben - 0.2, z0 + 0.3], [zx + s * 0.62, oben - 0.2, z1 - 0.3], 0.014, 0.014, 8); for (let q = z0 + 0.8; q < z1 - 0.6; q += 0.62) b.box('kabel', zx + s * 0.62, oben - 0.31, q, 0.03, 0.2, 0.012, (Math.sin(q * 7) * 0.12), 0, 0);
    for (const y of [0.9, 0.72]) b.box('gestell', x + s * (WD / 2 + 0.004), y, zm, 0.012, 0.022, L); b.box('gestell', x + s * (WD / 2 + 0.006), unten + 0.05, zm, 0.016, 0.1, L);
  }
  for (const z of [z0 + 0.03, z1 - 0.03]) { b.box('wagen', zx, (unten + F0) / 2, z, zg.breite - 2 * WD, F0 - unten, 0.06); b.box('wagen', zx, (oben + 2.0) / 2 - 0.05, z, zg.breite - 2 * WD, oben - 1.9, 0.06); for (const k of [-1, 1]) b.box('wagen', zx + k * 0.27, 1.45, z, 0.13, 1.0, 0.06); for (const k of [-1, 1]) b.box('wagen', zx + k * (hb - 0.1), 1.45, z, 0.1, 1.0, 0.06); b.box('innen', zx, 1.0, z + Math.sign(zm - z) * 0.9, zg.breite - 2 * WD, 1.0, 0.03); }
  for (const [z, r, stirn] of [[z1, 1, stirnNord], [z0, -1, stirnSued]]) {
    if (!stirn) { b.box('kabel', zx, 0.95, z + r * 0.15, 1.3, 1.9, 0.3); continue; }   // Übergang zum nächsten Wagen
    for (const [m, br] of [[-0.755, 0.84], [0.755, 0.84], [0, 0.41]]) { const zf = z - r * 0.02; b.box('scheibe', zx + m, 1.43, zf, br, 0.95, 0.008); for (const k of [-1, 1]) { b.box('kabel', zx + m + k * br / 2, 1.43, z + r * 0.004, 0.035, 0.97, 0.03); b.box('kabel', zx + m, 1.43 + k * 0.475, z + r * 0.004, br + 0.03, 0.035, 0.03); } }
    for (const k of [-1, 1]) { const x = zx + k * 0.92, y = 0.38; for (const [h, a, d] of [[y, 0.125, 0.075], [0.68, 0.062, 0.05]]) { b.rohr('lampe', [x, h, z], [x, h, z + r * d], a, a * 0.94, 24); b.rohr('gestell', [x, h, z + r * (d - 0.01)], [x, h, z + r * (d + 0.003)], a * 0.84, a * 0.84, 24); b.rohr('schild', [x, h, z + r * (d - 0.01)], [x, h, z + r * (d + 0.008)], a * 0.74, a * 0.6, 24); } b.box('kabel', zx + k * 0.33, 0.98, z + r * 0.004, 0.018, 1.96, 0.012); b.rohr('handlauf', [zx + k * 0.42, 0.55, z + r * 0.04], [zx + k * 0.42, 1.05, z + r * 0.04], 0.012, 0.012, 8); }
    b.box('kabel', zx, 2.06, z + r * 0.006, 1.06, 0.2, 0.012); b.box('glasdunkel', zx, 2.06, z + r * 0.012, 1.0, 0.15, 0.016); b.box('gestell', zx, unten + 0.02, z + r * 0.05, zg.breite - 0.1, 0.16, 0.1); b.rohr('gestell', [zx, -0.5, z], [zx, -0.5, z + r * 0.5], 0.09, 0.09, 12); b.box('gestell', zx, -0.5, z + r * 0.55, 0.3, 0.26, 0.2); for (const k of [-1, 1]) b.rohr('kabel', [zx + k * 0.35, -0.2, z + r * 0.06], [zx + k * 0.3, -0.62, z + r * 0.2], 0.022, 0.022, 8);
  }
  b.box('gestell', zx, -0.47, zm, 2.2, 0.5, 3.4); b.box('gestell', zx - 0.6, -0.45, zm + 2.6, 0.9, 0.45, 1.0); b.box('gestell', zx + 0.6, -0.45, zm - 2.6, 0.9, 0.45, 1.0);
  for (const e of [2.2, L - 2.2]) { const zd = z0 + e; b.box('gestell', zx, -0.5, zd, 2.0, 0.22, 2.7);
    for (const dz of [-0.95, 0.95]) for (const k of [-1, 1]) { const rx = zx + k * G.spur / 2; b.rohr('gestell', [rx - 0.06, G.oberkante + 0.42, zd + dz], [rx + 0.06, G.oberkante + 0.42, zd + dz], 0.42, 0.42, 18); } }
}

export function dingeBauen(b) {
  const rz = zufall(2026), zw = (a, e) => a + (e - a) * rz(), zg = M.zug, zx = zg.seite * G.mitte;
  for (let n = 0; n < 2; n++) { const z1 = zg.vorn - n * (zg.wagen + zg.luecke); wagen(b, zx, z1 - zg.wagen, z1, n === 0, n === 1); }

  // Abfalleimer an jeder vierten Stütze
  for (let i = 2; i <= M.stuetzen; i += 4) { const x = i % 8 === 2 ? 0.45 : -0.45, z = -i * M.joch; EIMER.push({ x, z }); b.rohr('eisen', [x, 0.02, z], [x, 0.72, z], 0.16, 0.2, 12); b.rohr('gestell', [x, 0.66, z], [x, 0.74, z], 0.21, 0.21, 12); b.rohr('gestell', [x, 0, z], [x, 0.04, z], 0.1, 0.1, 8); }

  for (const s of [-1, 1]) {
    const xw = s * (M.wand - 0.045);
    // Kabel an der Wand, eines hängt herunter
    [2.68, 2.74, 2.8].forEach((y, k) => { const riss = s * (-35 - k * 22); b.stab('kabel', [xw, y, TS], [xw, y, riss], 0.028, 0.028); b.stab('kabel', [xw, y, riss + 3.2], [xw, y, TN], 0.028, 0.028); b.stab('kabel', [xw, y, riss], [xw - s * 0.25, 1.1 + k * 0.4, riss + 1.3], 0.028, 0.028); b.stab('kabel', [xw, y, riss + 3.2], [xw - s * 0.1, 2.1, riss + 2.6], 0.028, 0.028); });
    for (let z = TS + 1; z < TN; z += 2.5) b.box('gestell', xw, 2.74, z, 0.03, 0.2, 0.04);
    // Plakattafeln und Namensschilder im Wechsel
    for (let i = 0; i < 7; i++) {
      const z = -10 - i * 15 - (s > 0 ? 5 : 0);
      b.box('plakat', xw, 1.4, z, 0.02, 1.3, 2.6); for (const q of [-0.63, 0.63]) if ((i * 3 + (q > 0 ? 1 : 0) + (s > 0 ? 2 : 0)) % 4 !== 3) TAFELN.push(['plakat' + (i * 2 + (q > 0 ? 1 : 0) + (s > 0 ? 3 : 0)) % 6, xw - s * 0.0125, 1.4, z + q, 0.9, 1.24, -s * Math.PI / 2]); for (const [dy, dz, h, l] of [[0.68, 0, 0.06, 2.72], [-0.68, 0, 0.06, 2.72], [0, 1.33, 1.42, 0.06], [0, -1.33, 1.42, 0.06]]) b.box('gestell', xw - s * 0.01, 1.4 + dy, z + dz, 0.04, h, l);
      const zn = z - 7.5; b.box('schild', xw, 1.62, zn, 0.02, 0.42, 2.4); TAFELN.push(['name', xw - s * 0.012, 1.62, zn, 2.3, 0.36, -s * Math.PI / 2]);
    }
    // Signal am südlichen Tunnelmund
    const sx = s * (M.wand - 0.45), sz = SUED + 0.7; b.rohr('gestell', [sx, G.sohle, sz], [sx, 1.5, sz], 0.035, 0.035, 8); b.box('gestell', sx, 1.85, sz, 0.26, 0.7, 0.16); b.box('gestell', sx, 2.22, sz + 0.1, 0.3, 0.04, 0.3); SIGNALE.push({ x: sx, y: 2.02, z: sz + 0.085, rot: true }, { x: sx, y: 1.68, z: sz + 0.085, rot: false });
  }
  // Hängende Schilder bekommen den Namen auf beide Seiten
  for (const z of M.schilder) for (const sx of [-2.6, 2.6]) { TAFELN.push(['name', sx, 2.42, z + 0.017, 1.5, 0.34, 0], ['name', sx, 2.42, z - 0.017, 1.5, 0.34, Math.PI]); }
  // Uhr unter dem Längsträger, Wegweiser zur Treppe
  { const z = -7.5, y = 2.25; b.rohr('gestell', [0, y, z - 0.09], [0, y, z + 0.09], 0.3, 0.3, 24); b.rohr('gestell', [0, y + 0.28, z], [0, M.traeger, z], 0.025, 0.025, 8); TAFELN.push(['uhr', 0, y, z + 0.092, 0.54, 0.54, 0], ['uhr', 0, y, z - 0.092, 0.54, 0.54, Math.PI]); }
  { const z = -4.2, x = -2.2; b.box('schild', x, 2.38, z, 1.3, 0.32, 0.03); for (const dx of [-0.5, 0.5]) b.rohr('eisen', [x + dx, 2.54, z], [x + dx, M.decke, z], 0.012, 0.012, 6); TAFELN.push(['ausgang', x, 2.38, z - 0.017, 1.2, 0.26, Math.PI]); }
  TAFELN.push(['fahrkarten', (M.schalter.x0 + M.schalter.x1) / 2, M.vorhalle.boden + 2.12, M.schalter.z0 - 0.012, 1.6, 0.22, Math.PI]);

  // Schutt: abgefallene Fliesen und Mörtelbrocken am Fuß der Wände, ein paar Haufen auf dem Bahnsteig
  const haufen = (x, y, z, n, weit, quer = 0.6, hoch = 0) => {   // Trümmerkegel: große Stücke innen, Krümel und Fliesen außen
    const huegel = d => hoch * Math.max(0, 1 - d / weit) ** 1.3;
    for (let i = 0; i < n; i++) { const d = Math.pow(rz(), 1.3) * weit, g = zw(0.05, 0.13) + 0.2 * rz() ** 4 * (1 - d / weit), w = zw(0, 6.28); b.brocken('schutt', x + Math.cos(w) * d * quer, y + huegel(d) + g * 0.18, z + Math.sin(w) * d, g * zw(1, 1.7), g * zw(0.7, 1), g * zw(0.9, 1.5), rz); }
    for (let i = 0; i < n * 2; i++) { const g = zw(0.012, 0.045), d = Math.sqrt(rz()) * weit * 1.35, w = zw(0, 6.28); b.brocken('schutt', x + Math.cos(w) * d * quer, y + huegel(d) + g * 0.2, z + Math.sin(w) * d, g * 1.4, g, g * 1.2, rz); }
    for (let i = 0; i < n * 0.8; i++) { const d = Math.sqrt(rz()) * weit * 1.3, w = zw(0, 6.28), ganz = rz() < 0.35; b.box('scherbe', x + Math.cos(w) * d * quer, y + huegel(d) + 0.014 + huegel(d) * 0.1, z + Math.sin(w) * d, ganz ? 0.15 : zw(0.03, 0.1), 0.008, ganz ? 0.075 : zw(0.025, 0.07), zw(-0.3, 0.3), zw(0, 3), zw(-0.3, 0.3)); } };
  for (const [s, z, br, h] of AUSBRUECHE) { haufen(s * (M.wand - 0.55), G.sohle, -z, Math.round(22 + 26 * br * h), 0.5 + br * 0.75, 0.42, 0.16 + 0.12 * h); if (!(s > 0 && -z < zg.vorn + 1)) for (let i = 0; i < 9; i++) { const g = zw(0.03, 0.09); b.brocken('schutt', s * (M.wand - zw(0.06, 0.18)), 0.12 + g * 0.2, -z + zw(-br, br) * 0.8, g * 1.3, g, g, rz); } }
  for (const s of [-1, 1]) for (let z = SUED + 3; z < -2; z += zw(4, 9)) haufen(s * (M.wand - 0.4), G.sohle, z, 5 + Math.floor(rz() * 8), 0.9);
  for (const [x, z] of [[-3.0, SUED + 0.8], [2.2, SUED + 1.2], [0.5, -41], [-0.4, -76], [0.4, -21]]) haufen(x, 0, z, 9, 0.6);
  // Schottersteine, die aus der Bettung herausstehen
  for (let i = 0; i < 5200; i++) { const s = rz() < 0.5 ? -1 : 1, g = zw(0.03, 0.07); b.brocken('steine', s * zw(3.95, M.wand - 0.25), G.sohle + g * 0.12, zw(TS + 3, TN - 3), g * zw(1, 1.5), g, g * zw(0.8, 1.3), rz); }
  // Papier und Blätter von Zeitungen
  for (let i = 0; i < 34; i++) b.box('papier', zw(-3.2, 3.2), 0.004, zw(SUED + 1, -1), 0.21, 0.003, 0.3, 0, zw(0, 3), 0);
  for (let i = 0; i < 10; i++) b.box('papier', zw(-6.5, 6.5), M.vorhalle.boden + 0.004, zw(1, 15), 0.21, 0.003, 0.3, 0, zw(0, 3), 0);
}
