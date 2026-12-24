// Rohbau der Station: Bahnsteighalle, Gleise, Tunnelstücke, Vorhalle, Treppen und grobe Einbauten.
import * as THREE from 'three';
import { M, LAMPEN, zufall } from './masse.js';
import { dingeBauen } from './dinge.js';

const G = M.gleis, T = M.treppe, V = M.vorhalle, A = M.ausgang, SUED = -M.laenge, TS = SUED - M.tunnel.laenge, TN = M.tunnel.laenge, AZ0 = V.z1 + V.wand;
// Fliesenbänder ab Fußboden: [von, bis, Material]
const BAND_HALLE = [[0, 0.25, 'fliese'], [0.25, 0.37, 'gruen'], [0.37, 2.3, 'fliese'], [2.3, 2.42, 'gruen'], [2.42, 2.6, 'fliese']];
const BAND_VOR = [[0, 0.12, 'gruen'], [0.12, 1.2, 'fliese'], [1.2, 1.3, 'gruen'], [1.3, 2.2, 'fliese'], [2.2, 2.3, 'gruen']];
const D = 0.04;   // Fliesen stehen 4 cm vor der Wand

export function halleBauen(b) {
  // Lange Kästen werden längs in Stücke bis 5 m geteilt (Grenzen auf dem 5-m-Raster): so kann die Lichtkarte verdeckte Stücke weglassen.
  const box = (m, x0, x1, y0, y1, za, zb) => { const z0 = Math.min(za, zb), z1 = Math.max(za, zb); let a = z0; while (a < z1 - 1e-6) { let e = Math.min(z1, (Math.floor(a / 5 + 1e-6) + 1) * 5); if (z1 - e < 0.5) e = z1; b.box(m, (x0 + x1) / 2, (y0 + y1) / 2, (a + e) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), e - a); a = e; } };
  // Fliesen auf einer Wand, die in x-Richtung schaut (seite = +1: Wandfläche bei x, Raum liegt bei größerem x)
  const fliesenX = (x, seite, z0, z1, y, baender) => { for (const [u, o, m] of baender) box(m, x, x + seite * D, y + u, y + o, z0, z1); };
  const fliesenZ = (z, seite, x0, x1, y, baender) => { for (const [u, o, m] of baender) box(m, x0, x1, y + u, y + o, z, z + seite * D); };

  // ---- Bahnsteig
  box('asphalt', -3.4, 3.4, -0.25, 0, SUED, 0);
  for (const s of [-1, 1]) { box('kante', s * 3.4, s * M.halb, -0.25, 0, SUED, 0); box('beton', s * 3.7, s * 3.85, G.sohle, -0.25, SUED, 0); }
  box('beton', -3.7, 3.7, G.sohle, -0.25, SUED, SUED + 0.2);

  // ---- Gleiströge mit Schotter, Schwellen, Schienen, Stromschiene; Wände
  for (const s of [-1, 1]) {
    box('schotter', s * 3.85, s * M.wand, G.sohle - 0.3, G.sohle, TS, TN);
    const mx = s * G.mitte;
    for (let z = TS + 0.3; z < TN; z += 0.65) b.box('schwelle', mx, G.schwelle - 0.055, z, 2.4, 0.16, 0.24);
    for (const r of [-1, 1]) { const rx = mx + r * G.spur / 2; for (const [dy, br, ho] of [[-0.018, 0.07, 0.036], [-0.07, 0.018, 0.075], [-0.116, 0.13, 0.022]]) b.stab('schiene', [rx, G.oberkante + dy, TS], [rx, G.oberkante + dy, TN], br, ho);
      for (let z = TS + 0.3; z < TN; z += 0.65) { b.box('schiene', rx, G.oberkante - 0.122, z, 0.3, 0.018, 0.16); for (const q of [-1, 1]) b.rohr('schiene', [rx + q * 0.085, G.oberkante - 0.115, z], [rx + q * 0.085, G.oberkante - 0.075, z], 0.02, 0.016, 6); } }
    const sx = s * G.stromschiene;
    b.stab('schiene', [sx, -0.78, TS], [sx, -0.78, TN], 0.07, 0.09); b.stab('holz', [sx, -0.70, TS], [sx, -0.70, TN], 0.16, 0.03);
    for (let z = TS + 1; z < TN; z += 5) b.box('eisen', sx + s * 0.06, -0.9, z, 0.1, 0.3, 0.08);
    // Wand hinter dem Gleis: in der Halle gefliest, im Tunnel roher Beton
    box('beton', s * M.wand, s * (M.wand + 0.4), G.sohle - 0.3, M.decke + 0.3, TS, TN);
    fliesenX(s * M.wand, -s, SUED, 0, 0, BAND_HALLE); box('beton', s * (M.wand - 0.04), s * (M.wand - 0.2), G.sohle, 0.12, SUED, 0); box('beton', s * M.wand, s * (M.wand - D), G.sohle, 0, SUED, 0); box('putz', s * M.wand, s * (M.wand - 0.02), 2.6, M.decke, SUED, 0);
    // Tunnelstücke: Decke, Sturz am Portal, dunkles Ende
    for (const [z0, z1] of [[TS, SUED], [0, TN]]) box('beton', s * M.halb, s * M.wand, M.tunnel.decke, M.tunnel.decke + 0.27, z0, z1);   // 3 cm Luft zum Boden der Vorhalle: lägen beide genau aufeinander, bliebe er in der Lichtrechnung schwarz
    box('beton', s * M.halb, s * M.wand, 2.75, M.decke, SUED - 0.35, SUED); box('beton', s * M.halb, s * M.wand, 2.75, M.tunnel.decke, 0, 0.35);
    box('dunkel', s * 3.85, s * M.wand, G.sohle, M.tunnel.decke, TS - 0.2, TS); box('dunkel', s * 3.85, s * M.wand, G.sohle, M.tunnel.decke, TN, TN + 0.2);
  }
  // Mauer zwischen den Tunneln (Süd) mit gefliester Stirnwand zum Bahnsteig
  box('beton', -M.halb, M.halb, G.sohle - 0.3, M.decke, TS, SUED); fliesenZ(SUED, 1, -M.halb, M.halb, 0, BAND_HALLE); box('putz', -M.halb, M.halb, 2.6, M.decke, SUED, SUED + 0.02);
  // Nord: Mauern neben und hinter der Treppe, Stirnwand gefliest
  for (const s of [-1, 1]) { box('beton', s * T.halb, s * M.halb, G.sohle - 0.3, M.tunnel.decke, 0, TN); fliesenZ(0, -1, s * T.halb, s * M.halb, 0, BAND_HALLE); box('putz', s * T.halb, s * M.halb, 2.6, M.decke, 0, -0.02); fliesenX(s * T.halb, -s, 0, T.laenge, 0, [[0, V.boden, 'fliese']]); }
  box('beton', -T.halb, T.halb, G.sohle - 0.3, M.tunnel.decke, T.laenge, TN);

  // ---- Decke, Träger, Stützen
  box('decke', -M.wand - 0.4, M.wand + 0.4, M.decke, M.decke + 0.3, SUED, 0);
  b.stab('eisen', [0, (M.traeger + M.decke) / 2, SUED], [0, (M.traeger + M.decke) / 2, 0], 0.36, M.decke - M.traeger);
  b.stab('eisen', [0, M.traeger + 0.015, SUED], [0, M.traeger + 0.015, 0], 0.5, 0.03);
  // aufgenietete Winkel: Leisten oben und unten an den Trägerseiten, dazwischen Steifen
  for (const k of [-1, 1]) for (let z = SUED; z < -0.1; z += 5) { const e = k * 0.186, m = new THREE.Vector3(1, 0, 0); for (const y of [M.traeger + 0.085, M.decke - 0.055]) b.stab('eisen', [e, y, z], [e, y, z + 5], 0.11, 0.012, m); for (const d of [1.25, 2.5, 3.75]) b.stab('eisen', [e, M.traeger + 0.14, z + d], [e, M.decke - 0.11, z + d], 0.1, 0.012, m); }
  for (let i = 0; i <= M.stuetzen + 1; i++) {
    const z = Math.max(SUED + 0.22, Math.min(-0.22, -i * M.joch)), y = (M.quertraeger + M.decke) / 2, m = new THREE.Vector3(0, 0, 1);
    b.stab('eisen', [-M.wand, y, z], [M.wand, y, z], 0.24, M.decke - M.quertraeger); b.stab('eisen', [-M.wand, M.quertraeger + 0.012, z], [M.wand, M.quertraeger + 0.012, z], 0.42, 0.025);
    for (const k of [-1, 1]) for (const s of [-1, 1]) { const e = z + k * 0.126, xa = s * 0.2, xb = s * M.wand; for (const q of [M.quertraeger + 0.07, M.decke - 0.05]) b.stab('eisen', [xa, q, e], [xb, q, e], 0.09, 0.012, m); for (let d = 1.3; d < 7.6; d += 1.25) b.stab('eisen', [s * d, M.quertraeger + 0.115, e], [s * d, M.decke - 0.095, e], 0.09, 0.012, m); }
  }
  for (let i = 1; i <= M.stuetzen; i++) {   // genietete Kastenstützen: vier Bleche, zwei stehen über; Fuß mit Steinsockel, Kopf mit Konsolen
    const z = -i * M.joch, h = M.stuetze / 2, X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
    for (const k of [-1, 1]) { b.stab('eisen', [0, 0, z + k * (h - 0.012)], [0, M.traeger, z + k * (h - 0.012)], M.stuetze, 0.024, Z); b.stab('eisen', [k * 0.15, 0, z], [k * 0.15, M.traeger, z], M.stuetze - 0.05, 0.02, X); for (const e of [-1, 1]) b.stab('eisen', [k * 0.166, 0.2, z + e * 0.1], [k * 0.166, M.traeger - 0.2, z + e * 0.1], 0.09, 0.012, X); }
    b.box('beton', 0, 0.03, z, 0.62, 0.06, 0.62); b.stab('eisen', [-0.24, 0.075, z], [0.24, 0.075, z], 0.48, 0.03);
    for (const k of [-1, 1]) { b.stab('eisen', [-0.2, 0.17, z + k * (h + 0.008)], [0.2, 0.17, z + k * (h + 0.008)], 0.16, 0.016, Z); b.stab('eisen', [k * (h + 0.012), 0.17, z - 0.18], [k * (h + 0.012), 0.17, z + 0.18], 0.16, 0.016, X); b.stab('eisen', [-0.2, M.traeger - 0.13, z + k * (h + 0.01)], [0.2, M.traeger - 0.13, z + k * (h + 0.01)], 0.24, 0.02, Z); b.stab('eisen', [k * (h + 0.014), M.traeger - 0.13, z - 0.18], [k * (h + 0.014), M.traeger - 0.13, z + 0.18], 0.24, 0.02, X); }
    b.stab('eisen', [-0.25, M.traeger - 0.012, z], [0.25, M.traeger - 0.012, z], 0.5, 0.024);
  }

  // ---- Treppe vom Bahnsteig zur Vorhalle
  const st = T.laenge / T.stufen, sh = V.boden / T.stufen;
  for (let i = 0; i < T.stufen; i++) box('stufe', -T.halb, T.halb, -0.2, (i + 1) * sh, i * st, (i + 1) * st);
  const lauf = (x, z0, y0, z1, y1, pfosten) => { b.rohr('handlauf', [x, y0 + 0.95, z0], [x, y1 + 0.95, z1], 0.025); for (let k = 0; k <= pfosten; k++) { const t = k / pfosten, z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t; b.rohr('handlauf', [x, y, z], [x, y + 0.95, z], 0.02, 0.02, 8); } };
  lauf(0, 0.15, sh, T.laenge - 0.15, V.boden, 5);

  // ---- Vorhalle
  const vb = V.boden, vd = V.decke, W = V.halb + V.wand;
  box('boden', -W, -T.halb, vb - 0.3, vb, 0, AZ0); box('boden', T.halb, W, vb - 0.3, vb, 0, AZ0); box('boden', -T.halb, T.halb, vb - 0.3, vb, T.laenge, AZ0);
  box('decke', -W, W, vd, vd + 0.3, -V.wand, AZ0);
  for (const s of [-1, 1]) { box('putz', s * V.halb, s * W, vb, vd, 0, AZ0); fliesenX(s * V.halb, -s, 0, V.z1, vb, BAND_VOR); }
  box('putz', -W, W, vb, vd, -V.wand, 0); fliesenZ(0, 1, -V.halb, -T.halb, vb, BAND_VOR); fliesenZ(0, 1, T.halb, V.halb, vb, BAND_VOR); fliesenZ(0, 1, -T.halb, T.halb, vb, BAND_VOR);
  box('putz', -W, A.x0, vb, vd, V.z1, AZ0); box('putz', A.x1, W, vb, vd, V.z1, AZ0); box('putz', A.x0, A.x1, vb + 2.5, vd, V.z1, AZ0);
  fliesenZ(V.z1, -1, -V.halb, A.x0, vb, BAND_VOR); fliesenZ(V.z1, -1, A.x1, V.halb, vb, BAND_VOR);
  // Geländer um das Treppenloch
  for (const s of [-1, 1]) { const x = s * (T.halb + 0.03); for (const y of [0.5, 1.0]) b.rohr('handlauf', [x, vb + y, 0.05], [x, vb + y, T.laenge], 0.022); for (let z = 0.05; z <= T.laenge + 0.01; z += 0.85) b.rohr('handlauf', [x, vb, z], [x, vb + 1.0, z], 0.02, 0.02, 8); }
  // Fahrkartenhäuschen und Sperre
  const s = M.schalter; box('fliese', s.x0, s.x1, vb, vb + s.hoehe, s.z0, s.z1); box('gruen', s.x0 - 0.02, s.x1 + 0.02, vb + 0.95, vb + 1.05, s.z0 - 0.02, s.z1 + 0.02); box('glasdunkel', s.x0 + 0.5, s.x1 - 0.5, vb + 1.1, vb + 1.95, s.z0 - 0.03, s.z0); box('holz', s.x0 + 0.4, s.x1 - 0.4, vb + 1.04, vb + 1.08, s.z0 - 0.25, s.z0);
  let x = -V.halb; for (const [a, e] of [...M.sperre.luecken, [V.halb, V.halb]]) {
    const von = x, bis = x < s.x0 && a > s.x0 ? s.x0 : a, n = Math.max(1, Math.ceil((bis - von) / 1.2));
    if (bis > von) { for (const y of [0.5, 1.0]) b.rohr('handlauf', [von, vb + y, M.sperre.z], [bis, vb + y, M.sperre.z], 0.022); for (let k = 0; k <= n; k++) { const px = von + (bis - von) * k / n; b.rohr('handlauf', [px, vb, M.sperre.z], [px, vb + 1.0, M.sperre.z], 0.02, 0.02, 8); } }
    x = e; }
  b.box('holz', M.sperre.luecken[1][0] + 0.45, vb + 0.55, M.sperre.z + 0.35, 0.9, 0.9, 0.04, 0, 0.9, 0);   // halb offene Holztür

  // ---- Treppe zur Straße mit Scherengitter
  const as = A.laenge / A.stufen, ah = (A.strasse - vb) / A.stufen, az1 = AZ0 + A.laenge;
  for (let i = 0; i < A.stufen; i++) box('stufe', A.x0, A.x1, vb - 0.3, vb + (i + 1) * ah, AZ0 + i * as, AZ0 + (i + 1) * as);
  box('stufe', A.x0, A.x1, vb - 0.3, A.strasse, az1, A.ende);
  for (const [xa, xb, sr] of [[A.x0 - 0.3, A.x0, 1], [A.x1 + 0.3, A.x1, -1]]) { box('beton', xa, xb, vb - 0.3, A.bruestung, AZ0, A.ende + 0.3); fliesenX(xb, sr, AZ0, A.ende, vb, [[0, A.bruestung - vb - 0.25, 'fliese'], [A.bruestung - vb - 0.25, A.bruestung - vb - 0.13, 'gruen']]); }
  box('beton', A.x0 - 0.3, A.x1 + 0.3, vb - 0.3, A.bruestung, A.ende, A.ende + 0.3);
  box('decke', A.x0 - 0.3, A.x1 + 0.3, vd, vd + 0.3, AZ0, AZ0 + 2.2);   // kurzes Stück Decke, danach offen zum Himmel
  box('beton', A.x0 - 0.3, A.x1 + 0.3, vd + 0.3, A.bruestung, AZ0 + 1.9, AZ0 + 2.2);   // Brüstung an der vierten Seite der Öffnung
  lauf((A.x0 + A.x1) / 2, AZ0 + 0.15, vb + ah, az1 - 0.1, A.strasse, 5);
  const gz = A.gitter, gy0 = A.strasse, gy1 = A.strasse + 2.1;
  for (const y of [gy0 + 0.03, gy1]) b.stab('gitter', [A.x0, y, gz], [A.x1, y, gz], 0.04, 0.05);
  for (let k = 0; k < 12; k++) { const xa = A.x0 + k * 0.25, xb = xa + 0.25; b.stab('gitter', [xa, gy0, gz], [xb, gy1, gz], 0.012, 0.03); b.stab('gitter', [xb, gy0, gz + 0.02], [xa, gy1, gz + 0.02], 0.012, 0.03); b.stab('gitter', [xa, gy0, gz + 0.01], [xa, gy1, gz + 0.01], 0.012, 0.03); }

  // ---- Einbauten auf dem Bahnsteig
  haeuschen(b); for (const k of M.baenke) bank(b, k);
  for (const z of M.schilder) for (const sx of [-2.6, 2.6]) { b.box('schild', sx, 2.42, z, 1.6, 0.42, 0.03); for (const e of [-1, 1]) { b.box('rahmen', sx, 2.42 + e * 0.22, z, 1.68, 0.035, 0.06); b.box('rahmen', sx + e * 0.82, 2.42, z, 0.035, 0.42, 0.06); } for (const dx of [-0.65, 0.65]) b.rohr('eisen', [sx + dx, 2.66, z], [sx + dx, M.decke, z], 0.012, 0.012, 6); }
  // Lampengehäuse (die leuchtende Röhre selbst entsteht in main.js)
  for (const p of LAMPEN) {
    const q = p.quer, d = (p.ort === 'halle' ? M.decke : V.decke), L = (laengs, dy, l, h, br) => b.box('lampe', p.x + (q ? laengs : 0), p.y + dy, p.z + (q ? 0 : laengs), q ? l : br, h, q ? br : l);
    L(0, 0.055, 1.34, 0.045, 0.09); L(0, 0.034, 1.3, 0.008, 0.13); for (const e of [-1, 1]) { L(e * 0.655, 0.012, 0.035, 0.09, 0.075); }
    for (const e of [-0.48, 0.48]) { const x = p.x + (q ? e : 0), z = p.z + (q ? 0 : e), n = Math.max(3, Math.round((d - p.y - 0.08) / 0.034)); for (let k = 0; k < n; k++) { const y = p.y + 0.08 + (k + 0.5) * (d - p.y - 0.08) / n; b.box('gestell', x, y, z, k % 2 ? 0.022 : 0.006, 0.042, k % 2 ? 0.006 : 0.022); } b.box('gestell', x, d - 0.008, z, 0.07, 0.016, 0.07); }
  }

  dingeBauen(b);
}

