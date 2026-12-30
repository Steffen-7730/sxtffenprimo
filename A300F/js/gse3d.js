/* A300F.gse3d: Fahrzeuge und Ladegeräte am Flugzeug. Reines THREE r128, baut auf A300F.kit auf.
   Jedes Gerät ist ein einziges Netz mit starren Knochen (Bühne, Arm, Lenkrad), dazu Räder und Glas.
   So bleibt es bei zwei bis drei Zeichenaufrufen. Alle Setter sind reine Funktionen ihrer Werte.
   Meter, y nach oben, Fahrt nach +x, links ist minus z, Boden ist y = 0. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {}, kit = A.kit;
  if (typeof THREE === 'undefined' || !kit) { A.gse3d = null; return; }
  const G = A.gse3d = {}, PI = Math.PI, clamp = kit.clamp, mix = kit.mix;
  const GELB = 0xffcc00, ROT = 0xc8102e, WEISS = 0xf1f3f4, BLAU = 0x1f5fb0, DUNKEL = 0x2b3035, SCHWARZ = 0x17191b, GRAU = 0x59626a, HELL = 0xb9c1c7, STAHL = 0x98a1a8, LAMPE = 0xfff3d6, BERNSTEIN = 0xff7400, RUECK = 0xe01418;

  /* ---------- Gemeinsame Bildtafel: Warnstreifen, Riffelblech, Gurt, Nummern, Schilder, Pulte ---------- */
  const NR = ['L 04', 'L 07', 'L 09', 'L 12', 'T 12', 'T 15', 'T 18', 'T 21', 'B 03', 'S 21', 'P 02', 'G 05', 'F 08', 'R 06', 'D 31', 'D 32', 'D 33', 'D 34'];
  const BILD = {nr:[0, 0, 160, 64], pult:[0, 192, 256, 128], tafel:[256, 192, 192, 128], achtung:[448, 192, 128, 128], anzeige:[576, 192, 192, 128], lamellen:[768, 192, 128, 128], raute:[896, 192, 128, 128],
    nothalt:[0, 320, 128, 64], abstand:[128, 320, 240, 64], jet:[368, 320, 176, 64], un:[544, 320, 112, 64], zutritt:[656, 320, 208, 64], zaehler:[864, 320, 160, 64]};
  // Streifen, die sich in der Länge wiederholen: [y, Höhe, Länge der ganzen Breite in m bei gegebener Höhe in m]
  const BAND = {gurt:[384, 256, 0.75, 3.0], riffel:[640, 256, 0.8, 3.2], rotweiss:[896, 48, 1, 1024 / 48], warn:[944, 48, 1, 1024 / 48]};
  const FONT = '"Barlow Condensed","Arial Narrow",Arial,sans-serif'; let tafel = null;
  function atlas() {
    if (tafel) return tafel; const R = kit.rng('gse');
    return tafel = kit.canvasTex(1024, 1024, x => {
      const rect = (c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
      const text = (t, a, b, w, sz, c, f) => { x.font = (f || '700') + ' ' + sz + 'px ' + FONT; const m = x.measureText(t).width; if (m > w) x.font = (f || '700') + ' ' + sz * w / m + 'px ' + FONT; x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, a, b); };
      const kreis = (c, a, b, r) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
      const vieleck = (c, p) => { x.fillStyle = c; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fill(); };
      rect('#fff', 0, 0, 1024, 1024);
      NR.forEach((t, i) => { const a = i % 6 * 160, b = Math.floor(i / 6) * 64; rect('#f4f5f5', a, b, 160, 64); x.strokeStyle = '#15181b'; x.lineWidth = 4; x.strokeRect(a + 5, b + 5, 150, 54); text(t, a + 80, b + 35, 130, 52, '#15181b'); });
      // Pult vom Hubwagen
      rect('#2f353b', 0, 192, 256, 128); rect('#3b434a', 8, 200, 240, 112); rect('#10161a', 18, 210, 84, 50); rect('#2fae62', 24, 216, 72, 8); rect('#1e5f3c', 24, 229, 46, 6); rect('#1e5f3c', 24, 240, 60, 6); rect('#c9a21a', 24, 250, 30, 5);
      [['#2fae62', 124], ['#f0b400', 152], ['#e8eaec', 180], ['#2f74d0', 208], ['#e8eaec', 234]].forEach(q => { kreis('#14181b', q[1], 224, 11); kreis(q[0], q[1], 223, 8); });
      [0, 1, 2, 3].forEach(i => { rect('#14181b', 118 + i * 32, 244, 24, 16); rect('#9aa4ab', 122 + i * 32, 247, 16, 6); }); rect('#14181b', 18, 272, 84, 30); text('HEBEN  SENKEN', 60, 288, 76, 15, '#dfe5e8'); kreis('#14181b', 142, 288, 15); kreis('#59626a', 142, 288, 10); kreis('#f0b400', 206, 286, 20); kreis('#d3151c', 206, 285, 15);
      // Armaturen im Fahrzeug
      rect('#1b1f23', 256, 192, 192, 128); [[300, 40], [404, 40]].forEach(q => { kreis('#c9d0d5', q[0], 246, 34); kreis('#0e1113', q[0], 246, 31); for (let k = 0; k < 9; k++) { const a = 2.4 + k * 0.54; x.strokeStyle = '#e9edf0'; x.lineWidth = 2; x.beginPath(); x.moveTo(q[0] + Math.cos(a) * 24, 246 + Math.sin(a) * 24); x.lineTo(q[0] + Math.cos(a) * 29, 246 + Math.sin(a) * 29); x.stroke(); } x.strokeStyle = '#ff5a2a'; x.lineWidth = 3; x.beginPath(); x.moveTo(q[0], 246); x.lineTo(q[0] - 15, 246 + 14); x.stroke(); });
      ['#2fae62', '#f0b400', '#d3151c', '#2f74d0'].forEach((c, i) => kreis(c, 322 + i * 20, 300, 5)); rect('#0e1113', 336, 214, 32, 60); rect('#2fae62', 340, 240, 24, 30);
      // Warndreieck, Anzeige der Stromversorgung, Lamellen, Raute für Kraftstoff
      rect('#ffcc00', 448, 192, 128, 128); vieleck('#111416', [[512, 200], [570, 308], [454, 308]]); vieleck('#ffcc00', [[512, 220], [553, 299], [471, 299]]); vieleck('#111416', [[505, 240], [519, 240], [516, 274], [508, 274]]); kreis('#111416', 512, 286, 6);
      rect('#20262b', 576, 192, 192, 128); rect('#07110c', 584, 200, 176, 74); text('115 V', 624, 222, 66, 34, '#4dff9a'); text('400 Hz', 713, 222, 78, 34, '#4dff9a'); rect('#1f7a48', 592, 244, 160, 3); for (let k = 0; k < 14; k++) rect(k < 9 ? '#4dff9a' : '#174a2e', 593 + k * 11.4, 252, 8, 15); ['#2fae62', '#2fae62', '#f0b400', '#d3151c', '#dfe5e8', '#dfe5e8'].forEach((c, i) => { kreis('#0b0e10', 598 + i * 30, 298, 11); kreis(c, 598 + i * 30, 297, 8); });
      rect('#16191c', 768, 192, 128, 128); for (let k = 0; k < 8; k++) { rect('#4b545b', 768, 193 + k * 16, 128, 5); rect('#2a3036', 768, 198 + k * 16, 128, 5); }
      rect('#fff', 896, 192, 128, 128); vieleck('#c8102e', [[960, 194], [1022, 256], [960, 318], [898, 256]]); x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(960, 202); x.lineTo(1014, 256); x.lineTo(960, 310); x.lineTo(906, 256); x.closePath(); x.stroke();
      x.fillStyle = '#fff'; x.beginPath(); x.moveTo(960, 212); x.bezierCurveTo(972, 230, 988, 240, 978, 262); x.bezierCurveTo(976, 252, 970, 248, 968, 246); x.bezierCurveTo(970, 262, 962, 262, 960, 268); x.bezierCurveTo(956, 260, 940, 258, 944, 238); x.bezierCurveTo(950, 244, 960, 230, 960, 212); x.fill(); rect('#fff', 940, 271, 40, 4); text('3', 960, 291, 30, 24, '#fff');
      // Textschilder
      const schild = (n, t, bg, fg, rand) => { const q = BILD[n]; rect(bg, q[0], q[1], q[2], q[3]); if (rand) { x.strokeStyle = rand; x.lineWidth = 4; x.strokeRect(q[0] + 4, q[1] + 4, q[2] - 8, q[3] - 8); } text(t, q[0] + q[2] / 2, q[1] + q[3] / 2 + 2, q[2] - 24, q[3] * 0.62, fg); };
      schild('nothalt', 'NOT HALT', '#f0b400', '#111416', '#111416'); schild('abstand', 'Abstand halten', '#ffcc00', '#111416', '#111416'); schild('jet', 'JET A1', '#111416', '#ffffff', '#ffffff'); schild('zutritt', 'Kein Zutritt', '#ffffff', '#c8102e', '#c8102e');
      rect('#f07800', 544, 320, 112, 64); x.strokeStyle = '#111416'; x.lineWidth = 4; x.strokeRect(546, 322, 108, 60); rect('#111416', 546, 350, 108, 4); text('30', 600, 337, 60, 27, '#111416'); text('1863', 600, 368, 90, 27, '#111416');
      rect('#20262b', 864, 320, 160, 64); rect('#07110c', 870, 326, 148, 52); text('LITER', 944, 340, 120, 20, '#4dff9a'); text('0 0 0 0 0 0', 944, 363, 130, 26, '#4dff9a');
      // Fördergurt mit Querrippen
      rect('#24282b', 0, 384, 1024, 256); for (let k = 0; k < 900; k++) { x.fillStyle = 'rgba(' + (R() < 0.5 ? '0,0,0' : '150,155,160') + ',' + (0.05 + R() * 0.1) + ')'; x.fillRect(R() * 1024, 384 + R() * 256, 2 + R() * 40, 1 + R() * 2); }
      for (let k = 0; k < 32; k++) { rect('#3f464b', k * 32, 392, 7, 240); rect('#14171a', k * 32 + 7, 392, 4, 240); } rect('#5a6268', 0, 384, 1024, 4); rect('#5a6268', 0, 636, 1024, 4); vieleck('#c9ced2', [[506, 384], [512, 384], [524, 640], [518, 640]]);
      // Riffelblech
      rect('#c3c8cb', 0, 640, 1024, 256); for (let j = 0; j < 16; j++) for (let i = 0; i < 64; i++) { const s = (i + j) % 2 ? 1 : -1, a = i * 16 + 8, b = 648 + j * 16; x.lineCap = 'round'; x.lineWidth = 3.6; x.strokeStyle = '#83898e'; x.beginPath(); x.moveTo(a - 4.4, b + s * 4.4 + 1.4); x.lineTo(a + 4.4, b - s * 4.4 + 1.4); x.stroke(); x.lineWidth = 2.4; x.strokeStyle = '#f2f4f5'; x.beginPath(); x.moveTo(a - 4.2, b + s * 4.2); x.lineTo(a + 4.2, b - s * 4.2); x.stroke(); }
      // Warnstreifen
      const schraeg = (y, a, b) => { rect(a, 0, y, 1024, 48); for (let k = -1; k < 17; k++) vieleck(b, [[k * 64, y + 48], [k * 64 + 32, y + 48], [k * 64 + 80, y], [k * 64 + 48, y]]); }; schraeg(896, '#f3f4f4', '#c8102e'); schraeg(944, '#ffcc00', '#15181b');
      rect('#fff', 0, 992, 1024, 32);
    }, {aniso:8});
  }

  /* ---------- Material: Baukasten plus Bildtafel, Lampen und laufende Rollen ---------- */
  // aT: Lage in der Tafel und Gruppe (1 Lampe, 2 Rundumlicht, 3 Gurt läuft, 4 Nummer). aR: Achse und Radius einer Rolle um z
  const DEFS = 'attribute vec3 aT; attribute vec3 aR; uniform vec3 uG; uniform vec2 uN;';
  const VERT = 'vUv = aT.xy; if (aT.z > 3.5) vUv += uN; else if (aT.z > 2.5) vUv.x -= uG.z / 3.0; else if (aT.z > 1.5) vM.w *= 0.04 + 0.96 * uG.y; else if (aT.z > 0.5) vM.w *= 0.06 + 0.94 * uG.x;\n' +
    'if (aR.z > 0.0) { float w = -uG.z / aR.z, c = cos(w), s = sin(w); mat2 D = mat2(c, s, -s, c); transformed.xy = aR.xy + D * (transformed.xy - aR.xy); vNormal = normalize(normalMatrix * (skinMatrix * vec4(D * normal.xy, normal.z, 0.0)).xyz); }';
  const stoff = (g, n) => kit.uber({key:'gse', skinning:true, map:atlas(), defs:DEFS, vert:VERT, uniforms:{uG:{value:g}, uN:{value:n}}});

  /* ---------- Bau: Batch mit Knochen, Tafelbildern und sparsamen Formen ---------- */
  const SEITE = {'+z':[0, 0], '-z':[0, PI], '+x':[0, PI / 2], '-x':[0, -PI / 2], '+y':[-PI / 2, 0], '-y':[PI / 2, 0]};
  const quad = (w, h) => ({p:[-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], n:[0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv:[0, 0, w, 0, w, h, 0, h], i:[0, 1, 2, 0, 2, 3]});
  // Sparsamer Zylinder um z. cap 0 ohne, 1 nur vorne, 2 beide Deckel
  function zyl(r, len, seg, cap, r1) {
    const p = [], n = [], uv = [], i = [], h = len / 2; if (r1 == null) r1 = r;
    for (let k = 0; k <= seg; k++) { const a = k / seg * 2 * PI, c = Math.cos(a), s = Math.sin(a); p.push(r * c, r * s, -h, r1 * c, r1 * s, h); n.push(c, s, 0, c, s, 0); uv.push(a * r, 0, a * r, len); if (k < seg) { const o = k * 2; i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
    for (let q = 0; q < cap; q++) { const o = p.length / 3, z = q ? -1 : 1, R = q ? r : r1; for (let k = 0; k < seg; k++) { const a = k / seg * 2 * PI; p.push(R * Math.cos(a), R * Math.sin(a), z * h); n.push(0, 0, z); uv.push(R * Math.cos(a), R * Math.sin(a)); if (k > 1) q ? i.push(o, o + k, o + k - 1) : i.push(o, o + k - 1, o + k); } }
    return {p, n, uv, i};
  }
  function Bau() {
    const b = new kit.Batch(), add0 = b.add, S = b.solid, T = [], R = [], I = [], W = [];
    b.K = 0; b.misch = null; b.glasK = 0; b.lampen = [];
    b.add = function (f, x, y, z, c, o) {
      o = o || {}; add0.call(b, f, x, y, z, c, o); if (o.m === 'glass') return b; const a = o.at, r = o.rol, l = o.li || 0;
      for (let k = R.length / 3, j = 0; k < S.p.length / 3; k++, j++) {
        if (a) T.push(a[j * 2], a[j * 2 + 1], l); else T.push(0.01, 0.012, l); if (r) R.push(r[0], r[1], r[2]); else R.push(0, 0, 0);
        const w = b.misch ? clamp(b.misch(S.p[k * 3], S.p[k * 3 + 1]), 0, 1) : 0; I.push(b.K, b.K + (w ? 1 : 0), 0, 0); W.push(1 - w, w, 0, 0);
      }
      if (o.m === 'lamp' && !a && (l === 1 || l === 2)) { const n = f.p.length, q = S.p.slice(-n), v = [0, 1, 2].map(j => { let lo = 1e9, hi = -1e9; for (let k = j; k < n; k += 3) { lo = Math.min(lo, q[k]); hi = Math.max(hi, q[k]); } return [(lo + hi) / 2, hi - lo]; }), m = v.map(e => e[1]), ax = m.indexOf(Math.min(...m));
        b.lampen.push({K:b.K, k:l, c, s:(o.glow == null ? 1 : o.glow) * (l === 2 ? 1.6 : 1), p:v.map(e => e[0]), ax:l === 2 ? -1 : ax, g:l === 2 ? 0.8 : clamp(Math.sqrt(m.reduce((e, w, j) => j === ax ? e : e * w, 1)) * 5, 0.35, 1.6)}); }
      return b;
    };
    b.auf = (k, fn) => { const a = b.K; b.K = k; fn(b); b.K = a; return b; };
    // Klotz ohne Fase, Stange, Rohr mit Ecken, Zylinder
    b.kl = (w, h, d, x, y, z, c, o) => b.box(w, h, d, x, y, z, c, Object.assign({b:0}, o));
    b.st = (p, q, r, c, o) => b.bar(p, q, r, c, Object.assign({rad:6}, o));
    b.rohr = (p, r, c, o) => b.tube(p, r, c, Object.assign({straight:true, rad:6}, o));
    b.zy = (r, len, x, y, z, c, o) => { o = o || {}; const a = o.axis || 'z'; return b.add(zyl(Array.isArray(r) ? r[0] : r, len, o.seg || 10, o.cap == null ? 2 : o.cap, Array.isArray(r) ? r[1] : null), x, y, z, c, Object.assign({}, o, a === 'y' ? {rx:-PI / 2} : a === 'x' ? {ry:PI / 2} : {})); };
    // Bild aus der Tafel auf eine Seite legen
    b.bild = (name, w, h, x, y, z, seite, o) => { const q = BILD[name], e = 1.5, um = b.mat && b.mat.determinant() < 0, ul = (q[0] + e) / 1024, ur = (q[0] + q[2] - e) / 1024, u0 = um ? ur : ul, u1 = um ? ul : ur, v1 = 1 - (q[1] + e) / 1024, v0 = 1 - (q[1] + q[3] - e) / 1024, d = SEITE[seite || '+z']; return b.add(quad(w, h), x, y, z, 0xffffff, Object.assign({rx:d[0], ry:d[1], at:[u0, v0, u1, v0, u1, v1, u0, v1], m:'clean', li:name === 'nr' ? 4 : 0}, o)); };
    // Streifen mit Wiederholung. l Länge, h Höhe, versatz in m
    b.band = (name, l, h, x, y, z, seite, o) => { o = o || {}; const q = BAND[name], u0 = (o.ab || 0) / (q[2] === 1 ? h * q[3] : q[3]), u1 = u0 + l / (q[2] === 1 ? h * q[3] : q[3]), e = 2, H = q[2] === 1 ? q[1] : q[1] * Math.min(1, h / q[2]), v1 = 1 - (q[0] + e) / 1024, v0 = 1 - (q[0] + H - e) / 1024, d = SEITE[seite || '+z']; return b.add(quad(l, h), x, y, z, o.c || 0xffffff, Object.assign({rx:d[0], ry:d[1], at:[u0, v0, u1, v0, u1, v1, u0, v1], m:'paint'}, o)); };
    b.fertig = k => { const g = b.geometry(); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(k[0], k[1], k[2]), k[3]); return g; };
    return b;
  }

  /* ---------- Räder: Technik aus dem Baukasten, eigene sparsame Form ---------- */
  const RAD = {};
  function radForm(gross) {
    if (RAD[gross]) return RAD[gross]; const b = new kit.Batch(), n = gross ? 22 : 14, m = gross ? 14 : 10;
    b.lathe(gross ? [[0.62, -0.4], [0.88, -0.5], [1, -0.32], [1, 0.32], [0.88, 0.5], [0.62, 0.4]] : [[0.56, -0.42], [0.92, -0.5], [1, -0.34], [1, 0.34], [0.92, 0.5], [0.56, 0.42]], 0, 0, 0, SCHWARZ, {axis:'z', seg:n, m:'rubber', smooth:0.5});
    const f = gross ? [[0.63, 0.42], [0.53, 0.16], [0.24, 0.2], [0.18, 0.34], [0, 0.34]] : [[0.57, 0.43], [0.5, 0.2], [0.24, 0.36], [0, 0.36]];
    b.lathe(f, 0, 0, 0, 0xcfd5d9, {axis:'z', seg:m, m:'metal', smooth:0.75}); b.lathe(f.map(q => [q[0], -q[1]]).reverse(), 0, 0, 0, 0xcfd5d9, {axis:'z', seg:m, m:'metal', smooth:0.75});
    if (gross) [1, -1].forEach(s => { for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * PI; b.add(scheibe(0.07, 6), Math.cos(a) * 0.4, Math.sin(a) * 0.4, s * 0.192, 0x1d2124, {ry:s > 0 ? 0 : PI, m:'matte'}); } });
    return RAD[gross] = b.geometry();
  }
  function scheibe(r, seg) { const p = [], n = [], uv = [], i = []; for (let k = 0; k < seg; k++) { const a = k / seg * 2 * PI; p.push(r * Math.cos(a), r * Math.sin(a), 0); n.push(0, 0, 1); uv.push(p[k * 3], p[k * 3 + 1]); if (k > 1) i.push(0, k - 1, k); } return {p, n, uv, i}; }

  /* ---------- Gerät zusammensetzen. Der Plan (Geometrie) wird je Art nur einmal gebaut ---------- */
  const PLAN = {}, farbe = (f, d) => f == null ? d : typeof f === 'number' ? f : {weiss:WEISS, blau:BLAU, gelb:GELB, rot:ROT, grau:HELL}[f] || new THREE.Color(f).getHex();
  function geraet(key, kugel, nK, rad, fn, o) {
    let p = PLAN[key]; if (!p) { const b = Bau(), m = fn(b) || {}; p = PLAN[key] = {m, geo:b.fertig(kugel), glas:b.glass.i.length ? b.geometry('glass') : null, gK:b.glasK, schein:{}};
      b.lampen.forEach(l => { l.d = [0, 0, 0]; if (l.ax >= 0) l.d[l.ax] = l.p[l.ax] < kugel[l.ax] ? -1 : 1; (p.schein[l.K] || (p.schein[l.K] = [])).push(l); }); Object.keys(p.schein).forEach(k => { p.schein[k] = kit.scheinForm(p.schein[k]); }); }
    const R = new THREE.Group(), K = [], g3 = new THREE.Vector3(), g2 = new THREE.Vector2(); R.name = key.split('|')[0];
    for (let i = 0; i < nK; i++) { const k = new THREE.Bone(); K.push(k); R.add(k); }
    const netz = new THREE.SkinnedMesh(p.geo, stoff(g3, g2)); netz.castShadow = netz.receiveShadow = true; netz.bind(new THREE.Skeleton(K, K.map(() => new THREE.Matrix4())), new THREE.Matrix4()); R.add(netz);
    if (p.glas) { const g = new THREE.Mesh(p.glas, kit.glassMat()); g.renderOrder = 3; K[p.gK].add(g); }
    Object.keys(p.schein).forEach(k => K[k].add(kit.schein(p.schein[k], g3)));
    const P = Object.assign({root:R, art:R.name, netz, K, g3}, p.m);
    P.nummer = t => { const i = Math.max(0, NR.indexOf(t)); g2.set(i % 6 * 160 / 1024, -Math.floor(i / 6) * 64 / 1024); }; P.nummer(o && o.nr);
    P.licht = (an, rund) => { g3.x = clamp(an, 0, 1); g3.y = clamp(rund == null ? an : rund, 0, 1); };
    if (rad) {
      const w = kit.wheels(rad), gross = Math.max(...rad.map(q => q.r)) > 0.24; w.mesh.geometry = radForm(gross); R.add(w.mesh); P.raeder = w.mesh; const v = rad.filter(q => q.steer), h = rad.filter(q => !q.steer);
      P.radstand = v.length && h.length ? Math.abs(v[0].x - h[0].x) : 0; P.achseV = Math.max(...rad.map(q => q.x)); P.achseH = Math.min(...rad.map(q => q.x));
      P.drive = (weg, lenk) => { w.set(weg || 0, lenk || 0); if (p.m.lk != null) K[p.m.lk].rotation.set(0, (lenk || 0) * 2.4, p.m.radNeig, 'ZYX'); };
    }
    if (p.m.lk != null) { K[p.m.lk].position.set(p.m.rad[0], p.m.rad[1], p.m.rad[2]); K[p.m.lk].rotation.set(0, 0, p.m.radNeig, 'ZYX'); }
    P.dispose = () => { netz.material.dispose(); netz.skeleton.dispose(); };
    return P;
  }
  const paar = (r, w, z, xs) => { const l = []; xs.forEach(q => [-1, 1].forEach(s => l.push({x:q[0], z:s * z, r:q[2] || r, w:q[3] || w, steer:q[1]}))); return l; };
  const bogen = (cx, cy, r, a0, a1, n) => { const p = []; for (let k = 0; k <= n; k++) { const a = mix(a0, a1, k / n) * PI / 180; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; };

  /* ---------- Bauteile, die an vielen Geräten vorkommen ---------- */
  // Lenkrad auf eigenem Knochen, liegt flach um y
  function lenkrad(b, k, r) { b.auf(k, () => { b.tube(bogen(0, 0, r, 0, 330, 11).map(q => [q[0], 0, q[1]]), 0.015, SCHWARZ, {closed:true, seg:16, rad:5, m:'plastic'}); b.zy(0.045, 0.03, 0, -0.008, 0, DUNKEL, {axis:'y', seg:8, m:'plastic', cap:1}); [0.5, 2.6, 4.71].forEach(a => b.kl(r, 0.012, 0.028, Math.cos(a) * r / 2, -0.006, Math.sin(a) * r / 2, DUNKEL, {ry:-a, m:'plastic'})); }); }
  // Sitz. y ist die Sitzfläche
  function sitz(b, x, y, z, c, breit) { const w = breit || 0.46; b.box(0.46, 0.1, w, x, y - 0.05, z, c || 0x23272b, {m:'fabric', b:0.03}); b.box(0.1, 0.52, w * 0.96, x - 0.26, y + 0.27, z, c || 0x23272b, {m:'fabric', rz:0.14, b:0.03}); b.kl(0.34, 0.1, w * 0.7, x, y - 0.14, z, DUNKEL, {m:'plastic'}); }
  // Rundumlicht: Fuß und gelbe Haube
  function rund(b, x, y, z, s) { s = s || 1; b.zy(0.065 * s, 0.03 * s, x, y + 0.015 * s, z, SCHWARZ, {axis:'y', seg:10, cap:1}); b.zy([0.055 * s, 0.045 * s], 0.1 * s, x, y + 0.08 * s, z, BERNSTEIN, {axis:'y', seg:10, cap:1, m:'lamp', li:2, glow:0.45}); }
  // Lampe: Kasten mit leuchtender Fläche nach +x (dir 1) oder -x
  function lampe(b, x, y, z, w, h, dir, c) { b.kl(0.05, h + 0.03, w + 0.03, x - dir * 0.02, y, z, SCHWARZ, {m:'plastic'}); b.kl(0.012, h, w, x + dir * 0.008, y, z, c || LAMPE, {m:'lamp', li:1, glow:c ? 0.5 : 1}); }
  // Außenspiegel
  function spiegel(b, x, y, z, s) { b.rohr([[x, y - 0.12, z], [x + 0.06, y - 0.05, z + s * 0.14], [x + 0.06, y + 0.12, z + s * 0.16]], 0.011, SCHWARZ, {rad:5}); b.box(0.035, 0.24, 0.13, x + 0.05, y + 0.06, z + s * 0.17, SCHWARZ, {m:'plastic'}); b.kl(0.004, 0.21, 0.1, x + 0.03, y + 0.06, z + s * 0.17, 0xcfdbe4, {m:'chrome'}); }
  // Geländer: Pfosten an den Punkten [x,z], Handlauf, Knieleiste und auf Wunsch Fußleiste
  function gelaender(b, pts, y, h, c, o) { o = o || {}; const r = o.r || 0.021; b.rohr(pts.map(q => [q[0], y + h, q[1]]), r, c, o); b.rohr(pts.map(q => [q[0], y + h * 0.53, q[1]]), r * 0.8, c, o); pts.forEach((q, i) => { if (!o.ohne || !o.ohne.includes(i)) b.st([q[0], y - 0.02, q[1]], [q[0], y + h, q[1]], r, c, o); }); if (o.leiste) for (let k = 1; k < pts.length; k++) { const p = pts[k - 1], q = pts[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]); b.kl(l, 0.1, 0.012, (p[0] + q[0]) / 2, y + 0.06, (p[1] + q[1]) / 2, c, {ry:-Math.atan2(q[1] - p[1], q[0] - p[0])}); } }
  // Feuerlöscher
  function loescher(b, x, y, z) { b.zy(0.07, 0.36, x, y + 0.18, z, ROT, {axis:'y', seg:10, m:'gloss', cap:1}); b.zy([0.07, 0.03], 0.05, x, y + 0.385, z, ROT, {axis:'y', seg:10, m:'gloss', cap:1}); b.kl(0.09, 0.03, 0.03, x + 0.02, y + 0.43, z, SCHWARZ, {m:'plastic'}); }

  /* ---------- 1. Schlepper für Dollies ---------- */
  G.tug = function (o) {
    o = o || {}; const f = farbe(o.farbe, WEISS), f2 = f === GELB ? ROT : GELB, nr = o.nr || 'T 12';
    return geraet('schlepper|' + f, [0, 1, 0, 2.1], 2, paar(0.36, 0.24, 0.6, [[0.9, true, 0.31], [-0.8, false, 0.36]]), b => {
      // Karosserie aus einem Seitenprofil mit Radausschnitten, Einstieg offen
      const p = [[-1.4, 0.36]].concat(bogen(-0.8, 0.36, 0.43, 188, -8, 7), bogen(0.9, 0.31, 0.36, 188, -8, 7), [[1.37, 0.28], [1.42, 0.36], [1.42, 0.68], [1.36, 0.9], [1.18, 1.01], [0.52, 1.09], [0.45, 1.05], [0.45, 0.52], [-0.3, 0.52], [-0.3, 0.8], [-0.52, 0.8], [-0.56, 0.9], [-1.33, 0.9], [-1.4, 0.84]]);
      b.plate(p, 1.44, 0, 0, 0, f, {plane:'xy', bevel:0.03}); b.kl(2.5, 0.3, 0.8, 0, 0.36, 0, DUNKEL, {m:'matte'});
      [-0.8, 0.9].forEach((x, i) => b.zy(0.05, 1.0, x, i ? 0.31 : 0.36, 0, GRAU, {seg:6, m:'steel', cap:0}));
      b.band('riffel', 0.74, 0.7, 0.075, 0.526, 0.35, '+y', {c:0x8f979d, m:'steel'}); b.band('riffel', 0.74, 0.7, 0.075, 0.526, -0.35, '+y', {c:0x8f979d, m:'steel'});
      [-1, 1].forEach(s => { // Streifen, Trittstufe, Kanten
        b.kl(0.74, 0.09, 0.012, 0.86, 0.83, s * 0.722, f2, {m:'gloss'}); b.kl(0.8, 0.09, 0.012, -0.96, 0.82, s * 0.722, f2, {m:'gloss'}); b.box(0.62, 0.05, 0.1, 0, 0.3, s * 0.74, DUNKEL, {m:'matte'}); b.band('warn', 0.6, 0.045, 0, 0.3, s * 0.793, s > 0 ? '+z' : '-z');
        b.bild('nr', 0.32, 0.128, -1.02, 0.69, s * 0.723, s > 0 ? '+z' : '-z');
        b.beam([0.5, 1.05, s * 0.66], [0.33, 1.96, s * 0.63], 0.05, 0.07, DUNKEL, {b:0.012, m:'clean'}); b.beam([-0.62, 0.88, s * 0.66], [-0.62, 1.96, s * 0.63], 0.05, 0.07, DUNKEL, {b:0.012, m:'clean'}); b.st([-0.5, 1.02, s * 0.68], [-0.5, 1.5, s * 0.665], 0.014, GELB);
        lampe(b, 1.425, 0.72, s * 0.52, 0.2, 0.12, 1); b.kl(0.012, 0.045, 0.2, 1.427, 0.625, s * 0.52, BERNSTEIN, {m:'lamp', li:1, glow:0.5});
        lampe(b, -1.405, 0.74, s * 0.58, 0.16, 0.1, -1, RUECK); b.kl(0.012, 0.045, 0.16, -1.407, 0.655, s * 0.58, BERNSTEIN, {m:'lamp', li:1, glow:0.5}); spiegel(b, 0.46, 1.52, s * 0.66, s);
      });
      b.box(1.36, 0.07, 1.42, -0.15, 1.995, 0, f, {b:0.03}); b.kl(1.2, 0.02, 1.26, -0.15, 1.955, 0, 0xd5dadd, {m:'plastic'}); rund(b, -0.45, 2.03, 0.3);
      b.box(0.1, 0.17, 1.46, 1.4, 0.42, 0, DUNKEL, {b:0.03, m:'matte'}); b.band('warn', 1.36, 0.1, 1.452, 0.42, 0, '+x'); b.bild('lamellen', 0.66, 0.26, 1.424, 0.69, 0, '+x'); b.bild('nr', 0.3, 0.12, 1.27, 0.965, 0, '+x', {rx:-0.95});
      // Fahrerplatz links, Beifahrer rechts
      sitz(b, -0.22, 0.94, -0.3); sitz(b, -0.22, 0.94, 0.3); b.box(0.12, 0.2, 1.3, 0.44, 1.02, 0, 0x202428, {m:'plastic', b:0.03}); b.bild('tafel', 0.3, 0.17, 0.378, 1.04, -0.3, '-x'); b.st([0.42, 0.98, -0.3], [0.2, 1.21, -0.3], 0.025, SCHWARZ, {m:'plastic'}); b.kl(0.05, 0.1, 0.04, 0.38, 0.6, -0.2, SCHWARZ, {rz:0.5}); b.kl(0.05, 0.1, 0.04, 0.38, 0.6, -0.36, SCHWARZ, {rz:0.5}); lenkrad(b, 1, 0.18);
      b.box(0.012, 0.86, 1.24, 0.42, 1.51, 0, 0, {m:'glass', b:0, rz:0.185}); b.box(0.012, 0.9, 1.24, -0.62, 1.47, 0, 0, {m:'glass', b:0}); b.st([0.485, 1.12, 0.1], [0.4, 1.56, -0.28], 0.008, SCHWARZ, {rad:4});
      // Heck: Ablage, Kupplung mit Bolzen
      b.kl(0.76, 0.02, 1.3, -0.95, 0.907, 0, 0x33393e, {m:'rubber'}); b.rohr([[-0.7, 0.9, 0.6], [-0.7, 1.02, 0.6], [-1.3, 1.02, 0.6], [-1.3, 1.02, -0.6], [-0.7, 1.02, -0.6], [-0.7, 0.9, -0.6]], 0.016, GELB); loescher(b, -0.78, 0.91, -0.5);
      b.box(0.06, 0.24, 0.34, -1.4, 0.4, 0, GRAU, {m:'steel'}); [0.29, 0.39].forEach(y => b.box(0.16, 0.025, 0.14, -1.47, y, 0, GRAU, {m:'steel', b:0.006})); b.zy(0.018, 0.2, -1.5, 0.37, 0, 0xd5dade, {axis:'y', seg:8, m:'metal'}); b.band('rotweiss', 0.5, 0.06, -1.402, 0.56, 0, '-x');
      return {sitz:[-0.22, 0.94, -0.3], rad:[0.2, 1.22, -0.3], radR:0.18, radNeig:0.7, lk:1, bodenY:0.535, kupplung:-1.5, kupplungY:0.34, laenge:2.9, breite:1.5, hoehe:2.03};
    }, {nr});
  };

  /* ---------- 2. Palettendolly ---------- */
  // Deichsel auf Knochen k. Drehpunkt ist der Nullpunkt, die Öse liegt bei x = L und 0.05 höher
  function deichsel(b, k, L) { b.auf(k, () => {
    [-1, 1].forEach(s => b.beam([0, 0, s * 0.24], [L * 0.62, 0.03, s * 0.035], 0.05, 0.06, GELB, {b:0.008})); b.beam([L * 0.58, 0.028, 0], [L - 0.05, 0.05, 0], 0.07, 0.06, GELB, {b:0.01}); b.zy(0.03, 0.62, 0, 0, 0, STAHL, {seg:6, m:'steel'});
    b.tube(bogen(L, 0, 0.052, 0, 324, 9).map(q => [q[0], 0.05, q[1]]), 0.018, 0xc9ced2, {closed:true, seg:10, rad:5, m:'metal'}); b.rohr([[L * 0.7, 0.05, -0.03], [L * 0.7, 0.17, -0.03], [L * 0.7, 0.17, 0.03], [L * 0.7, 0.05, 0.03]], 0.01, SCHWARZ, {rad:4});
  }); }
  // Kupplungsmaul mit Bolzen am Heck
  function kupplung(b, x, y) { [y - 0.05, y + 0.05].forEach(q => b.kl(0.16, 0.022, 0.13, x + 0.03, q, 0, GRAU, {m:'steel'})); b.zy(0.017, 0.2, x, y + 0.02, 0, 0xd5dade, {axis:'y', seg:6, m:'metal', cap:1}); }
  // Fahren und Lenken für alles, was gezogen wird. Ohne Lenkwinkel folgen die Vorderräder der Deichsel
  function gezogen(P) {
    const fahr = P.drive, D = P.K[1]; let weg = 0, lenk = null, w = 0; D.position.set(P.drehX, P.drehY, 0);
    const setz = () => { fahr(weg, lenk == null ? w : lenk); D.rotation.y = w; };
    P.drive = (a, l) => { weg = a || 0; lenk = l == null ? null : l; setz(); }; P.deichsel = a => { w = a || 0; setz(); }; return P;
  }
  G.dolly = function (o) {
    o = o || {}; const l = o.l || 3.45, w = o.b || 2.65, laengs = o.lauf === 'laengs', X = l / 2, Z = w / 2, xa = X - 0.55, L = 1.35;
    return gezogen(geraet('dolly|' + [l, w, laengs], [0, 0.3, 0, l], 2, paar(0.2, 0.14, Z - 0.24, [[xa, true], [-xa, false]]), b => {
      // Rahmen, dunkle Wanne, Querträger
      [-1, 1].forEach(s => { b.box(l, 0.13, 0.08, 0, 0.42, s * (Z - 0.04), GELB); b.box(0.08, 0.13, w - 0.15, s * (X - 0.04), 0.42, 0, GELB); b.band('warn', 0.9, 0.06, 0, 0.42, s * (Z + 0.004), s > 0 ? '+z' : '-z'); b.bild('nr', 0.26, 0.104, -X + 0.34, 0.42, s * (Z + 0.004), s > 0 ? '+z' : '-z'); });
      b.kl(l - 0.14, 0.015, w - 0.14, 0, 0.4, 0, 0x2a2f33, {m:'matte'});
      const quer = laengs ? [0] : [-X / 3, X / 3]; quer.forEach(q => laengs ? b.kl(l - 0.16, 0.07, 0.07, 0, 0.45, q, GELB) : b.kl(0.07, 0.07, w - 0.16, q, 0.45, 0, GELB));
      // Rollen. Üblich ist das Abrollen zur Seite, die Achsen liegen dann in x
      const N = laengs ? Math.round((l - 0.3) / 0.18) : Math.round((w - 0.3) / 0.17), feld = laengs ? 2 : 3, fl = ((laengs ? w : l) - 0.16 - (feld - 1) * 0.07) / feld;
      for (let i = 0; i <= N; i++) for (let k = 0; k < feld; k++) { const q = mix(-1, 1, i / N) * ((laengs ? X : Z) - 0.14), m = (k - (feld - 1) / 2) * (fl + 0.07); laengs ? b.zy(0.032, fl, q, 0.468, m, 0xc6cdd2, {seg:8, cap:0, m:'metal'}) : b.zy(0.032, fl, m, 0.468, q, 0xc6cdd2, {axis:'x', seg:8, cap:0, m:'metal'}); }
      // Anschläge an den Ecken, umgelegte Riegel an den Seiten
      [-1, 1].forEach(s => [-1, 1].forEach(t => { b.box(0.09, 0.16, 0.07, s * (X - 0.047), 0.53, t * (Z - 0.037), ROT, {b:0.015}); b.kl(0.16, 0.02, 0.05, s * X * 0.42, 0.486, t * (Z - 0.04), ROT); }));
      // Achsen und Drehschemel
      [xa, -xa].forEach((x, i) => { b.kl(0.1, 0.09, w - 0.62, x, 0.2, 0, DUNKEL, {m:'matte'}); [-1, 1].forEach(s => b.kl(0.3, 0.17, 0.1, x, 0.3, s * (Z - 0.5), DUNKEL, {m:'matte'})); if (!i) b.zy(0.3, 0.05, x, 0.36, 0, GRAU, {axis:'y', seg:12, cap:0, m:'steel'}); }); b.kl(0.12, 0.1, 0.5, xa, 0.3, 0, DUNKEL, {m:'matte'});
      b.kl(0.3, 0.09, 0.22, -X + 0.02, 0.34, 0, DUNKEL, {m:'matte'}); kupplung(b, -X - 0.12, 0.34); b.band('rotweiss', 0.5, 0.06, -X - 0.004, 0.42, 0.85, '-x'); b.band('rotweiss', 0.5, 0.06, -X - 0.004, 0.42, -0.85, '-x'); [-1, 1].forEach(s => b.kl(0.012, 0.06, 0.1, -X - 0.004, 0.42, s * (Z - 0.12), RUECK, {m:'gloss'}));
      deichsel(b, 1, L); return {deck:0.5, l, b:w, drehX:xa, drehY:0.29, oese:xa + L, oeseY:0.34, kupplung:-X - 0.12, kupplungY:0.34};
    }, {nr:o.nr || 'D 31'}));
  };

  /* ---------- 3. Offener Gepäckwagen für lose Stücke ---------- */
  G.wagen = function (o) {
    o = o || {}; const X = 1.3, Z = 0.725, xa = 0.86, L = 1.25, f = farbe(o.farbe, BLAU);
    return gezogen(geraet('wagen|' + f, [0, 0.4, 0, 2.7], 2, paar(0.2, 0.13, 0.56, [[xa, true], [-xa, false]]), b => {
      b.box(2.6, 0.1, 1.45, 0, 0.455, 0, GELB); b.band('riffel', 2.52, 0.8, 0, 0.521, 0.32, '+y', {c:0xaab2b8, m:'steel', h:0.8}); b.band('riffel', 2.52, 0.56, 0, 0.521, -0.36, '+y', {c:0xaab2b8, m:'steel'});
      // Bordwände: Stirnseiten höher, Längsseiten niedrig zum Beladen
      [-1, 1].forEach(s => {
        b.box(0.035, 0.5, 1.36, s * 1.275, 0.77, 0, f, {b:0.01}); b.rohr([[s * 1.275, 0.5, -0.69], [s * 1.275, 1.07, -0.69], [s * 1.275, 1.07, 0.69], [s * 1.275, 0.5, 0.69]], 0.024, GELB); [-0.35, 0, 0.35].forEach(z => b.kl(0.05, 0.46, 0.04, s * 1.275, 0.77, z, f));
        b.box(2.48, 0.22, 0.03, 0, 0.63, s * 0.705, f, {b:0.008}); b.st([-1.27, 0.76, s * 0.705], [1.27, 0.76, s * 0.705], 0.02, GELB); [-0.8, 0, 0.8].forEach(x => b.kl(0.05, 0.24, 0.05, x, 0.63, s * 0.705, f)); b.band('rotweiss', 0.5, 0.06, 0.95, 0.455, s * 0.729, s > 0 ? '+z' : '-z'); b.bild('nr', 0.26, 0.104, -1.02, 0.63, s * 0.724, s > 0 ? '+z' : '-z');
      });
      [xa, -xa].forEach((x, i) => { b.kl(0.1, 0.09, 1.0, x, 0.2, 0, DUNKEL, {m:'matte'}); b.kl(0.3, 0.2, 0.5, x, 0.32, 0, DUNKEL, {m:'matte'}); }); b.kl(1.6, 0.08, 0.14, 0, 0.37, 0, DUNKEL, {m:'matte'}); kupplung(b, -1.42, 0.34); b.kl(0.2, 0.08, 0.2, -1.27, 0.34, 0, DUNKEL); [-1, 1].forEach(s => b.kl(0.012, 0.06, 0.1, -1.304, 0.455, s * 0.6, RUECK, {m:'gloss'}));
      deichsel(b, 1, L); return {deck:0.52, l:2.6, b:1.45, drehX:xa, drehY:0.29, oese:xa + L, oeseY:0.34, kupplung:-1.42, kupplungY:0.34};
    }, {nr:o.nr || 'D 34'}));
  };

  /* ---------- 4. und 5. Hubwagen für Hauptdeck und Unterdeck ---------- */
  // Scherenhub mit n Stufen und Armlänge L ab Knochen k. Feste Achse bei x0, die andere Seite gleitet nach +x
  function schere(K, k, n, L, x0, y0, y1) {
    const s = clamp((y1 - y0) / (n * L), 0, 0.99), a = Math.asin(s), c = Math.cos(a) * L / 2, d = L * s;
    for (let i = 0; i < 2 * n; i++) { const q = K[k + i]; q.position.set(x0 + c, y0 + d * ((i >> 1) + 0.5), 0); q.rotation.z = i & 1 ? -a : a; }
    return a;
  }
  // Zylinder: Rohr sitzt bei P, Stange bei Q, beide zeigen aufeinander
  function strebe(K, k, px, py, qx, qy) { const a = Math.atan2(qy - py, qx - px); K[k].position.set(px, py, 0); K[k + 1].position.set(qx, qy, 0); K[k].rotation.z = K[k + 1].rotation.z = a; }
  function scherenArme(b, k, n, L, z, hoch, halt) {
    const h = hoch || 0.075, l = L / 2, prof = [[-l - 0.075, -0.035], [-l - 0.03, -h], [l + 0.03, -h], [l + 0.075, -0.035], [l + 0.075, 0.035], [l + 0.03, h], [-l - 0.03, h], [-l - 0.075, 0.035]];
    for (let i = 0; i < 2 * n; i++) b.auf(k + i, () => {
      const v = i & 1, zz = z - (v ? 0.075 : 0); [-1, 1].forEach(s => { b.plate(prof, 0.06, 0, 0, s * zz, v ? 0x7c868d : 0x8d979e, {plane:'xy', bevel:0.008, m:'clean'}); if (!v) b.zy(0.06, 0.04, 0, 0, s * (z + 0.045), DUNKEL, {seg:8, cap:s > 0 ? 1 : 2, m:'steel'}); });
      const rohr = x => { b.zy(0.034, 2 * z + 0.13, x, 0, 0, DUNKEL, {seg:8, m:'steel'}); }; if (!v) { rohr(-l); rohr(l); b.zy(0.04, 2 * z, 0, 0, 0, DUNKEL, {seg:8, cap:0, m:'steel'}); } else { if (i === 1) rohr(l); if (i === 2 * n - 1) rohr(-l); }
      if (halt && i < 2) b.zy(0.032, 2 * z - 0.1, -L * (v ? halt[1] : halt[0]), 0, 0, DUNKEL, {seg:8, cap:0, m:'steel'});
      if (!v) b.rohr([[-l + 0.2, h + 0.01, z - 0.12], [-0.1, h + 0.025, z - 0.12], [0.1, h + 0.025, z - 0.12], [l - 0.2, h + 0.01, z - 0.12]], 0.014, SCHWARZ, {m:'rubber', rad:5});
    });
  }
  function zylinder(b, k, zs, l1, l2, r) { b.auf(k, () => zs.forEach(z => { b.zy(r, l1, l1 / 2, 0, z, GELB, {axis:'x', seg:10, cap:1}); b.zy(r * 1.12, 0.06, l1 - 0.03, 0, z, DUNKEL, {axis:'x', seg:10}); b.zy(0.05, 0.16, 0, 0, z, DUNKEL, {seg:8, m:'steel'}); })); b.auf(k + 1, () => zs.forEach(z => { b.zy(r * 0.6, l2, -l2 / 2, 0, z, 0xe4e8eb, {axis:'x', seg:8, cap:0, m:'chrome'}); b.zy(0.05, 0.14, 0, 0, z, DUNKEL, {seg:8, m:'steel'}); })); }
  // Rolle um z mit zwei dunklen Feldern, damit man das Drehen sieht
  function rolle(b, x, y, z, r, len, seg, c1, c2, cap, m) {
    const rol = [x, y, r], f = zyl(r, len, seg, 0), t = [f.i.filter((q, i) => Math.floor(i / 6) % 4 !== 0), f.i.filter((q, i) => Math.floor(i / 6) % 4 === 0)];
    // Jede Farbe bekommt nur ihre eigenen Ecken
    t.forEach((idx, j) => { const mp = {}, g = {p:[], n:[], uv:[], i:[]}; idx.forEach(q => { if (mp[q] == null) { mp[q] = g.p.length / 3; for (let e = 0; e < 3; e++) { g.p.push(f.p[q * 3 + e]); g.n.push(f.n[q * 3 + e]); } g.uv.push(f.uv[q * 2], f.uv[q * 2 + 1]); } g.i.push(mp[q]); }); b.add(g, x, y, z, j ? c2 : c1, {rol, m}); });
    if (cap) [1, -1].forEach(s => b.add(scheibe(r, seg), x, y, z + s * len / 2, c2, {rol, m, ry:s > 0 ? 0 : PI}));
  }
  // Bühne mit Rollen und Antriebsrädern. y = 0 ist die Rollenfläche
  function buehne(b, xa, xe, sp, vorne, tl) {
    const l = xe - xa, m = (xa + xe) / 2, H = sp + 0.15; b.kl(l - 0.04, 0.02, 2 * sp + 0.02, m, -0.115, 0, 0x23282c, {m:'matte'});
    [-1, 1].forEach(s => { b.box(l, 0.18, 0.08, m, -0.105, s * (H - 0.04), GELB, {b:0.015}); b.box(l - 0.12, 0.1, 0.045, m, 0.035, s * (sp + 0.035), STAHL, {b:0.012, m:'steel'}); b.kl(0.12, 0.1, 0.045, xa + 0.06, 0.02, s * (sp + 0.05), STAHL, {m:'steel', ry:s * 0.35}); });
    [xa + 0.035, xe - (vorne ? 0.1 : 0.035)].forEach(x => b.box(0.07, 0.17, 2 * H - 0.16, x, -0.105, 0, GELB, {b:0.012})); b.kl(l - 0.14, 0.09, 0.1, m, -0.051, 0, 0x4a5259, {m:'steel'});
    [0.2, 0.5, 0.8].forEach(k => b.kl(0.1, 0.05, 2 * sp - 0.84, mix(xa, xe, k), -0.15, 0, DUNKEL, {m:'matte'}));
    const e0 = xa + 0.13, e1 = xe - (vorne ? 0.36 : 0.13), n = Math.floor((e1 - e0 - 0.16) / tl), per = (e1 - e0 - 0.16) / n, hl = sp - 0.045, zm = hl / 2 + 0.035;
    for (let i = 0; i <= n; i++) { [0, 0.16].forEach(q => [-1, 1].forEach(s => rolle(b, e0 + i * per + q, -0.036, s * zm, 0.036, hl - 0.02, 8, 0xc4ccd1, 0x6f7a82, 0, 'metal'))); if (i < n) [-0.72, -0.27, 0.27, 0.72].forEach(z => rolle(b, e0 + i * per + 0.16 + (per - 0.16) / 2, -0.056, z * sp, 0.057, 0.1, 8, 0x1d2023, 0xc8641c, 1, 'rubber')); }
  }
  function leiterTeil(b, x, z, w, y, l) { [-1, 1].forEach(s => b.kl(0.028, l, 0.05, x, y + l / 2, z + s * w / 2, 0xc9cfd3, {m:'steel'})); const n = Math.round(l / 0.27); for (let i = 0; i < n; i++) b.zy(0.015, w, x, y + 0.14 + i * (l - 0.24) / (n - 1), z, 0xc9cfd3, {seg:5, cap:0, m:'steel'}); }
  // Über der Türkante wölbt sich der Rumpf nach außen. Am Unterdeck enden Geländer (vg) und Pult (pu) deshalb weiter hinten. spiegel: Laufsteg, Pult und Leiter liegen auf der anderen Seite
  function hubwagen(key, c, o) {
    const sp = c.sp, H = sp + 0.15, zR = sp + c.steg, zL = c.links ? -zR : -H, zP = sp + 0.44, xr = c.xr, pv = c.xb - 0.95, pa = H + 0.07, pb = pa + c.pw, pm = (pa + pb) / 2, LL = c.LL, xL = c.xb - 0.13, k = c.ph;
    const sp1 = o.spiegel ? -1 : 1, P = geraet(o.spiegel ? key + '|spiegel' : key, [c.x0 / 2, 3, 0, -c.x0 * 0.5 + 4], 20, [-1, 1].reduce((l, s) => l.concat([{x:c.xv, z:s * c.zv, r:0.21, w:0.26, steer:true}, {x:xr, z:s * pm, r:c.rr, w:0.32}]), []), b => { b.at(0, 0, 0, {sz:sp1}, () => {
      // ----- Hauptbühne
      b.auf(2, () => { buehne(b, c.x0, c.x1, sp, false, c.tl); const l = c.x1 - c.x0, m = (c.x0 + c.x1) / 2;
        [-1, 1].forEach(s => { b.band('warn', l - 1.2, 0.075, m + 0.3, -0.13, s * (H + 0.005), s > 0 ? '+z' : '-z'); b.bild('nr', 0.36, 0.144, c.x0 + 0.42, -0.105, s * (H + 0.005), s > 0 ? '+z' : '-z'); b.kl(0.03, 0.1, 0.3, c.x0 - 0.012, -0.08, s * sp * 0.6, ROT); b.kl(0.012, 0.07, 0.14, c.x0 - 0.004, -0.1, s * (H - 0.12), RUECK, {m:'lamp', li:1, glow:0.6}); });
        b.band('rotweiss', sp * 0.7, 0.09, c.x0 - 0.004, -0.11, 0, '-x'); });
      // ----- Brücke mit Laufstegen, Geländer, Pult
      b.auf(1, () => { buehne(b, c.xb, 0, sp, true, c.tl); const l = -c.xb, m = c.xb / 2;
        b.kl(0.3, 0.014, 2 * sp - 0.06, -0.2, -0.008, 0, 0xb9c1c7, {m:'steel', rz:0}); b.box(0.06, 0.16, zR - zL, -0.03, -0.095, (zR + zL) / 2, SCHWARZ, {m:'rubber', b:0.02}); [-1, 1].forEach(s => b.kl(0.3, 0.01, sp * 0.8, -0.2, 0.003, s * sp * 0.5, 0xd5dade, {m:'steel'}));
        (c.links ? [-1, 1] : [1]).forEach(s => { const sr = s > 0 ? '+z' : '-z', z0 = s * (sp + 0.06), z1 = s * zR, zm = (z0 + z1) / 2, w = c.steg - 0.06, zg = s * (zR - 0.04);
          b.kl(l - 0.02, 0.035, w, m, -0.02, zm, GRAU, {m:'steel'}); b.band('riffel', l - 0.08, w - 0.06, m - 0.03, 0.002, zm, '+y', {c:0xb4bcc2, m:'steel'}); b.box(l, 0.14, 0.06, m, -0.075, s * (zR - 0.03), GELB, {b:0.012}); b.band('warn', l - 0.1, 0.09, m, -0.08, s * (zR + 0.004), sr);
          [c.xb + 0.12, -0.5].forEach(x => b.plate([[s * (H - 0.02), -0.04], [s * (zR - 0.05), -0.04], [s * (zR - 0.05), -0.12], [s * (H - 0.02), -0.19]], 0.03, x, 0, 0, GELB, {plane:'zy'}));
          const gx = [c.xb + 0.05, mix(c.xb, c.vg, 0.36), mix(c.xb, c.vg, 0.68), c.vg]; gelaender(b, [[gx[0], s * (sp + 0.62)]].concat(gx.map(x => [x, zg]), [[c.vg, s * (sp + 0.12)]]), 0, c.gh, GELB, {leiste:1});
          if (s < 0) gelaender(b, [[c.xb + 0.05, -(sp + 0.12)], [c.xb + 0.05, -(sp + 0.62)]], 0, c.gh, GELB); else { b.st([c.xb + 0.05, 0, sp + 0.16], [c.xb + 0.05, c.gh, sp + 0.16], 0.021, GELB); b.rohr([[c.xb + 0.05, c.gh - 0.12, sp + 0.16], [c.xb + 0.05, c.gh - 0.24, sp + 0.39], [c.xb + 0.05, c.gh - 0.12, sp + 0.62]], 0.01, ROT, {rad:4}); }
          b.at(c.vg - 0.02, c.gh - 0.13, zg - s * 0.09, {ry:s * 0.5, rz:-0.25}, () => lampe(b, 0, 0, 0, 0.17, 0.11, 1)); b.at(c.xb + 0.03, c.gh - 0.13, zg - s * 0.09, {ry:-s * 0.35, rz:0.3}, () => lampe(b, 0, 0, 0, 0.17, 0.11, -1)); });
        // Pult: der Fahrer steht dahinter und schaut nach +x
        b.at(c.pu, 0, zP, {sy:k}, () => { b.plate([[-0.62, 0], [-0.34, 0], [-0.26, 0.95], [-0.26, 1.13], [-0.3, 1.16], [-0.72, 0.99], [-0.72, 0.9], [-0.62, 0.8]], 0.52, 0, 0, 0, WEISS, {plane:'xy', bevel:0.02}); b.kl(0.012, 0.5, 0.36, -0.627, 0.38, 0, 0xc3c9cd); b.kl(0.3, 0.03, 0.5, -0.48, 0.015, 0, DUNKEL);
          b.at(-0.51, 1.078, 0, {rz:0.385}, () => { b.bild('pult', 0.48, 0.38, 0, 0.004, 0, '+y', {ry:-PI / 2}); b.zy(0.016, 0.09, -0.1, 0.05, 0.13, SCHWARZ, {axis:'y', seg:6, cap:0}); b.ball(0.026, -0.1, 0.105, 0.13, SCHWARZ, {seg:8, rows:5, m:'plastic'}); b.zy(0.03, 0.035, -0.12, 0.02, 0.2, 0xd3151c, {axis:'y', seg:8, cap:1, m:'gloss'}); b.rohr([[-0.2, 0, -0.24], [-0.2, 0.05, -0.24], [-0.2, 0.05, 0.24], [-0.2, 0, 0.24]], 0.011, STAHL, {rad:5, m:'metal'}); });
          b.bild('achtung', 0.2, 0.2, -0.45, 0.6, 0.262, '+z'); b.bild('nothalt', 0.24, 0.12, -0.45, 0.34, 0.262, '+z'); });
        if (c.links) rund(b, c.xb + 0.05, c.gh + 0.02, zR - 0.04, 1); });
      // ----- Scheren und Zylinder
      scherenArme(b, 3, c.mn, c.mL, c.mz, 0.075, [0.39, 0.14]); scherenArme(b, 3 + 2 * c.mn, c.bn, c.bL, c.bz, 0.062, [0.39, 0.12]); zylinder(b, 15, [-c.mz * 0.6, c.mz * 0.6], c.mL * 0.24, c.mL * 0.22, 0.075); zylinder(b, 17, [-c.bz * 0.6, c.bz * 0.6], c.bL * 0.26, c.bL * 0.25, 0.055);
      // ----- Fahrgestell: Rahmen, Schienen, Querträger
      const xh = c.x0 + 0.12, fl = -0.1 - xh; [-1, 1].forEach(s => { b.box(fl, 0.16, 0.14, xh + fl / 2, 0.21, s * (sp - 0.02), DUNKEL, {m:'clean', b:0.02}); b.kl(c.mL + 0.3, 0.025, 0.26, c.mx + c.mL / 2, 0.07, s * (c.mz - 0.04), GRAU, {m:'steel'}); b.kl(c.bL + 0.25, 0.025, 0.26, c.bx + c.bL / 2, 0.07, s * (c.bz - 0.04), GRAU, {m:'steel'});
        b.kl(0.3, 0.12, c.zv - sp - 0.02, c.xv, 0.2, s * (sp + c.zv) / 2 - s * 0.05, DUNKEL, {m:'matte'}); });
      [0.04, 0.5, 0.96].forEach(q => b.kl(0.22, 0.05, 2 * sp - 0.1, mix(xh, c.x1, q), 0.085, 0, DUNKEL, {m:'matte'})); b.kl(0.2, 0.05, 2 * sp - 0.1, c.xb + 0.12, 0.085, 0, DUNKEL, {m:'matte'});
      b.box(0.1, 0.18, 2 * sp + 0.1, -0.12, 0.21, 0, DUNKEL, {m:'clean', b:0.03}); b.band('warn', 2 * sp - 0.7, 0.1, -0.066, 0.21, 0, '+x'); [-1, 1].forEach(s => lampe(b, -0.075, 0.21, s * (sp - 0.16), 0.2, 0.1, 1));
      // ----- Seitenkästen mit Radausschnitt. Links Motor, rechts Hydraulik und Batterie
      [-1, 1].forEach(s => { const sr = s > 0 ? '+z' : '-z', xe = s > 0 ? pv : c.xb - 0.22, xa = c.x0 + 0.12, t = c.pt, z = s * pm, w = c.pw, r = c.rr + 0.055, aussen = s * (pb + 0.004);
        b.plate([[xa, 0.3], [xr - r - 0.12, 0.2]].concat(bogen(xr, c.rr, r, 192, -12, 7), [[xe - 0.1, 0.16], [xe, 0.28], [xe, t - 0.1], [xe - 0.06, t], [xa + 0.1, t], [xa, t - 0.12]]), w, 0, 0, z, GELB, {plane:'xy', bevel:0.02}); b.kl(2 * r + 0.1, 0.3, 0.1, xr, 0.45, s * (pa + 0.06), DUNKEL, {m:'matte'}); b.zy(0.06, 0.3, xr, c.rr, s * (pa + 0.1), GRAU, {seg:6, m:'steel'});
        [xr + r + 0.25, xe - 0.4].forEach(x => b.kl(0.2, 0.1, 0.3, x, 0.22, s * (sp + 0.18), DUNKEL, {m:'matte'}));
        b.band('rotweiss', w - 0.06, 0.09, xa - 0.004, t - 0.22, z, '-x'); lampe(b, xa - 0.002, t - 0.36, z, 0.22, 0.09, -1, RUECK); b.bild('nr', 0.5, 0.2, xe - 0.42, t - 0.22, aussen, sr);
        const u0 = xr + r + 0.14, u1 = xe - 0.76, um = (u0 + u1) / 2, ul = u1 - u0; if (ul > 0.4) { b.kl(ul, t - 0.36, 0.012, um, t / 2 + 0.06, aussen, 0xe8b900); b.kl(0.012, t - 0.36, 0.016, um, t / 2 + 0.06, aussen, DUNKEL); [-0.09, 0.09].forEach(q => b.kl(0.09, 0.03, 0.02, um + q, t / 2 + 0.12, aussen + s * 0.008, SCHWARZ)); }
        b.kl(0.5, 0.05, w - 0.04, xr, t + 0.012, z, 0x3a4147, {m:'rubber'});
        // Roter Streifen, dunkler Sockel, Klappen mit Scharnieren, Kotflügel vorne
        const st = (x0, x1, y, h, f, m) => b.kl(x1 - x0, h, 0.01, (x0 + x1) / 2, y, aussen + s * 0.006, f, {m}); st(xr + r + 0.1, xe - 0.74, t - 0.14, 0.05, ROT, 'gloss'); st(xa + 0.12, xr - r - 0.1, t - 0.14, 0.05, ROT, 'gloss'); st(xr + r + 0.08, xe - 0.12, 0.215, 0.07, DUNKEL, 'matte');
        for (let i = 1; i < 4; i++) if (i !== 2) b.kl(0.01, t - 0.42, 0.016, mix(u0, u1, i / 4), t / 2 + 0.02, aussen, 0x6b5a10); if (s > 0) b.bild('lamellen', ul / 4 - 0.12, 0.24, mix(u0, u1, 0.875), t / 2, aussen + 0.008, sr); else b.bild('nothalt', 0.24, 0.12, xe - 0.42, t - 0.42, aussen, sr);
        const kf = s > 0 || c.links ? 0.247 : 0.31; b.plate(bogen(c.xv, 0.21, kf, 172, 8, 6).concat(bogen(c.xv, 0.21, kf - 0.022, 8, 172, 6)), 0.3, 0, 0, s * c.zv, GELB, {plane:'xy'});
        if (s < 0 && !c.links) { b.box(1.3, 0.44, c.pw - 0.06, -2.55, 0.44, z, GELB, {b:0.03}); b.bild('achtung', 0.17, 0.17, -2.98, 0.47, -(pb - 0.026), '-z'); b.kl(0.9, 0.03, 0.01, -2.4, 0.58, -(pb - 0.027), ROT, {m:'gloss'}); b.bild('lamellen', 0.6, 0.18, -2.35, 0.43, -(pb - 0.026), '-z'); b.kl(1.1, 0.02, 0.3, -2.55, 0.665, z, 0x3a4147, {m:'rubber'}); }
        if (s < 0) { // Motorhaube, Auspuff
          const m0 = xr + r + 0.1, m1 = xe - 0.12; b.plate([[m0, 0], [m1, 0], [m1, 0.2], [m1 - 0.12, 0.34], [m0 + 0.08, 0.34], [m0, 0.26]], w - 0.06, 0, t - 0.01, z, GELB, {plane:'xy', bevel:0.03}); const n = c.links ? 3 : 2, q = (m1 - m0 - 0.4) / n; for (let i = 0; i < n; i++) b.bild('lamellen', q - 0.08, 0.2, m0 + 0.2 + q * (i + 0.5), t + 0.14, -(pb - 0.026), '-z');
          b.zy(0.045, 0.5, m0 + 0.22, t + 0.55, z, 0x4d4a47, {axis:'y', seg:8, m:'steel', cap:1}); b.zy(0.065, 0.22, m0 + 0.22, t + 0.52, z, 0x6a6e71, {axis:'y', seg:8, m:'steel'}); b.bild('achtung', 0.18, 0.18, m1 - 0.2, t + 0.13, -(pb - 0.026), '-z');
        } else { b.zy(0.055, 0.05, xr + r + 0.4, t + 0.02, z, SCHWARZ, {axis:'y', seg:8, cap:1}); loescher(b, pv - 0.16, t, z); if (!c.links) { b.st([c.x0 + 0.3, t, z], [c.x0 + 0.3, t + 0.5, z], 0.02, DUNKEL); rund(b, c.x0 + 0.3, t + 0.5, z, 1); }
          b.kl(0.95, 0.05, w, (pv + xL) / 2 + 0.03, 0.27, z, DUNKEL, {m:'steel'}); b.band('riffel', 0.9, w - 0.04, (pv + xL) / 2 + 0.03, 0.299, z, '+y', {c:0xaab2b8, m:'steel'}); b.band('warn', 0.92, 0.05, (pv + xL) / 2 + 0.03, 0.27, pb + 0.004, '+z');
          // Leiter: unterer Teil steht fest, zwei Teile fahren mit der Brücke aus
          leiterTeil(b, xL - 0.035, sp + 0.42, 0.44, 0.29, LL); [-1, 1].forEach(q => b.st([xL - 0.035, 1.3, sp + 0.42 + q * 0.23], [pv - 0.05, t - 0.05, sp + 0.42 + q * 0.23], 0.018, GELB)); }
        // Hydraulikschläuche vom Kasten zur Schere
        [0, 0.06].forEach(q => b.tube([[mix(c.x0, c.x1, 0.62) + q, 0.4, s * (pa + 0.02)], [mix(c.x0, c.x1, 0.62) + q, 0.33, s * (sp + 0.1)], [mix(c.x0, c.x1, 0.6) + q, 0.31, s * (sp - 0.08)], [mix(c.x0, c.x1, 0.55) + q, 0.12, s * (c.mz - 0.25)]], 0.014, SCHWARZ, {m:'rubber', rad:5, seg:7}));
        // Stützen vorne: Kasten fest, Bein auf eigenem Knochen
        const zs = s * (sp + 0.38); b.kl(0.14, 0.12, 0.42, -0.36, 0.22, s * (sp + 0.17), GELB); b.box(0.2, 0.19, 0.2, -0.36, 0.225, zs, GELB, {b:0.015}); b.band('warn', 0.19, 0.08, -0.36, 0.225, zs + s * 0.104, sr); b.auf(14, () => { b.zy(0.05, 0.2, -0.36, 0.13, zs, 0xe4e8eb, {axis:'y', seg:8, cap:0, m:'chrome'}); b.box(0.32, 0.035, 0.32, -0.36, 0.0175, zs, DUNKEL, {m:'steel', b:0.01}); });
      });
      b.auf(13, () => leiterTeil(b, xL, sp + 0.42, 0.38, 0, LL)); b.auf(19, () => leiterTeil(b, xL + 0.035, sp + 0.42, 0.44, 0, LL));
      });
      return {spur:2 * sp, haupt:[c.x0, c.x1], bruecke:[c.xb, 0], stand:{pult:[c.links ? -1.02 : c.pu - 0.98, sp1 * zP], helfer:c.links ? [-1.2, -zP] : [-2.3, sp1 * zP]}, breite:zR - zL, hub:[0.5, c.hmax]};
    }, o);
    const K = P.K, y0 = 0.17, ob = 0.225, hy = (k, L, x, y, a, p, q) => { const c1 = Math.cos(a), s1 = Math.sin(a); strebe(K, k, x - p * c1, y - p * s1, x - q * c1, y + q * s1); };
    P.setMain = h => { h = clamp(h, 0.5, c.hmax); K[2].position.y = h; const a = schere(K, 3, c.mn, c.mL, c.mx, y0, h - ob); hy(15, c.mL, K[3].position.x, K[3].position.y, a, c.mL * 0.39, c.mL * 0.14); };
    P.setBridge = h => { h = clamp(h, 0.5, c.hmax); K[1].position.y = h; const a = schere(K, 3 + 2 * c.mn, c.bn, c.bL, c.bx, y0, h - ob), q = K[3 + 2 * c.mn].position; hy(17, c.bL, q.x, q.y, a, c.bL * 0.39, c.bL * 0.12); const o2 = Math.max(0.29, h - LL); K[19].position.y = o2; K[13].position.y = (0.29 + o2) / 2; };
    P.setRoll = d => { P.g3.z = d || 0; }; P.setStuetzen = k => { K[14].position.y = 0.09 * (1 - clamp(k, 0, 1)); };
    P.halter = {bruecke:K[1], haupt:K[2]}; P.setMain(0.5); P.setBridge(1.3); P.setStuetzen(0); return P;
  }
  G.mainLoader = o => hubwagen('hubwagen haupt', {tl:0.385, x0:-9, x1:-2.6, xb:-2.5, sp:1.7, steg:0.8, links:true, vg:-0.1, pu:-0.02, hmax:5.6, gh:1.1, ph:1, xv:-1.3, zv:2.06, xr:-7.6, rr:0.38, pw:0.56, pt:0.86, LL:1.9, mn:2, mL:5.5, mx:-8.66, mz:1.42, bn:3, bL:1.98, bx:-2.28, bz:1.42}, Object.assign({nr:'L 04'}, o));
  G.lowerLoader = o => hubwagen('hubwagen unten', {tl:0.45, x0:-9.5, x1:-3.4, xb:-3.3, sp:1.3, steg:0.8, links:false, vg:-0.9, pu:-0.58, hmax:3.6, gh:1.04, ph:0.9, xv:-1.3, zv:1.62, xr:-8.2, rr:0.34, pw:0.5, pt:0.78, LL:1.3, mn:1, mL:5.2, mx:-9.16, mz:1.04, bn:2, bL:2.7, bx:-3.1, bz:1.04}, Object.assign({nr:'L 07'}, o));

  /* ---------- 6. Förderbandwagen ---------- */
  G.beltLoader = function (o) {
    const LB = 7.2, A1 = [-4.75, 0.5, 2.35], A2 = [-5.6, 0.42, 0.55], U = 0.2;
    const P = geraet('bandwagen', [-3.6, 1.6, 0, 5], 7, paar(0.36, 0.26, 0.82, [[-1.95, true, 0.34], [-5.2, false, 0.36]]), b => {
      // ----- Band auf eigenem Knochen, Nullpunkt ist die Spitze, y = 0 die Gurtfläche
      b.auf(1, () => {
        const r = 0.055, pf = [], p = [], n = [], uv = [], ix = [], at = []; let s = 0, alt = null; const add = (x, y, nx, ny) => { if (alt) s += Math.hypot(x - alt[0], y - alt[1]); alt = [x, y]; pf.push([x, y, nx, ny, s]); };
        add(-LB + r, 0, 0, 1); add(-LB / 2, 0, 0, 1); for (let k = 0; k <= 6; k++) { const a = PI / 2 - k / 6 * PI; add(-r + Math.cos(a) * r, -r + Math.sin(a) * r, Math.cos(a), Math.sin(a)); } for (let k = 0; k <= 6; k++) { const a = -PI / 2 - k / 6 * PI; add(-LB + r + Math.cos(a) * r, -r + Math.sin(a) * r, Math.cos(a), Math.sin(a)); }
        pf.forEach((q, i) => { [-0.375, 0.375].forEach((z, j) => { p.push(q[0], q[1], z); n.push(q[2], q[3], 0); uv.push(q[4], z); at.push(q[4] / 3, 1 - (384 + (j ? 3 : 253)) / 1024); }); if (i) { const e = i * 2; ix.push(e - 2, e - 1, e, e, e - 1, e + 1); } }); b.add({p, n, uv, i:ix}, 0, 0, 0, 0xffffff, {at, li:3, m:'rubber'});
        [-LB + r, -r].forEach(x => b.zy(0.05, 0.75, x, -r, 0, DUNKEL, {seg:10, m:'steel'}));
        [-1, 1].forEach(q => { const sr = q > 0 ? '+z' : '-z'; b.plate([[-LB + 0.1, -0.03], [-LB + 0.22, -0.17], [-0.3, -0.17], [-0.05, -0.1], [-0.05, 0], [-0.12, 0.035], [-LB + 0.14, 0.035]], 0.05, 0, 0, q * 0.42, GELB, {plane:'xy', bevel:0.008}); b.band('warn', 1.8, 0.09, -1.3, -0.075, q * 0.447, sr); b.bild('nr', 0.36, 0.144, -5.9, -0.07, q * 0.447, sr); b.band('warn', 0.9, 0.09, -6.75, -0.07, q * 0.447, sr); b.zy(0.06, 0.05, -0.062, -0.06, q * 0.41, SCHWARZ, {seg:10, m:'rubber'}); b.kl(4.2, 0.05, 0.07, -4.2, -0.185, q * 0.3, GRAU, {m:'steel'}); });
        b.kl(LB - 0.5, 0.015, 0.8, -LB / 2, -0.15, 0, 0x24292d, {m:'matte'}); [-6.6, -5.2, -3.8, -2.4, -1].forEach(x => b.kl(0.07, 0.05, 0.84, x, -0.175, 0, GRAU, {m:'steel'}));
        gelaender(b, [-6.2, -4.95, -3.7, -2.45, -1.2].map(x => [x, 0.475]), -0.03, 0.98, GELB, {r:0.019}); [-6.2, -4.95, -3.7, -2.45, -1.2].forEach(x => b.kl(0.07, 0.1, 0.05, x, -0.05, 0.46, DUNKEL));
        b.at(-0.35, -0.12, 0.47, {rz:0.15}, () => lampe(b, 0, 0, 0, 0.1, 0.07, 1));
      });
      // ----- Hubarme und Zylinder
      b.auf(5, () => { [-1, 1].forEach(s => b.beam([0, 0, s * 0.3], [A1[2] - 0.05, 0, s * 0.3], 0.07, 0.11, 0x8d979e, {b:0.01, m:'clean'})); [0, 0.6, 1.3, A1[2]].forEach((x, i) => b.zy(i === 3 ? 0.05 : 0.035, i === 3 ? 0.74 : 0.6, x, 0, 0, DUNKEL, {seg:8, m:'steel'})); });
      b.auf(6, () => { [-1, 1].forEach(s => b.beam([0, 0, s * 0.3], [A2[2], 0, s * 0.3], 0.06, 0.1, 0x8d979e, {b:0.01, m:'clean'})); b.zy(0.04, 0.72, 0, 0, 0, DUNKEL, {seg:8, m:'steel'}); b.zy(0.04, 0.72, A2[2], 0, 0, DUNKEL, {seg:8, m:'steel'}); });
      zylinder(b, 3, [0], 0.88, 0.85, 0.06);
      // ----- Fahrgestell: tiefer Rahmen, Bug, Kotflügel hinten
      b.kl(4.9, 0.2, 0.96, -3.85, 0.4, 0, DUNKEL, {m:'clean'}); b.plate([[-2.62, 0.3]].concat(bogen(-1.95, 0.34, 0.41, 186, -6, 7), [[-1.18, 0.28], [-1.05, 0.38], [-1.05, 0.58], [-1.16, 0.7], [-1.6, 0.78], [-2.3, 0.78], [-2.62, 0.72]]), 1.98, 0, 0, 0, GELB, {plane:'xy', bevel:0.03});
      [-1, 1].forEach(s => { const sr = s > 0 ? '+z' : '-z';
        b.plate([[-6.4, 0.42], [-6.3, 0.32]].concat(bogen(-5.2, 0.36, 0.43, 186, -6, 7), [[-4.42, 0.28], [-4.36, 0.34], [-4.36, 0.8], [-4.5, 0.86], [-5.9, 0.86], [-6.4, 0.66]]), 0.46, 0, 0, s * 0.76, GELB, {plane:'xy', bevel:0.03}); b.kl(1.2, 0.012, 0.4, -5.2, 0.868, s * 0.76, 0x3a4147, {m:'rubber'});
        lampe(b, -1.055, 0.5, s * 0.74, 0.22, 0.12, 1); lampe(b, -6.395, 0.55, s * 0.76, 0.2, 0.09, -1, RUECK); b.kl(0.9, 0.05, 0.012, -5.2, 0.8, s * 0.992, ROT, {m:'gloss'}); b.bild('nr', 0.36, 0.144, -2.35, 0.66, s * 0.993, sr); b.kl(0.62, 0.05, 0.012, -1.55, 0.66, s * 0.992, ROT, {m:'gloss'});
      });
      b.box(0.1, 0.15, 2.0, -1.06, 0.33, 0, DUNKEL, {m:'matte', b:0.03}); b.band('warn', 1.9, 0.09, -1.006, 0.33, 0, '+x'); b.bild('lamellen', 0.7, 0.2, -1.046, 0.51, 0, '+x'); b.box(0.1, 0.12, 0.9, -6.35, 0.4, 0, DUNKEL, {m:'matte'}); b.band('rotweiss', 0.86, 0.09, -6.404, 0.4, 0, '-x');
      // Trittstufe am Heck. Von dort geht es auf das Band
      [-1, 1].forEach(s => b.beam([-6.38, 0.36, s * 0.24], [-7.42, 0.315, s * 0.24], 0.05, 0.05, DUNKEL, {b:0, m:'clean'})); b.box(0.87, 0.035, 0.6, -7.035, 0.3575, 0, DUNKEL, {m:'matte', b:0.008}); b.band('riffel', 0.83, 0.56, -7.035, 0.377, 0, '+y', {c:0xaab2b8, m:'steel'}); b.kl(0.012, 0.03, 0.6, -7.474, 0.3575, 0, GELB, {m:'gloss'});
      // Rechts Motor und Batterie
      b.plate([[-4.34, 0.3], [-2.66, 0.3], [-2.66, 0.86], [-2.76, 0.96], [-4.24, 0.96], [-4.34, 0.86]], 0.46, 0, 0, 0.76, GELB, {plane:'xy', bevel:0.03}); [-3.9, -3.1].forEach(x => b.bild('lamellen', 0.62, 0.34, x, 0.62, 0.994, '+z')); b.bild('achtung', 0.17, 0.17, -3.5, 0.62, 0.994, '+z'); b.zy(0.035, 0.5, -4.18, 1.18, 0.86, 0x55524e, {axis:'y', seg:8, cap:1, m:'steel'});
      // Links der offene Fahrerplatz
      b.box(1.74, 0.08, 0.5, -3.5, 0.52, -0.76, DUNKEL, {m:'matte'}); b.band('riffel', 0.9, 0.44, -3.1, 0.563, -0.77, '+y', {c:0xaab2b8, m:'steel'}); b.box(0.5, 0.34, 0.46, -3.78, 0.73, -0.77, DUNKEL, {m:'matte'}); sitz(b, -3.72, 0.98, -0.77, 0x23272b, 0.44);
      b.plate([[-2.98, 0.5], [-2.6, 0.5], [-2.6, 0.95], [-2.7, 1.14], [-2.86, 1.2], [-2.98, 1.1]], 0.48, 0, 0, -0.76, GELB, {plane:'xy', bevel:0.025}); b.at(-2.95, 1.15, -0.77, {rz:0.62}, () => b.bild('tafel', 0.3, 0.17, 0.02, 0.05, 0, '+y', {ry:-PI / 2})); b.st([-2.95, 0.95, -0.77], [-3.27, 1.25, -0.77], 0.024, SCHWARZ, {m:'plastic'}); lenkrad(b, 2, 0.18);
      b.rohr([[-4.2, 0.84, -0.98], [-4.2, 1.72, -0.98], [-4.2, 1.72, -0.56], [-4.2, 0.84, -0.56]], 0.024, GELB); b.st([-4.2, 1.3, -0.98], [-4.2, 1.3, -0.56], 0.018, GELB); b.zy(0.02, 0.2, -4.2, 1.82, -0.77, DUNKEL, {axis:'y', seg:6}); rund(b, -4.2, 1.92, -0.77, 1); b.box(0.5, 0.05, 0.12, -3.1, 0.32, -0.98, DUNKEL, {m:'matte'}); b.band('warn', 0.48, 0.045, -3.1, 0.32, -1.044, '-z'); b.st([-2.72, 1.12, -0.99], [-2.72, 1.5, -0.99], 0.012, SCHWARZ); b.box(0.03, 0.2, 0.13, -2.73, 1.56, -1.02, SCHWARZ, {m:'plastic'}); b.kl(0.004, 0.17, 0.1, -2.748, 1.56, -1.02, 0xcfdbe4, {m:'chrome'}); loescher(b, -4.55, 0.87, 0.8);
      [0, 0.07].forEach(q => b.tube([[-3.0 + q, 0.5, 0.52], [-3.1 + q, 0.62, 0.36], [-3.4 + q, 0.66, 0.2], [-3.55 + q, 0.6, 0.1]], 0.013, SCHWARZ, {m:'rubber', rad:5, seg:7}));
      return {sitz:[-3.72, 0.98, -0.77], rad:[-3.27, 1.26, -0.77], radR:0.18, radNeig:0.75, lk:2, bodenY:0.56, laenge:LB, bandB:0.75, breite:2.0, hub:[1.2, 3.7]};
    }, Object.assign({nr:'B 03'}, o));
    const K = P.K; let H = 0; const lage = h => { const s = (h - 0.75) / LB; return [s, Math.sqrt(1 - s * s)]; };
    // Hubarm trifft die Unterseite vom Band. q wählt den vorderen oder hinteren Schnittpunkt
    const arm = (k, a, h, s, c, q) => { const X = U * s - a[0], Y = h - U * c - a[1], B = X * c + Y * s, t = B + q * Math.sqrt(Math.max(0, B * B - X * X - Y * Y + a[2] * a[2])), w = Math.atan2(Y - t * s, X - t * c); K[k].position.set(a[0], a[1], 0); K[k].rotation.z = w; return w; };
    P.setTip = h => { H = h = clamp(h, 1.2, 3.7); const q = lage(h), s = q[0], c = q[1]; K[1].position.y = h; K[1].rotation.z = Math.asin(s); const w = arm(5, A1, h, s, c, -1); arm(6, A2, h, s, c, 1); strebe(K, 3, -2.62, 0.4, A1[0] + 1.3 * Math.cos(w), A1[1] + 1.3 * Math.sin(w)); };
    P.punkt = k => { const q = lage(H), t = (1 - k) * LB; return {x:-t * q[1], y:H - t * q[0], neigung:Math.asin(q[0])}; };
    P.run = d => { P.g3.z = d || 0; }; P.band = K[1]; P.setTip(1.9); return P;
  };

  /* ---------- 7. Gabelstapler ---------- */
  G.forklift = function (o) {
    const P = geraet('stapler', [0.4, 1.8, 0, 3.2], 4, paar(0.33, 0.22, 0.49, [[0.7, false, 0.33], [-0.72, -1, 0.26, 0.2]]), b => {
      // Gegengewicht mit Radausschnitt, Rahmen, Haube
      b.plate([[-1.2, 0.36], [-1.1, 0.24]].concat(bogen(-0.72, 0.26, 0.29, 186, -6, 6), [[-0.34, 0.24], [-0.28, 0.3], [-0.28, 0.94], [-0.36, 1.0], [-0.92, 1.0], [-1.1, 0.92], [-1.2, 0.74]]), 1.08, 0, 0, 0, DUNKEL, {plane:'xy', bevel:0.035, m:'clean'});
      b.plate([[-0.3, 0.26], [0.3, 0.26], [0.3, 0.6], [0.16, 0.6], [0.12, 0.9], [0.04, 0.97], [-0.3, 0.97]], 1.04, 0, 0, 0, GELB, {plane:'xy', bevel:0.03}); b.plate([[0.28, 0.2], [0.86, 0.2], [0.86, 0.72], [0.78, 1.08], [0.64, 1.14], [0.6, 1.06], [0.6, 0.6], [0.28, 0.6]], 0.68, 0, 0, 0, GELB, {plane:'xy', bevel:0.025});
      [-1, 1].forEach(s => { const sr = s > 0 ? '+z' : '-z'; b.plate(bogen(0.7, 0.33, 0.43, 180, 62, 5).concat(bogen(0.7, 0.33, 0.385, 62, 180, 5)), 0.26, 0, 0, s * 0.49, SCHWARZ, {plane:'xy', m:'plastic'}); b.kl(0.4, 0.04, 0.16, 0.1, 0.4, s * 0.56, DUNKEL, {m:'matte'}); b.band('warn', 0.38, 0.036, 0.1, 0.4, s * 0.644, sr); b.bild('nr', 0.34, 0.136, -0.1, 0.77, s * 0.523, sr); b.kl(0.44, 0.05, 0.012, -0.72, 0.86, s * 0.538, GELB, {m:'gloss'});
        // Schutzdach
        b.beam([0.66, 1.08, s * 0.47], [0.38, 2.1, s * 0.45], 0.055, 0.07, DUNKEL, {b:0.012, m:'clean'}); b.beam([-0.86, 0.98, s * 0.47], [-0.72, 2.1, s * 0.45], 0.055, 0.07, DUNKEL, {b:0.012, m:'clean'}); b.beam([0.42, 2.11, s * 0.45], [-0.76, 2.11, s * 0.45], 0.06, 0.06, DUNKEL, {b:0.012, m:'clean'}); b.st([0.56, 1.25, s * 0.51], [0.47, 1.65, s * 0.5], 0.013, GELB);
        b.at(0.5, 1.98, s * 0.44, {rz:-0.2}, () => lampe(b, 0, 0, 0, 0.13, 0.1, 1)); lampe(b, -1.2, 0.8, s * 0.4, 0.14, 0.08, -1, RUECK); b.box(0.03, 0.14, 0.1, 0.5, 1.72, s * 0.55, SCHWARZ, {m:'plastic'}); });
      for (let i = 0; i < 7; i++) b.kl(0.045, 0.03, 0.88, 0.36 - i * 0.18, 2.12, 0, DUNKEL, {rz:0.5, m:'clean'}); rund(b, -0.78, 2.14, 0.3, 1);
      sitz(b, -0.28, 1.02, 0, 0x23272b, 0.46); b.kl(0.62, 0.02, 1.0, 0.44, 0.607, 0, 0x33393e, {m:'rubber'}); b.box(0.14, 0.12, 0.6, 0.62, 1.16, 0, 0x202428, {m:'plastic', b:0.03}); b.at(0.55, 1.2, 0, {rz:0.75}, () => b.bild('tafel', 0.28, 0.14, 0, 0.022, 0, '+y', {ry:-PI / 2}));
      b.st([0.56, 0.98, 0], [0.14, 1.3, 0], 0.025, SCHWARZ, {m:'plastic'}); lenkrad(b, 1, 0.17); [0.2, 0.26, 0.32].forEach(z => { b.st([0.5, 1.18, z], [0.42, 1.34, z], 0.009, STAHL, {rad:5}); b.zy(0.018, 0.04, 0.415, 1.35, z, SCHWARZ, {axis:'y', seg:6, m:'plastic'}); }); [-0.12, 0.1].forEach(z => b.kl(0.05, 0.1, 0.07, 0.56, 0.7, z, SCHWARZ, {rz:0.5}));
      b.zy(0.13, 0.5, -0.78, 1.13, 0, 0xc9cfd3, {seg:12, m:'clean'}); [-0.13, 0.13].forEach(z => b.zy(0.137, 0.03, -0.78, 1.13, z, DUNKEL, {seg:12, cap:0})); b.kl(0.36, 0.04, 0.4, -0.78, 1.01, 0, DUNKEL); b.bild('abstand', 0.6, 0.15, -1.203, 0.55, 0, '-x');
      // Mast außen fest
      [-1, 1].forEach(s => { b.kl(0.13, 2.02, 0.05, 0.95, 1.12, s * 0.34, 0x3a4147, {m:'clean'}); b.kl(0.03, 2.02, 0.05, 0.895, 1.12, s * 0.3, 0x3a4147, {m:'clean'}); b.zy(0.036, 1.85, 0.9, 1.06, s * 0.2, GELB, {axis:'y', seg:8, cap:1}); }); b.box(0.07, 0.12, 0.72, 0.88, 2.07, 0, 0x3a4147, {m:'clean'}); b.box(0.07, 0.12, 0.72, 0.88, 1.05, 0, 0x3a4147, {m:'clean'}); b.box(0.1, 0.12, 0.72, 0.92, 0.18, 0, 0x3a4147, {m:'clean'});
      // Mast innen fährt halb so schnell wie die Gabel
      b.auf(2, () => { [-1, 1].forEach(s => { b.kl(0.1, 2.0, 0.045, 0.975, 1.13, s * 0.285, 0x59626a, {m:'clean'}); b.zy(0.022, 1.9, 0.9, 0.98, s * 0.2, 0xe4e8eb, {axis:'y', seg:6, cap:0, m:'chrome'}); b.zy(0.05, 0.03, 0.95, 2.02, s * 0.12, STAHL, {seg:8, m:'steel'}); }); b.box(0.08, 0.1, 0.56, 0.94, 2.08, 0, 0x59626a, {m:'clean'}); b.kl(0.05, 0.1, 0.54, 0.95, 0.2, 0, 0x59626a, {m:'clean'}); });
      b.misch = (x, y) => y > 1.2 ? 0 : 1; b.auf(2, () => [-0.12, 0.12].forEach(z => b.kl(0.02, 1.62, 0.04, 1.0, 1.21, z, 0x22262a, {m:'steel'}))); b.misch = null;
      // Gabelträger mit Lastgitter. y = 0 ist die Oberkante der Gabel
      b.auf(3, () => { [0.08, 0.44].forEach(y => b.box(0.05, 0.1, 0.94, 1.1, y, 0, DUNKEL, {m:'clean', b:0.01})); [-0.24, 0.24].forEach(z => b.kl(0.06, 0.52, 0.06, 1.045, 0.26, z, DUNKEL, {m:'clean'})); b.rohr([[1.1, 0.46, -0.46], [1.1, 1.18, -0.46], [1.1, 1.18, 0.46], [1.1, 0.46, 0.46]], 0.018, DUNKEL); [-0.23, 0, 0.23].forEach(z => b.st([1.1, 0.46, z], [1.1, 1.18, z], 0.012, DUNKEL, {rad:5})); b.st([1.1, 0.84, -0.46], [1.1, 0.84, 0.46], 0.012, DUNKEL, {rad:5});
        [-0.26, 0.26].forEach(z => b.plate([[1.14, 0.54], [1.14, -0.042], [1.24, -0.042], [2.32, -0.018], [2.32, -0.004], [1.2, 0], [1.19, 0.02], [1.19, 0.54]], 0.12, 0, 0, z, 0x4a5157, {plane:'xy', m:'steel'})); });
      return {sitz:[-0.28, 1.02, 0], rad:[0.14, 1.31, 0], radR:0.17, radNeig:0.62, lk:1, bodenY:0.62, gabel:{x:1.2, l:1.12, b:0.64}, hebel:[0.42, 1.36, 0.26], laenge:2.4, breite:1.2, hoehe:2.14};
    }, Object.assign({nr:'S 21'}, o));
    P.setGabel = h => { h = clamp(h, 0, 3.2); P.K[3].position.y = Math.max(h, 0.045); P.K[2].position.y = h / 2; }; P.halter = {gabel:P.K[3]}; P.setGabel(0.15); return P;
  };

  /* ---------- 8. Schlepper für das Flugzeug ---------- */
  // Glasscheibe aus vier Ecken
  function scheibeGlas(b, p) { const q = p.map(v => new THREE.Vector3(v[0], v[1], v[2])), n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize(), f = {p:[], n:[], uv:[0, 0, 1, 0, 1, 1, 0, 1], i:[0, 1, 2, 0, 2, 3]}; q.forEach(v => { f.p.push(v.x, v.y, v.z); f.n.push(n.x, n.y, n.z); }); b.add(f, 0, 0, 0, 0, {m:'glass'}); }
  // Kabine aus Pfosten, Dach und Scheiben. p = [vorne unten, vorne oben, hinten oben, hinten unten], z0 unten und z1 oben halbe Breite, mitte = x vom Türpfosten
  function kabine(b, p, z0, z1, f, mitte, tuer) { // tuer: Seite (1 oder -1) mit eigener Fahrertür
    const v0 = p[0], v1 = p[1], h1 = p[2], h0 = p[3], y0 = v0[1], y1 = v1[1], s2 = [-1, 1], an = (q, r, k) => [mix(q[0], r[0], k), mix(q[1], r[1], k)];
    s2.forEach(s => { b.beam([v0[0], v0[1], s * z0], [v1[0], v1[1], s * z1], 0.07, 0.09, f, {b:0.015}); b.beam([h0[0], h0[1], s * z0], [h1[0], h1[1], s * z1], 0.07, 0.09, f, {b:0.015}); if (mitte != null) b.beam([mitte, y0, s * z0], [mitte, y1, s * z1], 0.06, 0.09, f, {b:0.012}); b.beam([v0[0], y0 + 0.02, s * z0], [h0[0], y0 + 0.02, s * z0], 0.07, 0.07, f, {b:0.012});
      const vu = s === tuer ? mitte : v0[0] - 0.03, vo = s === tuer ? mitte : v1[0] - 0.03; scheibeGlas(b, [[vu, v0[1], s * z0], [vo, v1[1], s * z1], [h1[0], h1[1], s * z1], [h0[0], h0[1], s * z0]]); if (mitte != null && s !== tuer) b.kl(0.14, 0.03, 0.025, mitte + 0.14, y0 - 0.06, s * (z0 + 0.045), SCHWARZ, {m:'plastic'}); });
    [[v0, v1], [h0, h1]].forEach(q => { scheibeGlas(b, [[q[0][0], q[0][1], -z0], [q[1][0], q[1][1], -z1], [q[1][0], q[1][1], z1], [q[0][0], q[0][1], z0]]); b.box(0.08, 0.07, 2 * z0, q[0][0], q[0][1] + 0.015, 0, f, {b:0.015}); });
    b.box(v1[0] - h1[0] + 0.3, 0.1, 2 * z1 + 0.2, (v1[0] + h1[0]) / 2 + 0.02, y1 + 0.05, 0, f, {b:0.04}); b.kl(v1[0] - h1[0] - 0.04, 0.02, 2 * z1 - 0.04, (v1[0] + h1[0]) / 2, y1 - 0.01, 0, 0xc9ced2, {m:'fabric'});
    [-0.42, 0.42].forEach(z => { const c = an(v0, v1, 0.06), d = an(v0, v1, 0.6), e = v0[0] > h0[0] ? 0.02 : -0.02; b.st([c[0] + e, c[1], z * z0], [d[0] + e, d[1], z * z0 + 0.22], 0.008, SCHWARZ, {rad:4}); });
  }
  G.pushback = function (o) {
    const P = geraet('flugzeugschlepper', [2, 1.2, 0, 5.4], 3, paar(0.5, 0.42, 1.13, [[1.55, true], [-1.6, false]]), b => {
      const prof = [[-2.6, 0.52], [-2.48, 0.36], [-2.24, 0.32]].concat(bogen(-1.6, 0.5, 0.555, 190, -10, 8), [[-0.9, 0.3], [0.85, 0.3]], bogen(1.55, 0.5, 0.555, 190, -10, 8), [[2.24, 0.32], [2.46, 0.36], [2.6, 0.52], [2.6, 0.92], [2.5, 1.05], [2.1, 1.14], [0.4, 1.2], [-2.45, 1.2], [-2.6, 1.08]]);
      [-1, 1].forEach(s => { const sr = s > 0 ? '+z' : '-z', a = s * 1.386; b.plate(prof, 0.58, 0, 0, s * 1.09, WEISS, {plane:'xy', bevel:0.03});
        b.kl(1.0, 0.13, 0.012, -0.02, 0.92, a, GELB, {m:'gloss'}); b.kl(1.0, 0.035, 0.012, -0.02, 0.83, a, ROT, {m:'gloss'}); b.kl(0.5, 0.13, 0.012, 2.31, 0.86, a, GELB, {m:'gloss'}); b.kl(0.5, 0.13, 0.012, -2.33, 0.9, a, GELB, {m:'gloss'}); b.bild('nr', 0.46, 0.184, -0.2, 0.6, a, sr); b.bild('lamellen', 0.62, 0.3, 0.42, 0.58, a, sr); b.band('warn', 1.5, 0.05, 0, 0.335, a, sr);
        // Tritte, Handläufe, Lampen
        b.box(0.5, 0.05, 0.12, -0.62, 0.42, s * 1.38, DUNKEL, {m:'matte'}); b.rohr([[-0.95, 1.2, s * 1.3], [-0.95, 1.55, s * 1.3], [-0.45, 1.55, s * 1.3], [-0.45, 1.2, s * 1.3]], 0.02, GELB); b.rohr([[0.6, 1.18, s * 1.3], [0.6, 1.36, s * 1.3], [2.2, 1.3, s * 1.3], [2.2, 1.12, s * 1.3]], 0.018, GELB); b.band('riffel', 2.0, 0.42, 1.3, 1.185, s * 1.07, '+y', {c:0xaab2b8, m:'steel', rz:-0.032});
        lampe(b, 2.605, 0.72, s * 1.08, 0.24, 0.14, 1); b.kl(0.012, 0.05, 0.24, 2.606, 0.6, s * 1.08, BERNSTEIN, {m:'lamp', li:1, glow:0.5}); lampe(b, -2.605, 0.78, s * 1.08, 0.24, 0.12, -1, RUECK); b.kl(0.012, 0.05, 0.24, -2.606, 0.68, s * 1.08, BERNSTEIN, {m:'lamp', li:1, glow:0.5}); spiegel(b, -0.2, 1.85, s * 0.94, s);
        b.at(-0.22, 2.55, s * 0.5, {}, () => lampe(b, 0, 0, 0, 0.18, 0.12, 1)); b.at(-1.9, 2.55, s * 0.5, {}, () => lampe(b, 0, 0, 0, 0.18, 0.12, -1)); });
      // Mittelteile, dazwischen die offene Wanne der Kabine
      b.plate([[-0.12, 0.34], [2.5, 0.36], [2.6, 0.52], [2.6, 0.92], [2.5, 1.05], [2.1, 1.14], [0.4, 1.2], [-0.12, 1.2]], 1.66, 0, 0, 0, WEISS, {plane:'xy', bevel:0.02}); b.plate([[-2.6, 0.52], [-2.48, 0.36], [-2.02, 0.34], [-2.02, 1.2], [-2.45, 1.2], [-2.6, 1.08]], 1.66, 0, 0, 0, WEISS, {plane:'xy', bevel:0.02}); b.kl(1.95, 0.05, 1.7, -1.07, 0.51, 0, DUNKEL, {m:'matte'}); b.kl(1.9, 0.004, 1.6, -1.07, 0.538, 0, 0x4a5259, {m:'rubber'}); [-1, 1].forEach(s => b.kl(1.92, 0.64, 0.02, -1.07, 0.87, s * 0.81, 0x353b41, {m:'matte'}));
      [[0.95, 0.7], [1.75, 0.7]].forEach(q => b.bild('lamellen', q[1], 0.7, q[0], 1.196 - (q[0] - 0.4) * 0.036, 0, '+y', {rz:-0.035})); b.st([1.35, 1.17, -0.8], [1.35, 1.17, 0.8], 0.006, DUNKEL, {rad:4});
      [2.62, -2.62].forEach(x => { b.box(0.1, 0.24, 2.7, x, 0.42, 0, DUNKEL, {m:'matte', b:0.035}); b.band('warn', 2.0, 0.13, x + Math.sign(x) * 0.054, 0.42, 0, x > 0 ? '+x' : '-x'); }); b.bild('nr', 0.5, 0.2, 2.606, 0.72, 0, '+x'); b.bild('abstand', 0.8, 0.2, -2.606, 0.8, 0, '-x');
      // Zugmaul vorne und hinten
      [2.68, -2.68].forEach(x => { [0.4, 0.56].forEach(y => b.box(0.24, 0.045, 0.3, x, y, 0, GRAU, {m:'steel', b:0.01})); b.zy(0.03, 0.34, x + Math.sign(x) * 0.05, 0.5, 0, 0xd5dade, {axis:'y', seg:8, m:'metal'}); });
      // Kabine mit zwei Sitzen, Fahrer links
      kabine(b, [[-0.1, 1.22], [-0.34, 2.43], [-1.92, 2.43], [-2.0, 1.22]], 0.86, 0.8, WEISS, -1.32); [-0.38, 0.38].forEach(z => { sitz(b, -1.2, 0.95, z, 0x23272b, 0.5); b.box(0.5, 0.26, 0.5, -1.2, 0.68, z, DUNKEL, {m:'matte'}); }); b.box(0.24, 0.3, 1.6, -0.24, 1.1, 0, 0x202428, {m:'plastic', b:0.05}); b.at(-0.37, 1.18, -0.38, {rz:1.05}, () => b.bild('tafel', 0.36, 0.22, 0, 0.012, 0, '+y', {ry:-PI / 2})); b.st([-0.36, 0.98, -0.38], [-0.77, 1.22, -0.38], 0.028, SCHWARZ, {m:'plastic'}); lenkrad(b, 1, 0.2); [-0.28, -0.46].forEach(z => b.kl(0.05, 0.12, 0.07, -0.42, 0.62, z, SCHWARZ, {rz:0.6})); b.box(0.36, 0.3, 0.16, -1.05, 0.98, 0, 0x202428, {m:'plastic'}); b.st([-0.98, 1.1, 0], [-0.94, 1.3, 0], 0.012, SCHWARZ);
      rund(b, -1.12, 2.53, 0.55, 1.2); rund(b, -1.12, 2.53, -0.55, 1.2); loescher(b, -2.2, 1.2, 0.9); b.zy(0.05, 0.5, -2.2, 1.44, -1.05, 0x55524e, {axis:'y', seg:8, cap:1, m:'steel'});
      // Schleppstange, fährt auf eigenem Knochen aus dem Rumpf
      b.auf(2, () => { b.zy(0.065, 3.7, 4.72, 0.48, 0, GELB, {axis:'x', seg:10}); [3.4, 4.4, 5.4].forEach(x => b.zy(0.068, 0.26, x, 0.48, 0, ROT, {axis:'x', seg:10, cap:0})); b.box(0.24, 0.09, 0.16, 2.84, 0.48, 0, DUNKEL, {m:'steel'}); b.box(0.2, 0.16, 0.5, 6.62, 0.47, 0, DUNKEL, {m:'steel', b:0.02}); [-1, 1].forEach(s => { b.box(0.34, 0.07, 0.07, 6.78, 0.47, s * 0.21, GRAU, {m:'steel'}); b.beam([4.95, 0.42, s * 0.05], [4.95, 0.17, s * 0.22], 0.04, 0.05, DUNKEL, {b:0}); b.zy(0.15, 0.07, 4.95, 0.15, s * 0.25, SCHWARZ, {seg:12, m:'rubber'}); b.zy(0.07, 0.075, 4.95, 0.15, s * 0.25, HELL, {seg:8, m:'metal'}); b.zy(0.025, 0.16, 6.52, 0.56, s * 0.12, 0xe4e8eb, {axis:'y', seg:6, m:'metal'}); }); });
      return {sitz:[-1.2, 0.95, -0.38], rad:[-0.77, 1.23, -0.38], radR:0.2, radNeig:0.6, lk:1, bodenY:0.54, stange:{x0:2.73, x1:6.8, y:0.47}, laenge:5.2, breite:2.8, hoehe:2.53, beifahrer:[-1.2, 0.95, 0.38]};
    }, Object.assign({nr:'P 02'}, o));
    P.setStange = k => { k = clamp(k, 0, 1); P.K[2].position.x = -4.35 * (1 - k); P.K[2].scale.setScalar(k > 0 ? 1 : 1e-4); }; P.setStange(0); return P;
  };

  /* ---------- 9. Bodenstrom Wagen mit Kabel ---------- */
  // Seile und Schläuche: n Rohre in einem Netz, deren Mittellinie bei jedem Setzen neu berechnet wird
  // kopf [Radius, Farbe, Länge] setzt eine Kupplung auf das Ende
  const KOPF = [[-1, 0, -1], [-1, 1, -1], [-1, 1, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]]; // Lage, Radius und Richtung der Ringe
  function seile(n, seg, rad, r, c, m, kopf) {
    const W = rad + 1, M = seg + 1 + (kopf ? KOPF.length : 0), N = n * M * W, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), uv = new Float32Array(N * 2), aM = new Float32Array(N * 4), ix = [], f0 = new THREE.Color(c), f1 = new THREE.Color(kopf ? kopf[1] : c);
    for (let q = 0; q < n; q++) for (let k = 0; k < M; k++) for (let j = 0; j <= rad; j++) { const i = (q * M + k) * W + j, f = k > seg ? f1 : f0; col.set([f.r, f.g, f.b], i * 3); uv.set([j / rad * 0.3, k * 0.2], i * 2); aM.set(kit.CLS[k > seg ? 'metal' : m || 'rubber'], i * 4); if (k !== seg && k < M - 1 && j < rad) ix.push(i, i + 1, i + W, i + W, i + 1, i + W + 1); }
    [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2], ['aM', aM, 4]].forEach(a => g.setAttribute(a[0], new THREE.BufferAttribute(a[1], a[2]))); g.setIndex(ix);
    const netz = new THREE.Mesh(g, kit.solidMat()); netz.castShadow = netz.receiveShadow = true; netz.frustumCulled = false; netz.visible = false; const p = [0, 0, 0], a = [0, 0, 0], e = [0, 0, 0];
    // Ein Ring um p quer zur Richtung von a nach e, um ab verschoben. art 0 rund nach außen, -1 und 1 flach nach hinten und vorn
    function ring(nr, ab, R, art) {
      let tx = e[0] - a[0], ty = e[1] - a[1], tz = e[2] - a[2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      let bx = -tz, bz = tx; l = Math.hypot(bx, bz); if (l < 1e-3) { bx = 0; bz = 1; } else { bx /= l; bz /= l; } const nx = -bz * ty, ny = bz * tx - bx * tz, nz = bx * ty; // b steht waagerecht, n senkrecht dazu
      for (let j = 0; j <= rad; j++) { const w = j / rad * 2 * PI, u = Math.cos(w), v = Math.sin(w), i = (nr * W + j) * 3, x = nx * u + bx * v, y = ny * u, z = nz * u + bz * v; pos[i] = p[0] + tx * ab + x * R; pos[i + 1] = p[1] + ty * ab + y * R; pos[i + 2] = p[2] + tz * ab + z * R; nor[i] = art ? tx * art : x; nor[i + 1] = art ? ty * art : y; nor[i + 2] = art ? tz * art : z; }
    }
    // bahn(q, k, p) schreibt den Punkt der Mittellinie von Seil q bei k 0..1 nach p
    netz.setze = bahn => { for (let q = 0; q < n; q++) { for (let k = 0; k <= seg; k++) { bahn(q, Math.max(0, k - 0.5) / seg, a); bahn(q, Math.min(seg, k + 0.5) / seg, e); bahn(q, k / seg, p); ring(q * M + k, 0, r, 0); }
        if (kopf) KOPF.forEach((z, k) => ring(q * M + seg + 1 + k, z[0] * kopf[2], z[1] * kopf[0], z[2])); }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; };
    return netz;
  }
  // Durchhang zwischen A und B: Parabel mit Tiefe t, die weich auf dem Boden aufliegt
  function hang(A0, B0, k, t, boden, p) { const y = mix(A0[1], B0[1], k) - 4 * t * k * (1 - k), d = y - boden; p[0] = mix(A0[0], B0[0], k); p[1] = boden + (d + Math.sqrt(d * d + 0.012)) / 2; p[2] = mix(A0[2], B0[2], k); }
  G.gpu = function (o) {
    const AB = [1.42, 0.62, 0], P = geraet('bodenstrom', [0, 0.9, 0, 2], 1, paar(0.29, 0.2, 0.62, [[0.82, true], [-0.82, false]]), b => {
      b.box(2.56, 0.14, 1.2, 0, 0.42, 0, DUNKEL, {m:'clean', b:0.02}); [0.82, -0.82].forEach(x => b.kl(0.09, 0.09, 1.1, x, 0.29, 0, GRAU, {m:'steel'}));
      // Haube
      const xm = -0.42, l = 1.72; b.plate([[-0.7, 0.5], [0.7, 0.5], [0.7, 1.46], [0.58, 1.6], [-0.58, 1.6], [-0.7, 1.46]], l, xm, 0, 0, WEISS, {plane:'zy', bevel:0.03}); b.kl(0.012, 0.9, 1.3, xm - l / 2 - 0.004, 1.0, 0, 0xdfe3e6);
      [-1, 1].forEach(s => { const sr = s > 0 ? '+z' : '-z', a = s * 0.704; b.kl(l - 0.08, 0.11, 0.01, xm, 1.37, a, GELB, {m:'gloss'}); b.kl(l - 0.08, 0.03, 0.01, xm, 1.29, a, ROT, {m:'gloss'}); b.bild('lamellen', 0.62, 0.42, xm - 0.46, 0.92, a, sr); b.bild('nr', 0.32, 0.128, xm - 0.46, 1.21, a, sr); b.kl(0.008, 0.72, 0.012, xm - 0.08, 0.9, a, DUNKEL); b.kl(0.05, 0.14, 0.03, xm + 0.0, 0.92, a, SCHWARZ, {m:'plastic'});
        [0.82, -0.82].forEach(x => b.plate(bogen(x, 0.29, 0.36, 168, 12, 5).concat(bogen(x, 0.29, 0.33, 12, 168, 5)), 0.22, 0, 0, s * 0.64, SCHWARZ, {plane:'xy', m:'plastic'})); lampe(b, 1.29, 0.42, s * 0.5, 0.1, 0.07, 1, BERNSTEIN); lampe(b, -1.29, 0.42, s * 0.5, 0.16, 0.08, -1, RUECK); b.rohr([[xm - 0.8, 1.6, s * 0.45], [xm - 0.8, 1.68, s * 0.45], [xm + 0.8, 1.68, s * 0.45], [xm + 0.8, 1.6, s * 0.45]], 0.014, STAHL, {m:'metal'}); });
      // Anzeige und Schalter auf der Seite zum Heck, dort steht der Techniker. Schild auf der anderen Seite
      b.box(0.66, 0.48, 0.03, xm + 0.44, 0.94, -0.71, DUNKEL, {m:'plastic', b:0.01}); b.bild('anzeige', 0.6, 0.4, xm + 0.44, 0.94, -0.728, '-z', {m:'lamp', glow:0.4}); b.kl(0.7, 0.02, 0.12, xm + 0.44, 1.2, -0.75, SCHWARZ, {m:'plastic'}); b.bild('achtung', 0.3, 0.3, xm + 0.44, 0.96, 0.705, '+z'); b.bild('nothalt', 0.24, 0.12, xm + 0.44, 0.66, -0.705, '-z');
      b.bild('lamellen', 1.0, 0.6, xm - l / 2 - 0.012, 1.0, 0, '-x'); b.zy(0.05, 0.26, xm - 0.5, 1.72, 0.1, 0x55524e, {axis:'y', seg:8, m:'steel', cap:1}); rund(b, xm + 0.6, 1.6, 0, 0.9); b.band('rotweiss', 1.1, 0.08, -1.284, 0.42, 0, '-x');
      // Kabeltrommel vorne im offenen Rahmen
      [-1, 1].forEach(s => { b.zy(0.34, 0.03, 0.86, 0.9, s * 0.42, GELB, {seg:16}); b.beam([0.6, 0.5, s * 0.5], [0.86, 0.9, s * 0.5], 0.03, 0.05, DUNKEL, {b:0}); b.beam([1.12, 0.5, s * 0.5], [0.86, 0.9, s * 0.5], 0.03, 0.05, DUNKEL, {b:0}); }); b.zy(0.06, 1.06, 0.86, 0.9, 0, STAHL, {seg:8, m:'steel'}); b.zy(0.215, 0.81, 0.86, 0.9, 0, SCHWARZ, {seg:12, cap:0, m:'rubber'}); [-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].forEach((z, i) => b.lathe([[0.2, -0.06], [0.265, -0.035], [0.265, 0.035], [0.2, 0.06]], 0.86, 0.9, z, i % 2 ? 0x1c1f22 : 0x202428, {axis:'z', seg:14, m:'rubber', smooth:0.2}));
      b.tube([[0.86, 0.64, 0], [1.02, 0.6, 0], [1.24, 0.6, 0], [1.44, 0.62, 0]], 0.032, 0x16181a, {m:'rubber', seg:8}); b.kl(0.1, 0.16, 0.16, 1.3, 0.6, 0, DUNKEL, {m:'steel'}); b.rohr([[1.27, 0.46, -0.28], [1.34, 1.0, -0.2], [1.38, 1.24, -0.2], [1.38, 1.24, 0.2], [1.34, 1.0, 0.2], [1.27, 0.46, 0.28]], 0.022, GELB); return {kabelAb:AB, laenge:2.6, breite:1.5, hoehe:1.62};
    }, Object.assign({nr:'G 05'}, o));
    const seil = seile(1, 30, 8, 0.032, 0x16181a, null, [0.052, 0x3a4046, 0.17]), A0 = [AB[0], AB[1], AB[2]]; P.root.add(seil); P.kabelNetz = seil;
    P.kabel = q => { const d = q ? Math.hypot(q[0] - A0[0], q[2] - A0[2]) : 0; seil.visible = !!q && d + Math.abs(q[1] - A0[1]) > 0.1; if (seil.visible) seil.setze((i, k, p) => hang(A0, q, k, Math.min(0.35, d * 0.5) + d * 0.16, 0.034, p)); }; return P;
  };

  /* ---------- 10. Tankfahrzeug mit Hubbühne ---------- */
  G.fuel = function (o) {
    const xb = -2.62, L = 1.5, x0 = -3.36, P = geraet('tankwagen', [0, 1.8, 0, 5], 8, paar(0.48, 0.34, 1.0, [[2.35, true], [-1.75, false, 0.48, 0.42]]), b => {
      b.kl(6.8, 0.22, 0.9, -0.1, 0.62, 0, DUNKEL, {m:'clean'}); [2.35, -1.75].forEach(x => b.kl(0.16, 0.16, 1.7, x, 0.48, 0, GRAU, {m:'steel'}));
      // Fahrerhaus
      b.plate([[1.62, 0.5]].concat(bogen(2.35, 0.48, 0.57, 188, -8, 8), [[3.46, 0.4], [3.58, 0.52], [3.6, 1.1], [3.54, 1.42], [1.62, 1.42]]), 2.32, 0, 0, 0, WEISS, {plane:'xy', bevel:0.04}); kabine(b, [[3.5, 1.42], [3.3, 2.46], [1.72, 2.46], [1.66, 1.42]], 1.09, 1.02, WEISS, 2.5, -1);
      // Fahrertür links, dreht vorne. Dahinter der dunkle Einstieg
      b.kl(0.44, 0.76, 0.01, 3.19, 1.0, -1.162, 0x15181b, {m:'matte'}); b.auf(7, () => { const u = -0.93, z0 = 0.06, z1 = 0.13; b.plate([[-0.02, 0.6], [-0.02, 1.42], [u, 1.42], [u, 1.12], [-0.74, 1.09], [-0.62, 0.97], [-0.53, 0.8], [-0.49, 0.6]], 0.035, 0, 0, -0.012, WEISS, {plane:'xy', bevel:0.008}); b.kl(0.91, 0.12, 0.012, -0.475, 1.28, -0.034, ROT, {m:'gloss'}); b.kl(0.15, 0.03, 0.025, u + 0.13, 1.36, -0.045, SCHWARZ, {m:'plastic'});
        [[[-0.02, 1.4, z0 - 0.02], [-0.21, 2.4, z1 - 0.02]], [[-0.21, 2.4, z1 - 0.02], [u, 2.4, z1 - 0.02]], [[u, 2.4, z1 - 0.02], [u, 1.4, z0 - 0.02]]].forEach(q => b.beam(q[0], q[1], 0.04, 0.05, WEISS, {b:0.01})); spiegel(b, -0.06, 1.95, 0.06, -1); });
      b.kl(1.7, 0.012, 2.08, 2.56, 1.428, 0, 0x33393e, {m:'rubber'}); sitz(b, 2.42, 1.42, -0.52, 0x23272b, 0.5); sitz(b, 2.42, 1.42, 0.52, 0x23272b, 0.5); b.box(0.26, 0.24, 2.0, 3.26, 1.5, 0, 0x202428, {m:'plastic', b:0.05}); b.at(3.12, 1.58, -0.52, {rz:1.0}, () => b.bild('tafel', 0.36, 0.2, 0, 0.012, 0, '+y', {ry:-PI / 2})); b.st([3.12, 1.44, -0.52], [2.86, 1.68, -0.52], 0.028, SCHWARZ, {m:'plastic'}); lenkrad(b, 1, 0.22);
      [-1, 1].forEach(s => { const sr = s > 0 ? '+z' : '-z', a = s * 1.166; b.kl(1.9, 0.12, 0.012, 2.62, 1.28, a, ROT, {m:'gloss'}); b.kl(0.012, 0.62, 0.01, 2.5, 1.1, a, DUNKEL); b.bild('nr', 0.42, 0.168, 1.95, 1.12, a, sr); b.box(0.5, 0.05, 0.14, 3.18, 0.44, s * 1.13, DUNKEL, {m:'matte'}); b.st([1.66, 1.5, s * 1.17], [1.66, 2.1, s * 1.13], 0.014, STAHL, {m:'metal'}); if (s > 0) spiegel(b, 3.4, 1.95, s * 1.08, s);
        lampe(b, 3.6, 0.78, s * 0.9, 0.3, 0.16, 1); b.kl(0.012, 0.06, 0.3, 3.602, 0.65, s * 0.9, BERNSTEIN, {m:'lamp', li:1, glow:0.5}); lampe(b, -3.56, 0.62, s * 0.95, 0.24, 0.1, -1, RUECK);
        // Unterbau: Pumpenschrank mit Rolltor, Kotflügel hinten
        b.box(2.5, 0.62, 0.3, 0.32, 0.78, s * 1.02, HELL, {m:'clean', b:0.03}); [-0.46, 0.4, 1.14].forEach((x, i) => b.bild('lamellen', i === 2 ? 0.52 : 0.78, 0.48, x, 0.78, s * 1.174, sr, {c:0})); b.kl(2.3, 0.05, 0.03, 0.32, 1.06, s * 1.18, GELB); b.plate(bogen(-1.75, 0.48, 0.62, 176, 4, 7).concat(bogen(-1.75, 0.48, 0.57, 4, 176, 7)), 0.42, 0, 0, s * 0.98, SCHWARZ, {plane:'xy', m:'plastic'}); b.band('rotweiss', 1.4, 0.09, -2.85, 0.68, s * 1.066, sr);
        b.bild('jet', 1.0, 0.364, 0.55, 1.86, s * 1.146, sr); b.bild('raute', 0.5, 0.5, -0.62, 1.86, s * 1.146, sr); b.bild('un', 0.42, 0.24, -1.25, 1.86, s * 1.146, sr); });
      b.box(0.12, 0.3, 2.3, 3.58, 0.5, 0, DUNKEL, {m:'matte', b:0.04}); b.band('warn', 1.3, 0.11, 3.645, 0.45, 0, '+x'); b.bild('lamellen', 1.2, 0.26, 3.592, 0.92, 0, '+x'); b.bild('nr', 0.42, 0.168, 3.575, 1.24, 0, '+x', {rx:-0.17});
      // Tank, rot, mit abgerundeten Kanten, Steg und Geländer oben
      const q = 1.14, t0 = 1.08, t1 = 2.62; b.plate([[-q + 0.22, t0], [q - 0.22, t0], [q - 0.06, t0 + 0.08], [q, t0 + 0.26], [q, t1 - 0.42], [q - 0.08, t1 - 0.2], [q - 0.26, t1 - 0.06], [q - 0.5, t1], [-q + 0.5, t1], [-q + 0.26, t1 - 0.06], [-q + 0.08, t1 - 0.2], [-q, t1 - 0.42], [-q, t0 + 0.26], [-q + 0.06, t0 + 0.08]], 3.0, 0, 0, 0, ROT, {plane:'zy', bevel:0.05, m:'gloss'}); [-0.9, 0, 0.9].forEach(x => b.plate([[-q + 0.25, t1 - 0.05], [-q - 0.008, t1 - 0.41], [-q - 0.008, t0 + 0.26], [-q + 0.01, t0 + 0.26], [-q + 0.01, t1 - 0.4], [-q + 0.27, t1 - 0.07]], 0.05, x, 0, 0, 0xa80c22, {plane:'zy'}));
      b.band('riffel', 2.8, 0.5, 0, t1 + 0.006, 0, '+y', {c:0xb4bcc2, m:'steel'}); [-0.6, 0.7].forEach(x => b.zy(0.2, 0.07, x, t1 + 0.03, 0, STAHL, {axis:'y', seg:12, m:'steel', cap:1})); [-1, 1].forEach(s => b.rohr([[-1.4, t1 - 0.02, s * 0.5], [-1.4, t1 + 0.28, s * 0.5], [1.4, t1 + 0.28, s * 0.5], [1.4, t1 - 0.02, s * 0.5]], 0.018, STAHL, {m:'metal'})); rund(b, 2.5, 2.56, 0.6, 1.2); rund(b, 2.5, 2.56, -0.6, 1.2);
      // Heck: Pritsche unter der Hubbühne, Aufstieg
      b.box(1.92, 0.16, 2.12, -2.6, 0.68, 0, DUNKEL, {m:'clean', b:0.02}); b.band('rotweiss', 1.3, 0.12, -3.564, 0.68, 0, '-x'); b.box(0.1, 0.2, 2.2, -3.56, 0.42, 0, DUNKEL, {m:'matte'}); loescher(b, -1.72, 0.78, 1.0); [-1, 1].forEach(s => b.kl(1.7, 0.025, 0.2, -2.6, 0.772, s * 0.7, GRAU, {m:'steel'})); 
      // Zwei Tritte vor der Öffnung der Bühne, Handläufe links und rechts
      [[-3.935, 0.34], [-3.685, 0.67]].forEach(([x, y]) => { b.box(0.25, 0.04, 0.62, x, y - 0.02, 0.1, HELL, {m:'steel', b:0.006}); b.kl(0.03, 0.045, 0.62, x - 0.112, y - 0.02, 0.1, GELB); });
      [-0.24, 0.44].forEach(z => { b.st([-4.05, 0.26, z], [-3.52, 0.96, z], 0.028, DUNKEL, {m:'clean'}); b.kl(0.2, 0.06, 0.05, -3.62, 0.64, z, DUNKEL, {m:'clean'}); b.rohr([[-4.02, 0.3, z], [-4.02, 1.22, z], [-3.66, 1.86, z], [-3.66, 0.78, z]], 0.018, GELB); });
      scherenArme(b, 3, 2, L, 0.76, 0.05);
      // Bühne
      b.auf(2, () => { b.box(1.86, 0.1, 2.1, xb, -0.055, 0, GELB, {b:0.015}); b.band('riffel', 1.78, 0.8, xb, 0.003, 0.5, '+y', {c:0xb4bcc2, m:'steel'}); b.band('riffel', 1.78, 0.8, xb, 0.003, -0.5, '+y', {c:0xb4bcc2, m:'steel'}); [-1, 1].forEach(s => b.band('warn', 1.8, 0.08, xb, -0.055, s * 1.054, s > 0 ? '+z' : '-z')); b.band('warn', 2.0, 0.08, xb - 0.934, -0.055, 0, '-x');
        const u = xb - 0.88, v = xb + 0.88; gelaender(b, [[u, 0.4], [u, 1.0], [xb, 1.0], [v, 1.0], [v, 0], [v, -1.0], [xb, -1.0], [u, -1.0], [u, -0.2]], 0, 1.1, GELB, {leiste:1}); b.rohr([[u, 1.0, -0.2], [u, 0.88, 0.1], [u, 1.0, 0.4]], 0.01, ROT, {rad:4});
        // Zählerkasten und Schlauchanschlüsse
        b.box(0.42, 0.62, 0.7, v - 0.28, 0.33, 0, WEISS, {b:0.03}); b.bild('zaehler', 0.44, 0.176, v - 0.494, 0.46, 0, '-x', {m:'lamp', glow:0.35}); b.bild('jet', 0.36, 0.13, v - 0.494, 0.24, 0, '-x'); [-0.62, 0.62].forEach(z => { const s = z < 0 ? -1 : 1, xh = xb + 0.28, zh = s * 0.93; b.kl(0.2, 0.02, 0.16, xh, 0.012, s * 0.91, GRAU, {m:'steel'}); b.zy(0.034, 0.88, xh, 0.45, zh, STAHL, {axis:'y', seg:8, m:'metal'}); b.zy(0.045, 0.5, xh, 0.9, zh, STAHL, {axis:'x', seg:10, m:'metal'}); [-0.16, 0.16].forEach(q => { b.zy(0.05, 0.05, xh + q, 0.935, zh, ROT, {axis:'y', seg:10, m:'gloss'}); b.ball(0.06, xh + q, 0.98, zh, STAHL, {m:'metal', seg:10, rows:6}); }); b.tube([[v - 0.32, 0.5, s * 0.69], [v - 0.34, 0.72, s * 0.77], [xh + 0.3, 0.88, s * 0.9], [xh + 0.22, 0.9, zh]], 0.03, 0x17191b, {m:'rubber', rad:7}); b.zy(0.24, 0.12, v - 0.32, 0.3, z * 1.1, 0x1c1f22, {seg:14, m:'rubber'}); b.zy(0.12, 0.13, v - 0.32, 0.3, z * 1.1, ROT, {seg:10}); }); b.at(v, 0.96, 0.7, {rz:0.4}, () => lampe(b, 0, 0, 0, 0.16, 0.1, -1)); });
      return {sitz:[2.42, 1.42, -0.52], rad:[2.86, 1.69, -0.52], radR:0.22, radNeig:0.55, lk:1, bodenY:1.0, stand:[xb - 0.25, 0.1], buehne:{x0:xb - 0.93, x1:xb + 0.93, z0:-1.05, z1:1.05}, schlauchAb:[xb + 0.28, 0.98, 0.93], laenge:7.2, breite:2.4, hoehe:2.6, hub:[1.0, 3.4]};
    }, Object.assign({nr:'F 08'}, o));
    const K = P.K, S = seile(2, 26, 8, 0.036, 0x17191b, null, [0.062, 0xb9c1c7, 0.15]), S0 = [0, 0, 0], S1 = [0, 0, 0]; let H = 1, Z = null, k0 = 0; P.root.add(S); P.schlauchNetz = S;
    // Zwei Schläuche von der Bühne zum Flügel. k ist der Anteil, der schon ausgezogen ist
    const setz = () => { S.visible = !!Z && k0 > 0.001; if (!S.visible) return; const s = Z[2] < 0 ? -1 : 1; S.setze((i, k, p) => { S0[0] = xb + 0.28 + (i ? 0.16 : -0.16); S0[1] = H + 0.98; S0[2] = s * 0.93; S1[0] = Z[0] + (i ? 0.17 : -0.17); S1[1] = Z[1]; S1[2] = Z[2]; const d = Math.hypot(S1[0] - S0[0], S1[1] - S0[1], S1[2] - S0[2]), t = 0.3 + 0.1 * d, e = k * k0; hang(S0, S1, e, t, 0.04, p); }); };
    P.setBuehne = h => { H = h = clamp(h, 1.0, 3.4); K[2].position.y = h; schere(K, 3, 2, L, x0, 0.83, h - 0.17); setz(); };
    P.schlauch = (z, k) => { Z = z || null; k0 = k == null ? 1 : clamp(k, 0, 1); setz(); }; P.halter = {buehne:K[2]}; P.setBuehne(1.0);
    { const b = Bau(); scheibeGlas(b, [[-0.02, 1.42, 0.05], [-0.21, 2.4, 0.11], [-0.93, 2.4, 0.11], [-0.93, 1.42, 0.05]]); const m = new THREE.Mesh(b.geometry('glass'), kit.glassMat()); m.renderOrder = 3; K[7].add(m); K[7].position.set(3.46, 0, -1.17); P.setTuer = k => { K[7].rotation.y = -1.4 * k; }; P.setTuer(0); } return P;
  };

  /* ---------- 11. Fluggasttreppe ---------- */
  // Knochen 0 steht, Knochen 1 ist die Plattform. Alles dazwischen hängt mit einem Anteil an beiden, darum gibt es nie Lücken
  G.stairs = function (o) {
    const N = 24, XU = -7.55, XP = -1.3, g = (XP - XU) / (N - 1), Z = 0.72, teil = x => clamp((x - XU) / (XP - XU), 0, 1) * (N - 1) / N + 1 / N, P = geraet('treppe', [-3.6, 2.8, 0, 5.8], 4, paar(0.34, 0.24, 0.86, [[-1.75, true], [-6.0, false]]), b => {
      // Stufen und Setzstufen
      for (let i = 1; i < N; i++) { const f = i / N, x = XU + (i - 1) * g; b.misch = () => f; b.kl(g + 0.03, 0.035, 1.36, x + g / 2 - 0.015, -0.0175, 0, HELL, {m:'steel'}); b.kl(0.03, 0.012, 1.36, x, 0.004, 0, GELB); b.misch = (u, v) => v > -0.02 ? f : (i - 1) / N; b.kl(0.012, 0.03, 1.36, x + 0.02, -0.02, 0, 0x8d979e, {m:'steel'}); }
      b.misch = (u, v) => v > -0.02 ? 1 : (N - 1) / N; b.kl(0.012, 0.03, 1.36, XP + 0.02, -0.02, 0, 0x8d979e, {m:'steel'});
      // Wangen, Seitenfläche und Handlauf folgen der Steigung
      const wange = (y0, y1, z, d, c, m) => { const n = 6, p = []; for (let k = 0; k <= n; k++) p.push([mix(XU - 0.1, XP + 0.02, k / n), k ? y0 : Math.max(y0, -0.1)]); for (let k = n; k >= 0; k--) p.push([mix(XU - 0.1, XP + 0.02, k / n), y1]); b.plate(p, d, 0, 0, z, c, {plane:'xy', m}); };
      b.misch = u => teil(u); [-1, 1].forEach(s => { wange(-0.34, 0.16, s * (Z + 0.01), 0.07, GELB); wange(0.2, 0.9, s * (Z + 0.01), 0.012, 0xe6eaec, 'clean'); wange(0.5, 0.58, s * (Z + 0.022), 0.012, ROT, 'gloss');
        const hl = []; for (let k = 0; k <= 8; k++) hl.push([mix(XU - 0.1, XP + 0.02, k / 8), 1.0, s * Z]); b.rohr(hl, 0.026, STAHL, {m:'metal', rad:7}); });
      for (let i = 0; i <= 8; i++) { const x = mix(XU + 0.05, XP, i / 8), f = teil(x); b.misch = () => f; [-1, 1].forEach(s => b.kl(0.04, 0.9, 0.035, x, 0.55, s * Z, DUNKEL, {m:'clean'})); }
      // Plattform mit Geländer, Puffer und Lampe
      b.misch = null; b.auf(1, () => { b.box(-XP, 0.12, 1.64, XP / 2, -0.07, 0, GELB, {b:0.015}); b.band('riffel', -XP - 0.06, 0.76, XP / 2, 0.002, 0.38, '+y', {c:0xb4bcc2, m:'steel'}); b.band('riffel', -XP - 0.06, 0.76, XP / 2, 0.002, -0.38, '+y', {c:0xb4bcc2, m:'steel'}); b.box(0.08, 0.15, 1.7, -0.04, -0.075, 0, SCHWARZ, {m:'rubber', b:0.03});
        [-1, 1].forEach(s => { b.band('warn', -XP - 0.1, 0.08, XP / 2, -0.07, s * 0.824, s > 0 ? '+z' : '-z'); b.kl(-XP - 0.1, 0.72, 0.012, XP / 2, 0.55, s * (Z + 0.05), 0xe6eaec, {m:'clean'}); b.kl(-XP - 0.1, 0.08, 0.012, XP / 2, 0.54, s * (Z + 0.062), ROT, {m:'gloss'}); b.rohr([[XP + 0.02, 1.0, s * Z], [XP + 0.2, 1.08, s * (Z + 0.04)], [-0.08, 1.08, s * (Z + 0.04)], [-0.08, 0, s * (Z + 0.04)]], 0.026, STAHL, {m:'metal', rad:7}); b.kl(0.04, 1.06, 0.035, XP / 2, 0.52, s * (Z + 0.04), DUNKEL, {m:'clean'}); b.at(XP + 0.12, 0.92, s * (Z - 0.06), {rz:0.35}, () => lampe(b, 0, 0, 0, 0.1, 0.06, -1)); b.bild('nr', 0.34, 0.136, XP * 0.76, 0.78, s * (Z + 0.064), s > 0 ? '+z' : '-z'); });
        // Ausfahrende Säulen unter der Plattform, innerer Teil
        [-1, 1].forEach(s => { b.kl(0.1, 1.85, 0.1, -1.02, -1.05, s * 0.56, 0xd5dade, {m:'steel'}); b.kl(0.5, 0.1, 0.08, -0.85, -0.17, s * 0.56, DUNKEL, {m:'clean'}); }); b.kl(0.08, 0.1, 1.2, -1.02, -0.18, 0, DUNKEL, {m:'clean'}); });
      b.misch = () => 0.5; [-1, 1].forEach(s => b.kl(0.14, 1.85, 0.14, -1.02, 0.135, s * 0.56, HELL, {m:'steel'})); b.misch = null;
      // Fahrgestell, feste Säulen, Zylinder, Stützen, Deichsel. Es endet hinter den Rädern, sonst ragt es bei niedriger Treppe durch die unteren Stufen
      [-1, 1].forEach(s => { const sr = s > 0 ? '+z' : '-z'; b.kl(0.18, 1.75, 0.18, -1.02, 1.32, s * 0.56, GELB, {m:'clean'}); b.box(5.46, 0.18, 0.12, -3.63, 0.5, s * 0.6, DUNKEL, {m:'clean', b:0.02}); b.beam([-2.5, 0.56, s * 0.56], [-1.05, 1.9, s * 0.56], 0.07, 0.09, GELB, {b:0.01}); b.band('warn', 1.6, 0.1, -3.4, 0.5, s * 0.664, sr); b.kl(0.5, 0.045, 0.3, -1.75, 0.74, s * 0.86, 0x3a4147, {m:'rubber'}); b.kl(0.5, 0.045, 0.3, -6.0, 0.74, s * 0.86, 0x3a4147, {m:'rubber'}); lampe(b, -0.93, 0.5, s * 0.5, 0.16, 0.09, 1); lampe(b, -6.37, 0.5, s * 0.6, 0.14, 0.08, -1, RUECK);
        [-2.6, -5.1].forEach(x => { b.kl(0.12, 0.12, 0.42, x, 0.44, s * 0.82, DUNKEL, {m:'matte'}); b.zy(0.05, 0.34, x, 0.3, s * 1.0, GELB, {axis:'y', seg:8}); b.zy(0.032, 0.14, x, 0.08, s * 1.0, 0xe4e8eb, {axis:'y', seg:6, cap:0, m:'chrome'}); b.zy(0.12, 0.03, x, 0.015, s * 1.0, DUNKEL, {axis:'y', seg:10, cap:1, m:'steel'}); }); });
      [-1.02, -2.6, -4.2, -5.4, -6.29].forEach(x => b.kl(0.12, 0.14, 1.2, x, 0.5, 0, DUNKEL, {m:'clean'})); [-1.75, -6.0].forEach(x => b.kl(0.09, 0.09, 1.5, x, 0.34, 0, GRAU, {m:'steel'})); b.box(1.1, 0.42, 0.9, -3.3, 0.72, 0, WEISS, {b:0.03}); [-1, 1].forEach(s => b.bild('lamellen', 0.7, 0.28, -3.3, 0.72, s * 0.456, s > 0 ? '+z' : '-z')); b.kl(0.5, 0.05, 1.36, XU - 0.05, 0.03, 0, HELL, {m:'steel'}); [-1, 1].forEach(s => b.kl(0.5, 0.05, 0.07, XU + 0.45, 0.075, s * 0.5, DUNKEL, {m:'clean'}));
      b.beam([-0.95, 0.5, 0.3], [-0.72, 0.78, 0], 0.05, 0.05, GELB, {b:0}); b.beam([-0.95, 0.5, -0.3], [-0.72, 0.78, 0], 0.05, 0.05, GELB, {b:0}); b.beam([-0.74, 0.76, 0], [-0.6, 1.4, 0], 0.05, 0.05, GELB, {b:0}); b.st([-0.6, 1.4, -0.12], [-0.6, 1.4, 0.12], 0.015, SCHWARZ);
      zylinder(b, 2, [0], 2.5, 2.5, 0.075); return {plattform:[XP, 0], breite:1.36, stufen:N, laenge:-XU, hub:[2.6, 5.8], fuss:[XU - 0.35, 0]};
    }, Object.assign({nr:'R 06'}, o));
    let H = 0; P.setTop = h => { H = h = clamp(h, 2.6, 5.8); P.K[1].position.y = h; const x = -3.0; strebe(P.K, 2, -5.1, 0.55, x, h * teil(x) - 0.42); };
    // Lauflinie: ein Schritt am Boden, die Schräge, dann bis zur Mitte der Plattform
    P.weg = k => { const a = 0.35, s = Math.hypot(XP - XU, H), c = 0.65, t = clamp(k, 0, 1) * (a + s + c); if (t < a) return {x:XU - a + t, y:0}; if (t < a + s) { const q = (t - a) / s; return {x:mix(XU, XP, q), y:H * q}; } return {x:XP + t - a - s, y:H}; };
    P.halter = {plattform:P.K[1]}; P.setTop(4.75); return P;
  };

  /* ---------- 12. Pylonen und Bremsklötze ---------- */
  const KLEIN = {};
  function viele(name, liste, bau) {
    if (!KLEIN[name]) { const b = new kit.Batch(); bau(b); KLEIN[name] = b.geometry(); }
    const R = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), p = new THREE.Vector3(), e = new THREE.Vector3(1, 1, 1), y = new THREE.Vector3(0, 1, 0); let im = null; R.name = name;
    const set = l => { l = l || []; if (!im || l.length > im.instanceMatrix.count) { if (im) R.remove(im); im = kit.weiss(new THREE.InstancedMesh(KLEIN[name], kit.solidMat(), Math.max(8, l.length))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; R.add(im); }
      l.forEach((q, i) => im.setMatrixAt(i, M.compose(p.set(q[0], 0, q[1]), Q.setFromAxisAngle(y, q[2] || 0), e))); im.count = l.length; im.visible = l.length > 0; im.instanceMatrix.needsUpdate = true; };
    set(liste); return {root:R, set};
  }
  G.cones = l => viele('pylonen', l, b => { b.box(0.38, 0.04, 0.38, 0, 0.02, 0, SCHWARZ, {m:'rubber', b:0.012}); const r = y => mix(0.135, 0.028, y / 0.68); [[0.04, 0.24, 0xee3a00], [0.24, 0.36, 0xeef1f2], [0.36, 0.48, 0xee3a00], [0.48, 0.58, 0xeef1f2], [0.58, 0.72, 0xee3a00]].forEach(q => b.lathe([[r(q[0]), q[0]], [r(q[1]), q[1]]], 0, 0, 0, q[2], {seg:16, m:'plastic'})); b.lathe([[r(0.72), 0.72], [0, 0.725]], 0, 0, 0, 0xc23604, {seg:16, m:'plastic'}); });
  // Klotz quer zur Fahrtrichtung, die flache Seite zeigt nach +x zum Rad
  G.chocks = l => viele('kloetze', l, b => { const p = [[-0.13, 0], [0.13, 0], [0.13, 0.05], [0.05, 0.19], [-0.05, 0.19], [-0.13, 0.05]]; b.plate(p, 0.5, 0, 0, 0, GELB, {plane:'xy', bevel:0.012, m:'paint'}); [-1, 1].forEach(s => b.plate(p, 0.15, 0, 0, s * 0.325, ROT, {plane:'xy', bevel:0.012, m:'paint'})); b.tube([[0, 0.17, 0.38], [0, 0.16, 0.5], [0.02, 0.05, 0.58], [0.1, 0.02, 0.52]], 0.012, 0xe9ecee, {rad:5, seg:8, m:'fabric'}); });
  G.arten = ['tug', 'dolly', 'wagen', 'mainLoader', 'lowerLoader', 'beltLoader', 'forklift', 'pushback', 'gpu', 'fuel', 'stairs', 'cones', 'chocks'];
})(typeof window !== 'undefined' ? window : this);
