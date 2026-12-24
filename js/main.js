// Station aufbauen, vorberechnetes Licht in drei Gruppen (zwei flackern), laufen. Oberflächen, Wasser und Ton kommen in den nächsten Schritten.
import * as THREE from 'three';
import { vorbereiten } from './vorbereiten.js';
import { Fn, pass, mrt, output, velocity, velocityViewZ, vec2, vec3, vec4, mix, smoothstep, length, uniform, screenUV, screenCoordinate, time, interleavedGradientNoise, convertToTexture, dot } from 'three/tsl';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { STOFFE, LICHT, LICHTKARTE } from './stoffe.js';
import { texturenLaden, stoffeBauen, lampenAn } from './oberflaechen.js';
import { wasserAnlegen, staubAnlegen } from './wasser.js';
import { lichtLaden, lichtAnlegen, staerke, indirekt, ausgleich } from './licht.js';
import { M, LAMPEN, bodenhoehe } from './masse.js';
import { Bau } from './bau.js';
import { plakatMalen } from './plakate.js';
import { halleBauen } from './halle.js';
import { TAFELN, SIGNALE, NAME } from './dinge.js';
import { gitterLicht } from './licht.js';
import { Laeufer } from './laufen.js';
import { Ton } from './ton.js';
import { Finger, HANDY } from './finger.js';

const el = id => document.getElementById(id);
const fehler = e => { console.error(e); el('meldung').textContent = 'Fehler: ' + (e.message || e); el('start').classList.remove('aus'); };
addEventListener('error', e => fehler(e.error || e)); addEventListener('unhandledrejection', e => { if (e.reason?.name !== 'SecurityError' && e.reason?.name !== 'WrongDocumentError') fehler(e.reason); });

const frage = new URLSearchParams(location.search), T = await texturenLaden(), S = stoffeBauen(T);
const materialien = {}; for (const [n, [farbe, rauh, metall]] of Object.entries(STOFFE)) materialien[n] = S[n] ?? new THREE.MeshStandardNodeMaterial({ color: farbe, roughness: rauh, metalness: metall });