// Achteckiges Häuschen: gefliester Sockel, Fenster in Blechrahmen, Fliesenband, flaches Zeltdach
function haeuschen(b) {
  const h = M.haeuschen, n = 8, ri = h.r * Math.cos(Math.PI / n), br = 2 * h.r * Math.sin(Math.PI / n);
  const tafel = (mat, w, r, y, bx, by, bz, quer = 0) => b.box(mat, h.x + Math.sin(w) * r + Math.cos(w) * quer, y, h.z + Math.cos(w) * r - Math.sin(w) * quer, bx, by, bz, 0, w, 0);
  for (let i = 0; i < n; i++) {
    const w = (i + 0.5) * 2 * Math.PI / n, e = i * 2 * Math.PI / n;
    tafel('kiosk', w, ri - 0.03, 0.53, br - 0.02, 0.8, 0.06); tafel('eisen', w, ri - 0.01, 0.07, br + 0.03, 0.14, 0.1); tafel('kiosk', w, ri - 0.03, 2.19, br - 0.02, 0.26, 0.06);
    tafel('eisen', w, ri + 0.03, 0.965, br + 0.06, 0.05, 0.14); tafel('eisen', w, ri, 2.05, br + 0.01, 0.05, 0.1);
    tafel('eisen', w, ri - 0.03, 1.52, br, 1.06, 0.03);   // Blech um das Fenster
    for (const k of [-1, 1]) { tafel('rahmen', w, ri + 0.004, 1.52, 0.055, 0.84, 0.05, k * 0.235); tafel('rahmen', w, ri + 0.004, 1.52 + k * 0.4, 0.43, 0.055, 0.05); for (const o of [-1, 1]) { const t = new THREE.Vector3(h.x + Math.sin(w) * (ri + 0.006) + Math.cos(w) * k * 0.18, 1.52 + o * 0.345, h.z + Math.cos(w) * (ri + 0.006) - Math.sin(w) * k * 0.18); b.box('rahmen', t.x, t.y, t.z, 0.17, 0.05, 0.045, 0, w, -k * o * Math.PI / 4); } }
    tafel('glasdunkel', w, ri - 0.004, 1.52, 0.44, 0.8, 0.02);
    b.rohr('eisen', [h.x + Math.sin(e) * (h.r - 0.01), 0, h.z + Math.cos(e) * (h.r - 0.01)], [h.x + Math.sin(e) * (h.r - 0.01), 2.33, h.z + Math.cos(e) * (h.r - 0.01)], 0.045, 0.045, 10);
    tafel('eisen', w, ri + 0.09, 2.345, br + 0.13, 0.07, 0.1);
  }
  const dach = new THREE.CylinderGeometry(0.12, h.r + 0.13, 0.26, 8).toNonIndexed(); dach.computeVertexNormals(); b.dazu('gestell', dach, new THREE.Matrix4().makeTranslation(h.x, 2.51, h.z)); b.rohr('eisen', [h.x, 2.6, h.z], [h.x, 2.72, h.z], 0.1, 0.05, 12);
}
// Bank: zwei geschwungene Gusswangen, Latten für Sitz und Lehne
function bank(b, k) {
  const r = Math.sign(k.x);   // Lehne zur Stützenreihe
  const form = new THREE.Shape(); form.moveTo(0.27, 0); form.lineTo(0.31, 0.025); form.bezierCurveTo(0.22, 0.06, 0.19, 0.14, 0.2, 0.24); form.bezierCurveTo(0.21, 0.32, 0.26, 0.36, 0.27, 0.42); form.lineTo(0.22, 0.435); form.bezierCurveTo(0.1, 0.40, -0.05, 0.395, -0.17, 0.42); form.bezierCurveTo(-0.21, 0.55, -0.25, 0.72, -0.31, 0.88); form.lineTo(-0.345, 0.87); form.bezierCurveTo(-0.29, 0.7, -0.255, 0.52, -0.22, 0.40); form.bezierCurveTo(-0.15, 0.3, -0.17, 0.16, -0.25, 0.08); form.lineTo(-0.36, 0.025); form.lineTo(-0.33, 0); form.lineTo(-0.2, 0.0); form.bezierCurveTo(-0.13, 0.12, -0.09, 0.22, 0, 0.23); form.bezierCurveTo(0.09, 0.22, 0.13, 0.1, 0.19, 0);
  const auge = new THREE.Path(); auge.absellipse(0.01, 0.315, 0.09, 0.045, 0, 7, false); form.holes.push(auge);
  for (const dz of [-0.78, 0, 0.78]) { const g = new THREE.ExtrudeGeometry(form, { depth: 0.036, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 10 }); b.dazu('gestell', g, new THREE.Matrix4().compose(new THREE.Vector3(k.x, 0.006, k.z + dz - r * 0.018), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r > 0 ? 0 : Math.PI), new THREE.Vector3(1, 1, 1))); }
  const rz = zufall(Math.round(k.z * 10) + 900);
  for (let i = 0; i < 6; i++) { const t = i / 5, x = 0.235 - t * 0.38, y = 0.452 - Math.sin(t * Math.PI) * 0.022; b.box('holz', k.x + r * x, y, k.z + (rz() - 0.5) * 0.02, 0.062, 0.03, 1.86, (rz() - 0.5) * 0.004, 0, r * (0.12 - t * 0.2)); }
  for (let i = 0; i < 5; i++) { if (i === 2 && k.z < -50 && k.z > -70) continue; const y = 0.54 + i * 0.082, x = -0.178 - (y - 0.45) * 0.27; b.box('holz', k.x + r * x, y, k.z + (rz() - 0.5) * 0.02, 0.028, 0.064, 1.86, (rz() - 0.5) * 0.01, 0, r * 0.26); }
}
