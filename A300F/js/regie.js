/* A300F.regie: wer ist wann wo. Reine Rechnung ohne Bild.
   plan(AC)   feste Orte und Wege rund um ein Flugzeug
   phase(P,k) Ablauf für Ankunft, Abfertigung, Abflug
   film(P,m)  Zeitplan für Beladung, Entladung und Kette vom Lager bis ins Flugzeug
   Alles hängt nur von der Zeit ab. So stimmt jedes Bild vorwärts, rückwärts und beim Springen. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {}, M = A.motion, R = A.regie = {}, PI = Math.PI, H = PI / 2, BODEN = -5;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, W = M.weich, F = M.fahr;
  R.BODEN = BODEN;
  // Maße der Geräte. Die App setzt die echten Werte aus gse3d ein
  R.GER = {
    mdl:{haupt:[-9.0, -2.6], bruecke:[-2.5, 0], z:[-2.5, 2.52], stand:{pult:[-1.02, 2.14], helfer:[-1.2, -2.14]}},
    ldl:{haupt:[-9.5, -3.4], bruecke:[-3.3, 0], z:[-2.04, 2.10], stand:{pult:[-1.56, 1.74], helfer:[-2.3, 1.74]}},
    tug:{achseH:-0.8, radstand:1.7, kupplung:-1.5}, dolly:{l:3.45, b:2.65, deck:0.5, oese:2.525, achseV:1.175, achseH:-1.175, kupplung:-1.845},
    wagen:{l:2.6, b:1.45, deck:0.52, oese:2.11, achseV:0.86, achseH:-0.86, kupplung:-1.42},
    belt:{l:7.2, unten:0.75}, push:{vorne:2.6, stange:4.2}, fuel:{stand:[-2.87, 0.1]}, crew:[4.2, -0.25, 2.69]
  };
  const _q = {}, _r = {};
  const SU = -22.6, NO = -19.4; // Straße: nach Süden zum Flugzeug, nach Norden zurück
  const lok = R.lok = (f, lx, lz) => [f.x + Math.cos(f.h) * lx + Math.sin(f.h) * lz, f.z - Math.sin(f.h) * lx + Math.cos(f.h) * lz];

  /* ---------- Feste Orte und Wege ---------- */
  R.plan = (AC, GE) => {
    const g = GE || R.GER, D = AC.doors, hs = AC.span / 2, cx = k => D[k] ? D[k].x0 + D[k].w / 2 : null, haut = o => Math.sqrt(AC.R * AC.R - o * o), site = A.site ? A.site.plan : {z:50, stationen:[-50, -44, -38], lehre:-32.2, waage:-27.6, ende:-24.05, dolly:SU, hoch:0.55, buehne:{x0:-53.2, x1:-35.0, innen:1.70, aussen:2.84, y:0.60, wagen:{x:2.3, z:2.43, y:0.22}, steg:[0.85, 3.0]}};
    const P = {AC, g, hs, site, rot:hs + 3.4, xM:cx('main'), xF:cx('lfwd'), xA:cx('laft'), xB:cx('bulk'), yM:AC.cy + AC.mainOff, yU:AC.cy + AC.lowOff, haut};
    const bulkOff = AC.id === 'A300F' ? -1.9 : AC.lowOff + 0.15; P.yB = AC.cy + bulkOff; P.hM = P.yM - BODEN; P.hU = P.yU - BODEN; P.hB = P.yB - BODEN;
    P.zM = haut(AC.mainOff) + 0.05; P.zU = haut(AC.lowOff) + 0.06; P.zB = haut(bulkOff) - 0.2;
    const db = g.dolly.b / 2; P.bahnL = P.zM - g.mdl.haupt[0] + 0.12 + db; P.bahnR = -(P.zU - g.ldl.haupt[0] + 0.12 + db); P.warteL = P.bahnL + 8.5; P.warteR = P.bahnR + 8.5; P.rueckL = P.rot + 2.6; P.rueckR = -P.rueckL; P.park = P.rot + 5.6;
    P.zPM = P.zM - (g.mdl.haupt[0] + g.mdl.haupt[1]) / 2; P.zPU = -(P.zU - (g.ldl.haupt[0] + g.ldl.haupt[1]) / 2); // Mitte der Hauptbühnen
    const xm = P.xM == null ? 10 : P.xM, c = AC.crew || g.crew; P.crew = c; P.auf = [Math.min(AC.cockpit[0] + 0.6, AC.cockpit[1] - 0.38), 0.03]; P.pilot = {x:AC.cockpit[0], y:AC.cy + AC.mainOff, z:AC.cockpit[2], h:PI}; // linker Sitz im Cockpit, so wie in plane3d
    // Rundkurse: Halle, Straße, Bahn am Loader, hinter der roten Linie zurück, Wendeschleife nördlich der Halle
    const wende = [[NO, 63, 4], [-13.4, 69, 4], [-13.4, 78, 4.5], [SU, 78, 4.5], [SU, 62]], kL = xm + 10.4, kR = P.xA + 8.4;
    const pL = [[SU, 62], [SU, P.bahnL, 7], [kL, P.bahnL, 6], [kL, P.rueckL, 6], [NO, P.rueckL, 5]].concat(wende), pR = [[SU, 62], [SU, P.bahnR, 7], [kR, P.bahnR, 6], [kR, P.rueckR, 6], [NO, P.rueckR, 5]].concat(wende);
    // Der Wagen steht hinter dem unteren Ende vom Band, so weit links, wie der hintere Lader Platz lässt. cartK: Wagen am Zug, weiter außen auf seiner Bahn
    const xL = P.xA - clamp(P.xA + 2.17 - (P.xB - 1.0), 0, 0.4); P.cart = {x:Math.max(P.xB + 0.9, xL + 4.45), z:-(P.zB + g.belt.l * 0.95 + 1.85), h:PI}; P.wx = P.xM != null && Math.abs(AC.tipLe + 0.4 - P.xM) < 4.6 ? P.xM - 5.2 : AC.tipLe + 0.4; P.cartK = {x:P.xB + 1.6, z:P.cart.z - 1.3, h:0}; const kB = P.xB + 11.75;
    const pB = [[SU, 62], [SU, P.bahnR, 7], [P.xA + 2.2, P.bahnR, 4.5], [P.xA + 5.0, P.cartK.z, 4.5], [kB, P.cartK.z, 5], [kB, P.rueckR, 6], [NO, P.rueckR, 5]].concat(wende);
    P.weg = {L:new M.Path(pL), R:new M.Path(pR), B:new M.Path(pB)};
    P.pts = {L:pL, R:pR, B:pB}; P.warteS = -(P.rot + 14); P.weg.w1 = new M.Path([[SU, -20], [SU, -90]]); P.weg.w2 = new M.Path([[NO, -90], [NO, -20]]);
    // Tragfläche: Vorderkante und Hinterkante bei Abstand z
    const w = AC.wing; P.fluegel = z => { const a = Math.abs(z); if (!w) return [lerp(18.2, 28.8, (a - 2) / 20.42), a < 9.2 ? lerp(26.8, 27.8, (a - 2) / 7.2) : lerp(27.8, 30.7, (a - 9.2) / 13.22)]; const r0 = AC.R * 0.7, zk = AC.R + (hs - AC.R) * 0.33; return [lerp(w.le, w.tipLe, (a - r0) / (hs - r0)), a < zk ? w.le + w.chord * (1 - 0.08 * a / zk) : lerp(w.le + w.chord * 0.92, w.tipLe + w.tipChord, (a - zk) / (hs - zk))]; };
    // Fahrzeuge, die gerade an die Tür fahren. h zeigt zum Flugzeug
    P.fz = {mdl:{x:xm, z:P.zM, h:H, zp:P.park}, ldlF:{x:P.xF - clamp(P.xF + 2.25 - (AC.eng.x - AC.eng.len / 2), 0, 0.5), z:-P.zU, h:-H, zp:-P.park}, ldlA:{x:xL, z:-P.zU, h:-H, zp:-P.park}, belt:{x:P.xB, z:-P.zB, h:-H, zp:-P.park}, stairs:{x:c[0], z:c[2] + 0.04, h:H, zp:P.park}, gpu:{x:AC.gear.nose - 3.3, z:-(AC.R + 1.5), h:-H, zp:-(P.park + 1.4)}};
    // Bodenstrom: die Steckdose liegt beim Frachter hinter dem Bugrad, bei A320 und A319 davor. Der Ort ist nur für das Bild geschätzt
    // Treppe: 23 Stufen und die Plattform, Maße wie in gse3d. grund ist die Höhe unter den Füßen. ab schiebt die Schritte auf die Mitte der Stufen
    { const f = P.fz.stairs, g = 6.25 / 23, Hs = AC.cy + c[1] - BODEN, u = f.z + 7.55, y = l => BODEN + Hs * clamp((l / g + 0.5) / 24, 0, 1), q = l => u - l, r = 0.2;
      P.treppe = {takt:2 * g, u, Hs, rand:0.72, grund:(x, z) => { const l = u - z; return Math.abs(x - f.x) > 0.68 || l < -0.31 ? BODEN : l > 6.25 ? BODEN + Hs : l > 0 ? BODEN + Hs * (Math.floor(l / g) + 1) / 24 : BODEN + 0.055; },
        oben:s => [f.x + s * r, q(6.57), y(9)], unten:s => [f.x + s * r, q(-0.38), BODEN], runter:[[f.x - r, q(6.25 + g / 2), y(9)], [f.x - r, q(-g / 2), BODEN], [f.x - r, q(-0.38), BODEN]], rauf:[[f.x + r, q(-g / 2), BODEN], [f.x + r, q(6.25 + g / 2), y(9)], [f.x + r, q(6.57), y(9)]]};
      P.heim = [c[0] - 1.5, c[2] + 8.8]; P.heimH = 1.88; } // Hier fängt die Runde vom Kapitän an, vor ihm steht Sven
    { const gn = AC.gear.nose, gp = P.fz.gpu, sx = gn + (AC.cargoMain ? 1.5 : -1.25); P.strom = [sx, AC.cy - Math.sqrt(AC.R * AC.R - 0.2025) - 0.03, -0.45];
      // Daniels Plätze. Er bleibt immer rechts vom Kabel. tief: Rumpf zu flach zum Stehen, dort hockt er. Drehung jeweils dahinter
      P.technik = AC.cargoMain ? {pult:[gp.x + 1.25, gp.z - 0.1], rad:[gn - 0.2, -2.3], radH:-1.48, klotz:[gn - 1.5, -1.0], ende:[gp.x + 0.62, gp.z + 1.75], endeH:2.65, dose:[sx, -0.88], via:[sx - 1.2, -1.75], tief:false}
        : {pult:[gp.x + 1.25, gp.z - 0.1], rad:[gn - 0.9, -1.85], radH:-1.07, klotz:[gn - 1.5, -1.0], ende:[gp.x + 0.62, gp.z + 1.75], endeH:2.65, dose:[sx + 0.05, -1.05], via:[sx - 0.15, -1.95], tief:true}; }
    // Tankwagen steht mit der Hubbühne unter dem rechten Flügel, außerhalb der Bahn
    const zf = P.bahnR - 3.7, fl = P.fluegel(zf - 0.4), xt = (fl[0] + fl[1]) / 2 + g.fuel.stand[0] - (AC.cargoMain ? 0 : 0.35), zq = -(P.park + 2.2); P.tank = {x:xt, z:zf, h:PI, punkt:[(fl[0] + fl[1]) / 2, zf + 0.6]};
    const kf = Math.max(xt + 16, P.xB + 5); P.weg.fIn = new M.Path([[kf + 12, zq], [kf, zq, 7], [Math.min(kf - 8, xt + 9), zf, 7], [xt, zf]]); P.weg.fOut = new M.Path([[xt, zf], [xt - 6, zf, 6], [xt - 14, P.rueckR, 6], [Math.min(-12, xt - 26), P.rueckR]]);
    // Schlepper für das Flugzeug
    const xp = AC.gear.nose - g.push.vorne - g.push.stange; P.schub = {x:xp, z:0, h:0}; P.schubW = {x:Math.max(xp - 12.4, -14.2), z:-8.5, h:0}; P.weg.push = new M.Path([[P.schubW.x, -8.5], [P.schubW.x + 3.6, -8.5, 4], [xp - 4.2, 0, 4], [xp, 0]]);
    P.wartL = i => ({x:14.5 + i * 1.5, z:P.rot + 0.8, h:H}); P.wartR = i => ({x:13.5 + i * 1.5, z:-(P.rot + 0.8), h:-H});
    const E = AC.eng, G2 = AC.gear, st = AC.stab;
    P.kloetze = [[G2.nose - 0.62, 0, 0], [G2.nose + 0.62, 0, 0], [G2.main - 1.45, G2.z, 0], [G2.main + 1.45, G2.z, 0], [G2.main - 1.45, -G2.z, 0], [G2.main + 1.45, -G2.z, 0]];
    P.kegel = [[AC.tipLe + 1.2, hs + 1.3], [AC.tipLe + 1.2, -(hs + 1.3)], [E.x - E.len / 2 - 1.3, E.z - 1.5], [E.x - E.len / 2 - 1.3, -(E.z - 1.5)], [AC.L + 2.6, 0], [st.tipLe + 1.4, st.span + 0.9], [st.tipLe + 1.4, -(st.span + 0.9)]];
    return P;
  };

  /* ---------- Spur einer Person aus Gehen und Stehen ---------- */
  const Gang = R.Gang = function (x, z, h, y) { this.sp = new M.Spur(); this.t = 0; this.x = x; this.z = z; this.h = h || 0; this.y = y == null ? BODEN : y; };
  const wende = (a, b) => Math.max(0.45, Math.abs(M.wrap(b - a)) / 3.4); // Zeit für eine Drehung im Stand
  const setz = (o, x, y, z, h, act) => { o.x = x; o.y = y; o.z = z; o.h = h; o.act = act; o.gehen = 0; o.schwung = 1; o.weg = 0; o.tempo = 1.3; o.k = 0; o.sitzt = null; o.vis = true; o.hl = o.hr = o.blick = null; o.griff = o.blickK = 1; o.richt = 0; o.steigt = null; o.prop = null; o.beuge = o.neig = o.flach = o.takt = 0; o.knie = 1; o.boden = null; return o; };
  R.setz = setz;
  // f(x, z) ist die Höhe vom Boden. Die Füße fragen danach, wenn es über Stufen oder ein schräges Band geht
  const aufGrund = (o, f) => { const x = o.x, y = o.y, z = o.z, c = Math.cos(o.h), s = -Math.sin(o.h); o.boden = d => f(x + c * d, z + s * d) - y; };
  // Beim Gehen zählt der Weg: ein Fuß, der steht, behält so seine Höhe, auch wenn sich der Körper dreht. Quer zum Weg gilt die Blickrichtung
  const _w = {}, aufWeg = (o, f, path, s, len) => { const c = Math.cos(o.richt), k = W((Math.abs(c) - 0.35) / 0.4), y = o.y; aufGrund(o, f); if (k <= 0) return; const quer = o.boden; o.boden = d => { let a = s + d / c, r = 0; if (a < 0) { r = a; a = 0; } else if (a > len) { r = a - len; a = len; } path.at(a, _w); const b = f(_w.x + Math.cos(_w.h) * r, _w.z - Math.sin(_w.h) * r) - y; return k < 1 ? lerp(quer(d), b, k) : b; }; };
  Gang.prototype = {
    // pts: [[x, z, y?], ...] ab jetzigem Ort. v in m je Sekunde. Beim Krabbeln liegt der ganze Körper am Hang: Knie am Ort, Hände 0.55 m weiter vorne
    // Grund: mit auf(f) kennen die Füße den Boden, bis auf() ihn wieder flach macht. g(x, z) ist dazu die weiche Höhe vom Körper. e.rueck: rückwärts, die Füße zuerst. e.links: dreht sich am Anfang links herum. e.takt: Länge von zwei Schritten in m, e.ab schiebt sie auf die Stufen
    auf:function (f, g) { this.grund = f || null; this.hoch = g || null; return this; },
    geh:function (pts, v, act, e) {
      const all = [[this.x, this.z, this.y]].concat(pts.map(p => [p[0], p[1], p[2] == null ? null : p[2], p[3]])); let yy = this.y; all.forEach(p => { if (p[2] == null) p[2] = yy; yy = p[2]; });
      const path = new M.Path(all.map(p => [p[0], p[1], p[3] || 0.45])), len = Math.max(0.01, path.len); v = v || 1.35; path.at(0, _q); const rk = e && e.rueck ? PI : 0, kn = act === 'krabbeln', gr = kn ? null : this.grund, gh = kn ? null : this.hoch, dq = M.wrap(_q.h + rk - this.h), dh = e && e.links && dq < 0 ? dq + 2 * PI : dq, dt = Math.max(0.45, Math.abs(dh) / 3.4) * (kn ? 1.7 : 1), d = len / v + 0.35, t0 = this.t, h0 = this.h, hu = _q.hu, a = Math.min(0.4, 0.45 / d), q = {}, cum = [0]; for (let i = 1; i < all.length; i++) cum.push(cum[i - 1] + Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1])); const lc = cum[cum.length - 1] || 1;
      this.sp.add(t0, t0 + d, (k, o) => { const s = F(k, a) * len; path.at(s, q); let i = 1; const sc = s / len * lc; while (i < cum.length - 1 && cum[i] < sc) i++; const f = clamp((sc - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), 0, 1);
        setz(o, q.x, lerp(all[i - 1][2], all[i][2], f), q.z, h0 + dh * W(k * d / dt) + path.richtung(s, 0.26 * v) - hu, act || 'stehen'); o.richt = M.wrap(q.h - o.h); if (act === 'krabbeln') { const hoch = c => { let j = 1; while (j < cum.length - 1 && cum[j] < c) j++; const u = (c - cum[j - 1]) / Math.max(1e-6, cum[j] - cum[j - 1]); return lerp(all[j - 1][2], all[j][2], c < 0 || j < cum.length - 1 ? u : Math.min(u, 1)); }, mt = c => (hoch(c - 0.12) + hoch(c) + hoch(c + 0.12)) / 3, a0 = mt(sc), a1 = mt(sc + (rk ? -0.55 : 0.55)); o.y = a0; o.neig = Math.atan2(a1 - a0, 0.55); } o.gehen = W(Math.min(k, 1 - k) * d / 0.4); o.schwung = W(Math.min(k, 1 - k) * d / 0.6); o.weg = rk ? -s : s; o.tempo = v; if (e && e.takt) { o.takt = e.takt; o.weg = s + (e.ab || 0); } if (gh) o.y = gh(o.x, o.z); if (gr) aufWeg(o, gr, path, s, len); });
      path.at(len, q); this.x = q.x; this.z = q.z; this.h = h0 + dh * W(d / dt) + q.hu - hu; this.y = all[all.length - 1][2]; this.t += d; this.act = act || 'stehen'; return this; },
    steh:function (d, act, h, extra) { const x = this.x, y = this.y, z = this.z, h0 = this.h, h1 = h == null ? h0 : h, dt = wende(h0, h1) * (act === 'knien' ? 1.7 : 1), gr = this.grund, gh = this.hoch; this.sp.add(this.t, this.t + d, (k, o) => { setz(o, x, gh ? gh(x, z) : y, z, M.lerpA(h0, h1, W(k * d / dt)), act); o.k = k; if (extra) Object.assign(o, extra); if (gr) aufGrund(o, gr); }); this.h = M.lerpA(h0, h1, W(d / dt)); this.t += d; this.act = act; return this; }, // reicht die Zeit nicht für die ganze Drehung, geht es im nächsten Abschnitt weiter
    // Wenige Schritte in jede Richtung, auch zur Seite, rückwärts oder nur eine Drehung. Die Füße gehen mit
    schritt:function (x, z, h, act, v, d, fn) { const a = {x:this.x, z:this.z, h:this.h}, y = this.y, h1 = h + 2 * PI * Math.round((this.h - h) / (2 * PI)), T = A.hand, t0 = this.t; d = Math.max(d || 0, T.dauer(a, {x, z, h:h1}, v || 1.35)); const L = new T.Lauf(a.x, a.z, a.h).zu(0, d, x, z, h1), gr = this.grund, gh = this.hoch; this.sp.add(t0, t0 + d, (k, o) => { setz(o, 0, y, 0, 0, act || 'stehen'); L.at(k * d, o); if (gh) o.y = gh(o.x, o.z); if (gr) aufGrund(o, gr); if (fn) fn(t0 + k * d, o); }); this.x = x; this.z = z; this.h = h1; this.t += d; this.act = act || 'stehen'; return this; },
    // Bis zur Zeit t stehen bleiben. k läuft von 0 bis 1, fn(Zeit, o) ergänzt zum Beispiel den Blick. Für einen Augenblick wechselt die Haltung nicht
    bis:function (t, act, fn) { const d = t - this.t, x = this.x, y = this.y, z = this.z, h = this.h, t0 = this.t; if (d <= 1e-3) return this; if (d < 0.25 && this.act) act = this.act; this.act = act; const gr = this.grund, gh = this.hoch; this.sp.add(t0, t, (k, o) => { setz(o, x, gh ? gh(x, z) : y, z, h, act); o.k = k; if (gr) aufGrund(o, gr); if (fn) fn(t0 + k * d, o); }); this.t = t; return this; },
    // Eigene Bewegung von t0 bis t1. fn(t, o) setzt Ort, Schritte und Hände
    schiebe:function (t0, t1, fn) { const gr = this.grund, e = {}; this.sp.add(t0, t1, (k, o) => { setz(o, 0, 0, 0, 0, 'stehen'); fn(t0 + k * (t1 - t0), o); if (gr) aufGrund(o, gr); }); setz(e, 0, 0, 0, 0, 'stehen'); fn(t1, e); this.x = e.x; this.z = e.z; this.h = e.h; this.t = t1; this.act = 'stehen'; return this; },
    // Spur eines Trägers einsetzen. ab: Zeit null der Spur
    trage:function (S, ab) { const y = this.y, a = ab + S.t0, b = ab + S.t1, e = {}, gr = this.grund; this.sp.add(a, b, (k, o) => { setz(o, 0, y, 0, 0, 'stehen'); S.person(Math.min(S.t0 + k * (S.t1 - S.t0), S.t1 - 1e-4), o); if (gr) aufGrund(o, gr); }); S.lauf.at(S.t1, e); this.x = e.x; this.z = e.z; this.h = e.h; this.t = b; this.act = 'stehen'; return this; },
    // rundherum ohne Ende. Der Gang muss am Anfangsort enden. Die erste Runde beginnt mit der Richtung vom Anfang, so passt sie an die Ankunft
    ring:function () { const T = this.t, sp = this.sp, hE = this.h; let dt = null, hz = 0; sp.ring = true; return (t, o) => { let u = t % T; if (u < 0) u += T; const erste = t >= 0 && t < T; person(sp, u, o, erste); const p0 = sp.p[0]; if (u < p0.t1 && !erste) { if (dt == null) { p0.f(1, _r, p0.t1); hz = _r.h; dt = wende(hE, hz); } o.h = M.lerpA(hE, hz, W(u / dt)); } return o; }; }
  };

  /* ---------- Stapler im Lager ----------
     Er steht vorne in der Gasse mit einer Palette auf der Gabel. bringen fährt sie an die Stelle x und setzt sie vor der Bühne ab, holen nimmt sie wieder mit. Beide geben die Zeit zurück, zu der er wieder vorne steht.
     Der Weg gilt für die Vorderachse, sie lenkt nicht. v ist das mittlere Tempo in m je Sekunde */
  const GA = 0.7, GL = 1.42; // Vorderachse vor der Mitte, Radstand
  const Stapler = R.Stapler = function (x, v) { this.p = new M.Path([[-57.8, 42.7], [x, 42.7, 1.9], [x, 45.0]]); this.d = 1.4 + this.p.len / v; this.s = new M.Zahl(0); this.g = new M.Zahl(0.06); this.los = 1e9; this.weg = 1e9; const e = this.p.at(this.p.len, {}); this.ziel = lok({x:e.x - GA * Math.cos(e.h), z:e.z + GA * Math.sin(e.h), h:e.h}, 1.62, 0).concat(e.h); };
  Stapler.prototype = {
    bringen:function (t) { const a = t + 1.1, b = a + this.d; this.g.zu(t, t + 1.4, 0.3).zu(b + 0.1, b + 1.5, 0.06); this.los = b + 1.45; this.s.zu(a, b, this.p.len, 'fahr').zu(b + 1.9, b + 1.9 + this.d, 0, 'fahr'); return b + 1.9 + this.d; },
    holen:function (t) { const b = t + this.d; this.s.zu(t, b, this.p.len, 'fahr').zu(b + 1.9, b + 1.9 + this.d, 0, 'fahr'); this.weg = b + 0.2; this.g.zu(b + 0.3, b + 1.7, 0.3).zu(b + 2.1 + this.d, b + 3.4 + this.d, 0.06); return b + 3.4 + this.d; },
    at:function (t, o) { const s = this.s.at(t), p = this.p; p.at(s, o); o.x -= GA * Math.cos(o.h); o.z += GA * Math.sin(o.h); o.weg = s; o.gabel = this.g.at(t); o.last = t < this.los || t >= this.weg; o.auf = !o.last; o.ziel = this.ziel; o.lenk = Math.atan(GL * p.kurve(s, 0.9)); return o; }
  };

  /* ---------- Ruhige Runden der Leute, die nicht direkt laden ---------- */
  R.runden = P => {
    const AC = P.AC, gn = AC.gear.nose, gm = AC.gear.main, gz = AC.gear.z, E = AC.eng, ei = E.x - E.len / 2, L = AC.L, gross = AC.cargoMain, U = {}, S = P.site, x0 = S.stationen;
    let g = new Gang(-4.2, 9.6, -H); g.steh(7, 'tablet', -0.5).geh([[-4.2, 3.4]]).steh(5, 'reden', 0.2).geh([[-4.2, 9.6]]); U.sup = g.ring();
    // Kapitän: Außencheck. Große Frachter mit Weg unter dem Rumpf, kleine Typen links herum und zurück
    const v = 1.25;
    if (gross) {
      const tip = AC.id === 'A300F', xh = Math.min(L - 1, AC.tailStart + 5); g = new Gang(P.heim[0], P.heim[1], P.heimH); g.steh(4, 'reden').geh([[-2.9, 5], [-2.4, 0.9]], v).steh(3, 'pruefen', 0).geh([[gn - 0.6, 1.9]], v).steh(2.5, 'pruefen', -0.9).geh([[gn + 2.4, 0.7], [P.xF + 3.6, 0.5], [ei - 1.5, E.z - 2.6]], v).steh(3, 'pruefen', -0.4).geh([[ei - 0.4, gz - 0.6], [gm - 2.6, gz - 1.6]], v).steh(2.5, 'pruefen', -0.35);
      if (tip) g.geh([[gm - 2.4, gz + 0.2], [gm - 1.6, gz + 1.9], [gm + 1.6, gz + 2.0], [gm + 3.6, 15]], v).steh(2.5, 'pruefen', H * 0.6).geh([[gm + 6, gz + 1.4]], v); else g.geh([[gm - 1.4, gz - 2.6], [gm + 2.6, gz - 2.7], [gm + 7, 1.3]], v);
      g.geh([[xh - 7, 1.4], [L + 1.2, 1.3], [L + 1.2, -1.3], [xh - 6, -0.6], [P.xA - 2.8, -0.4], [gm + 2.6, -(gz - (tip ? 1.7 : 2.6))]], v).steh(2.5, 'pruefen', PI - 0.4).geh([[gm - 2.4, -(gz - (tip ? 1.8 : 2.6))], [ei - 0.4, -(gz - 0.6)], [ei - 1.4, -(E.z - 2.6)]], v).steh(3, 'pruefen', 0.4).geh([[P.xF + 3.6, -0.6], [gn + 2.6, 0.7], [gn - 0.6, 1.9], [-1.2, 2.4], [-1.9, 6.2], P.heim], v); U.cpt = g.ring();
    } else {
      const f = P.crew[2] + 9.2, xs = Math.min(P.crew[0] + 2.4, ei - 0.8), w = [[xs, E.z + 0.6], [ei - 1.1, E.z - 0.4], [ei - 0.6, E.z + 2.2], [E.x + 3, E.z + 2.4], [gm + 3.4, gz + 2.2], [AC.tailStart - 1, 3.4], [L + 1, 1.2], [L + 1, -1.2], [AC.tailStart + 1.5, -2.6]];
      g = new Gang(P.heim[0], P.heim[1], P.heimH); g.steh(4, 'reden').geh([[-2.9, 5], [-2.4, 0.4]], v).steh(3, 'pruefen', 0).geh([[-1.6, f], [xs, f]].concat(w.slice(0, 2)), v).steh(3, 'pruefen', 0).geh(w.slice(2, 5), v).steh(2.5, 'pruefen', 0.6).geh(w.slice(5), v).steh(3, 'pruefen', PI * 0.8).geh(w.slice(5, 8).reverse().concat([w[4]]), v).steh(2.5, 'pruefen', PI).geh([w[3], w[2], [xs, E.z + 2.4], [xs, f], P.heim], v); U.cpt = g.ring();
    }
    { const n = P.technik; g = new Gang(n.pult[0], n.pult[1], PI); g.steh(8, 'pult', PI).geh([n.rad]).steh(7, 'pruefen', n.radH).geh([n.pult]); U.tech = g.ring(); }
    // Lager
    g = new Gang(-41, 54.1, 0); g.steh(6, 'tablet', H).geh([[-33.5, 54.1]]).steh(5, 'tablet', H).geh([[-41, 54.1]]); U.bsup = g.ring();
    g = new Gang(S.halle ? S.halle.x0 + 5.0 : -57, 57.4, H); g.steh(9, 'klemmbrett', PI).geh([[S.halle ? S.halle.x0 + 3.9 : -58, 57.3]]).steh(5, 'pruefen', PI + 0.6).geh([[S.halle ? S.halle.x0 + 5.0 : -57, 57.4]]); U.dgc = g.ring();
    // Erik vorne, Fatma hinten auf der Arbeitsbühne. Der Abstand passt zu den ULDs, die in Ruhe dort stehen
    const yD = BODEN + S.buehne.y, zE = S.z + (gross ? 2.47 : 1.72), zF = S.z - (gross ? 1.80 : 1.76);
    g = new Gang(x0[2] - 0.5, zE, H, yD); g.steh(6, gross ? 'gurt' : 'pruefen', H).geh([[x0[2] + 1.35, S.z + 2.2]]).steh(6, 'warten', H + 0.5).geh([[x0[2] - 0.5, zE]]); U.bld1 = g.ring();
    g = new Gang(x0[1] - 0.4, zF, -H, yD); g.steh(5, 'pruefen', -H).geh([[x0[1] - 1.5, S.z - 1.84], [x0[0] + 1.35, S.z - 1.9]]).steh(7, 'klemmbrett', -H - 0.4).geh([[x0[1] - 1.5, S.z - 1.84], [x0[1] - 0.4, zF]]); U.bld2 = g.ring();
    g = new Gang(S.waage - 1.2, 52.9, H); g.steh(8, 'klemmbrett', H).geh([[S.lehre + 1.3, 52.9]]).steh(5, 'pruefen', H + 0.5).geh([[S.waage - 1.2, 52.9]]); U.chk = g.ring();
    // Stapler: bringt eine Palette auf das blaue Feld und holt sie später wieder ab
    const st = new Stapler(x0[1], 2.4), T = st.holen(st.bringen(3) + 8) + 6; U.fork = (t, o) => st.at(((t % T) + T) % T, o);
    return U;
  };

  /* ---------- Zustand S: alles, was die Welt zum Zeichnen braucht, nur Zahlen ---------- */
  const FZ = ['mdl', 'ldlF', 'ldlA', 'belt', 'stairs', 'gpu', 'fuel', 'push', 'fork'], TUEREN = ['main', 'lfwd', 'laft', 'bulk', 'crew'];
  R.zustand = () => { const S = {flug:{x:0, weg:0, blitz:0, nav:1, lande:0, fan:0, heiss:0}, tuer:{}, fz:{}, zug:{}, klein:{kloetze:1, kegel:1}, cart:{x:0, z:0, h:0, weg:0, vis:true}, leute:{}, uld:[], halle:{lehre:'aus', waage:null, roll:0, bleche:null}, cur:null, cam:null}; TUEREN.forEach(k => { S.tuer[k] = 0; }); FZ.forEach(k => { S.fz[k] = {x:0, z:0, h:0, weg:0, lenk:0, vis:true, hb:1.3, hm:0.5, st:0, roll:0, tip:1.3, run:0, top:2.8, kabel:0, spitze:null, hub:1.0, schlauch:0, stange:0, gabel:0.1}; }); ['L', 'R', 'S'].forEach(k => { S.zug[k] = {path:null, s:0, n:3, art:'dolly', vis:true}; }); return S; };
  // Blickrichtung oder Ziel im Raum der Figur aus einem Punkt der Welt
  const zuPerson = R.zuPerson = (o, x, y, z) => { const dx = x - o.x, dz = z - o.z, c = Math.cos(o.h), s = Math.sin(o.h); return [dx * c - dz * s, y - o.y, dx * s + dz * c]; };
  // Person aus einer Spur. Beim Wechsel der Handlung läuft mix 0.5 s lang gerade von 1 nach 0, act2 ist die alte Handlung. Ist der Abschnitt kürzer, geht es schneller
  const person = R.person = (sp, t, o, erste) => { const p = sp.p, n = p.length; sp.at(t, o); if (n < 2) return o; let a = 0, b = n - 1; while (a < b) { const m = (a + b + 1) >> 1; if (p[m].t0 <= t) a = m; else b = m - 1; } const u = t - p[a].t0, D = Math.min(0.5, p[a].t1 - p[a].t0); if (u < D && (a > 0 || sp.ring && !erste)) { const v = p[a > 0 ? a - 1 : n - 1]; v.f(1, _r, v.t1); if (_r.act !== o.act) { o.act2 = _r.act; o.k2 = _r.k || 0; o.mix = 1 - Math.max(0, u) / D; const w = W(o.mix), b = _r.boden || o.boden, bk = _r.boden ? w : 1 - w; if (_r.neig || o.neig) o.neig = lerp(o.neig, _r.neig || 0, w); if (!_r.boden !== !o.boden) o.boden = d => b(d) * bk; } } return o; };
  // Wechsel der Handlung ohne Ruck. v ist die Zeit seit dem Wechsel, alt die Handlung davor
  const WX = 0.6, wechsel = (o, act, alt, v, k2) => { o.act = act; if (alt && alt !== act && v < WX) { o.act2 = alt; o.k2 = k2 || 0; o.mix = 1 - Math.max(0, v) / WX; } else { o.act2 = null; o.mix = 0; } return o; };
  // Zwei Handlungen im Takt T: die erste dauert a. Die erste Runde kommt immer aus 'warten', so endet die Ankunft
  const takt2 = (o, u, T, a, A1, A2) => { const r = u % T; return r < a ? wechsel(o, A1, u < T ? 'warten' : A2, r) : wechsel(o, A2, A1, r - a); };
  // Von a bis b act, sonst sonst. Z ist eine Liste solcher Zeiten
  const spanne = (o, u, a, b, act, sonst) => u < a ? wechsel(o, sonst, null, 1) : u < b ? wechsel(o, act, sonst, u - a) : wechsel(o, sonst, act, u - b);
  const dienst = (o, u, Z, act, sonst) => { let v = null; for (const z of Z) { if (u < z[0]) break; v = z; } return v ? spanne(o, u, v[0], v[1], act, sonst) : wechsel(o, sonst, null, 1); };
  const neu = () => setz({}, 0, 0, 0, 0, 'stehen'), PERS = 'sup lm mdlOp inMain ldlFOp ldlAOp bulkIn bulkOut tugL tugR marsh tech fuel push wing cpt bsup bld1 bld2 chk dgc fork shut'.split(' ');
  R.PERSONEN = PERS;
  const hole = (S, id) => { const o = S.leute[id] || (S.leute[id] = neu()); o.act2 = null; o.mix = 0; o.k2 = 0; return o; };

  /* ---------- Abfertigung in Ruhe: Geräte stehen am Flugzeug, Leute drehen ihre Runden ---------- */
  const stell = (f, q, z, weg) => { f.x = q.x; f.z = z == null ? q.z : z; f.h = q.h; f.weg = weg || 0; f.lenk = 0; f.vis = true; };
  const steht = (S, id, x, y, z, h, act) => setz(hole(S, id), x, y, z, h, act);
  const HINTEN = [-2.1, -2.14];
  // Lenas Platz in Ruhe: in der offenen Haupttür. Zwischen ULD und Türkante sind dort gut 55 cm frei
  const LENA_H = -H + 0.35, lenaPlatz = P => [P.xM - 1.4, P.zM - 0.29];
  const aufLader = (P, S, id, fz, st, act, dh) => { const f = S.fz[fz], q = lok(f, st[0], st[1]); return setz(hole(S, id), q[0], BODEN + f.hb, q[1], f.h + (dh || 0), act); };
  const sitzt = (S, id, auf) => { const o = hole(S, id); setz(o, 0, 0, 0, 0, 'fahren'); o.sitzt = auf; return o; };
  function zugStand(P, S, key, weg, s) { const z = S.zug[key]; z.path = typeof weg === 'string' ? P.weg[weg] : weg; z.s = s; z.n = 3; z.art = 'dolly'; z.vis = true; }
  function geraete(P, t, S) {
    const AC = P.AC, gross = !!AC.cargoMain, z = S.fz, U = P.U || (P.U = R.runden(P)), q = P.fz;
    S.t = t; Object.assign(S.flug, {x:0, weg:0, blitz:0, nav:1, lande:0, fan:0, heiss:0, bug:0}); S.tuer.main = gross ? 1 : 0; S.tuer.lfwd = S.tuer.laft = S.tuer.bulk = S.tuer.crew = 1; S.klein.kloetze = S.klein.kegel = 1; Object.assign(S.cart, P.cart); S.cart.weg = P.wagenWeg || 0; S.cart.vis = true; S.cur = S.cam = null; S.halle.lehre = 'aus'; S.halle.waage = null; S.halle.roll = 0; S.halle.bleche = null; S.uld.length = 0;
    ['mdl', 'ldlF', 'ldlA', 'belt', 'stairs', 'gpu'].forEach(k => stell(z[k], q[k], null, Math.abs(q[k].zp - q[k].z)));
    if (gross) { z.mdl.hb = z.mdl.hm = P.hM; z.mdl.st = 1; } else { stell(z.mdl, q.mdl, q.mdl.zp); z.mdl.hb = 1.3; z.mdl.hm = 0.5; z.mdl.st = 0; } z.mdl.roll = z.ldlF.roll = z.ldlA.roll = 0;
    ['ldlF', 'ldlA'].forEach(k => { z[k].hb = z[k].hm = P.hU; z[k].st = 1; }); z.belt.tip = P.hB + 0.04; z.belt.run = 0; z.stairs.top = AC.cy + P.crew[1] - BODEN; z.gpu.kabel = 1; z.gpu.spitze = null; stell(z.fuel, P.tank); z.fuel.weg = P.weg.fIn.len; z.fuel.hub = 1.6; z.fuel.schlauch = 1; z.fuel.tuer = 0;
    stell(z.push, P.schubW); z.push.stange = 0; U.fork(t, z.fork); z.fork.vis = true;
    zugStand(P, S, 'L', gross ? 'L' : 'w1', gross ? P.stand.L : P.stand.w1); zugStand(P, S, 'R', 'R', P.stand.R); zugStand(P, S, 'S', 'L', P.stand.S);
  }
  const lmPlatz = P => [P.xF - 3.3, P.fz.ldlF.z - 5.0]; // neben dem vorderen Lader, frei vom Rumpf
  function leuteTurn(P, t, S, frei) { // frei: Uhr für die Runden im Lager, wenn die Phase selbst steht
    const AC = P.AC, g = P.g, gross = !!AC.cargoMain, z = S.fz, U = P.U;
    ['sup', 'cpt', 'tech'].forEach(id => U[id](t, hole(S, id))); ['bsup', 'dgc', 'bld1', 'bld2', 'chk'].forEach(id => U[id](frei == null ? t : frei, hole(S, id)));
    const m = g.mdl.stand, l = g.ldl.stand, u = t < 0 ? 0 : t;
    if (gross) { takt2(aufLader(P, S, 'mdlOp', 'mdl', m.pult, 'warten'), u, 17, 7, 'pult', 'warten'); const q = takt2(aufLader(P, S, 'lm', 'mdl', m.helfer, 'warten', 0), u, 23, 13, 'klemmbrett', 'reden'), r = u % 23; q.h -= 0.9 * (r < 13 ? u < 23 ? 0 : 1 - W(r / 0.9) : W((r - 13) / 0.9)); const lt = lenaPlatz(P); steht(S, 'inMain', lt[0], P.yM, lt[1], LENA_H, 'warten'); }
    // Ohne Hauptdeck Tür: Lademeister am vorderen Lader, die zwei anderen am Boden neben dem geparkten Lader
    else { const e = P.fz.mdl, lp = lmPlatz(P); takt2(steht(S, 'mdlOp', e.x + 4.4, BODEN, e.zp - 1.9, -H, 'warten'), u, 19, 8, 'reden', 'warten'); takt2(steht(S, 'inMain', e.x + 4.5, BODEN, e.zp - 0.5, H, 'warten'), u, 19, 8, 'warten', 'reden'); takt2(steht(S, 'lm', lp[0], BODEN, lp[1], 0.25, 'warten'), u, 23, 13, 'klemmbrett', 'warten'); }
    takt2(aufLader(P, S, 'ldlFOp', 'ldlF', l.pult, 'warten'), u, 21, 9, 'pult', 'warten'); takt2(aufLader(P, S, 'ldlAOp', 'ldlA', [l.pult[0], -l.pult[1]], 'warten'), u, 25, 10, 'warten', 'pult'); // der hintere Lader ist gespiegelt, so steht der Fahrer frei vom Flügel
    const b = P.bulkPlatz; steht(S, 'bulkIn', b.ali[0], P.yU, b.ali[1], b.ali[2], 'knien'); takt2(steht(S, 'bulkOut', b.nina[0], BODEN, b.nina[1], 0.5, 'warten'), u, 20, 12, 'warten', 'klemmbrett');
    sitzt(S, 'tugL', 'L'); sitzt(S, 'tugR', 'R'); sitzt(S, 'shut', 'S'); sitzt(S, 'push', 'push'); sitzt(S, 'fork', 'fork').act = 'stapler';
    const tk = lok(z.fuel, g.fuel.stand[0], g.fuel.stand[1]), f = steht(S, 'fuel', tk[0], BODEN + z.fuel.hub, tk[1], H, 'tanken'); f.blick = zuPerson(f, P.tank.punkt[0], AC.cy - AC.R * 0.55, P.tank.punkt[1] + 0.8);
    takt2(steht(S, 'marsh', P.crew[0] - 2.2, BODEN, P.crew[2] + 6.6, -0.6, 'warten'), u, 27, 15, 'warten', 'stehen'); takt2(steht(S, 'wing', P.wx, BODEN, P.hs - 0.9, PI, 'warten'), u, 31, 16, 'warten', 'stehen');
  }
  // frei: eigene Uhr für Lager und Stapler, damit dort beim Wechsel der Phase nichts springt
  R.turn = (P, t, S, frei) => { geraete(P, t, S); if (frei != null) P.U.fork(frei, S.fz.fork); leuteTurn(P, t, S, frei); return S; };
  const trocken = (P, n, art) => new M.Zug(P.g.tug, Array.from({length:n}, () => art === 'wagen' ? P.g.wagen : P.g.dolly));
  // Punkt auf dem Gurt vom Bandwagen. k 0 unten, 1 oben. h ist die Höhe der Spitze
  const gurt = R.gurt = (P, h, k, o) => { const b = P.g.belt, si = (h - b.unten) / b.l, t = (1 - k) * b.l; o.x = P.fz.belt.x; o.z = P.fz.belt.z - t * Math.sqrt(1 - si * si); o.y = BODEN + h - t * si; o.ry = -H; o.rz = Math.asin(si); return o; };
  /* Alis Weg über den Bandwagen. y(z) ist die Gurtfläche, grund(x, z) der Boden mit Trittstufe, tuer der Platz vor der Bulk Tür, stufe der Platz hinter der Trittstufe.
     innen: Punkte vom Band bis zu seinem Platz im Rumpf. Bei hohen Türen geht er gebückt hinein, bei niedrigen auf Händen und Knien */
  R.bandWeg = P => { const f = P.fz.belt, g = P.g.belt, hB = P.hB + 0.04, si = (hB - g.unten) / g.l, co = Math.sqrt(1 - si * si), y = z => BODEN + hB - (f.z - z) * si / co, ze = f.z - g.l * co, D = P.AC.doors.bulk, a = P.bulkPlatz.ali, zt = -(P.zB + 0.2) - 1.35, tuer = [f.x, zt, y(zt)], auf = q => [f.x, ze + q, y(ze + q)], ecke = [f.x, f.z - 7.32, BODEN + 0.34, 0.3], stufe = [f.x + 0.86, f.z - 7.32],
      kl = clamp(0.80 - 0.55 * si / co, 0.5, 0.6), v = 2.1 * kl; // kl: Schrittlänge, je steiler desto kleiner. Der Weg vom Boden bis hinter die Ecke ist 1.031 m lang
    return {y, ze, hoch:D && D.h > 1, tuer, stufe, drin:D && D.h > 1 ? (x, z) => z < f.z ? y(z) : z < f.z + 0.2 ? P.yB : P.yU : null, grund:(x, z) => { const l = z - f.z, q = Math.abs(x - f.x); return q > 0.46 ? BODEN : z > f.z ? P.yB : z > ze ? y(z) : q < 0.33 && l > -7.47 && l < -6.6 ? BODEN + 0.375 : BODEN; },
      // Ein Fuß trifft immer kurz hinter das Bandende, der davor steht auf der Trittstufe
      rauf:g => g.geh([ecke, auf(0.25), tuer], v, 'stehen', {takt:2 * kl, ab:-(1.031 + ze + 0.25 - f.z + 7.02)}), runter:g => g.geh([auf(0.32), ecke, [f.x + 1.45, stufe[1], BODEN]], v, 'stehen', {takt:2 * kl, ab:-(zt - ze - 0.32)}), innen:[[f.x, f.z, P.yB + 0.04], [f.x + (P.AC.cargoMain ? 0.35 : 0.2) * (a[0] - f.x), f.z + 0.43, P.yU], [a[0], a[1], P.yU]]}; };
  // Haltepunkte und Plätze, die von Zügen abhängen
  R.halte = P => {
    const z = P.zug3 = trocken(P, 3), w = P.weg, X = P.xM == null ? 10 : P.xM; P.zugLang = z.laenge(); P.stand = {}; const sL = w.L.near(X, P.bahnL, 20, w.L.len / 2), sR = w.R.near(P.xF, P.bahnR, 20, w.R.len / 2);
    P.stand.L = z.finde(w.L, 1, X, P.bahnL, sL - 8, sL + 8); P.stand.R = z.finde(w.R, 1, P.xF, P.bahnR, sR - 8, sR + 8); P.stand.S = z.finde(w.L, 0, SU, P.site.z, 0, 30);
    P.stand.w1 = w.w1.near(SU, P.warteS, 0, 70); P.stand.w2 = w.w2.near(NO, P.warteS - 12, 0, 70);
    const un = gurt(P, P.hB, 0, {}); P.bulkPlatz = {unten:[un.x, un.z], nina:[P.xB + 0.95, (un.z + P.cart.z + 0.73) / 2], ninaK:[P.xB + 1.15, un.z - 0.85], ali:P.AC.cargoMain ? [P.xB - 1.0, -(P.zB - 0.95), -0.5] : [P.xB + 0.05, -0.35, 2.6]}; { const D = P.AC.doors.bulk; P.flach = D ? clamp((0.80 - D.h) / 0.15, 0, 1) : 0; } // bei A320 und A319 liegen die Stücke vor der Tür, Ali kniet an der Tür
    return P;
  };
  R.bau = (AC, GE) => R.halte(R.plan(AC, GE));

  /* ---------- Ladung vorbereiten. prof ist der Querschnitt [[z, h], ...] der Position ---------- */
  R.teil = (p, prof) => { const b = prof.filter(q => q[1] < 0.02).map(q => q[0]), a = Math.min(...b), c = Math.max(...b), zc = (a + c) / 2, al = prof.map(q => q[0]), bulk = p.id === 'BULK';
    return {id:p.id, tuer:bulk ? 'bulk' : p.comp, main:p.deck === 'main', bulk, order:p.order || 0, x:p.x0 + p.len / 2, y:p.y0, z:zc, len:p.len, hx:p.len / 2, wz:c - a, z0:Math.min(...al), z1:Math.max(...al), quer:!bulk && c - a > 2.7}; };
  const LADER = {main:'mdl', lfwd:'ldlF', laft:'ldlA'};
  const rechteck = it => ({x0:it.x - it.hx, x1:it.x + it.hx, z0:it.z0, z1:it.z1});
  const abstand = (x, z, r) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));

  /* ---------- Schleppzug mit langem Weg aus mehreren Runden ----------
     Jede Fahrt wird gegen die Fahrten der anderen Züge geprüft und wartet, bis der Weg frei ist. */
  const kreise = (zg, o) => { let n = 0; const put = (q, d, r) => { const e = o[n] || (o[n] = [0, 0, 0]); n++; e[0] = q.x + Math.cos(q.h) * d; e[1] = q.z - Math.sin(q.h) * d; e[2] = r; }; put(zg.pose, 0.7, 1.15); put(zg.pose, -0.6, 1.15); zg.wp.forEach(w => { put(w, 0.8, 1.5); put(w, -0.8, 1.5); }); o.length = n; return o; };
  const _k1 = [], _k2 = [];
  function Fuhre(P, key, n, art, alle) { this.P = P; this.key = key; this.n = n; this.art = art || 'dolly'; this.zug = trocken(P, n, art); this.alle = alle || {}; this.pts = null; this.path = null; this.rund = []; this.z = null; this.s = 0; this.zeit = 0; this.leg = null; this.platz = -1; }
  Fuhre.prototype = {
    runde:function (typ) { const a = this.path ? this.path.len : 0, q = this.P.pts[typ]; this.pts = this.pts ? this.pts.concat(q.slice(1)) : q.slice(); this.path = new M.Path(this.pts); const r = {typ, a, b:this.path.len}; this.rund.push(r); return r; },
    merke:function () { return {pts:this.pts, path:this.path, rund:this.rund.slice(), k:this.z && this.z.k.slice(), s:this.s, zeit:this.zeit, leg:this.leg, platz:this.platz}; },
    zurueck:function (m) { this.pts = m.pts; this.path = m.path; this.rund = m.rund.slice(); if (m.k) this.z.k = m.k.slice(); else this.z = null; this.s = m.s; this.zeit = m.zeit; this.leg = m.leg; this.platz = m.platz; },
    punkt:function (r, j, x, z) { const m = this.path.near(x, z, r.a, r.b); return this.zug.finde(this.path, j, x, z, Math.max(r.a, m - 10), Math.min(r.b + 30, m + 10)); },
    dock:function (r) { return this.zug.finde(this.path, 0, SU, this.P.site.z, r.a - 14, r.a + 26); },
    dockEnde:function () { const r = this.rund[this.rund.length - 1]; return this.zug.finde(this.path, 0, SU, this.P.site.z, r.b - 10, r.b + 26); },
    warte:function (r) { return this.path.near(SU, r.typ === 'L' ? this.P.warteL : this.P.warteR, r.a, r.a + 90); },
    start:function (s) { this.s = s; this.z = new M.Zahl(s); this.zeit = 0; },
    form:function (d) { const ta = d < 12 ? 1.2 : 2.4, T = d / (d < 12 ? 3.4 : d < 40 ? 5.6 : 7.8) + ta; return [T, Math.min(0.5, ta / T)]; },
    dauer:function (d) { return this.form(d)[0]; },
    fahre:function (t0, s) { const d = s - this.s; if (d < 0.01) return Math.max(t0, this.zeit); const f = this.form(d); this.z.zu(t0, t0 + f[0], s, f[1]); this.s = s; this.zeit = t0 + f[0]; return this.zeit; },
    // Berührt die Fahrt einen anderen Zug? bis: so lange bleibt er danach stehen
    stoss:function (t0, s1, bis) { const s0 = this.s, f = this.form(Math.max(0.01, s1 - s0)), tn = t0 + f[0] + 1; let t1 = tn; if (bis > tn) for (const k in this.alle) { const g = this.alle[k]; if (g !== this && g.z) t1 = Math.max(t1, Math.min(bis, g.zeit + 1)); }
      for (let t = t0; t <= t1; t += t < t0 + f[0] ? 0.4 : 1) { this.zug.set(this.path, s0 + (s1 - s0) * M.fahr((t - t0) / f[0], f[1]), 0, false); kreise(this.zug, _k1);
        for (const k in this.alle) { const g = this.alle[k]; if (g === this || !g.z) continue; g.zug.set(g.path, g.z.at(t), 0, false); if (Math.hypot(g.zug.pose.x - this.zug.pose.x, g.zug.pose.z - this.zug.pose.z) > 40) continue; kreise(g.zug, _k2); for (const a of _k1) for (const b of _k2) if (Math.hypot(a[0] - b[0], a[1] - b[1]) < a[2] + b[2]) { return true; } } }
      return false; },
    sicher:function (t, s, warte, bis) { if (s - this.s < 0.01) return Math.max(t, this.zeit); for (let w = 0; w <= warte; w += 0.6) if (!this.stoss(t + w, s, bis)) return this.fahre(t + w, s); return null; },
    // nach der letzten Übergabe zurück zur Halle, auf den ersten freien Platz. Wer dort schon wartet, rückt vorher auf
    heim:function (t) { const ab = this.P.zugLang + 2.6; Object.values(this.alle).filter(g => g !== this && g.platz > 0).sort((a, b) => a.platz - b.platz).forEach(g => { for (let i = 0; i < g.platz; i++) if (g.sicher(g.zeit + 0.6, g.dockEnde() - i * ab, 90, 1e4) != null) { g.platz = i; break; } });
      const e = this.dockEnde(); this.leg = {t0:t, vor:this.merke()}; for (let i = 0; i < 3; i++) if (this.sicher(t, e - i * ab, 14, 1e4) != null) { this.platz = i; return; } this.platz = 2; this.fahre(t, e - 2 * ab); },
    wann:function (s, a, b) { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (this.z.at(m) < s) a = m; else b = m; } return b; }
  };

  /* ---------- Film ---------- */
  // Ohne Bild gibt es keine Stücke. Dann rechnet der Film mit zehn gleichen
  const ERSATZ = Array.from({length:10}, (_, i) => ({x:(i % 3) * 0.62 - 0.6, y:0.2 + 0.41 * Math.floor(i / 6), z:(i % 2) * 0.6 - 0.3, w:0.6, h:0.4, d:0.45, ry:0}));
  R.film = (P, mode, items, fest) => {
    const AC = P.AC, g = P.g, D = AC.doors, raus = mode === 'unload', kette = mode === 'chain', site = P.site; P.U = P.U || R.runden(P); fest = fest || [];
    const rang = {main:0, lfwd:1, laft:2, bulk:3}; items = items.slice().sort((a, b) => rang[a.tuer] - rang[b.tuer] || (raus ? b.order - a.order : a.order - b.order));
    const film = {mode, items, P, T:0}, N = items.length, X = {main:P.xM, lfwd:P.xF, laft:P.xA, bulk:P.xB}, H0 = {main:P.hM, lfwd:P.hU, laft:P.hU}, ZP = {main:P.zPM, lfwd:P.zPU, laft:P.zPU}, ZL = {main:P.bahnL, lfwd:P.bahnR, laft:P.bahnR}, hub = g.dolly.deck;
    const hz = {}, bereit = {}, roll = {}, rollW = {main:0, lfwd:0, laft:0}, dabei = {}; items.forEach(it => { dabei[it.tuer] = true; }); ['main', 'lfwd', 'laft'].forEach(k => { hz[k] = new M.Zahl(raus || !dabei[k] ? H0[k] : hub); bereit[k] = 0; roll[k] = new M.Zahl(0); }); const bandZ = new M.Zahl(0);
    // 1. Geometrie je ULD
    items.forEach((it, i) => {
      it.i = i; it.segs = []; it.g = null; if (it.bulk) return; const bel = fest.concat(raus ? items.slice(i + 1) : items.slice(0, i)).filter(b => b.tuer === it.tuer), xd = X[it.tuer], d = D[it.tuer], re = bel.map(rechteck); it.bel = re;
      it.r0 = it.quer ? -H : 0; const kreis = Math.hypot(it.hx, it.wz / 2) + 0.02; it.dreh = !it.quer ? null : it.main && re.every(b => abstand(xd, 0, b) > kreis) ? 'tuer' : 'dolly'; const hx = it.dreh === 'tuer' ? it.wz / 2 : it.hx;
      let lo = d.x0 + 0.03 + hx, hi = d.x0 + d.w - 0.03 - hx; if (lo > hi) lo = hi = (lo + hi) / 2; const nah = Math.abs(it.x - xd) < hx + 0.6; bel.forEach(b => { if (it.main ? b.z1 < it.z0 + 0.02 && it.z > 0.2 : b.z0 > it.z1 - 0.02 && it.z < -0.2) return; if (b.x > it.x) hi = Math.min(hi, b.x - b.hx - hx - 0.01); else lo = Math.max(lo, b.x + b.hx + hx + 0.01); });
      it.xe = lo > hi ? (lo + hi) / 2 : clamp(nah ? it.x : xd, lo, hi); it.zs = it.dreh === 'tuer' || Math.abs(it.z) < 0.2 ? it.z : it.main ? Math.abs(it.z) : -Math.abs(it.z); it.xd = xd; it.hoch = H0[it.tuer];
    });
    // Lage in Laderichtung. o bekommt x, y, z, ry
    const LAGE = {
      dolly:(it, k, o) => { o.x = it.xd; o.y = BODEN + hub; o.z = ZL[it.tuer]; o.ry = it.r0; },
      take:(it, k, o) => { const a = it.dreh === 'dolly' ? 1.6 / 3.8 : 0, q = it.dreh === 'dolly' ? W(k / a) : 0, e = W((k - a) / (1 - a)); o.x = it.xd; o.y = BODEN + hub; o.z = lerp(ZL[it.tuer], ZP[it.tuer], e); o.ry = it.r0 * (1 - q); },
      lift:(it, k, o) => { o.x = it.xd; o.y = BODEN + lerp(hub, it.hoch, W(k)); o.z = ZP[it.tuer]; o.ry = it.dreh === 'dolly' ? 0 : it.r0; },
      door:(it, k, o) => { const a = it.dreh === 'tuer' ? 2.8 / 4.4 : 1, e = W(k / a); o.x = lerp(it.xd, it.xe, W(k / a * 2.2)); o.y = it.y; o.z = lerp(ZP[it.tuer], it.zs, e); o.ry = it.dreh === 'tuer' ? it.r0 * (1 - W((k - a) / (1 - a))) : 0; },
      side:(it, k, o) => { o.x = it.xe; o.y = it.y; o.z = lerp(it.zs, it.z, W(k)); o.ry = 0; },
      roll:(it, k, o) => { o.x = lerp(it.xe, it.x, M.fahr(k, 0.3)); o.y = it.y; o.z = it.z; o.ry = 0; },
      lock:(it, k, o) => { o.x = it.x; o.y = it.y; o.z = it.z; o.ry = 0; }
    };
    const dauer = {take:it => it.dreh === 'dolly' ? 3.8 : 2.2, lift:it => it.main ? 2.8 : 2.2, door:it => it.dreh === 'tuer' ? 4.4 : 2.8, side:it => Math.abs(it.zs - it.z) > 0.05 ? 1.1 : 0, roll:it => Math.abs(it.xe - it.x) > 0.02 ? 0.8 + Math.abs(it.xe - it.x) / 7 : 0, lock:it => it.main ? Math.max(1.9, (raus ? 1.2 : 0.9) + (it.gang || 0) / 2) : 1.2}; // auf dem Hauptdeck so lange, dass Lena den Weg im Gehen schafft
    const seg = (it, k, t0, d, t1, f) => { const q = {k, it, t0, t1:t1 == null ? t0 + d : t1, d:Math.max(1e-3, d)}; q.f = f || ((kk, o) => LAGE[k](it, raus ? 1 - kk : kk, o)); it.segs.push(q); return q; };

    // 2. Züge und Gruppen
    const ZG = {}, gr = [], anz = {L:0, R:0, B:0}; items.forEach(it => { if (it.bulk && !kette) return; const b = it.tuer === 'main' ? 'L' : it.bulk ? 'B' : 'R'; let G = gr[gr.length - 1]; if (!G || G.bahn !== b || G.it.length === (kette ? 1 : 3)) { G = {bahn:b, it:[], nr:anz[b]++}; gr.push(G); } it.g = G; it.j = G.it.length; G.it.push(it); });
    const halt = (f, G, it) => it.bulk ? f.punkt(G.rund, it.j, P.cartK.x, P.cartK.z) : f.punkt(G.rund, it.j, it.xd, ZL[it.tuer]), letzte = {};
    if (!kette) { ['L', 'R'].forEach(b => { if (anz[b]) { const G = gr.find(q => q.bahn === b), f = ZG[b] = new Fuhre(P, b, 3, 'dolly', ZG); G.rund = f.runde(b); G.f = f; f.start(halt(f, G, G.it[0])); } }); const b = anz.L > 1 ? 'L' : anz.R > 1 ? 'R' : null, f = ZG.S = new Fuhre(P, 'S', 3, 'dolly', ZG), r = f.runde(b || 'L'); f.start(b ? f.warte(r) : f.dock(r)); if (b) { const G = gr.filter(q => q.bahn === b)[1]; G.f = f; G.rund = r; } }
    // Den nächsten Zug auf den Warteplatz vor der Kurve holen, am besten ohne Halt an der Halle
    const vor = G => {
      if (!G || G.f) return; const kand = Object.values(ZG).filter(f => !gr.some(q => q.f === f && q.ende == null)).sort((a, b) => (a.leg ? a.leg.t0 : 0) - (b.leg ? b.leg.t0 : 0));
      for (const f of kand) { const m0 = f.merke(), L = f.leg; for (const direkt of L ? [true, false] : [false]) { f.zurueck(direkt ? L.vor : m0); f.leg = null; f.platz = -1; G.rund = f.runde(G.bahn); const m = f.merke(), t0 = direkt ? L.t0 : f.zeit + (f.zeit ? 0.8 : 0); if (f.sicher(t0, f.warte(G.rund), direkt ? 1.2 : 120, 1e4) != null) { G.f = f; G.vor = {m, t0}; return; } } f.zurueck(m0); }
    };
    // Gibt die Zeit zurück, ab der Wagen 0 an der Tür steht
    const rufe = G => {
      const v = letzte[G.bahn], frei = v ? v.ende + 0.5 : 0; letzte[G.bahn] = G; vor(G); let f = G.f, r;
      if (!f) { f = G.f = Object.values(ZG).find(q => !gr.some(x => x.f === q && x.ende == null)) || ZG.S; f.leg = null; G.rund = f.runde(G.bahn); return f.fahre(Math.max(f.zeit, frei), halt(f, G, G.it[0])); }
      const s0 = halt(f, G, G.it[0]); if (f.s > s0 - 0.02) return f.zeit;
      if (G.vor && f.zeit > frei - 1) { const m = f.merke(); f.zurueck(G.vor.m); r = f.sicher(G.vor.t0, s0, 1.2, 0); if (r != null) return r; f.zurueck(m); }
      const t0 = Math.max(f.zeit + (f.zeit ? 0.2 : 0), frei); r = f.sicher(t0, s0, 60, 0); return r != null ? r : f.fahre(t0, s0);
    };
    const rueck = (G, it, t) => { const n = G.it[it.j + 1], f = G.f; if (n) return f.fahre(t + 0.15, halt(f, G, n)); G.ende = t; f.heim(t + 0.25); return 0; };

    // 2b. Lena im Hauptdeck: Wartepunkt neben dem Weg, dann Riegel. Der Weg dazwischen bestimmt, wie lange das Verriegeln dauert
    const haupt = P.xM != null ? items.filter(q => q.main) : [], br = haupt.length ? lok(P.fz.mdl, HINTEN[0], HINTEN[1]) : null; let pfad = null;
    if (haupt.length) {
      haupt.forEach(it => {
        const vor = it.xe - it.x, d = Math.abs(vor) < 0.3 ? 0 : Math.sign(vor), sg = it.z >= 0 ? 1 : -1, kante = it.x + d * it.hx, q3 = it.dreh === 'tuer', quer = Math.abs(it.z) < 0.2, wege = [{x0:it.xe - (q3 ? 1.62 : it.hx), x1:it.xe + (q3 ? 1.62 : it.hx), z0:Math.min(it.zs - (q3 ? it.hx : it.wz / 2), it.z0), z1:9}, {x0:Math.min(it.xe, it.x) - it.hx, x1:Math.max(it.xe, it.x) + it.hx, z0:it.z0, z1:it.z1}]; if (q3) wege.push({x0:it.xe - 1.8, x1:it.xe + 1.8, z0:-1.8, z1:1.8});
        const frei = (q, r) => it.bel.every(b => abstand(q[0], q[1], b) > r) && wege.every(b => abstand(q[0], q[1], b) > r), W1 = P.masseInnen || 2.35, zr = -sg * 1.3;
        const kand = quer ? [[it.x, 1.99], [it.x, -1.99], [kante + d * 1.0, 1.99], [kante + d * 1.0, -1.99], [it.x - 1.2, -1.99], [it.x + 1.2, -1.99]] : [[it.x + d * 0.9, zr], [kante + d * 1.5, zr], [it.x, zr], [P.xM, -1.45], [P.xM + 1.2, -1.45], [P.xM - 1.2, -1.45]];
        const w = kand.find(q => frei(q, quer ? 0.24 : 0.34)); it.warte = w ? {x:w[0], z:clamp(w[1], -W1, W1), y:P.yM} : {x:br[0], z:br[1], y:P.yM, aussen:true};
        it.riegel = d ? {x:kante + d * 0.48, z:clamp(it.z, -1.3, 1.3), h:d > 0 ? PI : 0} : {x:it.x, z:it.z1 + 0.5, h:H}; if (!d && quer) it.riegel = {x:it.x, z:w && w[1] < 0 ? -2.02 : 2.02, h:w && w[1] < 0 ? -H : H};
      });
      const gerade = (a, b, bel) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25); for (let i = 1; i < n; i++) { const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n); if (bel.some(r => abstand(x, z, r) < 0.3)) return false; } return true; };
      // Weg um stehende ULD herum: gerade, über Eck oder durch den Türraum
      const weg = (a, b, bel) => { if (gerade(a, b, bel)) return [b]; const E = [{x:b.x, z:a.z}, {x:a.x, z:b.z}]; for (const e of E) if (gerade(a, e, bel) && gerade(e, b, bel)) return [e, b]; for (const z of [1.3, -1.3, 0, 1.99, -1.99]) for (const x of [b.x, P.xM]) { const p = {x:a.x, z}, q = {x, z}, r = {x, z:b.z}; if (gerade(a, p, bel) && gerade(p, q, bel) && gerade(q, r, bel) && gerade(r, b, bel)) return [p, q, r, b]; } return [b]; };
      const AN = {x:P.xM - 0.95, z:P.zM - 0.1}, AA = {x:P.xM - 1.15, z:P.zM + 1.95}, draus = p => p.z > P.zM + 0.6;
      pfad = (da, q, bel) => { const w = draus(da) && !draus(q) ? [AA, AN].concat(weg(AN, q, bel)) : draus(q) && !draus(da) ? weg(da, AN, bel).concat([AA, q]) : weg(da, q, bel); let l = 0, a = da; w.forEach(p => { l += Math.hypot(p.x - a.x, p.z - a.z); a = p; }); return {w, l}; };
      haupt.forEach(it => { const bel = it.bel.concat([rechteck(it)]); it.gang = (raus ? pfad(it.riegel, it.warte, bel) : pfad(it.warte, it.riegel, bel)).l; });
    }

    // 3. Ablauf
    let t = 0.5, an = 0, shut = null; const einzeln = kette && N === 1;
    if (kette) shut = ZG.S = new Fuhre(P, 'S', 1, items[0] && items[0].bulk ? 'wagen' : 'dolly');
    const laden = (it, ab) => { // vom Dolly bis zur Position. ab: die ULD steht auf dem Dolly an der Tür
      const k = it.tuer, dr = Math.abs(ZL[k] - ZP[k]), dd = Math.abs(ZP[k] - it.zs); let q = seg(it, 'take', ab, dauer.take(it)), a = q.t1; roll[k].zu(a - 2.2, a, rollW[k] += dr); it.gabe = a;
      q = seg(it, 'lift', a + 0.1, dauer.lift(it)); hz[k].zu(q.t0, q.t1, it.hoch); a = q.t1; q = seg(it, 'door', a, dauer.door(it)); const m = q.t0 + 2.8 * 0.62; roll[k].zu(q.t0, q.t0 + 2.8, rollW[k] += dd); hz[k].zu(m, m + 2.6, hub); bereit[k] = m + 2.6; a = q.t1;
      ['side', 'roll', 'lock'].forEach(w => { const d = dauer[w](it); if (d > 0) { q = seg(it, w, a, d); a = q.t1; } }); return a;
    };
    // Lose Fracht über das Band. wg ist der Wagen, von dem oder auf den geladen wird
    const band = (it, ab, wg) => {
      it.teile = it.teile || ERSATZ; it.n = it.teile.length; const b = it.band = R.bandPlan(P, it, raus, wg, kette ? P.bulkPlatz.ninaK : P.bulkPlatz.nina), q = seg(it, 'belt', ab, b.ges, null, (kk, o) => { LAGE.lock(it, 1, o); o.stk = kk * b.ges; }); b.t0 = q.t0; bandZ.zu(q.t0 + b.lauf[0], q.t0 + b.lauf[1], (raus ? -1 : 1) * b.weit, b.an);
      if (raus) return q.t1; return seg(it, 'lock', q.t1, 1.4, null, (kk, o) => { LAGE.lock(it, 1, o); o.stk = 1e6; }).t1;
    };
    items.forEach((it, i) => {
      const k = it.tuer, G = it.g; it.t0 = t;
      if (kette) {
        G.f = shut; G.rund = shut.runde(G.bahn); let sD = shut.dock(G.rund), dA = 0; if (it.bulk && i) { const zb = trocken(P, 1, 'wagen'); shut.zugB = zb; sD = zb.finde(shut.path, 0, SU, site.z, G.rund.a - 14, G.rund.a + 26); }
        if (i === 0) shut.start(sD); else { dA = shut.fahre(items[i - 1].gabe + 0.25, sD); if (it.bulk) { const sN = G.rund.a - 16; shut.tausch = shut.wann(sN, items[i - 1].gabe, dA); } }
        const st = site.stationen[2 - i % 3], wa = site.waage, y0 = BODEN + site.hoch; it.st = st; let q;
        if (!it.bulk) {
          const hd = it.handplan = R.handplan(P, it, einzeln), nz = it.netz = hd.netz, nd = nz.vor + nz.d + nz.nach;
          q = seg(it, 'build', t, hd.T, null, (kk, o) => { o.x = st; o.y = y0; o.z = site.z; o.ry = 0; o.bau = kk; o.sich = 0; o.hand = hd.lage(kk * hd.T); }); q = seg(it, 'net', q.t1, nd, null, (kk, o) => { o.x = st; o.y = y0; o.z = site.z; o.ry = 0; o.sich = clamp((kk * nd - nz.vor) / nz.d, 0, 1); });
          q = seg(it, 'gauge', q.t1, (wa - st) / 2.2 + 1.2, null, (kk, o) => { o.x = lerp(st, wa, M.fahr(kk, 0.2)); o.y = y0; o.z = site.z; o.ry = 0; }); it.lehre = [q.t0, q.t1];
          const a = q.t1, dw = 1.7, dt = it.quer ? 0 : 1.6, dr = 2.4, ro = Math.max(a + dw + dt, dA + 0.3), ges = ro + dr - a; q = seg(it, 'weigh', a, ges, null, (kk, o) => { const u = kk * ges, e = W((u - (ro - a)) / dr); o.x = lerp(wa, SU, e); o.y = BODEN + lerp(site.hoch, hub, e); o.z = site.z; o.ry = it.quer ? 0 : H * W((u - dw) / 1.6); }); it.waage = [a, a + dw]; it.rollDock = [ro, ro + dr]; it.auf0 = it.wiegEnde = q.t1;
        } else { q = seg(it, 'weigh', Math.max(t, dA), 2.6, null, (kk, o) => { o.x = SU; o.z = site.z; o.y = BODEN; o.ry = H; o.stk = 0; }); it.waage = [q.t0, q.t0 + 1.6]; it.auf0 = q.t0; if (i) { const zz = shut.zug; shut.zug = shut.zugB; shut.zugA = zz; } }
        let a = q.t1; const s1 = halt(shut, G, it), t1 = shut.fahre(a + 0.2, s1); let wg = null; if (it.bulk) { shut.zug.set(shut.path, s1, 0, false); wg = Object.assign({}, shut.zug.wp[0]); if (shut.zugA) shut.zug = shut.zugA; } q = seg(it, 'drive', a, t1 - a); q.zug = true; a = t1;
        if (it.bulk) { a = band(it, a + 0.2, wg); it.gabe = a; } else { q = seg(it, 'dolly', a, Math.max(0.5, bereit[k] - a)); q.zug = true; a = laden(it, q.t1); }
        t = a + 0.25; it.t1 = a; return;
      }
      if (it.bulk) { if (raus) t = seg(it, 'lock', t, 1.2, null, (kk, o) => { LAGE.lock(it, 1, o); o.stk = -1e6; }).t1; t = band(it, t + 0.2, P.cart) + 0.25; it.t1 = t - 0.25; return; }
      if (it.j === 0) { an = rufe(G); vor(gr.slice(gr.indexOf(G) + 1).find(q => !q.f)); }
      if (!raus) { const q = seg(it, 'dolly', t, Math.max(0.6, an + 0.3 - t, bereit[k] + 0.1 - t)); q.zug = true; const e = laden(it, q.t1); an = rueck(G, it, it.gabe); t = e + 0.15; it.t1 = e; }
      else {
        let a = t, q; const dr = Math.abs(ZL[k] - ZP[k]), dd = Math.abs(ZP[k] - it.zs); ['lock', 'roll', 'side'].forEach(w => { const d = dauer[w](it); if (d > 0) { q = seg(it, w, a, d); a = q.t1; } }); a = Math.max(a, bereit[k] - 0.3); q.t1 = a; q = seg(it, 'door', a, dauer.door(it)); roll[k].zu(q.t1 - 2.8, q.t1, rollW[k] -= dd); a = q.t1;
        const dl = dauer.lift(it); q = seg(it, 'lift', a, dl, Math.max(a + dl + 0.1, an + 0.25)); hz[k].zu(a, a + dl, hub); a = q.t1; q = seg(it, 'take', a, dauer.take(it)); roll[k].zu(q.t0, q.t0 + 2.2, rollW[k] -= dr); const m = q.t0 + (it.dreh === 'dolly' ? 3.6 : 2.05); if (items[i + 1] && items[i + 1].tuer === k) { hz[k].zu(m, m + 2.6, it.hoch); bereit[k] = m + 2.6; } it.auf0 = q.t1; q = seg(it, 'dolly', q.t1, 0.5); q.zug = true; it.gabe = q.t1; an = rueck(G, it, it.gabe); t = q.t1 + 0.15; it.t1 = q.t1;
      }
    });
    film.T = t + 1.5; film.zuege = ZG; if (kette && N) { const l = items[N - 1]; if (shut.zugB) shut.zug = shut.zugB; const s = shut.dockEnde(); if (shut.zugA) shut.zug = shut.zugA; shut.fahre(l.gabe + 0.25, s); }
    // ULD auf dem Dolly erscheinen und verschwinden hinter der Halle
    items.forEach((it, i) => { const f = it.g && it.g.f, r = it.g && it.g.rund; if (kette || !f) return; if (!raus) { const s = r.a - 13; it.ab = f.z.at(0) >= s ? -1 : f.wann(s, 0, it.t0 + 60); } else { const s = r.b - 13; it.bis = f.z.at(1e8) >= s ? f.wann(s, it.t0, film.T + 400) : 1e9; } });
    if (kette) items.forEach((it, i) => { const g3 = Math.floor(i / 3) * 3; it.ab = g3 === 0 ? -1 : items[g3 - 1].auf0 + 3; });

    // 4. Lena im Hauptdeck: Wartepunkt neben dem Weg, dann Riegel
    let lenaAuf = null;
    if (haupt.length) {
      const lena = new Gang(P.xM, P.zM - 1.1, 0, P.yM);
      const geheZu = (q, tEnde, bel, act) => { if (Math.hypot(q.x - lena.x, q.z - lena.z) < 0.06) return; const f = pfad({x:lena.x, z:lena.z}, q, bel), pts = f.w.map(p => [p.x, p.z]); pts[pts.length - 1][2] = q.y == null ? P.yM : q.y; lena.geh(pts, clamp(f.l / Math.max(0.3, tEnde - lena.t - 0.35), 1.35, 3.0), act); };
      const w0 = raus ? haupt[0].riegel : haupt[0].warte; lena.x = w0.x; lena.z = w0.z; lena.h = raus ? w0.h : M.heading(P.xM - w0.x, P.zM - w0.z);
      haupt.forEach(it => { const S1 = n => it.segs.find(q => q.k === n), tuer = S1('door'), ro = S1('roll') || S1('side') || tuer, lo = S1('lock'), w = it.warte, r = it.riegel, selbst = it.bel.concat([rechteck(it)]);
        if (!raus) { geheZu(w, tuer.t0 - 0.2, it.bel); const zu = M.heading(P.xM - lena.x, P.zM - lena.z); if (tuer.t0 > lena.t) lena.steh(tuer.t0 - lena.t, 'warten', zu); if (ro.t1 - 0.35 > lena.t) lena.steh(ro.t1 - 0.35 - lena.t, 'zeigen', zu); geheZu(r, lo.t1 - 0.9, selbst); lena.steh(Math.max(0.9, lo.t1 - lena.t), 'riegel', r.h); }
        else { geheZu(r, lo.t0, selbst); if (lena.t < lo.t0) lena.steh(lo.t0 - lena.t, 'stehen', r.h); lena.steh(0.95, 'riegel', r.h); geheZu(w, lo.t1 + 0.1, selbst); const zu = M.heading(P.xM - lena.x, P.zM - lena.z); lena.steh(Math.max(0.1, tuer.t1 - 0.6 - lena.t), 'zeigen', zu); }
      });
      lena.steh(1e4, 'warten'); lenaAuf = lena.sp;
    }

    // 4b. Palettenbauer im Lager. Erik und Fatma legen einige Stücke von Hand auf, der Rest kommt im Zeitraffer. Netz, Gurte und Türen machen beide
    const bau = kette ? R.palettenbauer(P, items) : null, jana = kette ? R.pruefer(P, items) : null, carina = kette ? R.aufsicht(P, items) : null;

    // 5. Zeitpunkt auswerten
    const alleSegs = []; items.forEach(it => it.segs.forEach(q => alleSegs.push(q))); alleSegs.sort((a, b) => a.t0 - b.t0); film.segs = alleSegs; const _cur = {}, _m = {}, bulkIt = items.find(q => q.bulk);
    const segAt = u => { let a = 0, b = alleSegs.length - 1; if (b < 0 || u < alleSegs[0].t0) return null; while (a < b) { const m = (a + b + 1) >> 1; if (alleSegs[m].t0 <= u) a = m; else b = m - 1; } return alleSegs[a]; };
    film.segAt = segAt;
    film.at = (u, S) => {
      R.turn(P, u, S); u = clamp(u, 0, film.T); const z = S.fz; if (kette) stapler(u, z.fork); if (AC.cargoMain) { z.mdl.hm = hz.main.at(u); z.mdl.roll = roll.main.at(u); } z.ldlF.hm = hz.lfwd.at(u); z.ldlF.roll = roll.lfwd.at(u); z.ldlA.hm = hz.laft.at(u); z.ldlA.roll = roll.laft.at(u); z.belt.run = bandZ.at(u); if (kette) S.cart.vis = false;
      // Züge
      ['L', 'R', 'S'].forEach(k => { const f = ZG[k], q = S.zug[k]; if (!f) { if (k !== 'S') zugStand(P, S, k, k === 'L' ? 'w1' : 'w2', P.stand[k === 'L' ? 'w1' : 'w2']); return; } const nach = f.tausch != null && u >= f.tausch, zg = f.jetzt = nach ? f.zugB : f.zug; q.path = f.path; q.s = f.z.at(u); q.n = f.n; q.art = nach ? 'wagen' : f.art; zg.set(f.path, q.s, 0, false); });
      // Ladung
      const sg = segAt(u); items.forEach((it, i) => {
        const o = S.uld[i] || (S.uld[i] = {}); o.id = it.id; o.it = it; o.vis = true; o.bau = 1; o.sich = 1; o.zug = null; o.stk = null; o.hand = null; const a = it.segs[0], b = it.segs[it.segs.length - 1]; let q = null;
        if (it.bulk) { LAGE.lock(it, 1, o); o.stk = -1e6; if (u >= b.t1) o.stk = 1e6; else if (u >= a.t0) { q = b; for (const s of it.segs) if (u < s.t1) { q = s; break; } if (q.k === 'belt' || q.k === 'lock') q.f(clamp((u - q.t0) / q.d, 0, 1), o); } R.stuecke(P, it, o, kette && S.zug.S.art === 'wagen' ? ZG.S.jetzt.wp[0] : kette ? null : P.cart); return; }
        if (u < a.t0) { if (raus) return LAGE.lock(it, 1, o); if (kette) { o.vis = u >= it.ab; o.x = it.st; o.y = BODEN + site.hoch; o.z = site.z; o.ry = 0; o.bau = 0; o.sich = 0; return; } o.vis = u >= it.ab; q = {zug:true}; }
        else if (u >= b.t1) { if (!raus) return LAGE.lock(it, 1, o); o.vis = u < it.bis; q = {zug:true}; }
        else { q = b; for (const s of it.segs) if (u < s.t1) { q = s; break; } }
        if (q.zug) { const f = it.g.f, w = f.jetzt.wp[kette ? 0 : it.j]; o.x = w.x; o.z = w.z; o.y = BODEN + hub; o.ry = w.h + it.r0; o.zug = f.key; o.j = it.j; return; }
        q.f(clamp((u - q.t0) / q.d, 0, 1), o); });
      S.uld.length = N; if (sg) { S.cur = _cur; _cur.it = sg.it; _cur.i = sg.it.i; _cur.k = sg.k; _cur.e = clamp((u - sg.t0) / Math.max(1e-3, sg.t1 - sg.t0), 0, 1); _cur.seg = sg; _cur.t = u; } else S.cur = null;
      leute(u, S, sg); S.cam = R.kamera(P, film, u, S); return S;
    };
    // Wann die Leute an den Ladern arbeiten. Kurze Pausen zählen mit. SCHAU: wann sie einer ULD nachsehen
    const DIENST = {mdl:[], ldlF:[], ldlA:[], haupt:[]}, SCHAU = {mdl:[], ldlF:[], ldlA:[]}, reih = (Z, a, b) => { const z = Z[Z.length - 1]; if (z && a - z[1] < 1.6) z[1] = Math.max(z[1], b); else Z.push([a, b]); };
    items.forEach(it => { if (it.bulk) return; const l = LADER[it.tuer], q = it.segs.filter(s => ['take', 'lift', 'door', 'dolly'].includes(s.k)), z = it.segs.filter(s => ['take', 'lift', 'door'].includes(s.k)); q.forEach(s => reih(DIENST[l], s.t0, s.t1)); SCHAU[l].push([z[0].t0, z[z.length - 1].t1, it.i]); if (it.main) { const h = it.segs.filter(s => !['build', 'net', 'gauge', 'weigh', 'drive'].includes(s.k)); reih(DIENST.haupt, h[0].t0, h[h.length - 1].t1); } });
    const schau = (o, u, l, S) => { for (const z of SCHAU[l]) if (u >= z[0] && u < z[1] + 0.6) { const q = S.uld[z[2]]; o.blick = zuPerson(o, q.x, q.y + 1.0, q.z); o.blickK = W((u - z[0]) / 0.6) * (1 - W((u - z[1]) / 0.6)); return; } };
    function leute(u, S, sg) {
      const L = S.leute, it = sg && sg.it, o = it && S.uld[it.i], z = S.fz;
      [['mdlOp', 'mdl'], ['ldlFOp', 'ldlF'], ['ldlAOp', 'ldlA']].forEach(([id, l]) => { if (l === 'mdl' && !AC.cargoMain) return; dienst(L[id], u, DIENST[l], 'pult', 'warten'); schau(L[id], u, l, S); });
      if (AC.cargoMain) { const q = L.lm; dienst(q, u, DIENST.haupt, 'klemmbrett', 'warten'); q.h = z.mdl.h; schau(q, u, 'mdl', S); }
      if (lenaAuf) person(lenaAuf, u, hole(S, 'inMain'));
      if (bulkIt) R.bandLeute(P, bulkIt, u, S);
      if (kette) halle(u, S, sg, it, o);
    }
    // Lukas bringt zu jeder ULD eine Palette an die Station. Wenn die ULD gewogen ist, holt er sie wieder ab
    const gabel = []; if (kette) items.forEach(it => { if (it.bulk) return; const B = it.segs[0], G = it.segs.find(q => q.k === 'gauge'), f = new R.Stapler(it.st + 3, 2.7); f.holen(Math.max(f.bringen(B.t0 - 0.5) + 1, G.t1)); gabel.push({ab:gabel.length ? B.t0 - 0.6 : -1e9, f}); });
    const stapler = (u, o) => { let f = null; for (const g of gabel) if (u >= g.ab) f = g.f; (f || vorne).at(f ? u : 0, o); }, vorne = new R.Stapler(site.stationen[2], 2.7);
    const wegB = (q, w) => W((q - w) / 0.8); // Schiebebleche fahren in 0.8 s aus und ein
    function halle(u, S, sg, it, o) {
      const c = hole(S, 'chk'), g = it && it.lehre, sx = it && it.st; S.halle.roll = 0; S.halle.lehre = 'aus'; S.halle.waage = null;
      person(bau.a.sp, u, hole(S, 'bld1')); person(bau.b.sp, u, hole(S, 'bld2')); person(carina, u, hole(S, 'bsup'));
      const B = S.halle.bleche = [0, 0, 0, 0, 0, 0]; items.forEach(q => { if (q.bulk || u < q.ab) return; const k = site.stationen.indexOf(q.st) * 2, v = q.blech * wegB(u, q.ab) * (1 - wegB(u, q.lehre[0] + 0.75)); B[k] = Math.max(B[k], v); B[k + 1] = B[k]; });
      { const j = it && it.jana; person(jana, u, c); if (j && o) { const bk = Math.max(W((u - j[0]) / 0.6) * (1 - W((u - j[1] + 0.4) / 0.4)), W((u - j[2]) / 0.6) * (1 - W((u - j[3] + 0.4) / 0.4))); if (bk > 0) { c.blick = zuPerson(c, o.x, o.y + 1.2, o.z); c.blickK = bk; } } }
      if (!sg) return;
      if (g && u >= g[0] && u < g[1] + 0.8) { const xx = o.x; if (xx > site.lehre - 1.9 && xx < site.lehre + 1.9) S.halle.lehre = it.passt === false ? 'rot' : 'ok'; S.halle.roll = xx - sx; }
      if (it.waage && u >= it.waage[0] && u < (it.rollDock ? it.rollDock[1] : it.waage[1] + 1)) { const w = W((u - it.waage[0]) / 1.4), g = it.kg || 0; S.halle.waage = w < 1 ? Math.min(g, Math.round(g * w / 5) * 5) : Math.round(g); } if (it.rollDock && u > it.rollDock[0] && u < it.rollDock[1]) S.halle.roll = o.x - sx;
    }
    return film;
  };

  // Jana geht mit jeder ULD von der Konturlehre zur Waage und danach zurück an ihr Pult. it.jana sagt, von wann bis wann sie an der Lehre und an der Waage steht
  R.pruefer = (P, items) => {
    const s = P.site, z = s.z + 2.75, x0 = s.waage - 1.2, x1 = s.lehre + 1.3, x2 = s.waage - 0.6, g = new Gang(x0, z, H);
    items.forEach(it => { if (!it.lehre) return; const [g0, g1] = it.lehre, wann = x => { let a = 0, b = 1; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (lerp(it.st, s.waage, F(m, 0.2)) < x) a = m; else b = m; } return g0 + a * (g1 - g0); }, an = wann(s.lehre - 2.2), ab = wann(s.lehre + 1.9), j = it.jana = [];
      g.bis(Math.max(g0, an - 2.8), 'klemmbrett'); g.geh([[x1, z]], clamp(Math.abs(x1 - g.x) / Math.max(0.5, an - g.t - 0.9), 1.2, 1.7), 'klemmbrett').steh(0.5, 'klemmbrett', H); j.push(g.t); g.bis(an, 'klemmbrett').steh(Math.max(1.4, ab - g.t), 'pruefen'); j.push(g.t);
      g.geh([[x2, z]], 1.5, 'klemmbrett').steh(0.5, 'klemmbrett', H); j.push(g.t); g.bis(it.wiegEnde, 'klemmbrett'); j.push(g.t); g.schritt(x0, z, H, 'klemmbrett', 1.2); });
    g.bis(1e6, 'klemmbrett'); return g.sp;
  };
  // Carina steht im Film vorne an der Ecke der Halle, dort läuft sie nicht durchs Bild. Ist eine ULD gewogen, gibt sie sie mit dem Daumen für das Vorfeld frei
  R.aufsicht = (P, items) => {
    const s = P.site, x = s.halle ? s.halle.x1 - 2.4 : -30.4, z = s.halle ? s.halle.z1 - 3.4 : 57.6, h0 = M.heading(-1, -0.95), h1 = M.heading(s.dolly - 1 - x, s.z - z), g = new Gang(x, z, h0);
    items.forEach(it => { if (it.lehre) g.bis(it.wiegEnde - 1.8, 'tablet').schritt(x + 0.1, z - 0.05, h1).bis(it.wiegEnde - 0.2, 'warten').steh(1.9, 'daumen').schritt(x, z, h0); });
    g.bis(1e6, 'tablet'); return g.sp;
  };

  /* ---------- Aufbau im Lager: Stücke von Hand, Netz, Gurte, Türen ----------
     Erik (0) und Fatma (1) haben je einen Rollwagen auf der Bühne. An der Palette stehen beide Wagen vorne, am Container einer vorne und einer hinten an der offenen Seite.
     GASSE ist der freie Weg auf der Bühne neben der ULD, ab Mitte der Bahn. Bei x = Station + UEBER geht es über die Trittbleche auf die andere Seite */
  const GASSE = 1.845, UEBER = 2.2, STEH = 0.42, BLATT = 0.5; // so weit stehen sie vor der Vorderseite vom Stück und vor dem Türblatt
  // Boden in der Halle. Bühne und Schiebebleche liegen auf einer Höhe, die Trittbleche 6 cm tiefer. [für die Füße, weich für den Körper]
  R.hallenboden = (s, st, blech) => { const B = s.buehne, yB = BODEN + B.y, yT = BODEN + s.hoch; return [(x, z) => Math.abs(z - s.z) >= B.innen - (Math.abs(x - st) < 1.85 ? blech : 0) ? yB : yT, (x, z) => lerp(yT, yB, W((Math.abs(z - s.z) - B.innen + blech * (1 - W((Math.abs(x - st) - 1.6) / 0.5)) + 0.3) / 0.6))]; };
  /* it.halb ist die halbe Länge der ULD selbst, it.len die Länge vom Platz im Flugzeug. it.hand kommt aus cargo3d: von und nach im Raum der ULD, w h d, wer, zeit [absetzen, liegt] als Anteil der Bauzeit, vorn: was in Augenhöhe am weitesten vorsteht.
     Gibt {T Bauzeit, S [Erik, Fatma] Spur mit Stücken oder null, um [Weg danach], netz Zeiten vom Sichern, lage(t)} */
  R.handplan = (P, it, einzeln) => {
    const s = P.site, T = A.hand, G = s.buehne.wagen, st = it.st, y0 = BODEN + s.hoch, yD = BODEN + s.buehne.y, b1 = it.wz / 2, vorn = Math.max(b1, it.vorn || 0), hinten = Math.max(b1, it.hinten || 0), hl = it.halb || it.len / 2, zM = s.z, con = it.con, hand = it.hand || [];
    it.blech = clamp(s.buehne.innen - b1 - 0.05, 0, 0.6); const O = it.orte = {yD, zurueck:[clamp(Math.max(1.92, vorn + 0.55), 0, 2.62), clamp(Math.max(1.92, hinten + 0.55), 0, 2.62)]}, boden = it.boden = R.hallenboden(s, st, it.blech), hat = [0, 1].map(w => hand.some(h => (h.wer || 0) === w));
    const vz = [1, -1], vL = 1.2, vF = 1.35, zv = zM + Math.max(b1 + 0.75, vorn + 0.35), ort = (x, z, h) => ({x, z, h});
    const amWagen = [0, 1].map(w => Math.max(con ? 0.66 : 0.72, STEH + hand.reduce((m, h) => (h.wer || 0) === w ? Math.max(m, con ? h.w : h.d) : m, 0) / 2)); // Abstand zur Mitte vom Rollwagen
    // Platz am Anfang und Platz beim Sichern. Hinten an der Palette wartet Fatma neben der Ecke, bis kein Stück mehr kommt
    O.warte = ort(st + 2.02, zM - 1.76, M.heading(-1.6, 1.2)); O.heim = con ? vz.map((q, w) => ort(st + G.x, zM + q * (G.z - amWagen[w]), M.heading(-1.1, -q * 1.5))) : [ort(st - 1.15, zv, H), hat[1] ? ort(st + 1.15, zv, H) : it.leer ? ort(st + 1.2, zM - 2.0, M.heading(-1.2, 1.6)) : O.warte];
    O.zuseher = vz.map(q => ort(st + hl + 0.55, zM + q * 1.95, M.heading(-0.3, -q * 1.2))); O.netz = !con ? [ort(it.leer ? st - 0.28 * it.len : st - 0.7, zM + vorn + (it.leer ? 0.40 : 0.52), H), ort(it.leer ? st + 0.28 * it.len : st + 0.6, zM - hinten - (it.leer ? 0.40 : 0.52), -H)] : vz.map(q => ort(st + hl + 0.52, zM + q * 1.27, M.heading(-0.36, -q * 0.62)));
    const J = hand.map(h => { const w = h.wer || 0, q = vz[w], vy = y0 + h.von.y, ny = y0 + h.nach.y, tief = con ? h.w : h.d, hoch = Math.max(yD + 0.72 + h.h / 2, vy + 0.05, ny + 0.10);
      const A1 = con ? ort(st + h.von.x, zM + h.von.z - q * amWagen[w], -q * H) : ort(st + h.von.x + q * amWagen[w], zM + h.von.z, w ? 0 : PI), B1 = con ? ort(st + Math.max(h.nach.x + h.w / 2 + STEH, hl + 0.34), zM + h.nach.z, -q * PI) : ort(st + h.nach.x, zM + Math.max(h.nach.z + h.d / 2 + STEH, (h.vorn || vorn) + 0.32, b1 + 0.28), H);
      return {wer:w, A:A1, B:B1, von:{x:st + h.von.x, y:vy, z:zM + h.von.z, ry:h.von.ry, rz:0}, nach:{x:st + h.nach.x, y:ny, z:zM + h.nach.z, ry:0, rz:0}, w:h.w, h:h.h, d:h.d, vor:0.26 + tief / 2, hoch, heb:clamp((hoch - vy) / 1.1, 0.4, 0.9), gr:0.35, nahe:clamp(tief / 2 - 0.10, 0, 0.2), schub:true, schraeg:W((0.95 - ny - h.h / 2 + yD) / 0.25), los:0.1, zeit:h.zeit}; }), JP = [0, 1].map(w => J.filter(j => j.wer === w));
    let Z = Math.max(it.bauzeit || (con ? 8 : 8.5), einzeln ? (con ? 9 : 12) : 0);
    JP.forEach((L, w) => L.forEach((j, m) => { j.tr = Math.max(T.dauer(j.A, j.B, vL), j.heb + 0.1); const vor = m ? L[m - 1] : null; Z = Math.max(Z, vor ? (0.06 + T.dauer(vor.B, j.A, vF) + 0.12 + j.gr + j.tr) / (j.zeit[0] - vor.zeit[1]) : (0.15 + T.dauer(O.heim[w], j.A, vF) + 0.12 + j.gr + j.tr) / j.zeit[0]); }));
    J.forEach(j => { j.ab = (j.zeit[1] - j.zeit[0]) * Z; j.t = j.zeit[0] * Z - j.tr - j.gr; });
    // Nach dem letzten Stück: Türen am Kühlcontainer zuschieben (tb), an der Palette geht Fatma um das Ende herum nach hinten
    const tb = [0, 1].map(w => { const t = (it.tueren || []).find(t => t.s === vz[w]); return t ? {x:st + t.x, z:zM + t.z, y:y0 + t.y, s:t.s, r:t.b - (it.tueren.length > 1 ? 0.42 : 0.24), ra:t.b - 0.24, b:t.b, auf:t.auf} : null; }), um = [0, 1].map(w => { const q = vz[w], t = tb[w]; if (t) { const o = R.amTuerblatt(t, t.auf, {}); return {pts:(JP[w].length ? [[t.x + 0.42, t.z + q * Math.min(0.9, t.b * 0.66)]] : []).concat([[t.x + 0.36, t.z + q * (t.b + 0.27)], [t.x - 0.5, t.z + q * (t.b + 0.27)]]), ort:o}; } return !con && w && hat[1] ? {pts:[[st + 2.15, zM + 1.55], [st + 2.15, zM - 1.5], [O.warte.x, O.warte.z]], ort:O.warte} : null; });
    const aus = J.map(() => ({})), S = JP.map((L, w) => L.length ? T.traeger(L, {heim:O.heim[w], ende:um[w] ? false : it.kalt ? O.zuseher[w] : O.netz[w], ruhe:'warten', frei:'stehen', last:'fassen', vL, vF, hoehe:boden[1]}) : null);
    // Wann sind beide so weit? Danach richtet sich der Beginn vom Sichern
    const da = [0, 1].map(w => { const l = JP[w], e = l.length ? l[l.length - 1].B : O.heim[w], t = S[w] ? S[w].t1 : 0.3, u = um[w]; if (!u) return t; const p = new M.Path([[e.x, e.z]].concat(u.pts).map(p => [p[0], p[1], 0.45])), c = p.at(p.len, {}); return t + p.len / 1.45 + 0.35 + T.dauer(ort(c.x, c.z, u.ort.h + 1.2), u.ort, 1.35); }), spaet = Math.max(da[0], da[1]) - Z;
    // Am Kühlcontainer verriegeln sie 1.6 s lang und treten zur Seite, bevor er losrollt
    const seite = Math.max(...tb.map((t, w) => t ? T.dauer(R.amTuerblatt(t, 0, {}), ort(Math.min(t.x + 0.42, st + hl + 0.38), zM + vz[w] * O.zurueck[w], vz[w] * H), 1.35) : 0));
    const netz = it.kalt ? {vor:Math.max(1.2, spaet + 0.5), d:3.2, nach:1.6 + Math.max(0, seite - 0.4)} : con ? {vor:Math.max(1.3, spaet), d:2.0, nach:0.6} : it.leer ? {vor:0.6, d:3.0, nach:0.3} : {vor:Math.max(1.0, spaet + (um[1] ? 1.2 : 0)), d:einzeln ? 4.4 : 3.4, nach:0.3};
    // Lage der Stücke im Raum der ULD
    return {T:Z, S, um, tb, netz, lage:t => { if (!J.length) return null; J.forEach((j, m) => { const a = aus[m]; S[j.wer].lage(j, t, a); a.x -= st; a.y -= y0; a.z -= zM; }); return aus; }};
  };
  // Wer ein Türblatt zuschiebt, geht außen hinter ihm her. t {x, z Angel, s Seite der Angel, r Abstand der Hände von der Angel, ra dasselbe bei offener Tür}, w Winkel vom Blatt, 0 ist zu
  const griffR = (t, w) => lerp(t.r, t.ra, W(w / t.auf));
  R.amTuerblatt = (t, w, o) => { const c = Math.cos(w), n = Math.sin(w), v = BLATT, r = griffR(t, w); o.x = t.x + r * n + v * c; o.z = t.z - t.s * r * c + t.s * v * n; o.h = t.s * (PI - w); return o; };
  R.palettenbauer = (P, items) => {
    const s = P.site, yD = BODEN + s.buehne.y, zM = s.z, L = items.filter(q => !q.bulk), O0 = L[0] ? L[0].orte.heim : [{x:s.stationen[2] - 1.15, z:zM + 1.97, h:H}, {x:s.stationen[2] + 1.15, z:zM + 1.97, h:H}], G2 = O0.map(q => new Gang(q.x, q.z, q.h, yD)), S1 = (it, k) => it.segs.find(q => q.k === k), vz = [1, -1]; G2.forEach(g => { g.t = -5; });
    // Blick auf einen Punkt der Welt, weich an von t0 bis t1
    const auf = (t0, t1, f) => (t, o) => { const q = f(t); o.blick = zuPerson(o, q[0], q[1], q[2]); o.blickK = W((t - t0) / 0.6) * (1 - W((t - t1 + 0.6) / 0.6)); };
    L.forEach((it, i) => {
      const O = it.orte, B = S1(it, 'build'), N = S1(it, 'net'), G = S1(it, 'gauge'), y0 = BODEN + s.hoch, st = it.st, hl = it.halb || it.len / 2, hd = it.handplan, nz = it.netz, n0 = N.t0 + nz.vor, ho = it.hochBau || 1.6, nx = L[i + 1];
      const stapel = t => [st, y0 + 0.3 + 0.7 * ho * W((t - B.t0) / B.d), zM], rein = t => [st + hl + 0.1, y0 + 0.75 + 0.15 * Math.sin((t - B.t0) * 1.1), zM - 0.1], weg = t => [st + (s.waage - st) * M.fahr((t - G.t0) / G.d, 0.2), y0 + 1.0, zM], ziel = it.con ? rein : stapel;
      // Zwischendurch vom Klemmbrett hochsehen
      const hoch = (a, b) => (t, o) => { const q = ziel(t), v = (((t - B.t0) % 3.6) + 3.6) % 3.6; o.blick = zuPerson(o, q[0], q[1], q[2]); o.blickK = W((v - 1.2) / 0.5) * (1 - W((v - 2.7) / 0.5)) * W((t - a) / 0.6) * (1 - W((t - b + 0.7) / 0.6)); };
      // Netz: es fällt bei 0.28 bis 0.66 der Zeit, die Hände ziehen in der Haltung von 0.28 bis 0.84. Vorhang am Container entsprechend
      const dN = nz.d * 0.38 / 0.56, tN = n0 + nz.d * 0.28 - 0.28 * dN, dV = nz.d * 1.4, tV = n0 + 0.1 * nz.d - 0.28 * dV, ende = N.t1 - nz.nach;
      G2.forEach((g, w) => {
        const S = hd.S[w], u = hd.um[w], tb = hd.tb[w]; g.auf(it.boden[0], it.boden[1]);
        // Aufbau. Wer nichts trägt, weist ein oder schreibt mit
        if (S) g.bis(B.t0 + S.t0, 'warten').trage(S, B.t0);
        else if (w) g.bis(B.t1 - (it.leer ? 0.6 : 0.9), 'klemmbrett', hoch(B.t0, B.t1 - 0.6));
        else { const z0 = B.t0 + 0.2, z3 = B.t1 - 0.5, f = auf(z0, z3, ziel); g.bis(B.t0 + (it.con ? 0.1 : 0.22) * B.d, 'warten', f).bis(B.t0 + (it.con ? 0.55 : 0.64) * B.d, 'zeigen', f).bis(z3, 'warten', f); }
        if (u) { g.geh(u.pts, 1.45); g.schritt(u.ort.x, u.ort.z, u.ort.h); }
        if (tb) { // Tür zuschieben und verriegeln
          const wn = t => tb.auf * (1 - W((t - n0) / nz.d)), ra = Math.hypot(tb.r, BLATT), t1 = n0 + nz.d + 0.1, tE = n0 + nz.d + 1.6; g.bis(n0 - 0.45, 'warten', auf(g.t, n0, () => [tb.x + 0.1, yD + 1.2, tb.z + tb.s * tb.b * 0.6]));
          g.schiebe(n0 - 0.45, tE, (t, o) => { const a = wn(t), v = Math.abs(wn(t + 0.02) - wn(t - 0.02)) / 0.04 * ra; R.amTuerblatt(tb, a, o); o.y = it.boden[1](o.x, o.z); o.weg = (tb.auf - a) * ra; o.gehen = W(v / 0.35); o.schwung = 0; o.tempo = 1.1; const c = Math.cos(a), n = Math.sin(a), e = W((t - t1) / 0.45), H1 = (r, v, y) => zuPerson(o, tb.x + r * n + v * c, y, tb.z - tb.s * r * c + tb.s * v * n), rr = griffR(tb, a), a1 = H1(lerp(rr + 0.17, tb.b - 0.22, e), lerp(0.03, 0.06, e) + 0.08 * Math.sin(PI * e), lerp(yD + 1.18, tb.y - 0.05 * W((t - t1 - 0.5) / 0.3), e)), a2 = H1(rr - 0.17, 0.03, yD + 1.18); o.hl = tb.s > 0 ? a2 : a1; o.hr = tb.s > 0 ? a1 : a2; o.griff = W((t - n0 + 0.45) / 0.4) * (1 - W((t - tE + 0.4) / 0.36)); });
        } else if (it.kalt) { const f = auf(g.t, N.t1, () => [st + hl, y0 + 1.1, zM]); g.schritt(O.zuseher[w].x, O.zuseher[w].z, O.zuseher[w].h).bis(n0 + nz.d + 1.6, 'warten', f); }
        else {
          if (!it.con && w) { if (S && B.t1 - 0.6 > g.t + 0.3) g.bis(B.t1 - 0.6, 'klemmbrett', hoch(g.t, B.t1 - 0.6)); g.schritt(O.netz[1].x, O.netz[1].z, O.netz[1].h); } else if (!S) g.schritt(O.netz[w].x, O.netz[w].z, O.netz[w].h);
          if (it.con) g.bis(tV, 'warten').bis(tV + dV, 'netz'); else if (it.leer) g.bis(n0 + nz.d * 0.46, 'warten', auf(g.t + 0.2, n0 + nz.d * 0.46, stapel)).bis(ende, 'gurttief'); // leere Paletten: nur Gurte, kein Netz
          else g.bis(tN, 'warten', auf(g.t + 0.2, tN, stapel)).bis(tN + dN, 'netz').bis(ende, 'gurt');
        }
        // Zurücktreten, bevor die ULD rollt und die Bleche einfahren. Dann zur nächsten Station
        const q = vz[w], frei = G.t0 + 1.5; g.schritt(Math.min(g.x, st + hl + 0.38), zM + q * O.zurueck[w], q * H, 'stehen', tb ? 1.35 : 1.1).bis(frei, 'warten', auf(g.t, frei, weg));
        if (nx) { const z = nx.orte.heim[w], e = nx.st < st ? -1 : 1, q1 = z.z > zM ? 1 : -1, xq = nx.st + UEBER, f = R.hallenboden(s, nx.st, nx.blech), pts = [[g.x + e * 0.85, zM + q * GASSE]]; if (q1 !== q) pts.push([xq, zM + q * GASSE], [xq, zM + q1 * GASSE]); else pts.push([z.x - e * 0.6, zM + q * GASSE]); g.auf(f[0], f[1]).geh(pts.concat([[z.x, z.z]]), 1.35).schritt(z.x, z.z, z.h, 'stehen', 1.3); }
      });
    });
    G2[0].bis(1e6, 'warten'); G2[1].bis(1e6, 'klemmbrett'); return {a:G2[0], b:G2[1]};
  };

  /* ---------- Lose Stücke: Wagen, Band, Laderaum ---------- */
  // Plätze auf dem Wagen. Stück n - 1 liegt unten, Stück 0 oben. So kommt beim Laden das oberste zuerst. nah 1 oder -1: auf dieser Seite steht Nina, dorthin rücken die zwei Reihen
  R.wagenPlatz = (P, teile, nah) => { const out = [], L = P.g.wagen.l - 0.24, B = P.g.wagen.b - 0.2, tief = Math.min(B / 2, Math.max(0.3, ...teile.map(q => q.d > B / 2 + 0.03 ? 0 : q.d + 0.02))), reihe = r => nah * (B / 2 - tief * (r ? 0.5 : 1.5)), R2 = [{x:0, y:0, h:0}, {x:0, y:0, h:0}]; for (let i = teile.length - 1; i >= 0; i--) { const q = teile[i], breit = q.d > B / 2 + 0.03, r = breit ? null : R2[0].y + (R2[0].x + q.w > L ? R2[0].h : 0) + R2[0].x * 0.01 <= R2[1].y + (R2[1].x + q.w > L ? R2[1].h : 0) + R2[1].x * 0.01 ? 0 : 1;
      if (breit) { const y = Math.max(R2[0].y + (R2[0].x ? R2[0].h : 0), R2[1].y + (R2[1].x ? R2[1].h : 0)), m = R2[0].x === R2[1].x && R2[0].y === R2[1].y && R2[0].x + q.w <= L; const x = m ? R2[0].x : 0, yy = m ? R2[0].y : y; out[i] = {x:-L / 2 + x + q.w / 2, y:yy + q.h / 2, z:0, ry:0}; R2.forEach(s => { if (!m) s.h = 0; s.y = yy; s.x = x + q.w + 0.03; s.h = Math.max(s.h, q.h); }); }
      else { const s = R2[r]; if (s.x + q.w > L) { s.y += s.h; s.h = 0; s.x = 0; } out[i] = {x:-L / 2 + s.x + q.w / 2, y:s.y + q.h / 2, z:reihe(r), ry:0}; s.x += q.w + 0.03; s.h = Math.max(s.h, q.h); } } return out; };
  // Raum für die Stücke im Rumpf. Große Typen: hinter der Tür, damit vorne Platz für Ali bleibt. A320 und A319: der Raum hinter der Tür ist zu kurz, darum vor der Tür
  R.bulkRaum = (P, p, it) => { const vor = !P.AC.cargoMain, x0 = vor ? p.x0 - 0.12 : P.xB - 0.35, x1 = vor ? P.AC.doors.bulk.x0 - 0.06 : p.x0 + p.len - 0.05; return {x:(x0 + x1) / 2, y:P.yU, z:0, len:Math.max(1.4, x1 - x0), wid:Math.max(1.1, it.wz - 0.15)}; };
  const BD = {gr:0.3, ab:0.45, fahrt:6.5, a:0.04, k:[0.035, 0.985]}; // greifen, ablegen, Fahrt auf dem Band in s, Anfahren, Strecke auf dem Gurt
  const fuss = q => { const c = Math.abs(Math.cos(q.ry || 0)), s = Math.abs(Math.sin(q.ry || 0)); return [(q.w * c + q.d * s) / 2, (q.w * s + q.d * c) / 2]; };
  // Reihenfolge beim Stauen: hinten zuerst, und was trägt vor dem, was darauf liegt. vor: der Raum liegt vor der Tür, dann kommt vorne zuerst
  R.stauFolge = (teile, vor) => {
    const f = teile.map(fuss), unter = teile.map((q, i) => teile.map((r, j) => j).filter(j => j !== i && teile[j].y + teile[j].h / 2 < q.y - q.h / 2 + 0.03 && Math.abs(teile[j].x - q.x) < f[i][0] + f[j][0] - 0.01 && Math.abs(teile[j].z - q.z) < f[i][1] + f[j][1] - 0.01)), da = new Set(), out = [];
    while (out.length < teile.length) { let b = -1, w = -1e9; teile.forEach((q, i) => { if (da.has(i) || unter[i].some(j => !da.has(j))) return; const v = (vor ? -q.x : q.x) + f[i][0] - 0.2 * (q.y - q.h / 2); if (v > w) { w = v; b = i; } }); da.add(b); out.push(b); }
    return out; };
  /* Zeitplan für die losen Stücke. wg ist der Wagen mit x, z, h, heimN der Platz, an dem Nina wartet. Beladen: Nina trägt vom Wagen zum Band, das Band fährt hoch, Ali nimmt ab und staut.
     Entladen: Ali legt auf das Band, unten nimmt Nina ab und packt den Wagen. Die Zeit jedes Stücks kommt aus den Wegen */
  R.bandPlan = (P, it, raus, wg, heimN) => {
    const T = A.hand, hB = P.hB + 0.04, dk = BODEN + P.g.wagen.deck, rm = it.raum || {x:it.x, y:P.yU, z:0}, tl = it.teile, n = tl.length, un = P.bulkPlatz.unten, ali = P.bulkPlatz.ali, vorT = !P.AC.cargoMain, folge = R.stauFolge(tl, vorT), nah = Math.cos(wg.h) > 0 ? 1 : -1, pl = R.wagenPlatz(P, folge.map(i => tl[i]), nah), rand = (P.g.wagen.b / 2 + 0.33) * nah;
    const k0 = gurt(P, hB, BD.k[0], {}), k1 = gurt(P, hB, BD.k[1], {}), cr = Math.cos(k0.rz), bN = {x:P.xB + 0.52, z:Math.min(un[1] - 0.51, P.fz.belt.z - 7.32)}, bA = vorT ? {x:P.xB + 0.45, z:-(P.zB - 0.74)} : {x:P.xB - 0.55, z:-(P.zB - 0.66)}; bN.h = M.heading(k0.x - bN.x, k0.z - bN.z); if (bN.h < 0) bN.h += 2 * PI; bA.h = M.heading(k1.x - bA.x, k1.z - bA.z); let vorn = vorT ? -1e9 : 1e9; const fern = q => 0.2 * W((q.h - 0.30) / 0.2), fernN = q => 0.16 * W((q.h - 0.36) / 0.12); // hohe Stücke halten Ali und Nina weiter weg, sonst steckt der Kopf darin
    const reihe = folge.map((i, m) => { const q = tl[i], s = pl[m], c = lok(wg, s.x, s.z), x = rm.x + q.x, z = rm.z + q.z; vorn = vorT ? Math.max(vorn, x + fuss(q)[0]) : Math.min(vorn, x - fuss(q)[0]); let a = lok(wg, s.x, rand); a = lok(wg, s.x + nah * clamp(bN.x - a[0], -0.3, 0.3), rand); const b = vorT ? {x:Math.min(P.xB + 0.6, vorn + 0.5 + fern(q)), z:clamp(z * 0.7, -0.4, 0.4)} : {x:Math.max(P.xB - 1.7, vorn - 0.5 - fern(q)), z:clamp(z * 0.7, -0.85, 0.85)};
      return {i, q, platz:s, wagen:{x:c[0], y:dk + s.y, z:c[1], ry:wg.h, rz:0}, raum:{x, y:rm.y + q.y, z, ry:q.ry || 0, rz:0}, a:{x:a[0], z:a[1], h:M.heading(c[0] - a[0], c[1] - a[1])}, b:{x:b.x, z:b.z, h:M.heading(x - b.x, z - b.z)}}; }); if (raus) reihe.reverse();
    const auf = k => q => ({x:k.x, y:k.y + q.h / 2 / cr, z:k.z, ry:-H, rz:k.rz}), N = {heim:{x:heimN[0], z:heimN[1], h:0.5}, knie:0.15, ruhe:'warten', frei:'stehen', last:'fassen', vL:1.2, vF:1.35, band:bN, ort:'a', auf:auf(k0), lager:'wagen', fern:fernN, vor:q => 0.26 + fernN(q) + q.d / 2, hoch:q => BODEN + Math.max(1.0, 0.8 + q.h / 2), zug:q => 0.35 * q.d}, Al = {heim:{x:ali[0], z:ali[1], h:ali[2]}, ruhe:'knien', frei:'hocken', last:'hocken', vL:1.0, vF:1.15, band:bA, ort:'b', auf:auf(k1), lager:'raum', fern, vor:q => 0.44 + fern(q) + q.w / 2, hoch:q => P.yU + Math.max(0.36, q.y - q.h / 2 + 0.06) + q.h / 2, zug:q => 0.2 * q.w};
    const X1 = raus ? Al : N, X2 = raus ? N : Al, platz = (X, q) => { const f = X.fern(q); return f ? {x:X.band.x - Math.cos(X.band.h) * f, z:X.band.z + Math.sin(X.band.h) * f, h:X.band.h} : X.band; }, griffN = (X, q) => { const f = X.fern(q); return f ? f + 0.12 * (X === Al ? q.w : q.d) : 0; }, J1 = [], J2 = [], weit = (a, b, v) => T.dauer(a, b, v), e1 = [], pk = [];
    let t = weit(X1.heim, reihe[0][X1.ort], X1.vF) + 0.35, frei2 = weit(X2.heim, X2.band, X2.vF) + 0.3, ges = 0;
    reihe.forEach((s, m) => { const q = s.q, A1 = s[X1.ort], B2 = s[X2.ort], E1 = platz(X1, q), E2 = platz(X2, q), tr1 = weit(A1, E1, X1.vL), tr2 = weit(E2, B2, X2.vL); t = Math.max(t, frei2 - BD.fahrt - BD.ab - tr1); const e = t + BD.gr + tr1 + BD.ab, p = e + BD.fahrt, t2 = p - BD.gr; e1.push(e); pk.push(p);
      J1.push({t, gr:BD.gr, tr:tr1, ab:BD.ab, nahe:griffN(X1, q), A:A1, B:E1, von:s[X1.lager], nach:X1.auf(q), w:q.w, h:q.h, d:q.d, vor:X1.vor(q), hoch:X1.hoch(q), zug:X1.zug(q)}); J2.push({t:t2, gr:BD.gr, tr:tr2, ab:BD.ab, nahe:griffN(X2, q), A:E2, B:B2, von:X2.auf(q), nach:s[X2.lager], w:q.w, h:q.h, d:q.d, vor:X2.vor(q), hoch:X2.hoch(q), los:X2 === Al ? 0.2 : 0.12, zugE:X2 === N ? 0.35 * q.d : 0});
      const e2 = p + tr2 + BD.ab; ges = e2; const nx = reihe[m + 1]; if (nx) { t = e + weit(E1, nx[X1.ort], X1.vF) + 0.14; frei2 = e2 + weit(B2, platz(X2, nx.q), X2.vF) + 0.14 + BD.gr; } });
    const S1 = T.traeger(J1, X1); J2.forEach((j, m) => { j.von.ry = J1[m].ryE; j.von.rz = J1[m].rzE; }); const S2 = T.traeger(J2, X2), lauf = [e1[0] - 1.3, pk[n - 1] + 1.1], tL = lauf[1] - lauf[0], an = 0.8 / tL, v = (BD.k[1] - BD.k[0]) * P.g.belt.l / BD.fahrt / (1 - BD.a);
    return {raus, n, reihe, S1, S2, e1, pk, cr, ges:ges + 0.1, lauf, an, weit:v * tL * (1 - an), nina:raus ? S2 : S1, ali:raus ? S1 : S2}; };
  // Lage aller Stücke. o.stk ist die Zeit am Band, vorher sehr klein, danach sehr groß. wagen ist der Wagen (oder null: noch nicht da)
  // phase: 0 auf dem Wagen, 1 zum Band, 2 auf dem Band, 3 vom Band weg, 4 im Laderaum
  R.stuecke = (P, it, o, wagen) => { const b = it.band, G = o.lage || (o.lage = []), v = o.stk, hB = P.hB + 0.04, dk = BODEN + P.g.wagen.deck; o.vis = b.raus || v > -1e5 || !!wagen;
    b.reihe.forEach((s, m) => { const a = G[s.i] || (G[s.i] = {}), j = b.S1.jobs[m]; a.i = s.i;
      if (v < b.e1[m]) { const p = b.S1.lage(j, v, a); a.phase = p ? 1 : b.raus ? 4 : 0; if (!p && !b.raus && wagen) { const c = lok(wagen, s.platz.x, s.platz.z); a.x = c[0]; a.y = dk + s.platz.y; a.z = c[1]; a.ry = wagen.h; } }
      else if (v < b.pk[m]) { const e = F((v - b.e1[m]) / BD.fahrt, BD.a); gurt(P, hB, lerp(BD.k[b.raus ? 1 : 0], BD.k[b.raus ? 0 : 1], e), a); a.y += s.q.h / 2 / b.cr; a.ry = j.ryE; a.rz = j.rzE; a.phase = 2; }
      else a.phase = b.S2.lage(b.S2.jobs[m], v, a) === 2 ? b.raus ? 0 : 4 : 3; });
    G.length = b.n; return G; };
  R.bandLeute = (P, it, u, S) => { const b = it.band, v = u - b.t0; b.nina.person(v, steht(S, 'bulkOut', 0, BODEN, 0, 0, 'stehen')); b.ali.person(v, steht(S, 'bulkIn', 0, P.yU, 0, 0, 'hocken')); };

  /* ---------- Kamera im Film: eine ruhige Einstellung je Tür und Schritt ---------- */
  R.kamera = (P, film, u, S) => {
    const c = S.cur, C = R._cam || (R._cam = {pos:[0, 0, 0], tgt:[0, 0, 0], fit:10, key:''}); if (!c) { const it = film.items[0]; if (!it) return null; return stelle(P, film, it, film.mode === 'chain' ? (it.bulk ? 'weigh' : 'build') : 'door', S, C); } return stelle(P, film, c.it, c.k, S, C);
  };
  const setzC = (C, key, p, t, fit) => { C.key = key; C.pos[0] = p[0]; C.pos[1] = p[1]; C.pos[2] = p[2]; C.tgt[0] = t[0]; C.tgt[1] = t[1]; C.tgt[2] = t[2]; C.fit = fit; return C; };
  function stelle(P, film, it, k, S, C) {
    const s = P.site, z = P.AC.L / 54.08;
    if (film.mode === 'chain') {
      // Container: schräg von der offenen Seite, damit man das Füllen sieht
      if (it.con && (k === 'build' || k === 'net')) { const hl = it.halb || it.len / 2, r = it.hinten > 1.3 ? 0.9 : 0; return setzC(C, 'cbau' + it.st, [Math.min(it.st + hl + 4.9 + r, s.lehre - 0.15), -0.4, 57.2 + r], [it.st + hl * 0.4 + 0.35, -3.55, 49.95], (k === 'net' ? lerp(3.5, 3.2, W(S.cur.e * 3)) : 3.5) + 0.6 * r); }
      if (k === 'build' || k === 'net') return setzC(C, 'bau' + it.st, [it.st + 4.5, -0.5, 58.8], [it.st - 0.15, -3.3, 49.7], k === 'net' ? lerp(4.2, 3.2, W(S.cur.e * 3)) : 4.2);
      if (k === 'gauge') { const o = S.uld[it.i], g = o && o.vis ? W((o.x - s.lehre) / (s.waage - s.lehre)) : 0; return setzC(C, 'lehre', [-23.4 + 3.2 * g, 0.4, 54], [-32.4 + 3.2 * g, -3.2 - 0.6 * g, 49.9], 6.2); } // schräg von vorn durch die Lehre, keine Stütze davor. Danach geht die Kamera mit
      if (k === 'weigh') return setzC(C, 'waage', [-14, 0.6, 60], [-25, -3.6, 50], 7);
      // Beim Hauptdeck läuft die Kamera rechts vom Zug, beim Unterdeck wechselt sie hinter dem Zug nach links. So steht nichts davor
      if (k === 'drive') { const zg = film.zuege.S.jetzt || film.zuege.S.zug, p = zg.pose, c = Math.cos(p.h), d = -Math.sin(p.h), e = 6.5 * (it.tuer === 'main' ? 1 : lerp(-1, 1, W((p.z - 6) / 26))); return setzC(C, 'fahrt', [p.x - 11 * c - 1.35 * e * d, 1.4, p.z - 11 * d + 1.35 * e * c], [p.x - 2 * c, -3.7, p.z - 2 * d], 7.5); }
    }
    // Im Rumpf geht die Kamera mit der ULD mit, an der Tür bleibt sie fast stehen
    if (it.tuer === 'main') { const o = S.uld[it.i], cx = o && o.vis ? o.x : it.x, w = ['roll', 'lock', 'side'].includes(k) ? (cx - P.xM) * 0.42 : clamp((it.x - P.xM) * 0.24, -2.5, 2.5); const t = k === 'dolly' || k === 'take' ? 1 : k === 'lift' ? 0.6 : 0; const hinten = P.xM > P.AC.L * 0.5; return setzC(C, 'main', [P.xM + (hinten ? 13 : -10) + w * 0.7, 12.5, (hinten ? 30 : 33) + 2 * t], [P.xM + w, -0.8 - 1.9 * t, 3 + 4.5 * t], 13); }
    if (it.tuer === 'lfwd') return setzC(C, 'lfwd', [P.xF - 12, 5.4, -29], [P.xF + 1, -3.2, -7.6], 10.2);
    if (it.tuer === 'laft') return setzC(C, 'laft', [P.xA + 11, 5.4, -30], [P.xA - 1, -3.2, -7.6], 10.2);
    return setzC(C, 'bulk', [P.xB + 10, 2.3, -21.8], [P.xB + 0.6, -3.5, -7.9], 8.2);
  }

  /* ---------- Ankunft und Abflug ----------
     R.phase(P, 'arr', u, t, S): u von -R.TROLL (Flugzeug rollt herein) über 0 (steht) bis R.dauer(P, 'arr') (alles angedockt, wie turn bei t = 0)
     R.phase(P, 'dep', u, t, S): u von 0 (Beladung fertig, Züge und Tankwagen fahren schon weg) bis R.dauer(P, 'dep') (zurückgeschoben). t läuft frei für Ruhe und Blinken.
     Jedes Gerät sucht sich selbst den frühesten Start, bei dem es keinem anderen in die Quere kommt. */
  R.TROLL = 12; const VROLL = 4.2, BREMS = 5; // Einrollen: ruhiges Tempo, in den letzten 5 s bremsen
  const rollWeg = u => u >= 0 ? 0 : u > -BREMS ? VROLL * u * u / (2 * BREMS) : VROLL * (-u - BREMS / 2);
  R.SCHUB = 15; R.TSCHUB = 14; const VSCHUB = R.SCHUB / (R.TSCHUB * 0.75), MITAB = (R.TSCHUB - R.SCHUB / VSCHUB - 0.35) / 2; // Pushback im Schritttempo. Wer mitläuft, geht etwas später los und hört etwas früher auf
  const fk = (u, a, b) => F((u - a) / (b - a), 0.25), wk = (u, a, b) => W((u - a) / (b - a)), dauer = (l, v) => l / v + 1.2;
  const blink = t => { const q = ((t % 1.1) + 1.1) % 1.1; return q < 0.1 ? 1 : q > 0.2 && q < 0.27 ? 0.7 : 0; };
  const spur = (P, S, id, u, sp) => person(sp, u, hole(S, id));
  // Zwei gedrehte Rechtecke [x, z, h, x0, x1, z0, z1]: berühren sie sich
  const eck = b => { const c = Math.cos(b[2]), s = Math.sin(b[2]); return [[b[3], b[5]], [b[4], b[5]], [b[4], b[6]], [b[3], b[6]]].map(q => [b[0] + q[0] * c + q[1] * s, b[1] - q[0] * s + q[1] * c]); };
  const beruehrt = R.beruehrt = (a, b) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 16) return false; const E = [eck(a), eck(b)]; for (const h of [a[2], a[2] + H, b[2], b[2] + H]) { const ux = Math.cos(h), uz = -Math.sin(h), m = E.map(e => { let lo = 1e9, hi = -1e9; e.forEach(q => { const v = q[0] * ux + q[1] * uz; if (v < lo) lo = v; if (v > hi) hi = v; }); return [lo, hi]; }); if (Math.min(m[0][1], m[1][1]) <= Math.max(m[0][0], m[1][0])) return false; } return true; };
  // Umriss der Geräte im eigenen Raum, am Modell gemessen, dazu 3 cm Luft. Am Ziel darf sich nichts berühren, sonst findet plane() keinen Plan
  R.kasten = P => ({mdl:[[-9.06, 0, -2.55, 2.55]], ldlF:[[-9.56, -3.5, -2.07, 2.07], [-3.55, 0, -2.07, 2.13]], ldlA:[[-9.56, -3.5, -2.07, 2.07], [-3.55, 0, -2.13, 2.07]], belt:[[-6.85, 0, -1.12, 1.03], [-7.5, -6.8, -0.47, 0.47]], stairs:[[-7.9, 0, -1.08, 1.08]], gpu:[[-1.35, 1.4, -0.8, 0.85]], fuel:[[-3.68, 3.68, -1.35, 1.35], [-4.1, -3.6, -0.3, 0.5]], push:[[-2.85, 2.85, -1.47, 1.47]], cart:[[-2.3, 2.2, -0.8, 0.8]], zug:[[-1.55, 1.5, -0.85, 0.85]], dolly:[[-1.8, 1.8, -1.36, 1.36]]});
  const umriss = (P, v, t, out) => { const s = v.lage(clamp((t - v.t0) / v.d, 0, 1), _r), K = P.kasten; out.length = 0; if (v.zug) { const z = P.zug3; z.set(v.weg, s, 0, false); out.push([z.pose.x, z.pose.z, z.pose.h].concat(K.zug[0])); z.wp.forEach(w => out.push([w.x, w.z, w.h].concat(K.dolly[0]))); } else K[v.k].forEach(k => out.push([_r.x, _r.z, _r.h].concat(k))); return out; };
  function plane(P, liste) { // v: {k, d Dauer, ab gewünschter Start, lage(k, o)}
    P.kasten = P.kasten || R.kasten(P); const fertig = {}, da = [], a = [], b = []; let gut = true;
    liste.forEach(v => { let ok = false; v.t0 = v.ab; for (let n = 0; n < 100; n++, v.t0 = v.ab + n * 0.25) { ok = true; for (const w of da) { const t1 = Math.max(v.t0 + v.d, w.t1) + 0.1; for (let t = Math.min(v.t0, w.t0); ok && t < t1; t += 0.16) { umriss(P, v, t, a); umriss(P, w, t, b); for (const q of a) for (const r of b) if (ok && beruehrt(q, r)) ok = false; } if (!ok) break; } if (ok) break; } if (!ok) { v.t0 = v.ab; gut = false; } v.t1 = v.t0 + v.d; da.push(v); fertig[v.k] = v; });
    fertig.gut = gut; return fertig;
  }
  const quer = (P, k, raus, v, ab) => { const q = P.fz[k], l = Math.abs(q.zp - q.z); return {k, ab, d:dauer(l, v), lage:(c, o) => { const e = F(c, 0.25), m = raus ? 1 - e : e; o.x = q.x; o.h = q.h; o.z = lerp(q.zp, q.z, m); return m; }}; };
  const strecke = (k, weg, a, b, v, ab, zug) => ({k, ab, weg, zug, d:dauer(b - a, v), a, b, lage:(c, o) => { const s = lerp(a, b, F(c, 0.2)); if (!zug) weg.at(s, o); return s; }});
  const PLATZ1 = 4; // so weit hinter dem Zug an der Halle hält der nächste
  // Über dem Sitz ist das Dach im kleinen Cockpit niedrig. Der Kapitän richtet sich erst weiter hinten auf
  // Wie tief Ali beim Krabbeln geht, hängt von der Türhöhe ab
  const tief = (P, o) => { if (o.act === 'krabbeln' || o.act2 === 'krabbeln') o.flach = P.flach; };
  // Tobias hält sich beim Hochsteigen an beiden Handläufen vom Tankwagen fest
  const handlauf = (P, o) => { const w = P.tank, l = w.x + 4.06 - o.x, g = W((l + 0.36) / 0.25) * (1 - W((l - 0.42) / 0.3)); if (g <= 0 || Math.abs(o.z - w.z + 0.1) > 0.3) return; const x = clamp(o.x - 0.24, w.x + 3.66, w.x + 4.02), y = BODEN + 1.24 + (w.x + 4.02 - x) / 0.36 * 0.64; o.hr = zuPerson(o, x, y, w.z - 0.44); o.hl = zuPerson(o, x, y, w.z + 0.24); o.griff = g; };
  // Mit Mütze ist er 1.85 m groß. Unter dem Dach vom Cockpit und in der Tür zieht er den Kopf ein
  const geduckt = (P, o) => { if (o.y < P.pilot.y - 0.05 || Math.abs(o.z) > P.crew[2] + 1) return; const klein = !P.AC.cargoMain, tuer = 1 - W((Math.abs(o.z - P.crew[2]) - 0.45) / 0.6), wand = 1 - W((Math.abs(o.x - P.AC.cockpit[1]) - 0.2) / 0.6), dach = klein ? 1 - W((o.x - P.pilot.x - 0.5) / 1.0) : 0, innen = klein ? 1 - W((o.z - P.crew[2] + 0.5) / 0.5) : 0; o.beuge = Math.max(0.34 * tuer, 0.2 * innen, klein ? 0.3 * wand : 0, 0.58 * dach); };
  // Rechte Hand am Geländer, solange er auf den Stufen ist
  const gelaender = (P, o) => { const T = P.treppe, f = P.fz.stairs, l = T.u - o.z; if (Math.abs(o.x - f.x) > 0.6 || o.act2 && o.mix > 0.5) return; const g = W((l - 0.1) / 0.6) * (1 - W((l - 5.9) / 0.6)); if (g <= 0) return; const s = o.h < 0 ? 1 : -1, z = o.z + s * 0.24, q = clamp((T.u - z) / 6.25, 0, 1); o.hr = zuPerson(o, f.x - s * T.rand, BODEN + T.Hs * (q * 23 + 1) / 24 + 1.05, z); o.griff = g; };
  const ST = 0.9, SF = 1.5, steigt = (S, id, auf, k) => { const o = S.leute[id]; o.steigt = auf; o.steigK = clamp(k, 0, 1); }; // aus dem Fahrzeug steigen. k 0 auf dem Sitz, 1 am Boden

  // Daniel trägt das Kabelende. T: greifen, in der Hand, an der Steckdose, eingesteckt. Beim Abstecken läuft alles mit -u rückwärts. spitze: Ort vom Stecker
  const TRAG = [0.20, 0.90, 0.30];
  const kabelzug = (P, S, u, T) => {
    const q = S.fz.gpu, o = S.leute.tech, d = P.strom, vor = 0.55; q.kabel = u < T[0] ? 0 : 1; q.spitze = null; const g = W((u - T[0] + vor) / vor) * (1 - W((u - T[3]) / vor)); if (g <= 0) return;
    const a = lok(q, 1.42, 0), c = Math.cos(o.h), s = Math.sin(o.h), A0 = [a[0], BODEN + 0.62, a[1]], B0 = [o.x + c * TRAG[0] + s * TRAG[2], o.y + TRAG[1], o.z - s * TRAG[0] + c * TRAG[2]], C0 = [d[0], Math.min(d[1] - 0.16, BODEN + 2.12), d[2] - 0.05];
    const k0 = W((u - T[0]) / (T[1] - T[0])), k1 = W((u - T[2]) / (T[3] - T[2])), h = [0, 1, 2].map(i => lerp(lerp(A0[i], B0[i], k0), C0[i], k1)); o.hr = zuPerson(o, h[0], h[1], h[2]); o.griff = g; o.blick = o.hr; o.blickK = g * (1 - 0.7 * k0 * (1 - k1));
    if (u >= T[0] && u < T[3]) q.spitze = [0, 1, 2].map(i => lerp(lerp(A0[i], h[i], Math.min(1, k0 * 3)), d[i], k1));
  };
  function ablaufAn(P) {
    if (P.an) return P.an; const AC = P.AC, gross = !!AC.cargoMain, w = P.weg, c = P.crew, gn = AC.gear.nose, gp = P.fz.gpu, b = P.bulkPlatz, bf = P.fz.belt, L = 1e4, yS = AC.cy + c[1], wt = P.tank, un = b.unten, unten = Math.min(un[1] - 0.5, bf.z - 7.2), G = (x, z, h, y) => new Gang(x, z, h, y);
    w.cart = new M.Path([[P.cart.x + 7.5, -(P.hs + 2.4)], [P.cart.x + 7.5, P.cart.z, 3.2], [P.cart.x, P.cart.z]]); const zL = w.L.near(SU, P.warteL, 0, 90), zR = w.R.near(SU, P.warteR, 0, 120);
    const bau = spaet => { const v = 6.4, tank = strecke('fuel', w.fIn, 0, w.fIn.len, 6.6, spaet ? 6 : 0.5), l = [quer(P, 'stairs', 0, v, 0.8), quer(P, 'gpu', 0, v, 1.1)]; if (!spaet) l.push(tank); if (gross) l.push(quer(P, 'mdl', 0, v, 1.8)); l.push(quer(P, 'ldlF', 0, v, 2.4), quer(P, 'ldlA', 0, v, 3.0), quer(P, 'belt', 0, v, 3.4)); if (spaet) l.push(tank); l.push(strecke('cart', w.cart, 0, w.cart.len, 1.9, 2)); if (gross) l.push(strecke('L', w.L, zL, P.stand.L, 7, 6, true)); l.push(strecke('R', w.R, zR, P.stand.R, 7, 6.5, true)); return plane(P, l); };
    let Z = bau(false); if (!Z.gut) Z = bau(true); const A1 = P.an = {Z}, V = A1.V = {}; let ende = 0; const fin = t => { ende = Math.max(ende, t); return t; }; ['stairs', 'gpu', 'fuel', 'mdl', 'ldlF', 'ldlA', 'belt', 'cart', 'L', 'R'].forEach(k => { if (Z[k]) fin(Z[k].t1); });
    V.sup = G(-9.5, 6.4, -0.3).steh(6.5, 'warten').geh([[-4.2, 9.6]]).steh(L, 'tablet', -H).sp;
    V.marsh = G(-8.6, 0, 0).steh(1.6, 'stopp').steh(1.4, 'daumen').geh([[-6.2, 5.5], [c[0] - 2.2, c[2] + 6.6]], 1.5).steh(L, 'warten', -0.6).sp;
    V.wing = G(P.wx, P.hs + 1.5, H).steh(1.8, 'fluegel').geh([[P.wx, P.hs - 0.9]], 1.2).steh(L, 'warten', PI).sp;
    // Technik: Klötze am Bugrad, dann Bodenstrom. Mit dem Kabel dreht er links herum, dann läuft es an seiner rechten Seite vorbei
    const n = P.technik; let g = G(-3.4, -2.2, 0.3).steh(1.0, 'stehen'); if (n.tief) g.geh([[gn - 2.9, -1.4]], 1.8).geh([n.klotz], 0.9, 'hocken'); else g.geh([n.klotz], 1.8);
    A1.klotz = g.t + 0.2; g.steh(Math.max(2.6, Z.gpu.t1 - 0.9 - g.t), 'hocken', -0.4); if (n.tief) g.geh([[gn - 2.2, -1.5]], 0.9, 'hocken'); g.geh([n.ende], 1.3); const k0 = g.t + 0.6; g.steh(1.5, 'stehen', n.endeH);
    if (n.tief) g.geh([n.dose], 0.9, 'hocken', {links:true}); else g.geh([n.via, n.dose], 1.25, null, {links:true}); const k2 = g.t + 0.4; A1.kabel = [k0, k0 + 0.8, k2, k2 + 0.8]; g.steh(1.9, n.tief ? 'hocken' : 'stehen', -H);
    if (n.tief) g.geh([n.via], 0.9, 'hocken').geh([n.pult], 1.3); else g.geh([n.via, n.pult], 1.35); fin(g.t); V.tech = g.steh(L, 'pult', PI).sp;
    // Der Kapitän steht im Cockpit auf und kommt die Treppe herunter
    const kp = P.pilot; A1.crew = Z.stairs.t1 + 1.9; A1.kap = A1.crew - 3.4; const tp = P.treppe, wx = AC.cockpit[1]; g = G(P.auf[0], P.auf[1], H, kp.y).steh(A1.kap + ST, 'stehen').geh([[wx + 0.4, 0.04, kp.y], [c[0], gross ? c[2] - 0.95 : 0.55, yS]], 1.3); g.steh(Math.max(0.2, A1.crew + 1.0 - g.t), 'stehen', -H).geh([tp.oben(-1)], 1.25);
    g.auf(tp.grund).geh(tp.runter, 0.73, 'stehen', {takt:tp.takt, ab:-0.47}); g.auf().geh([P.heim], 1.35); fin(g.t); V.cpt = g.steh(L, 'reden', P.heimH).sp;
    // Nina schiebt den Wagen heran
    g = G(P.cart.x + 1.97, P.cart.z, PI).steh(Z.cart.t1 + 0.4, 'stehen').geh([[P.cart.x + 1.9, P.cart.z + 1.3], [b.nina[0], b.nina[1]]], 1.4); fin(g.t); V.bulkOut = g.steh(L, 'warten', 0.5).sp;
    // Ali steigt vom Bandwagen und geht über das Band in den Laderaum
    const xs = bf.x + 0.77, tb = A1.band = Z.belt.t1 + 0.4, bw = R.bandWeg(P), zS = bw.stufe[1]; A1.tip = [tb + 0.4, tb + 2]; g = G(xs + 0.75, bf.z - 3.7, 0).steh(tb + ST, 'stehen').geh([[xs + 0.75, zS + 0.5], bw.stufe], 1.8).steh(0.3, 'stehen', PI); bw.rauf(g.auf(bw.grund)); A1.oben = g.t; A1.bulk = [g.t + 0.35, g.t + 1.45]; g.steh(1.5, 'schieben'); g.auf(bw.drin).geh(bw.innen, 0.9, bw.hoch ? 'hocken' : 'krabbeln').auf(); fin(g.t); V.bulkIn = g.steh(L, 'knien', b.ali[2]).sp;
    // Tobias steigt aus und geht auf die Hubbühne
    const st = lok({x:wt.x, z:wt.z, h:PI}, P.g.fuel.stand[0], P.g.fuel.stand[1]), tf = A1.tobias = Z.fuel.t1 + 0.4; g = G(wt.x - 2.98, wt.z + 1.66, -H).steh(tf + SF + 0.1, 'stehen').geh([[wt.x + 4.3, wt.z + 1.62], [wt.x + 5.05, wt.z + 0.75], [wt.x + 5.0, wt.z - 0.1], [wt.x + 4.42, wt.z - 0.1]], 1.9);
    { const e = wt.x + 4.06, z = wt.z - 0.1; g.auf(x => BODEN + (x > e ? 0 : x > e - 0.25 ? 0.34 : x > e - 0.5 ? 0.67 : 1.0)).geh([[e + 0.125, z, BODEN], [e - 0.625, z, BODEN + 1.0], [e - 0.85, z, BODEN + 1.0]], 0.62, 'stehen', {takt:0.5, ab:-0.39}); g.auf().geh([[st[0], st[1], BODEN + 1.0]], 1.0); } A1.buehne = g.t + 0.3; fin(g.t + 3.2); V.fuel = g.steh(L, 'tanken', H).sp;
    if (gross) { const br = lok(P.fz.mdl, HINTEN[0], HINTEN[1]); A1.lena = Z.mdl.t1 + 5.0; g = G(br[0], br[1], H, P.yM).geh([[P.xM - 1.15, P.zM + 1.95], lenaPlatz(P)], 1.3); fin(A1.lena + g.t + 1.2); V.inMain = g.steh(L, 'warten', LENA_H).sp; }
    else { const lp = lmPlatz(P); g = G(lp[0], -(P.hs + 1.6), H).steh(3.0, 'warten').geh([lp], 1.7); fin(g.t); V.lm = g.steh(L, 'warten', 0.25).sp; }
    ['ldlF', 'ldlA'].forEach(k => fin(Z[k].t1 + 4.2 + WX)); if (gross) fin(Z.mdl.t1 + 5.9 + WX); A1.T = Math.ceil(ende * 2 + 1) / 2; return A1;
  }
  function ablaufAb(P) {
    if (P.ab) return P.ab; const AC = P.AC, gross = !!AC.cargoMain, w = P.weg, c = P.crew, gn = AC.gear.nose, gp = P.fz.gpu, b = P.bulkPlatz, bf = P.fz.belt, L = 1e4, yS = AC.cy + c[1], un = b.unten, unten = Math.min(un[1] - 0.5, bf.z - 7.2), G = (x, z, h, y) => new Gang(x, z, h, y), A1 = P.ab = {}, V = A1.V = {}; let g;
    // Ali kommt über das Band heraus und fährt den Bandwagen weg
    { const bw = R.bandWeg(P), I = bw.innen, zS = bw.stufe[1], xs = bf.x + 1.52; g = G(b.ali[0], b.ali[1], b.ali[2], P.yU).steh(0.2, 'knien').auf(bw.drin).geh([I[1], I[0], bw.tuer], 0.9, bw.hoch ? 'hocken' : 'krabbeln', {rueck:true}); A1.zu = [g.t + 0.15, g.t + 1.25]; g.auf((x, z) => bw.y(z)).steh(1.5, 'schieben', -H).schritt(bw.tuer[0], bw.tuer[1], H, 'stehen'); bw.runter(g.auf(bw.grund)); g.auf().geh([[xs, zS + 0.5], [xs, bf.z - 3.7]], 1.8).steh(0.5, 'stehen', PI); } A1.ali = g.t; V.bulkIn = g.sp;
    if (gross) { const br = lok(P.fz.mdl, HINTEN[0], HINTEN[1]); const lt = lenaPlatz(P); g = G(lt[0], lt[1], LENA_H, P.yM).geh([[P.xM - 1.15, P.zM + 1.95, P.yM], [br[0], br[1], P.yM]], 1.3); A1.lena = g.t + 0.8; V.inMain = g.steh(L, 'warten', H).sp; }
    else { const lp = lmPlatz(P); V.lm = G(lp[0], lp[1], 0.25).steh(0.5, 'warten').geh([[lp[0], -(P.hs + 1.6)]], 1.7).steh(L, 'warten', H).sp; }
    // Der Kapitän geht die Treppe hoch. Ist er drin, geht die Tür zu, dann fährt die Treppe weg
    { const kp = P.pilot, tp = P.treppe; g = G(P.heim[0], P.heim[1], P.heimH).steh(0.2, 'reden').geh([tp.unten(1)], 1.4); g.auf(tp.grund).geh(tp.rauf, 0.72, 'stehen', {takt:tp.takt, ab:-0.46}); g.auf().geh([[c[0], gross ? c[2] - 0.95 : 0.55, yS]], 1.3); A1.crew = g.t - 0.1;
      g.geh([[AC.cockpit[1] + 0.4, 0.04, kp.y], [P.auf[0], P.auf[1], kp.y]], 1.3).steh(0.4, 'stehen', H); A1.kap = g.t; V.cpt = g.steh(L, 'stehen').sp; }
    // Daniel zieht das Kabel ab und bringt es zum Aggregat zurück. Erst dann fährt es weg
    const n = P.technik, tg = G(n.pult[0], n.pult[1], PI).steh(0.3, 'pult', PI); if (n.tief) tg.geh([n.via], 1.35).geh([n.dose], 0.9, 'hocken'); else tg.geh([n.via, n.dose], 1.4);
    { const k0 = tg.t + 0.6; tg.steh(1.6, n.tief ? 'hocken' : 'stehen', -H); if (n.tief) tg.geh([n.ende], 0.9, 'hocken'); else tg.geh([n.via, n.ende], 1.3); const k2 = tg.t + 0.35; tg.steh(1.6, 'stehen', n.endeH); A1.kabel = [k0, k0 + 0.8, k2, k2 + 0.8]; }
    const v = 6.4, m0 = A1.m0 = gross ? A1.lena + 0.6 : 0, lEnd = w.L.len - PLATZ1, rEnd = w.R.len - PLATZ1 - P.zugLang - 2.6, l = [];
    if (gross) l.push(strecke('L', w.L, w.L.near(8, P.rueckL, w.L.len * 0.3, w.L.len * 0.8), lEnd, 7, 0, true)); l.push(strecke('R', w.R, w.R.near(NO, -14, w.R.len * 0.3, w.R.len * 0.9), rEnd, 7, 0, true), strecke('fuel', w.fOut, w.fOut.len * 0.5, w.fOut.len, 5, 0));
    l.push(quer(P, 'ldlF', 1, v, 3.8), quer(P, 'ldlA', 1, v, 4.6)); if (gross) l.push(quer(P, 'mdl', 1, v, m0 + 3.6)); l.push(quer(P, 'belt', 1, v, A1.ali + ST + 0.2), quer(P, 'gpu', 1, v, Math.max(10.6, A1.kabel[3] + 0.7)), quer(P, 'stairs', 1, v, A1.crew + 1.4), strecke('push', w.push, 0, w.push.len, 4.2, 8.4)); const Z = A1.Z = plane(P, l);
    // Die Klötze am Bugrad nimmt er weg, wenn der Schlepper hängt
    tg.steh(Math.max(0.2, Z.push.t1 - 1.2 - tg.t), 'warten', PI); if (n.tief) tg.geh([[gn - 2.2, -1.5]], 1.2).geh([n.klotz], 0.9, 'hocken'); else tg.geh([n.klotz], 1.3); A1.klotz = tg.t; tg.steh(2.5, 'hocken', -0.4); if (n.tief) tg.geh([[gn - 2.9, -2.0]], 1.0, 'hocken');
    A1.los = Math.max(17.6, A1.klotz + 2.6, Z.belt.t1 + 0.2, Z.gpu.t1 + 0.6, Z.stairs.t1 + 0.4, Z.push.t1 + 2, gross ? Z.mdl.t1 - 1 : 0); A1.los = Math.ceil(A1.los * 5) / 5; A1.T = A1.los + R.TSCHUB;
    V.sup = G(-4.2, 9.6, -H).steh(3, 'tablet').geh([[-9.5, 7.4]]).steh(L, 'stehen', -0.4).sp;
    V.marsh = G(c[0] - 2.2, c[2] + 6.6, -0.6).steh(12, 'warten').geh([[-3.6, 8.2], [-7.4, 5.2]], 1.4).steh(1, 'stehen', -0.3).steh(L, 'winken', -0.3).sp;
    V.wing = G(P.wx, P.hs - 0.9, PI).steh(8, 'warten').geh([[P.wx, P.hs + 1.7]], 1.2).steh(1, 'stehen', H).bis(A1.los + MITAB, 'fluegel').geh([[P.wx + R.SCHUB, P.hs + 1.7]], VSCHUB, 'fluegel').steh(L, 'fluegel', H).sp;
    V.tech = tg.geh([[gn - 1.6, -4.3]], 1.3).steh(0.8, 'headset', -H).bis(A1.los + MITAB, 'headset').geh([[gn - 1.6 + R.SCHUB, -4.3]], VSCHUB, 'headset').steh(L, 'headset', -H).sp;
    V.bulkOut = G(b.nina[0], b.nina[1], 0.5).steh(0.6, 'warten').geh([[P.cart.x + 1.4, b.nina[1] - 1.6], [P.cart.x + 1.6, -(P.rot + 0.9)]], 1.6).steh(L, 'warten', H).sp;
    return A1;
  }
  R.dauer = (P, ph) => (ph === 'arr' ? ablaufAn(P) : ablaufAb(P)).T;
  const fahrzeug = (P, S, v, u, k) => { const f = S.fz[k || v.k], s = v.lage(clamp((u - v.t0) / v.d, 0, 1), f); if (v.weg) { f.weg = s; f.lenk = clamp(4 * v.weg.kurve(s, 1.4), -0.7, 0.7) * W(Math.min(u - v.t0, v.t1 - u) / 0.6); } else { const q = P.fz[v.k]; f.weg = Math.abs(q.zp - q.z) * s; f.lenk = 0; } return s; };
  const zugFahrt = (S, v, u) => { S.zug[v.k].path = v.weg; S.zug[v.k].s = v.lage(clamp((u - v.t0) / v.d, 0, 1), _r); };
  R.phase = (P, ph, u, t, S) => {
    const AC = P.AC, gross = !!AC.cargoMain, z = S.fz, q = P.fz, T = S.tuer, f = S.flug, L = S.leute;
    if (ph === 'arr') {
      const a = ablaufAn(P), Z = a.Z, V = a.V, s = a.T; geraete(P, u - s, S); P.U.fork(t, z.fork);
      const x = rollWeg(u), w0 = 26, aus = 8; f.x = x; f.weg = -x; f.fan = (u < 0 ? w0 * u : u < aus ? w0 * (u - u * u / (2 * aus)) : w0 * aus / 2) - w0 * aus / 2; f.blitz = u < 3 ? blink(t) : 0; f.lande = 1 - wk(u, -1, 0.5); f.heiss = 1 - wk(u, 1, 14);
      if (gross) { const e = Z.mdl.t1; fahrzeug(P, S, Z.mdl, u); z.mdl.st = wk(u, e, e + 1); z.mdl.hb = lerp(1.3, P.hM, wk(u, e + 1.6, e + 4.8)); z.mdl.hm = lerp(0.5, P.hM, wk(u, e + 2.4, e + 5.8)); T.main = wk(u, e - 0.4, e + 2.6); }
      [['ldlF', 'lfwd'], ['ldlA', 'laft']].forEach(([k, d]) => { const e = Z[k].t1; fahrzeug(P, S, Z[k], u); z[k].st = wk(u, e, e + 0.9); T[d] = wk(u, e + 0.1, e + 1.9); z[k].hb = lerp(1.3, P.hU, wk(u, e + 1.5, e + 3.5)); z[k].hm = lerp(0.5, P.hU, wk(u, e + 1.7, e + 4.1)); });
      fahrzeug(P, S, Z.belt, u); z.belt.tip = lerp(1.3, P.hB + 0.04, wk(u, a.tip[0], a.tip[1])); T.bulk = wk(u, a.bulk[0], a.bulk[1]); fahrzeug(P, S, Z.stairs, u); z.stairs.top = lerp(2.75, z.stairs.top, wk(u, Z.stairs.t1 - 0.6, Z.stairs.t1 + 1.7)); T.crew = wk(u, a.crew, a.crew + 1.5); fahrzeug(P, S, Z.gpu, u);
      fahrzeug(P, S, Z.fuel, u); z.fuel.hub = lerp(1.0, 1.6, wk(u, a.buehne, a.buehne + 1.4)); z.fuel.schlauch = wk(u, a.buehne + 1.4, a.buehne + 2.6); z.fuel.tuer = wk(u, a.tobias - 0.5, a.tobias + 0.5) * (1 - wk(u, a.tobias + SF + 0.5, a.tobias + SF + 1.4)); S.klein.kloetze = wk(u, a.klotz, a.klotz + 2.2); S.klein.kegel = wk(u, 2, 7);
      const C = S.cart, sc = Z.cart.lage(clamp((u - Z.cart.t0) / Z.cart.d, 0, 1), C); C.weg = sc; C.vis = true; if (gross) zugFahrt(S, Z.L, u); zugFahrt(S, Z.R, u);
      leuteTurn(P, u - s, S, t); ['sup', 'wing', 'tech', 'cpt', 'bulkOut', 'bulkIn', 'fuel', 'marsh'].forEach(id => spur(P, S, id, Math.max(0, u), V[id])); geduckt(P, L.cpt); gelaender(P, L.cpt); tief(P, L.bulkIn); kabelzug(P, S, u, a.kabel); if (u < a.kap) sitzt(S, 'cpt', 'cockpit'); else if (u < a.kap + ST) steigt(S, 'cpt', 'cockpit', (u - a.kap) / ST); if (u < 0) { L.marsh.act = u < -1.4 ? 'einwinken' : 'stopp'; L.marsh.k = 0; if (u > -1.4 && u < -0.9) { L.marsh.act2 = 'einwinken'; L.marsh.mix = 1 - (u + 1.4) / 0.5; } }
      if (u < a.band) sitzt(S, 'bulkIn', 'belt'); else if (u < a.band + ST) steigt(S, 'bulkIn', 'belt', (u - a.band) / ST); if (u < a.tobias) sitzt(S, 'fuel', 'fuel'); else if (u < a.tobias + SF) steigt(S, 'fuel', 'fuel', (u - a.tobias) / SF); else if (u < a.buehne) handlauf(P, L.fuel); else { L.fuel.y = BODEN + z.fuel.hub; L.fuel.blick = zuPerson(L.fuel, P.tank.punkt[0], AC.cy - AC.R * 0.55, P.tank.punkt[1] + 0.8); L.fuel.blickK = W((u - a.buehne - 1.4) / 1.2); }
      { const e = u - Z.cart.t1 - 0.4, n = lok(C, -1.97, 0), g = clamp(Math.min(u - Z.cart.t0, Z.cart.t1 - u) / 0.5, 0, 1), o = L.bulkOut; if (e < 0) { setz(o, n[0], BODEN, n[1], C.h, 'schieben'); o.act2 = null; o.gehen = W(g); o.weg = sc; o.tempo = 1.75; } else if (e < WX) { wechsel(o, o.act, 'schieben', e); o.griff = 1 - W(e / 0.4); } if (e < 0.4) { o.hl = [0.67, 1.08, -0.3]; o.hr = [0.67, 1.08, 0.3]; } }
      if (gross) { if (u < a.lena) aufLader(P, S, 'inMain', 'mdl', HINTEN, 'warten', 0); else { spur(P, S, 'inMain', u - a.lena, V.inMain); if (u - a.lena < WX) wechsel(L.inMain, L.inMain.act, 'warten', u - a.lena); } } else spur(P, S, 'lm', Math.max(0, u), V.lm);
      [['mdlOp', 'mdl', 5.9], ['ldlFOp', 'ldlF', 4.2], ['ldlAOp', 'ldlA', 4.2]].forEach(([id, k, d]) => { if (Z[k]) spanne(L[id], u, Z[k].t0 - 0.6, Math.min(Z[k].t1 + d, a.T - WX), 'pult', 'warten'); }); if (gross) wechsel(L.lm, 'warten', null, 1); return S;
    }
    const a = ablaufAb(P), Z = a.Z, V = a.V, m0 = a.m0, los = a.los, x = R.SCHUB * F((u - los) / R.TSCHUB, 0.25), kf = u - los + 1, ta = a.ali; geraete(P, 0, S); P.U.fork(t, z.fork); f.x = x; f.weg = -x; f.blitz = u > los - 2.5 ? blink(t) : 0; f.fan = kf > 0 ? (kf < 10 ? 0.45 * kf * kf : 9 * kf - 45) + (u < a.T ? 0 : 9 * (t % 1000)) : 0; f.heiss = wk(u, los, los + 6);
    if (gross) { z.mdl.hb = lerp(P.hM, 1.3, wk(u, m0, m0 + 3)); z.mdl.hm = lerp(P.hM, 0.5, wk(u, m0 - 0.6, m0 + 2.8)); T.main = 1 - wk(u, m0 + 1.8, m0 + 4.8); z.mdl.st = 1 - wk(u, m0 + 2.6, m0 + 3.5); fahrzeug(P, S, Z.mdl, u); }
    [['ldlF', 'lfwd', 0.4], ['ldlA', 'laft', 1.2]].forEach(([k, d, b]) => { z[k].hb = lerp(P.hU, 1.3, wk(u, b, b + 2)); z[k].hm = lerp(P.hU, 0.5, wk(u, b, b + 2.4)); T[d] = 1 - wk(u, b + 1.8, b + 3.8); z[k].st = 1 - wk(u, b + 2.4, b + 3.2); fahrzeug(P, S, Z[k], u); });
    z.belt.tip = lerp(P.hB + 0.04, 1.3, wk(u, ta - 1.8, ta + 0.2)); T.bulk = 1 - wk(u, a.zu[0], a.zu[1]); fahrzeug(P, S, Z.belt, u); fahrzeug(P, S, Z.gpu, u); T.crew = 1 - wk(u, a.crew, a.crew + 1.4); z.stairs.top = lerp(z.stairs.top, 2.75, wk(u, a.crew + 1.2, a.crew + 2.8)); fahrzeug(P, S, Z.stairs, u);
    z.fuel.hub = 1.0; z.fuel.schlauch = 0; fahrzeug(P, S, Z.fuel, u); S.cart.vis = false; S.klein.kegel = 1 - wk(u, 9, 15); S.klein.kloetze = 1 - wk(u, a.klotz - 1.6, a.klotz + 2.0); fahrzeug(P, S, Z.push, u); if (u >= Z.push.t1) { z.push.h = 0; z.push.z = 0; z.push.lenk = 0; } z.push.x += x; z.push.weg += x; z.push.stange = wk(u, Z.push.t1 - 2.4, Z.push.t1 - 0.6);
    if (gross) zugFahrt(S, Z.L, u); zugFahrt(S, Z.R, u);
    leuteTurn(P, 0, S, t); ['sup', 'wing', 'tech', 'cpt', 'bulkOut', 'bulkIn', 'marsh'].forEach(id => spur(P, S, id, u, V[id])); if (u > ta + ST) sitzt(S, 'bulkIn', 'belt'); else if (u > ta) steigt(S, 'bulkIn', 'belt', 1 - (u - ta) / ST); sitzt(S, 'fuel', 'fuel'); geduckt(P, S.leute.cpt); gelaender(P, S.leute.cpt); tief(P, S.leute.bulkIn); { const k = a.kabel; kabelzug(P, S, -u, [-k[3], -k[2], -k[1], -k[0]]); } if (u > a.kap + ST) sitzt(S, 'cpt', 'cockpit'); else if (u > a.kap) steigt(S, 'cpt', 'cockpit', 1 - (u - a.kap) / ST);
    if (gross) { if (u < a.lena) spur(P, S, 'inMain', u, V.inMain); else aufLader(P, S, 'inMain', 'mdl', HINTEN, 'warten', 0); } else spur(P, S, 'lm', u, V.lm); [['mdlOp', 'mdl'], ['ldlFOp', 'ldlF'], ['ldlAOp', 'ldlA']].forEach(([id, k]) => { if (Z[k]) spanne(L[id], u, -9, Z[k].t1, 'pult', 'warten'); }); if (gross) wechsel(L.lm, 'warten', null, 1);
    return S;
  };
})(typeof window !== 'undefined' ? window : this);
