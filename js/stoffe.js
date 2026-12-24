// Farben und Eigenschaften je Material: [Farbe, Rauheit, Metall]. Bild und spätere Lichtrechnung benutzen dieselben Farben.
export const STOFFE = {
  fliese: [0xcbc3a4, 0.35, 0], gruen: [0x1c4231, 0.3, 0], putz: [0x9a9384, 0.95, 0], decke: [0xa09a8d, 0.95, 0],
  asphalt: [0x3a3936, 0.8, 0], kante: [0xa59f90, 0.7, 0], beton: [0x6f6b62, 0.95, 0], schotter: [0x4a443c, 1, 0], boden: [0x8c8778, 0.5, 0], stufe: [0x7d786c, 0.8, 0], dunkel: [0x020202, 1, 0],
  kiosk: [0xcbc3a4, 0.35, 0], rahmen: [0x8a8468, 0.5, 0.1], steine: [0x5a5349, 1, 0], scheibe: [0x20241f, 0.2, 0], sitz: [0x5a2f22, 0.55, 0], innen: [0xb0a888, 0.5, 0], eisen: [0x22372c, 0.45, 0.1], schiene: [0x6a4028, 0.55, 0.5], schwelle: [0x3b332b, 0.9, 0], holz: [0x54392a, 0.75, 0], handlauf: [0x4a4a46, 0.45, 0.7], gitter: [0x4a3526, 0.7, 0.5],
  gestell: [0x2a2b2a, 0.7, 0.3], kabel: [0x0e0e0e, 0.6, 0], schutt: [0x8a8272, 0.95, 0], scherbe: [0xd0c8a8, 0.3, 0], papier: [0xb8b09a, 0.9, 0], plakat: [0x9a8f7a, 0.85, 0],
  schild: [0xcfcab8, 0.5, 0], lampe: [0x7d8576, 0.5, 0.1], glasdunkel: [0x161a18, 0.15, 0], wagen: [0xb8962e, 0.6, 0.1], wagendach: [0x6f6c62, 0.7, 0.2],
};
// Große Flächen bekommen eine eigene Lichtkarte, alles andere fragt das Lichtgitter im Raum ab.
export const LICHTKARTE = ['fliese', 'gruen', 'putz', 'decke', 'asphalt', 'kante', 'beton', 'schotter', 'boden', 'stufe', 'dunkel', 'wagen', 'wagendach', 'innen'];
// Durchsichtig: fehlt in der Lichtrechnung
export const DURCHSICHTIG = ['scheibe'];
// Lichtgitter: an jedem Punkt Licht aus sechs Richtungen
export const GITTER = { von: [-8.0, -1.2, -135.5], bis: [8.0, 7.8, 25.5], zahl: [33, 19, 270] };
// Alles Licht ist vorberechnet, in vier Gruppen: 0 Röhren, die ruhig brennen · 1 Flackergruppe A · 2 Flackergruppe B · 3 Tageslicht im Treppenschacht.
// Beim Verpacken werden 0 und 3 zu einer Karte; das Spiel mischt dann drei Karten und dreht nur die Stärke von A und B.
export const LICHT = { roehre: [0.86, 1.0, 0.93], watt: 150, tag: [0.78, 0.84, 0.92], tagWatt: 2500, tagFaktor: 0.2, himmel: 0x8f989e, belichtung: 4.3 };