const renderer = new THREE.WebGPURenderer({ antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
document.body.prepend(renderer.domElement);
try { await renderer.init(); } catch (e) { throw new Error('Die Grafikkarte antwortet gerade nicht. Bitte die Seite neu laden (F5) oder den Browser neu starten.', { cause: e }); }
renderer.onDeviceLost = i => { renderer.setAnimationLoop(null); document.exitPointerLock(); fehler(new Error('Die Grafikkarte wurde zurückgesetzt. Bitte die Seite neu laden (F5). ' + (i?.message || ''))); };

const szene = new THREE.Scene(); szene.background = new THREE.Color(LICHT.himmel); szene.fog = new THREE.FogExp2(0x070908, 0.011);
const kamera = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 84 : 66, innerWidth / innerHeight, 0.05, 300); kamera.rotation.order = 'YXZ';

const t0 = performance.now(), bau = new Bau(); halleBauen(bau);
// ?flach zeigt die Station ohne vorberechnetes Licht (zum Bauen, solange das Licht noch nicht neu gerechnet ist)
const flach = frage.has('flach'), licht = flach ? null : await lichtLaden(); if (flach) for (const m of Object.values(materialien)) m.lightMapNode = vec3(0.16); else lichtAnlegen(materialien, licht);
const halle = flach ? bau.netze(materialien) : bau.netze(materialien, LICHTKARTE, licht.uv); szene.add(halle);
wasserAnlegen(materialien, T, szene);
const staub = flach ? null : staubAnlegen(szene, gitterLicht(licht));

// Beschriftungen und Zifferblatt: eigene Schrift, auf kleine Flächen gemalt
const malen = (art, b, h) => {
  const c = document.createElement('canvas'), px = 420; c.width = Math.round(b * px); c.height = Math.round(h * px); const g = c.getContext('2d'), B = c.width, H = c.height; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = g.strokeStyle = '#141412';
  const text = (t, x, gr, weit) => { g.font = `bold ${gr}px "Arial Narrow", "Bahnschrift", Arial, sans-serif`; try { g.letterSpacing = weit + 'px'; } catch { /* ältere Browser */ } const w = g.measureText(t).width, k = Math.min(1, B * 0.9 / w); if (k < 1) { g.font = `bold ${gr * k}px "Arial Narrow", "Bahnschrift", Arial, sans-serif`; try { g.letterSpacing = weit * k + 'px'; } catch { /* s. o. */ } } g.fillText(t, x, H * 0.54); };
  if (art === 'name') text(NAME.toUpperCase(), B / 2, H * 0.72, H * 0.09);
  if (art === 'fahrkarten') text('FAHRKARTEN', B / 2, H * 0.8, H * 0.12);
  if (art === 'ausgang') { text('AUSGANG', B * 0.42, H * 0.7, H * 0.06); g.lineWidth = H * 0.11; g.lineCap = g.lineJoin = 'round'; const x = B * 0.88; g.beginPath(); g.moveTo(x, H * 0.82); g.lineTo(x, H * 0.2); g.moveTo(x - H * 0.25, H * 0.45); g.lineTo(x, H * 0.2); g.lineTo(x + H * 0.25, H * 0.45); g.stroke(); }
  if (art === 'uhr') { const r = B / 2; g.fillStyle = '#d9d3bf'; g.beginPath(); g.arc(r, r, r * 0.97, 0, 7); g.fill(); g.fillStyle = '#141412'; g.translate(r, r);
    for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * Math.PI / 30); g.fillRect(-(i % 5 ? 1.5 : 5), -r * 0.9, i % 5 ? 3 : 10, i % 5 ? r * 0.06 : r * 0.17); g.restore(); }
    for (const [w, l, d] of [[(4 + 37 / 60) * Math.PI / 6, 0.52, 13], [37 * Math.PI / 30, 0.8, 9]]) { g.save(); g.rotate(w); g.fillRect(-d / 2, -r * l, d, r * (l + 0.14)); g.restore(); } g.setTransform(1, 0, 0, 1, 0, 0); }
  if (art.startsWith('plakat')) return plakatMalen(+art.slice(6), c, g, B, H);
  // Abnutzung: Kratzer und abgeplatzte Stellen
  g.globalCompositeOperation = art === 'uhr' ? 'source-atop' : 'destination-out'; g.fillStyle = art === 'uhr' ? 'rgba(90,70,40,0.35)' : 'rgba(0,0,0,0.9)'; let z = 7 + art.length; const rz = () => (z = (z * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < (art === 'uhr' ? 60 : 45); i++) { const x = rz() * B, y = rz() * H, r = rz() * rz() * H * (art === 'uhr' ? 0.12 : 0.035); g.beginPath(); g.ellipse(x, y, r, r * (0.3 + rz()), rz() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
{ const bilder = new Map();
  for (const [art, x, y, z, b, h, dreh] of TAFELN) { const k = art + b + 'x' + h; if (!bilder.has(k)) { const m = new THREE.MeshStandardNodeMaterial({ map: malen(art, b, h), transparent: true, alphaTest: 0.35, roughness: art.startsWith('plakat') ? 0.75 : 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.lightMapNode = flach ? vec3(0.16) : gitterLicht(licht); bilder.set(k, m); }
    const n = new THREE.Mesh(new THREE.PlaneGeometry(b, h), bilder.get(k)); n.position.set(x, y, z); n.rotation.y = dreh; szene.add(n); }
  for (const p of SIGNALE) { const n = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), new THREE.MeshBasicMaterial({ color: p.rot ? new THREE.Color(0.4, 0.01, 0.005) : new THREE.Color(0.02, 0.03, 0.02) })); n.position.set(p.x, p.y, p.z); szene.add(n); } }
let dreiecke = 0; halle.traverse(n => { if (n.isMesh) { dreiecke += (n.geometry.index ?? n.geometry.attributes.position).count / 3; n.matrixAutoUpdate = false; n.castShadow = n.receiveShadow = false; } });
const bauzeit = performance.now() - t0;

// Lampen: nur die leuchtende Röhre ist ein eigenes Teil; ihr Licht steckt in den Lichtkarten. Zwei Gruppen flackern.
const farbe = new THREE.Color(...LICHT.roehre), HELL = 6, gruppen = [null, 1, 2, 3].map(g => g && { m: new THREE.MeshBasicMaterial({ color: farbe.clone().multiplyScalar(HELL) }), s: 1 });
const tot = new THREE.MeshStandardNodeMaterial({ color: 0x6f716a, roughness: 0.4 }); tot.lightMapNode = materialien.lampe.lightMapNode;
for (const g of gruppen) if (g) g.m.fog = false;
for (const p of LAMPEN) { const r = new THREE.Mesh(new THREE.BoxGeometry(p.quer ? 1.2 : 0.045, 0.035, p.quer ? 0.045 : 1.2), p.an ? gruppen[p.an].m : tot); r.position.set(p.x, p.y, p.z); szene.add(r); }
const HALLE = LAMPEN.filter(p => p.ort === 'halle'); let uhr = 0; const flackern = dt => {   // Gruppe 2 zuckt unruhig, Gruppe 3 fällt immer wieder kurz aus
  uhr += dt; const a = Math.sin(uhr * 61) * Math.sin(uhr * 17.3) > 0.25 ? 0.25 : 1, b = (uhr * 0.37) % 1 < 0.07 || Math.sin(uhr * 43) > 0.93 ? 0.05 : 1;
  for (const [i, s] of [[2, a], [3, b]]) { const g = gruppen[i]; if (g.s === s) continue; g.s = s; g.m.color.copy(farbe).multiplyScalar(HELL * s); staerke[i - 1].value = s; HALLE.forEach((p, k) => { if (p.an === i) lampenAn.array[k] = s; }); if (s === 1) ton.klick(i); }
};

// ---- Bildaufbau: Station -> Kantenglättung -> Leuchten -> Kamera
const belichtung = uniform(LICHT.belichtung), linse = uniform(1), pipeline = new THREE.RenderPipeline(renderer);
const grund = pass(szene, kamera); grund.setMRT(mrt({ output, velocity: vec3(velocity, velocityViewZ) })); grund.getTexture('velocity').type = THREE.HalfFloatType;
const tiefe = grund.getTextureNode('depth'), roh = grund.getTextureNode('output'), kontakt = ao(tiefe, null, kamera); kontakt.resolutionScale = 0.5; kontakt.radius.value = 0.4; kontakt.samples.value = 8; kontakt.distanceExponent.value = 1.4; kontakt.thickness.value = 0.7;   // dunkle Ecken und Auflagen
const helligkeit = roh.rgb.dot(vec3(0.2126, 0.7152, 0.0722)), schatten = mix(kontakt.getTextureNode().r, 1, smoothstep(0.15, 0.8, helligkeit).mul(0.85)), gemischt = convertToTexture(vec4(roh.rgb.mul(schatten), 1));
const ruhig = convertToTexture(traa(gemischt, tiefe, grund.getTextureNode('velocity'), kamera)), glanz = bloom(ruhig, 0.35, 0.7, 1.4);
pipeline.outputNode = Fn(() => {
  const m = screenUV.sub(0.5), r2 = m.dot(m), k = linse.mul(0.09), o = m.mul(r2.mul(k).add(1).sub(k.mul(0.5))).add(0.5), saum = m.mul(r2).mul(linse.mul(0.004));
  const f = vec3(ruhig.sample(o.add(saum)).r, ruhig.sample(o).g, ruhig.sample(o.sub(saum)).b).add(glanz.sample(o).rgb);
  const rand = mix(0.3, 1, smoothstep(0.92, 0.28, length(m.mul(vec2(1, 1.08))).mul(1.2)));
  // Farben wie auf dem Zielbild: gedämpft, Schatten leicht grünlich, Lichter warm-neutral
  const hell = dot(f, vec3(0.2126, 0.7152, 0.0722)), g = mix(vec3(hell), f, 0.8).mul(mix(vec3(0.94, 1.03, 0.97), vec3(1.03, 1.0, 0.95), smoothstep(0.0, 0.16, hell)));
  return vec4(g.mul(rand).mul(belichtung).mul(interleavedGradientNoise(screenCoordinate.add(time.mul(61))).sub(0.5).mul(0.035).add(1)), 1);
})();

const ton = new Ton();
const laeufer = new Laeufer(), tasten = new Set(); let gesperrt = false, messwerte = false, zieht = false;   // gesperrt = Spiel läuft
addEventListener('keydown', e => { if (e.code === 'KeyQ' && !e.repeat) stufeWechseln(); if (e.code === 'KeyM' && !e.repeat) ton.stumm = !ton.stumm; if (e.code === 'F3') { messwerte = !messwerte; e.preventDefault(); } if (gesperrt && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); tasten.add(e.code); });
addEventListener('keyup', e => tasten.delete(e.code)); addEventListener('blur', () => tasten.clear());
const spielen = an => { gesperrt = an; if (an) ton.start(); zieht = false; tasten.clear(); el('start').classList.toggle('aus', an); finger.zeigen(an && beruehrt); if (!an) el('meldung').textContent = `Pause. ${beruehrt ? 'Tippen' : 'Klicken'} zum Weitergehen.`; };
const drehen = (x, y) => { laeufer.gier -= x; laeufer.nick = Math.max(-1.5, Math.min(1.5, laeufer.nick - y)); };
const gefangen = () => document.pointerLockElement === renderer.domElement;
// Lässt sich die Maus nicht einfangen, geht es trotzdem los: dann mit gedrückter Maustaste umsehen, Esc = Pause
let beruehrt = HANDY, schnell = false;   // zuletzt mit dem Finger (true) oder mit der Maus (false) gestartet
const stufeWechseln = (s = !schnell) => { schnell = s; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * (s ? 0.67 : 1)); renderer.setSize(innerWidth, innerHeight); if (materialien.spiegel) materialien.spiegel.reflector.resolutionScale = s ? 0.25 : 0.5; if (staub) staub.visible = !s; };
const finger = new Finger({ drehen, pause: () => spielen(false), ton: () => (ton.stumm = !ton.stumm), grafik: () => { stufeWechseln(); return !schnell; } });
if (HANDY) stufeWechseln(true);   // Q oder Knopf: schnelle Stufe, am Handy von Anfang an
el('start').addEventListener('pointerdown', e => { beruehrt = e.pointerType !== 'mouse'; });
document.addEventListener('fullscreenchange', () => { if (beruehrt && gesperrt && !document.fullscreenElement) spielen(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden && beruehrt && gesperrt) { spielen(false); ton.ctx?.suspend?.(); } });
let bereit = false;   // erst nach dem Übersetzen der Grafikprogramme (vorbereiten.js)
el('start').addEventListener('click', async () => { if (!bereit) return; if (beruehrt) { spielen(true); try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* geht auch ohne Vollbild */ } return; } try { await renderer.domElement.requestPointerLock(); } catch { /* Ersatz unten */ } setTimeout(() => { if (!gefangen()) spielen(true); }, 150); });
document.addEventListener('pointerlockchange', () => spielen(gefangen()));
addEventListener('keydown', e => { if (e.code === 'Escape' && gesperrt && !gefangen()) spielen(false); });
renderer.domElement.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; zieht = true; if (gesperrt && !gefangen()) renderer.domElement.requestPointerLock()?.catch?.(() => {}); }); addEventListener('pointerup', () => { zieht = false; });
addEventListener('mousemove', e => { if (!gesperrt || !(gefangen() || zieht)) return; drehen(e.movementX * 0.0021, e.movementY * 0.0021); });
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); kamera.aspect = innerWidth / innerHeight; kamera.fov = innerWidth < innerHeight ? 84 : 66; kamera.updateProjectionMatrix(); });

