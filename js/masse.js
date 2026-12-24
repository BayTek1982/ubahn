// Alle Maße der Station in Metern. Bild, Berührung und Prüfskript rechnen mit denselben Zahlen.
// x: quer (0 = Stützenreihe in der Bahnsteigmitte), y: hoch (0 = Bahnsteig), z: längs (0 = Nordende mit Treppe, negativ = nach Süden)
export const M = {
  laenge: 110, halb: 4,                 // Bahnsteig 110 x 8 m
  wand: 7.8,                            // Innenseite der Hallenwand (Halle 15,6 m breit)
  decke: 3.3, traeger: 2.6, quertraeger: 2.9,
  joch: 5, stuetzen: 21, stuetze: 0.34,
  gleis: { mitte: 5.45, spur: 1.435, oberkante: -0.90, schwelle: -1.03, sohle: -1.05, stromschiene: 6.7 },
  tunnel: { laenge: 25, decke: 3.0 },
  // Vorhalle über den Tunneln am Nordende, Treppe vom Bahnsteig hinauf
  treppe: { halb: 1.5, laenge: 6, stufen: 20 },
  vorhalle: { boden: 3.3, decke: 6.1, halb: 7.5, z1: 16, wand: 0.3 },
  ausgang: { x0: 3, x1: 6, laenge: 6, stufen: 20, strasse: 6.5, gitter: 22.9, ende: 24.3, bruestung: 7.7 },   // Treppe zur Straße, oben vergittert
  schalter: { x0: -3.7, x1: -1.3, z0: 9.4, z1: 11.6, hoehe: 2.3 },
  sperre: { z: 10.5, luecken: [[-1.3, 0.3], [2.6, 3.8]] },   // Geländer quer durch die Vorhalle, zwei Durchgänge
  haeuschen: { x: 1.7, z: -37.5, r: 1.0, hoehe: 2.35 },
  baenke: [{ x: -1.0, z: -12.5 }, { x: 1.0, z: -27.5 }, { x: -1.0, z: -52.5 }, { x: 1.0, z: -67.5 }, { x: -1.0, z: -87.5 }, { x: 1.0, z: -97.5 }],
  schilder: [-15, -55, -95],
  zug: { seite: 1, vorn: -58, wagen: 13, luecke: 0.6, breite: 2.65, boden: -0.05, dach: 2.5 },   // Platzhalter, Ostgleis
  start: { x: 1.3, z: -3.5, gier: 0.06, nick: -0.03 },
  auge: 1.7, augeGeduckt: 1.0, radius: 0.3, steigen: 1.2,
};
const T = M.treppe, V = M.vorhalle, A = M.ausgang, AZ0 = V.z1 + V.wand;
export const treppeHoehe = z => Math.max(0, Math.min(1, z / T.laenge)) * V.boden;
export const ausgangHoehe = z => V.boden + Math.max(0, Math.min(1, (z - AZ0) / A.laenge)) * (A.strasse - V.boden);

// Boden unter den Füßen. Es gibt zwei Ebenen übereinander, darum zählt die eigene Höhe mit:
// gewählt wird der höchste Boden, der höchstens eine hohe Stufe (1,2 m, Bahnsteigkante) über den Füßen liegt.
export function bodenhoehe(x, z, y = 0) {
  const a = Math.abs(x), k = [];
  if (a > M.halb && z >= -M.laenge - M.tunnel.laenge && z <= M.tunnel.laenge) k.push(M.gleis.sohle);
  if (a <= M.halb && z >= -M.laenge && z <= 0) k.push(0);
  const schacht = a < T.halb && z > 0 && z < T.laenge;
  if (schacht) k.push(treppeHoehe(z));
  else if (z > 0 && z <= AZ0) k.push(V.boden);
  if (x >= A.x0 && x <= A.x1 && z > AZ0) k.push(ausgangHoehe(z));
  let h = -Infinity, tief = Infinity;
  for (const v of k) { if (v <= y + M.steigen && v > h) h = v; if (v < tief) tief = v; }
  return h > -Infinity ? h : tief < Infinity ? tief : y;
}

