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
    mdl:{haupt:[-9.0, -2.6], breit:5.1, stand:{pult:[-1.4, 2.12], helfer:[-1.0, -2.12], hinten:[-2.1, -2.12]}},
    ldl:{haupt:[-9.5, -3.4], breit:3.6, stand:{pult:[-2.2, 1.72], helfer:[-1.4, 1.72]}},
    tug:{achseH:-0.9, radstand:1.8, kupplung:-1.5}, dolly:{l:3.45, b:2.65, deck:0.5, oese:2.75, achseV:1.2, achseH:-1.2, kupplung:-1.85},
    wagen:{l:2.6, b:1.45, deck:0.52, oese:2.3, achseV:0.8, achseH:-0.8, kupplung:-1.4},
    belt:{l:7.2, unten:0.75}, push:{vorne:2.6, stange:4.2, achseH:-1.3, radstand:2.6}, fuel:{achseH:-2.0, radstand:4.0, stand:[-2.8, 0]}, crew:[4.2, -0.25, 2.7]
  };
  const SU = -22.6, NO = -19.4; // Straße: nach Süden zum Flugzeug, nach Norden zurück
  const lok = R.lok = (f, lx, lz) => [f.x + Math.cos(f.h) * lx + Math.sin(f.h) * lz, f.z - Math.sin(f.h) * lx + Math.cos(f.h) * lz];

  /* ---------- Feste Orte und Wege ---------- */
  R.plan = (AC, GE) => {
    const g = GE || R.GER, D = AC.doors, hs = AC.span / 2, cx = k => D[k] ? D[k].x0 + D[k].w / 2 : null, haut = o => Math.sqrt(AC.R * AC.R - o * o), site = A.site ? A.site.plan : {z:50, stationen:[-50, -44, -38], lehre:-32.2, waage:-27.6, ende:-24.05, dolly:SU, hoch:0.55};
    const P = {AC, g, hs, site, rot:hs + 3.4, xM:cx('main'), xF:cx('lfwd'), xA:cx('laft'), xB:cx('bulk'), yM:AC.cy + AC.mainOff, yU:AC.cy + AC.lowOff, haut};
    const bulkOff = AC.id === 'A300F' ? -1.9 : AC.lowOff + 0.15; P.yB = AC.cy + bulkOff; P.hM = P.yM - BODEN; P.hU = P.yU - BODEN; P.hB = P.yB - BODEN;
    P.zM = haut(AC.mainOff) + 0.05; P.zU = haut(AC.lowOff) + 0.06; P.zB = haut(bulkOff) - 0.2;
    const db = g.dolly.b / 2; P.bahnL = P.zM - g.mdl.haupt[0] + 0.12 + db; P.bahnR = -(P.zU - g.ldl.haupt[0] + 0.12 + db); P.rueckL = P.rot + 2.6; P.rueckR = -P.rueckL; P.park = P.rot + 5.6;
    P.zPM = P.zM - (g.mdl.haupt[0] + g.mdl.haupt[1]) / 2; P.zPU = -(P.zU - (g.ldl.haupt[0] + g.ldl.haupt[1]) / 2); // Mitte der Hauptbühnen
    const xm = P.xM == null ? 10 : P.xM, c = AC.crew || g.crew; P.crew = c;
    // Rundkurse: Halle, Straße, Bahn am Loader, hinter der roten Linie zurück, Wendeschleife nördlich der Halle
    const wende = [[NO, 63, 4], [-13.4, 69, 4], [-13.4, 78, 4.5], [SU, 78, 4.5], [SU, 62]], kL = xm + 8.4, kR = P.xA + 8.4;
    const pL = [[SU, 62], [SU, P.bahnL, 7], [kL, P.bahnL, 6], [kL, P.rueckL, 6], [NO, P.rueckL, 5]].concat(wende), pR = [[SU, 62], [SU, P.bahnR, 7], [kR, P.bahnR, 6], [kR, P.rueckR, 6], [NO, P.rueckR, 5]].concat(wende);
    P.cart = {x:P.xB + 2.35, z:-(P.zB + g.belt.l * 0.95 + 1.85), h:0}; const kB = P.cart.x + 10;
    const pB = [[SU, 62], [SU, P.bahnR, 7], [P.xA - 0.6, P.bahnR, 5], [P.xA + 3.6, P.cart.z, 5], [kB, P.cart.z, 5], [kB, P.rueckR, 6], [NO, P.rueckR, 5]].concat(wende);
    P.weg = {L:new M.Path(pL), R:new M.Path(pR), B:new M.Path(pB), Lr:new M.Path(pL.slice().reverse()), Rr:new M.Path(pR.slice().reverse())};
    P.warteS = -(P.rot + 14); P.weg.w1 = new M.Path([[SU, -20], [SU, -90]]); P.weg.w2 = new M.Path([[NO, -90], [NO, -20]]);
    // Tragfläche: Vorderkante und Hinterkante bei Abstand z
    const w = AC.wing; P.fluegel = z => { const a = Math.abs(z); if (!w) return [lerp(18.2, 28.8, (a - 2) / 20.42), a < 9.2 ? lerp(26.8, 27.8, (a - 2) / 7.2) : lerp(27.8, 30.7, (a - 9.2) / 13.22)]; const r0 = AC.R * 0.7, zk = AC.R + (hs - AC.R) * 0.33; return [lerp(w.le, w.tipLe, (a - r0) / (hs - r0)), a < zk ? w.le + w.chord * (1 - 0.08 * a / zk) : lerp(w.le + w.chord * 0.92, w.tipLe + w.tipChord, (a - zk) / (hs - zk))]; };
    // Fahrzeuge, die gerade an die Tür fahren. h zeigt zum Flugzeug
    P.fz = {mdl:{x:xm, z:P.zM, h:H, zp:P.park}, ldlF:{x:P.xF, z:-P.zU, h:-H, zp:-P.park}, ldlA:{x:P.xA, z:-P.zU, h:-H, zp:-P.park}, belt:{x:P.xB, z:-P.zB, h:-H, zp:-P.park}, stairs:{x:c[0], z:c[2] + 0.04, h:H, zp:P.park}, gpu:{x:AC.gear.nose - 3.3, z:-(AC.R + 1.5), h:-H, zp:-(P.park + 1.4)}};
    // Tankwagen steht mit der Hubbühne unter dem rechten Flügel, außerhalb der Bahn
    const zf = P.bahnR - 3.7, fl = P.fluegel(zf - 0.4), xt = (fl[0] + fl[1]) / 2 + g.fuel.stand[0], zq = -(P.park + 2.2); P.tank = {x:xt, z:zf, h:PI, punkt:[(fl[0] + fl[1]) / 2, zf + 0.6]};
    const kf = Math.max(xt + 16, P.xB + 5); P.weg.fIn = new M.Path([[kf + 12, zq], [kf, zq, 7], [Math.min(kf - 8, xt + 9), zf, 7], [xt, zf]]); P.weg.fOut = new M.Path([[xt, zf], [xt - 6, zf, 6], [xt - 14, zq, 6], [xt - 26, zq]]);
    // Schlepper für das Flugzeug
    const xp = AC.gear.nose - g.push.vorne - g.push.stange; P.schub = {x:xp, z:0, h:0}; P.weg.push = new M.Path([[xp - 15.5, -8.5], [xp - 11.5, -8.5, 4], [xp - 4.5, 0, 4], [xp, 0]]);
    P.wartL = i => ({x:14.5 + i * 1.5, z:P.rot + 0.8, h:H}); P.wartR = i => ({x:13.5 + i * 1.5, z:-(P.rot + 0.8), h:-H});
    const E = AC.eng, G2 = AC.gear, st = AC.stab;
    P.kloetze = [[G2.nose - 0.62, 0, 0], [G2.nose + 0.62, 0, 0], [G2.main - 1.45, G2.z, 0], [G2.main + 1.45, G2.z, 0], [G2.main - 1.45, -G2.z, 0], [G2.main + 1.45, -G2.z, 0]];
    P.kegel = [[AC.tipLe + 1.2, hs + 1.3], [AC.tipLe + 1.2, -(hs + 1.3)], [E.x - E.len / 2 - 1.3, E.z - 1.5], [E.x - E.len / 2 - 1.3, -(E.z - 1.5)], [AC.L + 2.6, 0], [st.tipLe + 1.4, st.span + 0.9], [st.tipLe + 1.4, -(st.span + 0.9)]];
    return P;
  };

  /* ---------- Spur einer Person aus Gehen und Stehen ---------- */
  const Gang = R.Gang = function (x, z, h, y) { this.sp = new M.Spur(); this.t = 0; this.x = x; this.z = z; this.h = h || 0; this.y = y == null ? BODEN : y; };
  const setz = (o, x, y, z, h, act) => { o.x = x; o.y = y; o.z = z; o.h = h; o.act = act; o.gehen = 0; o.weg = 0; o.tempo = 1.3; o.k = 0; o.sitzt = null; o.vis = true; o.hl = o.hr = o.blick = null; o.prop = null; o.beuge = 0; return o; };
  R.setz = setz;
  Gang.prototype = {
    // pts: [[x, z, y?], ...] ab jetzigem Ort. v in m je Sekunde
    geh:function (pts, v, act) {
      const all = [[this.x, this.z, this.y]].concat(pts.map(p => [p[0], p[1], p[2] == null ? null : p[2]])); let yy = this.y; all.forEach(p => { if (p[2] == null) p[2] = yy; yy = p[2]; });
      const path = new M.Path(all.map(p => [p[0], p[1], 0.45])), len = Math.max(0.01, path.len); v = v || 1.35; const d = len / v + 0.35, t0 = this.t, h0 = this.h, a = Math.min(0.4, 0.45 / d), q = {}, cum = [0]; for (let i = 1; i < all.length; i++) cum.push(cum[i - 1] + Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1])); const lc = cum[cum.length - 1] || 1;
      this.sp.add(t0, t0 + d, (k, o) => { const s = F(k, a) * len; path.at(s, q); let i = 1; const sc = s / len * lc; while (i < cum.length - 1 && cum[i] < sc) i++; const f = clamp((sc - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), 0, 1);
        setz(o, q.x, lerp(all[i - 1][2], all[i][2], f), q.z, M.lerpA(h0, q.h, W(k * d / 0.45)), act || 'stehen'); o.gehen = W(Math.min(k, 1 - k) * d / 0.4); o.weg = s; o.tempo = v; });
      path.at(len, q); this.x = q.x; this.z = q.z; this.h = q.h; this.y = all[all.length - 1][2]; this.t += d; return this; },
    steh:function (d, act, h, extra) { const x = this.x, y = this.y, z = this.z, h0 = this.h, h1 = h == null ? h0 : h; this.sp.add(this.t, this.t + d, (k, o) => { setz(o, x, y, z, M.lerpA(h0, h1, W(k * d / 0.5)), act); o.k = k; if (extra) Object.assign(o, extra); }); this.h = h1; this.t += d; return this; },
    // rundherum ohne Ende. Der Gang muss am Anfangsort enden
    ring:function () { const T = this.t; return (t, o) => { let u = t % T; if (u < 0) u += T; this.sp.at(u, o); return o; }; }
  };

  /* ---------- Ruhige Runden der Leute, die nicht direkt laden ---------- */
  R.runden = P => {
    const AC = P.AC, gn = AC.gear.nose, gm = AC.gear.main, gz = AC.gear.z, E = AC.eng, ei = E.x - E.len / 2, L = AC.L, gross = AC.cargoMain, U = {}, S = P.site, x0 = S.stationen;
    let g = new Gang(-4.2, 9.6, -H); g.steh(7, 'tablet', -0.5).geh([[-4.2, 3.4]]).steh(5, 'reden', 0.2).geh([[-4.2, 9.6]]); U.sup = g.ring();
    // Kapitän: Außencheck. Große Frachter mit Weg unter dem Rumpf, kleine Typen links herum und zurück
    const v = 1.25;
    if (gross) {
      const tip = AC.id === 'A300F', xh = Math.min(L - 1, AC.tailStart + 5); g = new Gang(-2.4, 0.9, 0); g.steh(3, 'pruefen', 0).geh([[gn - 0.6, 1.9]], v).steh(2.5, 'pruefen', -0.9).geh([[gn + 2.4, 0.7], [P.xF + 3.6, 0.5], [ei - 1.5, E.z - 2.6]], v).steh(3, 'pruefen', -0.4).geh([[ei - 0.4, gz - 0.6], [gm - 2.6, gz - 1.6]], v).steh(2.5, 'pruefen', -0.35);
      if (tip) g.geh([[gm + 2.6, gz + 1.6], [gm + 3.6, 15]], v).steh(2.5, 'pruefen', H * 0.6).geh([[gm + 6, gz + 1.4]], v); else g.geh([[gm + 4, gz]], v);
      g.geh([[xh - 7, 1.4], [L + 1.2, 1.3], [L + 1.2, -1.3], [xh - 6, -0.6], [P.xA - 2.8, -0.4], [gm + 2.6, -(gz - 1)]], v).steh(2.5, 'pruefen', PI - 0.4).geh([[gm - 2.4, -(gz - 1.8)], [ei - 0.4, -(gz - 0.6)], [ei - 1.4, -(E.z - 2.6)]], v).steh(3, 'pruefen', 0.4).geh([[P.xF + 3.6, -0.6], [gn + 2.4, -0.8], [gn - 0.8, -1.6], [-2.4, -0.9], [-2.4, 0.9]], v); U.cpt = g.ring();
    } else {
      const f = P.crew[2] + 7.6, w = [[P.crew[0] + 2.6, 4.2], [ei - 1.2, E.z - 0.4], [ei - 0.6, E.z + 2.2], [E.x + 3, E.z + 2.4], [gm + 3.4, gz + 2.2], [AC.tailStart - 1, 3.4], [L + 1, 1.2], [L + 1, -1.2], [AC.tailStart + 1.5, -2.6]];
      g = new Gang(-2.4, 0.4, 0); g.steh(3, 'pruefen', 0).geh([[-1.6, f], [P.crew[0] + 1.9, f]].concat(w.slice(0, 2)), v).steh(3, 'pruefen', 0).geh(w.slice(2, 5), v).steh(2.5, 'pruefen', 0.6).geh(w.slice(5), v).steh(3, 'pruefen', PI * 0.8).geh(w.slice(5, 8).reverse().concat([w[4]]), v).steh(2.5, 'pruefen', PI).geh([w[3], w[2], w[0], [P.crew[0] + 1.9, f], [-1.6, f], [-2.4, 0.4]], v); U.cpt = g.ring();
    }
    const gp = P.fz.gpu; g = new Gang(gp.x + 1.25, gp.z - 0.1, PI); g.steh(8, 'pult', PI).geh([[gp.x + 1.6, -1.9], [gn - 0.9, -1.4]]).steh(7, 'pruefen', -0.6).geh([[gp.x + 1.6, -1.9], [gp.x + 1.25, gp.z - 0.1]]); U.tech = g.ring();
    // Lager
    g = new Gang(-41, 54.1, 0); g.steh(6, 'tablet', H).geh([[-33.5, 54.1]]).steh(5, 'tablet', H).geh([[-41, 54.1]]); U.bsup = g.ring();
    g = new Gang(S.halle ? S.halle.x0 + 5.0 : -57, 57.4, H); g.steh(9, 'klemmbrett', PI).geh([[S.halle ? S.halle.x0 + 3.9 : -58, 57.3]]).steh(5, 'pruefen', PI + 0.6).geh([[S.halle ? S.halle.x0 + 5.0 : -57, 57.4]]); U.dgc = g.ring();
    g = new Gang(x0[0] + 0.9, 47.6, -H); g.steh(5, 'tragen', -H).geh([[x0[1] - 1.0, 47.5]], 1.2, 'tragen').steh(3, 'ablegen', -H).steh(4, 'gurt', -H).geh([[x0[0] + 0.9, 47.6]], 1.2).steh(1.6, 'heben', H); U.bld1 = g.ring();
    g = new Gang(x0[2] - 0.6, 52.5, H); g.steh(6, 'gurt', H).geh([[x0[2] + 1.5, 52.5]]).steh(6, 'klemmbrett', H).geh([[x0[2] - 0.6, 52.5]]); U.bld2 = g.ring();
    g = new Gang(S.waage - 1.2, 52.9, H); g.steh(8, 'klemmbrett', H).geh([[S.lehre + 1.3, 52.9]]).steh(5, 'pruefen', H + 0.5).geh([[S.waage - 1.2, 52.9]]); U.chk = g.ring();
    // Stapler: holt eine Palette aus dem Gang und stellt sie auf das blaue Feld
    const sw = new M.Path([[-58.5, 42.7], [x0[1], 42.7, 1.9], [x0[1], 44.3]]), T = 34, z = new M.Zahl(0); z.zu(4, 10.5, sw.len, 'fahr').zu(13, 20, 0, 'fahr'); const hz = new M.Zahl(0.06); hz.zu(1.6, 3.2, 0.32).zu(10.7, 12.2, 0.06).zu(24, 26, 1.4).zu(28, 30, 0.06);
    U.fork = (t, o) => { const u = ((t % T) + T) % T, s = z.at(u); sw.at(s, o); o.weg = s; o.gabel = hz.at(u); o.last = u < 12.4; o.auf = u >= 12.4; o.lenk = clamp((sw.at(s + 0.4, _q).h - o.h) * 1.2, -0.8, 0.8); return o; }; U.forkZiel = [x0[1], 45.9];
    return U;
  };
  const _q = {};
})(typeof window !== 'undefined' ? window : this);