let flackerAn = true;
const an = (...c) => c.some(k => tasten.has(k)) ? 1 : 0;
let letzte = performance.now(), bilder = 0, seit = letzte, bps = 0;
function bild(jetzt) {
  const dt = Math.min(0.1, Math.max(0, (jetzt - letzte) / 1000)); letzte = jetzt;
  if (gesperrt) laeufer.schritt(dt, { vor: an('KeyW', 'ArrowUp') - an('KeyS', 'ArrowDown') + finger.vor, seite: an('KeyD', 'ArrowRight') - an('KeyA', 'ArrowLeft') + finger.seite, rennen: an('ShiftLeft', 'ShiftRight') || finger.rennen, ducken: an('KeyC') || finger.ducken, springen: an('Space') || finger.springen });
  if (flackerAn) flackern(dt);
  ton.bild(dt, laeufer, gesperrt);
  const g = laeufer.weg * Math.PI / 0.75;
  kamera.position.set(laeufer.x + Math.cos(laeufer.gier) * Math.sin(g) * 0.012, laeufer.y + laeufer.auge + Math.abs(Math.cos(g)) * 0.022 - 0.022, laeufer.z - Math.sin(laeufer.gier) * Math.sin(g) * 0.012);
  kamera.rotation.set(laeufer.nick, laeufer.gier, 0);
  pipeline.render();
  if (++bilder && jetzt - seit > 500) { bps = bilder * 1000 / (jetzt - seit); bilder = 0; seit = jetzt; el('info').style.display = messwerte ? 'block' : 'none'; if (messwerte) el('info').textContent = `${bps.toFixed(0)} Bilder/s   x ${laeufer.x.toFixed(1)}  z ${laeufer.z.toFixed(1)}  Höhe ${laeufer.y.toFixed(2)}   ${laeufer.beruehrt}`; }
}
// Erst alle Grafikprogramme übersetzen und zwei Bilder fertig rechnen lassen, dann freigeben
await vorbereiten(renderer, szene, () => bild(performance.now()), (n, von) => { el('meldung').textContent = `Die Station wird aufgebaut … ${n} von ${von}`; });
for (let i = 0; i < 2; i++) { renderer._nodes.nodeFrame.update(); bild(performance.now()); await renderer.backend.device?.queue.onSubmittedWorkDone(); }
renderer.setAnimationLoop(bild); bereit = true;
el('meldung').textContent = HANDY ? 'Tippen zum Losgehen' : 'Klicken zum Losgehen';

window.UB = { ausgleich, finger, stufeWechseln, staub, ton, S, T, lampenAn, bild, laeufer, kamera, szene, renderer, materialien, gruppen, staerke, indirekt, belichtung, linse, glanz, pipeline, flackern: an => { flackerAn = an; }, ohneMenue: () => el('start').classList.add('aus'), spielen,
  sicht: (x, z, gier = 0, nick = 0, y = null) => { Object.assign(laeufer, { x, z, gier, nick, vx: 0, vz: 0, vy: 0 }); laeufer.y = bodenhoehe(x, z, y ?? 0); },
  stand: () => ({ bps: +bps.toFixed(1), dreiecke, bauzeit: Math.round(bauzeit), webgpu: !!renderer.backend.isWebGPUBackend, x: laeufer.x, y: laeufer.y, z: laeufer.z, aufrufe: renderer.info.render.drawCalls }) };