// Lampen: zwei Reihen über dem Bahnsteig, versetzt. Zustand: 1 brennt, 2 flackert (Gruppe A), 3 flackert (Gruppe B), 0 tot.
const ZUSTAND = [1, 1, 1, 0, 1, 2, 1, 1, 0, 1, 1, 1, 3, 1, 0, 1, 1, 1, 2, 0, 1, 1];
export const LAMPEN = ZUSTAND.map((an, i) => ({ x: i % 2 ? 2 : -2, y: 2.82, z: -2.5 - i * 5, an, ort: 'halle' }))
  .concat([{ x: -3.5, y: 5.75, z: 5, an: 1, ort: 'vorhalle', quer: true }, { x: 3.5, y: 5.75, z: 11, an: 1, ort: 'vorhalle', quer: true }]);

export function hindernisse() {
  const l = [], U = -3, O = 12;
  const kreis = (name, x, z, r, y0, y1) => l.push({ name, typ: 'kreis', x, z, r, y0, y1 });
  const kasten = (name, x0, x1, z0, z1, y0, y1) => l.push({ name, typ: 'kasten', x0, x1, z0, z1, y0, y1 });
  const sued = -M.laenge, tEnde = sued - M.tunnel.laenge, nord = M.tunnel.laenge, unten = V.boden - 0.3;
  kasten('Wand', -30, -M.wand, -160, 50, U, O); kasten('Wand', M.wand, 30, -160, 50, U, O);
  kasten('Wand', -M.halb, M.halb, -160, sued, U, unten); kasten('Tunnelende', -30, 30, -160, tEnde, U, unten); kasten('Tunnelende', -30, 30, nord, 50, U, unten);
  kasten('Wand', -M.halb, -T.halb, 0, 50, U, unten); kasten('Wand', T.halb, M.halb, 0, 50, U, unten); kasten('Wand', -T.halb, T.halb, T.laenge, 50, U, unten);
  for (let i = 1; i <= M.stuetzen; i++) kasten('Stütze', -0.21, 0.21, -i * M.joch - 0.21, -i * M.joch + 0.21, U, M.decke);
  for (const b of M.baenke) kasten('Bank', b.x - 0.32, b.x + 0.32, b.z - 0.95, b.z + 0.95, 0, 0.9);
  for (let i = 2; i <= M.stuetzen; i += 4) kreis('Abfalleimer', i % 8 === 2 ? 0.45 : -0.45, -i * M.joch, 0.22, 0, 0.8);
  kreis('Häuschen', M.haeuschen.x, M.haeuschen.z, M.haeuschen.r + 0.05, 0, M.decke);
  const zg = M.zug, zx = zg.seite * M.gleis.mitte; kasten('Zug', zx - zg.breite / 2, zx + zg.breite / 2, zg.vorn - 2 * zg.wagen - zg.luecke, zg.vorn, U, zg.dach);
  // Vorhalle (obere Ebene)
  kasten('Wand', -30, -V.halb, -1, 50, unten, O); kasten('Wand', V.halb, 30, -1, 50, unten, O); kasten('Wand', -30, 30, -2, 0, unten, O);
  kasten('Wand', -30, A.x0, V.z1, 50, unten, O); kasten('Wand', A.x1, 30, V.z1, 50, unten, O); kasten('Gitter', A.x0 - 1, A.x1 + 1, A.gitter - 0.05, 50, unten, O);
  kasten('Geländer', -T.halb - 0.06, -T.halb, 0, T.laenge, 2.6, V.boden + 1.1); kasten('Geländer', T.halb, T.halb + 0.06, 0, T.laenge, 2.6, V.boden + 1.1);
  const s = M.schalter; kasten('Schalter', s.x0, s.x1, s.z0, s.z1, unten, O);
  let x = -V.halb; for (const [a, b] of [...M.sperre.luecken, [V.halb, V.halb]]) { if (a > x && !(x >= s.x0 && a <= s.x1)) kasten('Sperre', x, a, M.sperre.z - 0.04, M.sperre.z + 0.04, unten, V.boden + 1.05); x = b; }
  return l;
}

export function zufall(saat) {
  let a = saat >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
