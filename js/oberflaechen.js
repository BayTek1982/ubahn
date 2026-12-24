// Echte Oberflächen: Kacheln aus dem Bahnhof-Projekt (texturen/), im Bildpunkt gemischt: Fliesen mit Fugen und Ausbrüchen, Schmutz, Rost.
// Koordinaten kommen in Metern aus bau.js; "teil" = (Zufallszahl je Bauteil, Flanschbreite für Nieten).
import * as THREE from 'three';
import { Fn, vec2, vec3, float, int, texture, uv, attribute, positionWorld, normalWorld, normalWorldGeometry, normalMap, cameraPosition, uniformArray, mix, smoothstep, abs, fract, floor, min, max, step, clamp, sqrt, length, dot, select, pow, sign } from 'three/tsl';
import { STOFFE, LICHT } from './stoffe.js';
import { M, LAMPEN } from './masse.js';
import { pfuetzenMaske } from './wasser.js';

const GROESSE = { fliesen: 2.0, schotter: 1.7, rost: 0.8, holz: 0.8, stein: 1.3, mauer: 2.1, asphalt: 1.6, putzalt: 3.0, beton: 2.4 };   // Meter je Kachel
export async function texturenLaden() {
  const hol = async (datei, farbe, art = 'webp') => {
    const a = await fetch('texturen/' + datei + '.' + art); if (!a.ok) throw new Error('Oberfläche fehlt: ' + datei);
    const t = new THREE.Texture(await createImageBitmap(await a.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = farbe ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
  };
  const T = {}; await Promise.all([hol('fleck').then(t => T.fleck = t), hol('schaden').then(t => T.schaden = t), hol('wand', false, 'png').then(t => { t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; T.wand = t; }), ...Object.keys(GROESSE).flatMap(n => [hol(n + '-f', true).then(t => T[n + 'F'] = t), hol(n + '-n').then(t => T[n + 'N'] = t)])]);
  return T;
}

const ton = h => { const c = new THREE.Color(h); return vec3(c.r, c.g, c.b); };
const normale = xy => { const q = clamp(xy, -0.96, 0.96); return normalMap(vec3(q.mul(0.5).add(0.5), sqrt(max(0.05, dot(q, q).oneMinus())).mul(0.5).add(0.5))); };
const band = (a, b, c, d, x) => smoothstep(a, b, x).mul(smoothstep(c, d, x).oneMinus());

// Glanz der Röhren auf glatten Flächen: die Lampen der Halle stehen in festem Raster, darum reicht ein Blick auf die fünf nächsten.
const HALLE = LAMPEN.filter(p => p.ort === 'halle');
export const lampenAn = uniformArray(HALLE.map(p => p.an ? 1 : 0), 'float');
const lampenGlanz = (rauh, kraft = 1) => Fn(() => {
  const P = positionWorld, V = cameraPosition.sub(P).normalize(), N = normalWorld, R = V.negate().reflect(N), a = max(rauh, 0.12), n = float(2).div(a.mul(a).mul(a).mul(a)).sub(2).min(900), summe = vec3(0).toVar();
  const basis = floor(P.z.negate().sub(2.5).div(5).add(0.5));
  for (let k = -2; k <= 2; k++) {
    const i = basis.add(k), gut = step(-0.5, i).mul(step(i, HALLE.length - 0.5)), ic = clamp(i, 0, HALLE.length - 1), L = vec3(select(fract(ic.mul(0.5)).greaterThan(0.25), float(2), float(-2)), 2.82, ic.mul(-5).sub(2.5)).sub(P);
    const q = R.mul(dot(L, R)).sub(L), nah = L.add(vec3(clamp(q.x, -0.03, 0.03), clamp(q.y, -0.03, 0.03), clamp(q.z, -0.6, 0.6))), d2 = dot(nah, nah), l = nah.div(sqrt(d2)), h = l.add(V).normalize(), nl = max(dot(N, l), 0);
    summe.addAssign(vec3(pow(max(dot(N, h), 0), n).mul(n.add(2)).mul(nl).div(d2.add(0.3)).mul(gut).mul(lampenAn.element(int(ic)))));
  }
  const fr = float(0.04).add(pow(float(1).sub(max(dot(N, V), 0)), 5).mul(0.5));
  return summe.mul(vec3(...LICHT.roehre)).mul(fr).mul(0.11 * kraft).mul(step(P.y, 3.28)).mul(step(P.z, 0.5));
})();

export function stoffeBauen(T) {
  const w = positionWorld, u = uv(), teil = attribute('teil', 'vec2'), zufall = teil.x, S = {};
  const lies = (n, p) => { const q = p.div(GROESSE[n]), a = texture(T[n + 'F'], q).rgb.toVar(), b = texture(T[n + 'N'], q).toVar(); return { f: a, n: b.xy.mul(2).sub(1), rauh: b.z, h: b.w }; };
  const fleck = p => texture(T.fleck, p).toVar(), steig = f => f.yz.mul(2).sub(1);
  const neu = (n, farbe, rauh, xy, metall = STOFFE[n][2], mehr = {}) => { const m = S[n] = new THREE.MeshStandardNodeMaterial(mehr); m.colorNode = farbe; m.roughnessNode = clamp(rauh, 0.08, 1); m.metalnessNode = float(metall); if (xy) m.normalNode = normale(xy); return m; };
  const glaenzt = (m, rauh, kraft) => { m.glanzNode = lampenGlanz(rauh, kraft); m.emissiveNode = m.glanzNode; return m; };
  const versetzt = u.add(vec2(fract(zufall.mul(17.3)), fract(zufall.mul(5.7))).mul(4)), stueckTon = zufall.mul(0.5).add(0.75);
  const oben = smoothstep(0.6, 0.9, normalWorldGeometry.y), seite = smoothstep(0.5, 0.2, abs(normalWorldGeometry.y));
  const grau = f => dot(f, vec3(0.2126, 0.7152, 0.0722));

  // Schadensmasken (werkzeug/fotokacheln.py), 3 m je Kachel: x Lackplatzer, y Risse, z Ablaufspuren nach unten, w Schmutz
  const schaden = (p, k = 3) => texture(T.schaden, p.div(k)).toVar();
  // ---- Wandfliesen im Ziegelformat: glasiert, dunkle Fugen, Risse, Ablaufspuren. Große Ausbrüche (texturen/wand.png) geben altes Mauerwerk frei, das 5 cm tiefer liegt.
  const fliesen = (n, bx, by, { frei = true, hell = 1 } = {}) => {
    const inHalle = w.y.lessThan(2.75).and(w.z.lessThan(0.5)), hoehe = select(inHalle, u.y, u.y.sub(3.3)), quer = select(inHalle, u.x, u.x.add(37).add(step(normalWorldGeometry.x, -0.5).mul(31))), seite = select(w.x.greaterThan(0), float(220), float(0)), erlaubt = select(w.y.greaterThan(6.2), float(-1), float(0));
    const wand = p => texture(T.wand, vec2(p.x.div(112), clamp(p.y.mul(8192 / 112), 1, 218.5).add(seite).div(440)));
    const kachel = p => { const reihe = floor(p.y.div(by)), qx = p.x.div(bx).add(reihe.mul(0.5)); return { zelle: vec2(floor(qx), reihe), f: vec2(fract(qx), fract(p.y.div(by))), mitte: vec2(floor(qx).add(0.5).sub(reihe.mul(0.5)).mul(bx), reihe.add(0.5).mul(by)) }; };
    const p0 = vec2(quer, hoehe), k = kachel(p0), f = k.f, rx = min(f.x, f.x.oneMinus()).mul(bx), ry = min(f.y, f.y.oneMinus()).mul(by), rand = min(rx, ry), fuge = smoothstep(0.0030, 0.0014, rand);
    const art = texture(T.fleck, k.zelle.mul(vec2(0.137, 0.0913)).add(0.07)).level(0).toVar(), sch = schaden(p0), sf = schaden(p0.add(0.7), 0.9), b = fleck(u.div(1.9)), a = fleck(u.div(7.3).add(0.2));
    let wf = null, e0 = float(-1), m0 = float(-1), weg = float(0), mort = float(0), bruch = null, bn = null, naehe = float(0), nass = float(0);
    if (frei) {
      wf = wand(p0).toVar(); nass = wf.y.mul(select(inHalle, float(1), float(0.4)));
      const zack = sf.x.sub(0.42).mul(0.2).add(sch.x.sub(0.42).mul(0.16)), jeFliese = art.w.sub(0.5).mul(0.22), wm = wand(k.mitte).toVar(), kante = q => mix(wm[q], wf[q], 0.42).sub(0.5).mul(0.8);
      e0 = kante('x').add(zack).add(jeFliese.mul(0.5)).add(erlaubt).toVar(); m0 = kante('z').add(zack.mul(0.8)).add(jeFliese).add(erlaubt).toVar(); weg = step(0, max(m0, e0)).toVar();
      // Blick in die Tiefe: Mauerwerk 5 cm hinter der Fliese, seitlich verschoben je nach Blickrichtung
      const V = cameraPosition.sub(w).normalize(), N = normalWorldGeometry, vn = max(abs(dot(V, N)), 0.16), vx = select(abs(N.x).greaterThan(0.5), V.z.negate(), V.x), schub = vec2(vx, V.y).div(vn).mul(0.05), p1 = p0.sub(schub).toVar();
      const s1 = schaden(p1.add(0.7), 0.9), grob = q => wand(q).x.sub(0.5).mul(0.8).add(s1.x.sub(0.42).mul(0.2)).add(0.0), e1 = grob(p1).toVar(), eo = grob(p1.add(vec2(0, 0.06))).toVar();
      const z = lies('mauer', p1.add(vec2(3.1, 0.4))), pm = lies('putzalt', p0.mul(1.6)), innen = smoothstep(-0.03, 0.0, e1);
      mort = smoothstep(0.012, 0.0, e0);   // hier hält noch der Mörtel hinter der Fliese
      const dunkelRand = smoothstep(-0.03, 0.09, e1).mul(smoothstep(-0.04, 0.07, eo)).mul(0.8).add(0.2);
      const stein = z.f.mul(1.15).mul(dunkelRand).mul(mix(1, 0.45, nass)), laib = pm.f.mul(0.42).mul(s1.x.add(0.5));
      bruch = mix(mix(laib, stein, innen), pm.f.mul(sf.x.mul(0.7).add(0.6)).mul(mix(1, 0.5, smoothstep(0.03, 0.0, m0))), mort); bn = mix(mix(vec2(0), z.n.mul(1.25), innen), pm.n.mul(1.5), mort);
      naehe = smoothstep(-0.5, -0.02, max(m0, e0));
    }
    const c = new THREE.Color(STOFFE[n][0]), grund = vec3(c.r, c.g, c.b);
    let tf = grund.mul(mix(0.9, 1.08, art.x)).mul(mix(vec3(1), vec3(1.03, 0.97, 0.86), smoothstep(0.55, 0.8, art.w).mul(hell)));
    const riss = sch.y.mul(naehe.mul(1.1).add(smoothstep(0.52, 0.66, a.w).mul(0.55)).clamp(0, 1)).toVar(), craquele = sf.y.mul(smoothstep(0.5, 0.7, art.y)).mul(0.35);
    const lauf = sch.z.mul(smoothstep(0.35, 0.65, a.x)).mul(0.55), unten = smoothstep(0.9, 0.0, hoehe), rostig = nass.mul(schaden(p0.mul(vec2(2.2, 0.5))).w.mul(1.1).add(0.25)).clamp(0, 1).toVar();
    const schmutz = clamp(lauf.add(smoothstep(0.5, 0.78, sch.w).mul(0.35)).add(unten.mul(0.35).mul(sf.w.mul(1.2))).add(naehe.mul(naehe).mul(0.4).mul(sf.w)), 0, 1).toVar();
    tf = mix(tf, tf.mul(vec3(0.42, 0.37, 0.27)), schmutz.mul(0.88)); tf = tf.mul(mix(vec3(1), vec3(0.86, 0.79, 0.66), smoothstep(0.25, 0.75, a.x.mul(0.5).add(sch.w.mul(0.5))))); tf = mix(tf, mix(ton(0x4a3a1c), ton(0x2a2f1c), sch.w).mul(0.8), rostig.mul(0.72)); tf = mix(tf, ton(0x14110d), fuge.mul(schmutz.mul(0.35).add(0.6))); tf = tf.mul(mix(1, 0.12, riss)).mul(mix(1, 0.6, craquele));
    const kx = sign(f.x.sub(0.5)).mul(smoothstep(0.006, 0.0015, rx)), ky = sign(f.y.sub(0.5)).mul(smoothstep(0.006, 0.0015, ry)), tn = vec2(kx, ky).mul(0.6).add(steig(b).mul(0.012)).add(art.yz.sub(0.5).mul(0.07)).add(steig(fleck(u.div(0.31))).mul(0.012));
    const rauhT = mix(mix(mix(float(0.13), 0.55, schmutz), 0.32, rostig), 0.9, max(fuge, riss)), rauh = mix(rauhT, float(0.95), weg);
    const m = neu(n, frei ? mix(tf, bruch, weg) : tf, rauh, frei ? mix(tn, bn, weg) : tn); return glaenzt(m, rauh, 1.8);
  };
  fliesen('fliese', 0.15, 0.075); fliesen('gruen', 0.15, 0.06, { hell: 0 }); fliesen('kiosk', 0.13, 0.065, { frei: false });

  // ---- Putz über den Fliesen und in der Vorhalle: alt, fleckig, Wasserläufer
  const alterPutz = (n, wandflaeche) => {
    const p = lies('putzalt', u.add(vec2(0.4, 1.1))), q = lies('beton', u.yx.mul(0.9)), s = schaden(u.add(1.3), 4.3), g = schaden(u.add(0.4), 11), a = fleck(u.div(9.3).add(vec2(0.1, 0.37)));
    const beton = smoothstep(0.50, 0.53, a.x.mul(0.55).add(s.x.mul(0.45))).toVar(), rand = band(0.485, 0.5, 0.505, 0.53, a.x.mul(0.55).add(s.x.mul(0.45)));   // Putz abgefallen: Beton mit Schalbrettern
    let f = mix(p.f.mul(1.08), q.f.mul(0.95), beton), nn = mix(p.n.mul(1.15), q.n.mul(1.1), beton);
    const schimmel = smoothstep(0.53, 0.72, g.w.mul(0.6).add(s.w.mul(0.4))).mul(smoothstep(0.36, 0.56, s.x)).toVar(), nass = smoothstep(0.5, 0.62, a.w.mul(0.6).add(g.x.mul(0.4)));
    f = f.mul(mix(vec3(1), vec3(0.6, 0.55, 0.45), nass.mul(0.75))); f = mix(f, ton(0x1f1c16), schimmel.mul(0.72)); f = mix(f, ton(0xb9b4a4), smoothstep(0.72, 0.8, s.x).mul(0.5)); f = f.mul(mix(1, 0.62, rand)).mul(mix(1, 0.15, s.y.mul(0.9)));
    if (wandflaeche) f = f.mul(mix(vec3(1), vec3(0.36, 0.33, 0.25), schaden(u, 3).z.mul(0.75)));
    else { const jl = abs(fract(u.y.div(2.5).add(0.5)).sub(0.5)).mul(2.5), fuge = smoothstep(0.012, 0.004, jl.add(s.x.sub(0.4).mul(0.012))), hof = smoothstep(0.16, 0.0, jl).mul(s.w); f = mix(f, f.mul(vec3(0.42, 0.36, 0.27)), hof.mul(0.8)); f = f.mul(mix(1, 0.18, fuge)); }
    neu(n, f, float(0.94), nn);
  };
  alterPutz('putz', true); alterPutz('decke', false);
  // ---- Beton: Tunnelwände, Sockel, Brüstungen
  {
    const p = lies('beton', u.add(zufall.mul(0.0))), s = schaden(u.add(0.9), 3), g = schaden(u, 9), unten = smoothstep(0.15, -0.95, w.y).mul(step(w.y, 0.2)), kappe = oben.mul(0.5);
    let f = p.f.mul(0.92).mul(mix(vec3(1), vec3(0.34, 0.31, 0.24), s.z.mul(seite).mul(0.8))); f = mix(f, ton(0x24211a), smoothstep(0.5, 0.75, g.w.mul(0.5).add(s.w.mul(0.5))).mul(0.7)); f = mix(f, ton(0x5a3a20).mul(0.6), smoothstep(0.62, 0.75, g.x).mul(0.5)); f = f.mul(mix(1, 0.5, unten)).mul(mix(1, 0.2, s.y)).mul(kappe.oneMinus());
    neu('beton', f, float(0.93), p.n.mul(1.25));
  }
  // ---- Bahnsteigkante: helle Steinplatten mit Fugen, abgetreten, Ecken ausgebrochen, dreckiger Streifen zum Asphalt
  {
    const p = lies('beton', versetzt.mul(1.4)), k = lies('asphalt', u.mul(1.3)), s = schaden(vec2(w.x, w.z), 2.3), g = schaden(vec2(w.x, w.z), 7), dz = abs(fract(w.z).sub(0.5)), fz = dz.oneMinus().sub(0.5), zack = s.x.sub(0.45).mul(0.05), fuge = smoothstep(0.012, 0.006, fz.sub(max(zack, 0))).mul(oben), ax = abs(w.x), innen = smoothstep(0.09, 0.0, ax.sub(3.4).sub(zack)).mul(oben), aussen = smoothstep(0.03, 0.0, float(3.995).sub(ax).sub(max(zack, 0)));
    const platte = fract(floor(w.z.add(0.5)).mul(0.371)).mul(0.24).add(0.86), dreck = smoothstep(0.42, 0.72, g.w.mul(0.5).add(s.w.mul(0.5)));
    let f = ton(STOFFE.kante[0]).mul(1.15).mul(grau(p.f).mul(2.6).add(0.28)).mul(k.h.mul(0.35).add(0.8)).mul(platte); f = mix(f, f.mul(vec3(0.42, 0.38, 0.31)), dreck.mul(0.85)); f = mix(f, ton(0x3a2c18), innen.mul(0.75)); f = f.mul(mix(1, 0.14, max(fuge, s.y.mul(0.9)))).mul(mix(1, 0.55, aussen)).mul(mix(1, 0.42, seite));
    const r = mix(mix(float(0.42), 0.8, s.x), 0.95, fuge); glaenzt(neu('kante', f, r, p.n.mul(0.8).add(k.n.mul(0.35))), r, 0.6);
  }
  // ---- Asphalt: grobes Korn, das im Licht glitzert, feucht; Risse, Flicken; Pfützen (Farbe und Glätte hier, Spiegelbild in wasser.js)
  {
    const v = vec2(w.x, w.z.negate()), vd = vec2(v.x.mul(0.829).sub(v.y.mul(0.559)), v.x.mul(0.559).add(v.y.mul(0.829))), k1 = lies('asphalt', v), k2 = lies('asphalt', vd.mul(0.77).add(0.4)), s = schaden(v.add(0.5), 3.4), g = schaden(v, 12), fein = schaden(v, 0.8), a = fleck(v.div(5.3));
    const wechsel = smoothstep(0.42, 0.58, fleck(v.div(3.7)).x), kf = mix(k1.f, k2.f, wechsel), kn = mix(k1.n, k2.n, wechsel), kh = mix(k1.h, k2.h, wechsel);
    const riss = s.y.mul(smoothstep(0.42, 0.56, a.w)).toVar(), hof = smoothstep(0.35, 0.75, s.x).mul(0.25), rand = smoothstep(2.7, 3.4, abs(w.x)), staub = smoothstep(0.5, 0.78, g.w.mul(0.45).add(s.w.mul(0.35)).add(rand.mul(0.22)).add(0.05)).toVar();
    let f = kf.mul(mix(1.25, 0.8, hof.mul(4))).mul(kh.mul(0.9).add(0.4)).mul(a.x.mul(0.5).add(0.6)); f = mix(f, ton(0x4a4336).mul(kh.mul(0.7).add(0.45)), staub.mul(0.5)); f = f.mul(mix(1, 0.08, riss));
    const pm = pfuetzenMaske(T, v).toVar(), tief = pm.z.sub(kh.sub(0.5).mul(0.05)).add(fein.x.sub(0.42).mul(0.018)), nass = smoothstep(0.0, 0.03, tief).mul(oben).toVar(), feucht = max(smoothstep(-0.55, 0.0, tief), smoothstep(0.62, 0.42, g.x.mul(0.6).add(a.w.mul(0.4)))).mul(oben).toVar();
    const naesse = feucht.mul(staub.mul(0.6).oneMinus()).toVar(); f = f.mul(mix(1.0, 0.5, naesse)).mul(mix(vec3(1), vec3(0.32, 0.32, 0.28), nass));
    const r = mix(mix(mix(float(0.62), 0.92, staub), mix(0.3, 0.42, kh), naesse), 0.05, nass), n = mix(kn.mul(mix(1.7, 1.35, naesse)), vec2(0), nass);
    const st = lies('beton', u), m = neu('asphalt', mix(st.f.mul(0.45), f, oben), mix(0.95, r, oben), mix(st.n, n, oben)); m.pfuetze = { mitte: pm.xy, nass, naesse, korn: kn, h: kh }; glaenzt(m, r, 2.2);
  }
  // ---- Schotter: dunkel von Bremsstaub und Öl, dazwischen feuchte Stellen
  {
    const v = vec2(w.x, w.z.negate()), p = lies('schotter', v), a = fleck(v.div(5.9).add(0.13)), b = fleck(v.div(1.3)), dreck = smoothstep(-0.05, 0.16, a.x.mul(0.8).add(b.x.mul(0.25)).sub(p.h.mul(0.42)).sub(0.34)), nass = smoothstep(0.6, 0.72, a.w);
    neu('schotter', mix(mix(vec3(grau(p.f)), p.f, 0.35).mul(vec3(0.72, 0.66, 0.58)), ton(0x2c2419).mul(b.x.mul(0.9).add(0.6)), dreck.mul(0.8)).mul(p.h.mul(0.7).add(0.5)).mul(mix(1, 0.6, nass)), mix(0.96, 0.3, nass.mul(dreck)), mix(p.n.mul(1.2), steig(b).mul(0.4), dreck.mul(0.7)));
    { const q = lies('schotter', u.mul(1.6)), sr = fract(zufall.mul(7.3)); neu('steine', mix(vec3(grau(q.f)).mul(0.8), ton(0x4a3a2a), sr.mul(0.6)).mul(zufall.mul(0.9).add(0.45)), float(0.95), lies('beton', u.mul(4)).n.mul(1.4)); }
  }
  // ---- Boden der Vorhalle: Achteckfliesen unter Staub; Stufen: abgetretener Stein
  {
    const v = vec2(w.x, w.z.negate()), k = lies('fliesen', v), a = fleck(v.div(6.7)), b = fleck(v.div(1.9).add(0.2)), staub = smoothstep(0.0, 0.2, a.w.mul(0.7).add(b.x.mul(0.4)).sub(k.h.mul(0.25)).sub(0.42)).toVar();
    const rauh = mix(k.rauh.mul(0.8), 0.97, staub); neu('boden', mix(k.f.mul(0.95), mix(ton(0x6f6450), ton(0x4d4433), b.x), staub.mul(0.85)).mul(mix(1.05, 0.75, smoothstep(0.5, 0.75, a.x))), rauh, mix(k.n, steig(b).mul(0.12), staub));
  }
  {
    const p = lies('beton', u.mul(1.3)), k = lies('asphalt', u.mul(1.7)), s = schaden(vec2(w.x, w.z.add(w.y)), 2.1), mitteAb = smoothstep(1.3, 0.2, abs(fract(u.x.div(3)).sub(0.5).mul(3))).mul(oben), winkel = smoothstep(0.42, 0.7, s.w.add(mitteAb.mul(-0.25)).add(0.12));   // Terrazzo-Stufen: in der Mitte abgetreten, in den Ecken Dreck
    let f = ton(STOFFE.stufe[0]).mul(1.15).mul(grau(p.f).mul(2.2).add(0.35)).mul(k.h.mul(0.5).add(0.72)).mul(mix(0.85, 1.12, mitteAb)); f = mix(f, f.mul(vec3(0.34, 0.3, 0.23)), winkel.mul(0.85)); f = f.mul(mix(1, 0.55, seite)).mul(mix(1, 0.2, s.y)); f = f.mul(mix(1, 0.45, s.z.mul(seite)));
    const r = mix(float(0.75), 0.4, mitteAb); glaenzt(neu('stufe', f, r, p.n.mul(0.9).add(k.n.mul(0.3))), r, 0.5);
  }
  neu('dunkel', vec3(0.002), float(1), null);

  // ---- Alter Lack: scharfkantige Platzer bis auf Grundierung und Rost, Ränder stehen hoch, Rostläufer, Dreck, Haarrisse
  const lack = (n, { q = versetzt, k = 1.7, schwelle = 0.68, grundierung = 0x9a9484, rauh = 0.36, glanz = 0.8, laeufer = 0.6, zusatz = float(0), rostHell = 0.6, dreck = 0.7, blass = 1.15 }) => {
    const s = schaden(q, k).toVar(), g = schaden(q.add(vec2(zufall.mul(3), 0.3)), 5.3), r = lies('rost', q), b = fleck(q.div(0.45)), wo = s.x.add(g.x.sub(0.42).mul(0.5)).add(zusatz).toVar();
    const ab = smoothstep(schwelle, schwelle + 0.006, wo).toVar(), tief = smoothstep(schwelle + 0.035, schwelle + 0.075, wo), kante = band(schwelle - 0.03, schwelle - 0.002, schwelle, schwelle + 0.012, wo);
    const c = new THREE.Color(STOFFE[n][0]), farbe = vec3(c.r, c.g, c.b);
    let f = farbe.mul(mix(0.72, blass, g.w)).mul(s.w.mul(0.3).add(0.85)); f = mix(f, r.f.mul(0.75), s.z.mul(seite).mul(laeufer)); f = mix(f, ton(0x15130f), smoothstep(0.5, 0.8, s.w.mul(0.5).add(g.w.mul(0.5))).mul(dreck)); f = f.mul(mix(1, 1.35, kante)).mul(mix(1, 0.35, s.y));
    const unter = mix(ton(grundierung).mul(b.w.mul(0.5).add(0.6)), r.f.mul(rostHell), tief);
    f = mix(f, unter, ab); const ro = mix(mix(rauh, rauh + 0.3, smoothstep(0.4, 0.75, s.w)), 0.92, ab);
    const na = mix(steig(b).mul(0.012).add(steig(g).mul(0.02)), r.n.mul(1.2), ab.mul(tief)).add(steig(schaden(q, k * 0.31)).mul(kante).mul(0.7)); return { f, ro, na, glanz, ab, mach(f2 = f, ro2 = ro, n2 = na) { return glaenzt(neu(n, f2, ro2, n2, mix(STOFFE[n][2], 0, ab)), ro2, glanz); } };
  };
  {
    const naht = smoothstep(0.35, -0.05, w.y).mul(0.07).add(band(0.86, 0.9, 0.96, 1.0, w.y).mul(0.05));
    const hochkant = vec2(w.z.negate().add(w.x), w.y);   // am Zug laufen Rost und Wasser immer senkrecht
    lack('wagen', { q: hochkant, k: 2.6, schwelle: 0.70, zusatz: naht, grundierung: 0x8f8a7c, rauh: 0.3, glanz: 0.9, blass: 1.05 }).mach(); lack('wagendach', { q: select(abs(normalWorldGeometry.z).greaterThan(0.7), vec2(w.x, w.y), vec2(w.z.negate(), w.x)), k: 2.6, schwelle: 0.66, rauh: 0.55, glanz: 0.4 }).mach();
    lack('innen', { q: hochkant, k: 2.2, schwelle: 0.74, rauh: 0.45, glanz: 0 }).mach(); lack('sitz', { q: versetzt, k: 1.1, schwelle: 0.7, grundierung: 0x4a3c2a, rauh: 0.45, glanz: 0.3, rostHell: 0.3 }).mach();
    lack('schild', { k: 1.9, schwelle: 0.70, grundierung: 0x6a5a40, rauh: 0.25, zusatz: float(0) }).mach(); lack('lampe', { k: 1.1, schwelle: 0.68, grundierung: 0x6a5a40, rauh: 0.4 }).mach(); lack('rahmen', { k: 0.8, schwelle: 0.55, grundierung: 0x5a3a22, rauh: 0.45, rostHell: 0.9 }).mach();
  }
  // ---- Eisen: dunkelgrüner Anstrich, Platzer bis auf Grundierung und Rost, Nietreihen auf den Blechen
  {
    const l = lack('eisen', { k: 1.45, schwelle: 0.655, zusatz: smoothstep(0.6, 0.0, w.y).mul(0.05), rauh: 0.34, glanz: 0.9, grundierung: 0x8d8b80, rostHell: 0.8 });
    const flansch = step(0.06, teil.y), schmal = step(teil.y, 0.125), nx = mix(abs(u.x).sub(teil.y.mul(0.5).sub(0.035)), u.x, schmal), ny = fract(u.y.div(0.105)).sub(0.5).mul(0.105), nd = vec2(nx, ny), d = length(nd), niet = smoothstep(0.0150, 0.0135, d).mul(flansch).toVar(), hof = smoothstep(0.026, 0.014, d).mul(flansch).mul(niet.oneMinus());
    const rd = nd.mul(vec2(mix(select(u.x.greaterThan(0), float(1), float(-1)), float(1), schmal), 1)).div(0.015).mul(0.9);
    l.mach(l.f.mul(mix(1, 0.35, hof)).mul(mix(1, 1.12, niet)), l.ro, mix(l.na, rd, niet));
  }
  { const r = lies('rost', versetzt), b = fleck(w.xz.div(1.9)), kopf = oben.mul(smoothstep(M.gleis.oberkante - 0.02, M.gleis.oberkante - 0.005, w.y)); neu('schiene', mix(r.f.mul(1.1).mul(b.x.mul(0.8).add(0.6)), ton(0x5a4a3c), kopf.mul(0.6)), mix(r.rauh, 0.45, kopf.mul(0.7)), r.n.mul(kopf.mul(-0.5).add(1)), mix(0.12, 0.4, kopf)); }
  { const r = lies('rost', versetzt.mul(2)), b = fleck(versetzt.div(0.9)); neu('gitter', r.f.mul(b.x.mul(0.6).add(0.6)), r.rauh, r.n, 0.2); neu('gestell', mix(ton(STOFFE.gestell[0]).mul(b.w.mul(0.8).add(0.6)), r.f.mul(0.5), smoothstep(0.5, 0.7, b.x).mul(0.7)), float(0.8), r.n.mul(0.6), 0.2); }
  { const b = fleck(versetzt.div(0.5)), blank = smoothstep(0.35, 0.6, b.x); neu('handlauf', mix(ton(0x2e2c28), ton(0x77726a), blank), mix(0.75, 0.32, blank), steig(b).mul(0.08), mix(0.3, 0.8, blank)); }
  // ---- Holz
  const holz = (n, dunkel, entf) => { const p = lies('holz', versetzt), b = fleck(w.xz.add(w.y).div(1.7)), c = new THREE.Color(STOFFE[n][0]), o = new THREE.Color(STOFFE.holz[0]), h = k => k.r * 0.2126 + k.g * 0.7152 + k.b * 0.0722, l = grau(p.f); neu(n, mix(p.f, vec3(l.mul(1.05), l, l.mul(0.92)), entf).mul(h(c) / h(o)).mul(stueckTon).mul(mix(1.15, dunkel, smoothstep(0.5, 0.7, b.x))), p.rauh, p.n); };
  holz('schwelle', 0.6, 0.5); holz('holz', 0.55, 0.15);
  {   // Banklatten: alter dunkler Lack, abgewetzt
    const m = S.holz, s = schaden(versetzt, 1.3), r = mix(float(0.3), 0.75, smoothstep(0.45, 0.6, s.x)); m.colorNode = m.colorNode.mul(mix(float(0.8), 1.7, smoothstep(0.52, 0.66, s.x))); m.roughnessNode = r; glaenzt(m, r, 0.9); }
  // ---- Glas der Häuschen und Wagenfenster: dunkel, verstaubt
  { const b = fleck(versetzt.div(0.8)), c = fleck(versetzt.div(0.21)), staub = clamp(b.x.mul(0.7).add(c.w.mul(0.4)).sub(0.25).add(smoothstep(0.6, 0.0, fract(u.y)).mul(0.0)), 0, 1).toVar(), rauh = mix(0.08, 0.8, staub); glaenzt(neu('glasdunkel', mix(ton(0x0b0e0d), ton(0x4a463a), staub.mul(0.7)), rauh, steig(b).mul(0.02)), rauh, 1.4); }
  {   // echte Scheiben des Zuges: durchsichtig, verstaubt, Wischspuren
    const q = vec2(w.z.negate().add(w.x), w.y), s = schaden(q, 1.6), g = schaden(q, 0.7), staub = clamp(s.w.mul(0.55).add(g.w.mul(0.35)).add(s.z.mul(0.25)).add(smoothstep(1.25, 0.95, w.y).mul(0.3)).sub(0.12), 0.06, 0.9).toVar();
    const m = neu('scheibe', ton(0x6a6452).mul(staub), mix(0.1, 0.6, staub), null, 0, { transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.opacityNode = clamp(staub.mul(0.85).add(0.1), 0, 1); glaenzt(m, mix(0.1, 0.5, staub), 1.2);
  }
  // ---- Kleinteile
  { const b = fleck(versetzt.div(0.6)); neu('kabel', ton(0x0d0d0d).mul(b.x.mul(1.2).add(0.6)), b.x.mul(0.3).add(0.5), null); }
  { const p = lies('putzalt', versetzt), z = lies('mauer', versetzt.mul(0.7)), b = fleck(versetzt.div(0.7)), art = step(0.5, fract(zufall.mul(9.7))); neu('schutt', mix(p.f.mul(0.8), z.f.mul(0.85), art).mul(b.x.mul(0.7).add(0.6)).mul(stueckTon.mul(0.6).add(0.45)), float(0.94), mix(p.n, z.n, art).mul(1.3)); }
  { const b = fleck(versetzt.div(0.4)), hinten = smoothstep(0.3, -0.3, normalWorldGeometry.y), gr = step(0.82, fract(zufall.mul(5.3))); const rauh = mix(0.2, 0.95, hinten); neu('scherbe', mix(mix(ton(STOFFE.fliese[0]), ton(STOFFE.gruen[0]), gr).mul(b.w.mul(0.4).add(0.7)), ton(0x6a6456), hinten), rauh, null); }
  {   // Zeitungsblätter: Spalten mit Zeilen, Überschrift und Bildkasten, durchgeweicht und dreckig
    const b = fleck(versetzt.div(0.5)), c = fleck(versetzt.div(0.13)), q = u.add(vec2(0.105, 0.15)), spalte = fract(q.x.div(0.05)), zeile = fract(q.y.div(0.0052)), nr = floor(q.y.div(0.0052)), wort = step(0.32, texture(T.fleck, vec2(q.x.mul(9), nr.mul(0.173)).add(zufall)).x), text = band(0.08, 0.12, 0.88, 0.92, spalte).mul(step(0.45, zeile)).mul(wort).mul(step(q.y, 0.235)), kopf = step(0.25, q.y).mul(step(q.y, 0.278)).mul(step(0.4, texture(T.fleck, vec2(q.x.mul(2.3), zufall)).y)).mul(band(0.01, 0.015, 0.19, 0.2, q.x)), feld = step(0.06, q.x).mul(step(q.x, 0.145)).mul(step(0.12, q.y)).mul(step(q.y, 0.18)), druck = max(max(text.mul(0.62), kopf.mul(0.85)).mul(feld.oneMinus()), feld.mul(c.x.mul(0.6).add(0.4)));
    neu('papier', mix(ton(0xa39a80), ton(0x554832), smoothstep(0.35, 0.7, b.x)).mul(stueckTon).mul(mix(1, 0.2, druck)), float(0.85), steig(c).mul(0.45), 0, { side: THREE.DoubleSide });
  }
  {   // Plakattafel: Blech mit Leimresten und Papierfetzen; die Plakate selbst malt main.js
    const s = schaden(versetzt, 1.2), c = fleck(u.div(0.31).add(zufall)), fetzen = smoothstep(0.52, 0.53, s.x); neu('plakat', mix(ton(0x4d4a42).mul(c.x.mul(0.5).add(0.7)), ton(0xa39b84).mul(c.w.mul(0.5).add(0.6)), fetzen).mul(mix(1, 0.5, s.z)), float(0.9), steig(c).mul(0.2));
  }
  return S;
}
