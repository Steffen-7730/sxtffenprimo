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
    P.pts = {L:pL, R:pR, B:pB}; P.warteS = -(P.rot + 14); P.weg.w1 = new M.Path([[SU, -20], [SU, -90]]); P.weg.w2 = new M.Path([[NO, -90], [NO, -20]]);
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
  const _q = {}, _r = {};

  /* ---------- Zustand S: alles, was die Welt zum Zeichnen braucht, nur Zahlen ---------- */
  const FZ = ['mdl', 'ldlF', 'ldlA', 'belt', 'stairs', 'gpu', 'fuel', 'push', 'fork'], TUEREN = ['main', 'lfwd', 'laft', 'bulk', 'crew'];
  R.zustand = () => { const S = {flug:{x:0, weg:0, blitz:0, nav:1, lande:0, fan:0}, tuer:{}, fz:{}, zug:{}, klein:{kloetze:1, kegel:1}, leute:{}, uld:[], halle:{lehre:'aus', waage:null, roll:0}, cur:null, cam:null}; TUEREN.forEach(k => { S.tuer[k] = 0; }); FZ.forEach(k => { S.fz[k] = {x:0, z:0, h:0, weg:0, lenk:0, vis:true, hb:1.3, hm:0.5, st:0, roll:0, tip:1.3, run:0, top:2.8, kabel:0, hub:1.0, schlauch:0, stange:0, gabel:0.1}; }); ['L', 'R', 'S'].forEach(k => { S.zug[k] = {path:null, s:0, n:3, art:'dolly', vis:true}; }); return S; };
  // Blickrichtung oder Ziel im Raum der Figur aus einem Punkt der Welt
  const zuPerson = R.zuPerson = (o, x, y, z) => { const dx = x - o.x, dz = z - o.z, c = Math.cos(o.h), s = Math.sin(o.h); return [dx * c - dz * s, y - o.y, dx * s + dz * c]; };
  // Person aus einer Spur, mit weichem Wechsel der Handlung
  const person = R.person = (sp, t, o) => { const p = sp.p; sp.at(t, o); if (p.length < 2) return o; let a = 0, b = p.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (p[m].t0 <= t) a = m; else b = m - 1; } const u = t - p[a].t0; if (a > 0 && u < 0.45) { const v = p[a - 1]; v.f(1, _r, v.t1); if (_r.act !== o.act) { o.act2 = _r.act; o.mix = 1 - W(u / 0.45); } } return o; };
  const neu = () => setz({}, 0, 0, 0, 0, 'stehen'), PERS = 'sup lm mdlOp inMain ldlFOp ldlAOp bulkIn bulkOut tugL tugR marsh tech fuel push wing cpt bsup bld1 bld2 chk dgc fork shut'.split(' ');
  R.PERSONEN = PERS;
  const hole = (S, id) => { const o = S.leute[id] || (S.leute[id] = neu()); o.act2 = null; o.mix = 0; return o; };

  /* ---------- Abfertigung in Ruhe: Geräte stehen am Flugzeug, Leute drehen ihre Runden ---------- */
  const stell = (f, q, z, weg) => { f.x = q.x; f.z = z == null ? q.z : z; f.h = q.h; f.weg = weg || 0; f.lenk = 0; f.vis = true; };
  const steht = (S, id, x, y, z, h, act) => setz(hole(S, id), x, y, z, h, act);
  const aufLader = (P, S, id, fz, st, act, dh) => { const f = S.fz[fz], q = lok(f, st[0], st[1]); return setz(hole(S, id), q[0], BODEN + f.hb, q[1], f.h + (dh || 0), act); };
  const sitzt = (S, id, auf) => { const o = hole(S, id); setz(o, 0, 0, 0, 0, 'fahren'); o.sitzt = auf; return o; };
  R.turn = (P, t, S) => {
    const AC = P.AC, g = P.g, gross = !!AC.cargoMain, z = S.fz, U = P.U || (P.U = R.runden(P)), q = P.fz;
    S.t = t; Object.assign(S.flug, {x:0, weg:0, blitz:0, nav:1, lande:0, fan:0}); S.tuer.main = gross ? 1 : 0; S.tuer.lfwd = S.tuer.laft = S.tuer.bulk = S.tuer.crew = 1; S.klein.kloetze = S.klein.kegel = 1; S.cur = S.cam = null; S.halle.lehre = 'aus'; S.halle.waage = null; S.halle.roll = 0; S.uld.length = 0;
    ['mdl', 'ldlF', 'ldlA', 'belt', 'stairs', 'gpu'].forEach(k => stell(z[k], q[k], null, Math.abs(q[k].zp - q[k].z)));
    if (gross) { z.mdl.hb = z.mdl.hm = P.hM; z.mdl.st = 1; } else { stell(z.mdl, q.mdl, q.mdl.zp); z.mdl.hb = 1.3; z.mdl.hm = 0.5; z.mdl.st = 0; }
    ['ldlF', 'ldlA'].forEach(k => { z[k].hb = z[k].hm = P.hU; z[k].st = 1; }); z.belt.tip = P.hB + 0.04; z.belt.run = 0; z.stairs.top = AC.cy + P.crew[1] - BODEN; z.gpu.kabel = 1; stell(z.fuel, P.tank); z.fuel.weg = P.weg.fIn.len; z.fuel.hub = 1.6; z.fuel.schlauch = 1;
    stell(z.push, {x:P.schub.x - 15.5, z:-8.5, h:0}); z.push.stange = 0; U.fork(t, z.fork); z.fork.h = z.fork.h; z.fork.vis = true;
    zugStand(P, S, 'L', gross ? 'L' : 'w1', gross ? P.stand.L : P.stand.w1); zugStand(P, S, 'R', 'R', P.stand.R); zugStand(P, S, 'S', 'L', P.stand.S); S.zug.S.n = 3; S.zug.S.art = 'dolly';
    // Leute
    ['sup', 'cpt', 'tech', 'bsup', 'dgc', 'bld1', 'bld2', 'chk'].forEach(id => U[id](t, hole(S, id)));
    const m = g.mdl.stand, l = g.ldl.stand; aufLader(P, S, 'mdlOp', 'mdl', m.pult, t % 17 < 7 ? 'pult' : 'warten'); aufLader(P, S, 'lm', 'mdl', m.helfer, t % 23 < 13 ? 'klemmbrett' : 'reden', t % 23 < 13 ? 0 : 0.9);
    if (gross) steht(S, 'inMain', P.xM - 0.7, P.yM, P.zM - 1.1, -0.5, t % 19 < 9 ? 'warten' : 'pruefen').k = (t % 19 - 9) / 10; else aufLader(P, S, 'inMain', 'mdl', m.hinten, 'warten', PI);
    aufLader(P, S, 'ldlFOp', 'ldlF', l.pult, t % 21 < 9 ? 'pult' : 'warten'); aufLader(P, S, 'ldlAOp', 'ldlA', l.pult, t % 25 < 10 ? 'warten' : 'pult');
    const b = P.bulkPlatz; steht(S, 'bulkIn', b.ali[0], P.yU, b.ali[1], b.ali[2], 'knien'); steht(S, 'bulkOut', b.nina[0], BODEN, b.nina[1], b.nina[2], t % 20 < 12 ? 'warten' : 'klemmbrett');
    sitzt(S, 'tugL', 'L'); sitzt(S, 'tugR', 'R'); sitzt(S, 'shut', 'S'); sitzt(S, 'push', 'push'); const fo = sitzt(S, 'fork', 'fork'); fo.act = 'stapler';
    const tk = lok(z.fuel, g.fuel.stand[0], g.fuel.stand[1]), f = steht(S, 'fuel', tk[0], BODEN + z.fuel.hub, tk[1], z.fuel.h + PI, 'tanken'); f.blick = zuPerson(f, P.tank.punkt[0], P.hM + BODEN - 0.6, P.tank.punkt[1]);
    steht(S, 'marsh', P.crew[0] - 2.2, BODEN, P.crew[2] + 6.6, -0.6, t % 27 < 15 ? 'warten' : 'stehen'); steht(S, 'wing', AC.tipLe + 0.4, BODEN, P.hs - 0.9, PI, t % 31 < 16 ? 'warten' : 'stehen');
    return S;
  };
  function zugStand(P, S, key, weg, s) { const z = S.zug[key]; z.path = typeof weg === 'string' ? P.weg[weg] : weg; z.s = s; z.n = 3; z.art = 'dolly'; z.vis = true; }
  const trocken = (P, n, art) => new M.Zug(P.g.tug, Array.from({length:n}, () => art === 'wagen' ? P.g.wagen : P.g.dolly));
  // Haltepunkte und Plätze, die von Zügen abhängen
  R.halte = P => {
    const z = P.zug3 = trocken(P, 3), w = P.weg, X = P.xM == null ? 10 : P.xM; P.zugLang = z.laenge();
    const n = (p, j, x, zz, a, b) => z.finde(p, j, x, zz, a, b); P.stand = {}; const sL = w.L.near(X, P.bahnL, 20, w.L.len / 2), sR = w.R.near(P.xF, P.bahnR, 20, w.R.len / 2);
    P.stand.L = n(w.L, 1, X, P.bahnL, sL - 8, sL + 8); P.stand.R = n(w.R, 1, P.xF, P.bahnR, sR - 8, sR + 8); P.stand.S = n(w.L, 0, SU, P.site.z, 0, 30);
    P.stand.w1 = w.w1.near(SU, P.warteS, 0, 70); P.stand.w2 = w.w2.near(NO, P.warteS - 12, 0, 70);
    const f = P.fz.belt, cz = P.cart.z, un = lok(f, -P.g.belt.l * 0.97, 0); P.bulkPlatz = {unten:[un[0], un[1]], nina:[P.xB + 0.98, cz + 0.55, PI * 0.72], ali:[P.xB - 0.95, -(P.zB - 1.35), -0.75]};
    return P;
  };
  R.bau = (AC, GE) => R.halte(R.plan(AC, GE));

  /* ---------- Ladung vorbereiten. prof ist der Querschnitt [[z, h], ...] der Position ---------- */
  R.teil = (p, prof) => { const b = prof.filter(q => q[1] < 0.02).map(q => q[0]), a = Math.min(...b), c = Math.max(...b), zc = (a + c) / 2, al = prof.map(q => q[0]), bulk = p.id === 'BULK';
    return {id:p.id, tuer:bulk ? 'bulk' : p.comp, main:p.deck === 'main', bulk, order:p.order || 0, x:p.x0 + p.len / 2, y:p.y0, z:zc, len:p.len, hx:p.len / 2, wz:c - a, z0:Math.min(...al), z1:Math.max(...al), quer:!bulk && c - a > 2.7}; };
  const LADER = {main:'mdl', lfwd:'ldlF', laft:'ldlA'};
  const rechteck = it => ({x0:it.x - it.hx, x1:it.x + it.hx, z0:it.z0, z1:it.z1});
  const abstand = (x, z, r) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));

  /* ---------- Schleppzug mit langem Weg aus mehreren Runden ---------- */
  function Fuhre(P, key, n, art) { this.P = P; this.key = key; this.n = n; this.art = art || 'dolly'; this.zug = trocken(P, n, art); this.pts = null; this.path = null; this.rund = []; this.z = null; this.s = 0; this.frei = null; }
  Fuhre.prototype = {
    runde:function (typ) { const a = this.path ? this.path.len : 0, q = this.P.pts[typ]; this.pts = this.pts ? this.pts.concat(q.slice(1)) : q.slice(); this.path = new M.Path(this.pts); const r = {typ, a, b:this.path.len}; this.rund.push(r); return r; },
    punkt:function (r, j, x, z) { const m = this.path.near(x, z, r.a, r.b); return this.zug.finde(this.path, j, x, z, Math.max(r.a, m - 10), Math.min(r.b + 30, m + 10)); },
    dock:function (r, j) { return this.zug.finde(this.path, j || 0, SU, this.P.site.z, r.a - 14, r.a + 26); },
    start:function (s) { this.s = s; this.z = new M.Zahl(s); },
    dauer:function (d, v) { const ta = d < 12 ? 1.2 : 2.6; return d / (v || (d < 12 ? 3.4 : d < 40 ? 5.2 : 7.6)) + ta; },
    fahre:function (t0, s, v, bis) { const d = s - this.s; if (d < 0.01) return t0; let T = this.dauer(d, v); if (bis && bis > t0 + T) T = bis - t0; this.z.zu(t0, t0 + T, s, Math.min(0.5, (d < 12 ? 1.2 : 2.6) / T)); this.s = s; return t0 + T; },
    wann:function (s, a, b) { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (this.z.at(m) < s) a = m; else b = m; } return b; }
  };

  /* ---------- Film ---------- */
  R.film = (P, mode, items, fest) => {
    const AC = P.AC, g = P.g, D = AC.doors, raus = mode === 'unload', kette = mode === 'chain', site = P.site, U = P.U || (P.U = R.runden(P)); fest = fest || [];
    const rang = {main:0, lfwd:1, laft:2, bulk:3}; items = items.slice().sort((a, b) => rang[a.tuer] - rang[b.tuer] || (raus ? b.order - a.order : a.order - b.order));
    const F = {mode, items, P, T:0}, N = items.length, X = {main:P.xM, lfwd:P.xF, laft:P.xA, bulk:P.xB}, H0 = {main:P.hM, lfwd:P.hU, laft:P.hU}, ZP = {main:P.zPM, lfwd:P.zPU, laft:P.zPU}, ZL = {main:P.bahnL, lfwd:P.bahnR, laft:P.bahnR};
    const hz = {}, bereit = {}, roll = {}; ['main', 'lfwd', 'laft'].forEach(k => { hz[k] = new M.Zahl(raus ? H0[k] : 0.5); bereit[k] = 0; roll[k] = new M.Zahl(0); }); let rollW = {main:0, lfwd:0, laft:0};
    const bandZ = new M.Zahl(0), hub = 0.5;
    // 1. Geometrie je ULD
    items.forEach((it, i) => {
      it.i = i; it.segs = []; if (it.bulk) return; const bel = fest.concat(raus ? items.slice(i + 1) : items.slice(0, i)).filter(b => b.tuer === it.tuer), xd = X[it.tuer], d = D[it.tuer], re = bel.map(rechteck); it.bel = re;
      it.r0 = it.quer ? -H : 0; const kreis = Math.hypot(it.hx, it.wz / 2) + 0.02; it.dreh = !it.quer ? null : it.main && re.every(b => abstand(xd, 0, b) > kreis) ? 'tuer' : 'dolly'; const hx = it.dreh === 'tuer' ? it.wz / 2 : it.hx;
      let lo = d.x0 + 0.03 + hx, hi = d.x0 + d.w - 0.03 - hx; if (lo > hi) lo = hi = (lo + hi) / 2; const nah = Math.abs(it.x - xd) < hx + 0.6; bel.forEach(b => { if (it.main ? b.z1 < it.z0 + 0.02 : b.z0 > it.z1 - 0.02) return; if (b.x > it.x) hi = Math.min(hi, b.x - b.hx - hx - 0.01); else lo = Math.max(lo, b.x + b.hx + hx + 0.01); });
      it.xe = lo > hi ? (lo + hi) / 2 : clamp(nah ? it.x : xd, lo, hi); it.zs = it.dreh === 'tuer' || Math.abs(it.z) < 0.2 ? it.z : it.main ? Math.abs(it.z) : -Math.abs(it.z); it.xd = xd; it.hoch = H0[it.tuer];
    });
    const yR = AC.id ? P.yM : 0;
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
    const dauer = {dolly:() => 0.6, take:it => it.dreh === 'dolly' ? 3.8 : 2.2, lift:it => it.main ? 2.8 : 2.2, door:it => it.dreh === 'tuer' ? 4.4 : 2.8, side:it => Math.abs(it.zs - it.z) > 0.05 ? 1.1 : 0, roll:it => Math.abs(it.xe - it.x) > 0.02 ? 0.7 + Math.abs(it.xe - it.x) / 8 : 0, lock:() => raus ? 1.8 : 1.0};
    const seg = (it, k, t0, d, t1, f) => { const q = {k, it, t0, t1:t1 == null ? t0 + d : t1, d:Math.max(1e-3, d)}; q.f = f || ((kk, o) => LAGE[k](it, raus ? 1 - kk : kk, o)); it.segs.push(q); return q; };

    // 2. Züge und Gruppen
    const ZG = {}, gr = []; items.forEach(it => { if (it.bulk && !kette) return; const b = it.tuer === 'main' ? 'L' : it.bulk ? 'B' : 'R'; let G = gr[gr.length - 1]; if (!G || G.bahn !== b || G.it.length === (kette ? 1 : 3)) { G = {bahn:b, it:[], nr:gr.filter(q => q.bahn === b).length}; gr.push(G); } it.g = G; it.j = G.it.length; G.it.push(it); });
    const halt = (f, G, it) => it.bulk ? f.punkt(G.rund, it.j, P.cart.x, P.cart.z) : f.punkt(G.rund, it.j, it.xd, ZL[it.tuer]);
    const letzte = {}; // letzte Gruppe je Bahn: Ende und Zeitpunkt, ab dem der Warteplatz frei ist
    // Zug für eine Gruppe rufen. Gibt die Zeit zurück, ab der Wagen 0 an der Tür steht
    const rufe = G => {
      const kand = G.bahn === 'L' ? ['L', 'S'] : ['R', 'S', 'L'], v = letzte[G.bahn]; let best = null, bt = 1e9;
      kand.forEach(k => { const f = ZG[k], e = !f ? (G.nr === 0 ? 0 : k === 'S' ? 0.001 : 0.002) : f.frei + f.dauer(P.weg[f.rund[f.rund.length - 1].typ].len * 0.8); if (G.nr === 1 && !f && k === kand[0]) return; if (e < bt - 1e-6) { bt = e; best = k; } });
      let f = ZG[best]; const neuF = !f; if (neuF) f = ZG[best] = new Fuhre(P, best, 3); G.f = f; G.rund = f.runde(G.bahn); const s0 = halt(f, G, G.it[0]), sq = s0 - P.zugLang - 2.4, sd = f.dock(G.rund);
      if (neuF && G.nr === 0) { f.start(s0); letzte[G.bahn] = G; G.weg = 0; return 0; }
      const vorEnde = v ? v.ende + 0.8 : 0, platzFrei = v && v.weg ? v.weg + 3 : 0; let t = 0;
      if (neuF) { f.start(platzFrei > 0 ? sd : sq); } else { t = f.frei + 0.2; const td = f.dauer(sd - f.s), tq = f.dauer(sq - sd); if (platzFrei > t + td + tq + 6) { t = f.fahre(t, sd); t = Math.max(t + 1.5, platzFrei - tq); } }
      if (f.s < sq - 0.01) { const T = f.dauer(sq - f.s); if (t + T < vorEnde + 1.5) t = f.fahre(t, sq, null, platzFrei > t + T ? platzFrei : null); }
      t = Math.max(t, vorEnde); G.weg = t; letzte[G.bahn] = G; return f.fahre(t, s0);
    };
    const rueck = (G, it, i, t) => { const n = G.it[it.j + 1], f = G.f; if (n) return f.fahre(t + 0.15, halt(f, G, n)); f.frei = t; G.ende = t; return 0; };

    // 3. Ablauf
    let t = 0.5, an = 0, shut = null; const einzeln = kette && N === 1;
    if (kette) { shut = ZG.S = new Fuhre(P, 'S', 1, items[0] && items[0].bulk ? 'wagen' : 'dolly'); }
    const ablauf = (it, ab) => { // Loader, Tür, Position. ab ist die Zeit, ab der die ULD auf dem Dolly an der Tür steht
      const k = it.tuer; let a = ab, q;
      if (!raus) {
        q = seg(it, 'take', a, dauer.take(it)); it.tAuf = q.t0; const dr = Math.abs(ZL[k] - ZP[k]), dd = Math.abs(ZP[k] - it.zs); roll[k].zu(q.t1 - 2.2, q.t1, rollW[k] += dr); it.gabe = q.t1; a = q.t1;
        q = seg(it, 'lift', a + 0.1, dauer.lift(it)); hz[k].zu(q.t0, q.t1, it.hoch); a = q.t1; q = seg(it, 'door', a, dauer.door(it)); const m = q.t0 + 2.8 * 0.6; roll[k].zu(q.t0, q.t0 + 2.8, rollW[k] += dd); hz[k].zu(m, m + 2.6, hub); bereit[k] = m + 2.6; a = q.t1;
        ['side', 'roll', 'lock'].forEach(w => { const d = dauer[w](it); if (d > 0) { q = seg(it, w, a, d); a = q.t1; } });
      }
      return a;
    };
    items.forEach((it, i) => {
      const k = it.tuer, G = it.g; it.t0 = t;
      if (kette) {
        G.f = shut; G.rund = shut.runde(G.bahn); const sD = shut.dock(G.rund); let dA = 0; if (i === 0) shut.start(sD); else dA = shut.fahre(items[i - 1].gabe + 0.25, sD);
        const st = site.stationen[2 - i % 3], wa = site.waage, y0 = BODEN + site.hoch; it.st = st; let a = t, q; it.auf0 = null;
        if (!it.bulk) {
          const dB = einzeln ? 10 : 8; q = seg(it, 'build', a, dB, null, (kk, o) => { o.x = st; o.y = y0; o.z = site.z; o.ry = 0; o.bau = kk; o.sich = 0; }); a = q.t1; q = seg(it, 'net', a, it.con ? 2.2 : 3.4, null, (kk, o) => { o.x = st; o.y = y0; o.z = site.z; o.ry = 0; o.sich = kk; }); a = q.t1;
          const dg = (wa - st) / 2.2 + 1.2; q = seg(it, 'gauge', a, dg, null, (kk, o) => { o.x = lerp(st, wa, M.fahr(kk, 0.2)); o.y = y0; o.z = site.z; o.ry = 0; }); a = q.t1; it.lehre = [q.t0, q.t1];
          const dw = 1.7, dt = it.quer ? 0 : 1.6, dr = 2.4, ro = Math.max(a + dw + dt, dA + 0.3), ges = ro + dr - a; q = seg(it, 'weigh', a, ges, null, (kk, o) => { const u = kk * ges, e = W((u - (ro - a)) / dr); o.x = lerp(wa, SU, e); o.y = BODEN + lerp(site.hoch, hub, e); o.z = site.z; o.ry = it.quer ? 0 : H * W((u - dw) / 1.6); }); it.waage = [a, a + dw]; it.rollDock = [ro, ro + dr]; a = q.t1; it.auf0 = a;
        } else { q = seg(it, 'weigh', Math.max(a, dA), 2.6, null, (kk, o) => { o.x = SU; o.z = site.z; o.y = BODEN; o.ry = H; }); it.waage = [q.t0, q.t0 + 1.6]; a = q.t1; it.auf0 = 0; shut.tausch = i ? dA - 6 : 0; }
        const s1 = halt(shut, G, it), t1 = shut.fahre(a + 0.2, s1); q = seg(it, 'drive', a, t1 - a, null, null); q.zug = true; a = t1;
        if (it.bulk) { a = band(it, a + 0.2); it.gabe = a; } else { q = seg(it, 'dolly', a, Math.max(0.5, bereit[k] - a)); q.zug = true; a = ablauf(it, q.t1); }
        t = a + 0.25; it.t1 = a; return;
      }
      if (it.bulk) { if (raus) { const a = seg(it, 'lock', t, 1.0, null, (kk, o) => LAGE.lock(it, 1, o)); t = a.t1; } t = band(it, t + 0.2) + 0.25; it.t1 = t - 0.25; return; }
      an = it.j === 0 ? rufe(G) : an;
      if (!raus) { const q = seg(it, 'dolly', t, Math.max(0.6, an + 0.3 - t, bereit[k] + 0.1 - t)); q.zug = true; it.j0 = G.f; const e = ablauf(it, q.t1); an = rueck(G, it, i, it.gabe); t = e + 0.15; it.t1 = e; }
      else {
        let a = t, q; ['lock', 'roll', 'side'].forEach(w => { const d = dauer[w](it); if (d > 0) { q = seg(it, w, a, d); a = q.t1; } }); a = Math.max(a, bereit[k] - 0.3); if (q.t1 < a) q.t1 = a; q = seg(it, 'door', a, dauer.door(it)); const dr = Math.abs(ZL[k] - ZP[k]), dd = Math.abs(ZP[k] - it.zs); roll[k].zu(q.t1 - 2.8, q.t1, rollW[k] -= dd); a = q.t1;
        q = seg(it, 'lift', a, dauer.lift(it), Math.max(a + dauer.lift(it) + 0.1, an + 0.25)); hz[k].zu(a, a + q.d, hub); a = q.t1; q = seg(it, 'take', a, dauer.take(it)); roll[k].zu(q.t0, q.t0 + 2.2, rollW[k] -= dr); const m = q.t0 + 2.2 * 0.75; const mehr = items[i + 1] && items[i + 1].tuer === k; if (mehr) { hz[k].zu(m, m + 2.6, it.hoch); bereit[k] = m + 2.6; } a = q.t1; it.auf0 = a; q = seg(it, 'dolly', a, 0.5); q.zug = true; it.gabe = q.t1; an = rueck(G, it, i, it.gabe); t = q.t1 + 0.15; it.t1 = q.t1;
      }
    });

    // Lose Fracht über das Band. Jedes Stück hat seine eigene Zeit
    function band(it, ab) {
      const n = it.n || 10, tak = 0.95, TL = 0.95, BD = 3.3, TI = 1.15, ges = (n - 1) * tak + TL + BD + TI, q = seg(it, 'belt', ab, ges, null, (kk, o) => { LAGE.lock(it, 1, o); o.stk = raus ? 1 - kk : kk; }); it.band = {t0:q.t0, t1:q.t1, n, tak, TL, BD, TI, ges}; bandZ.zu(q.t0, q.t1, (raus ? -1 : 1) * 2.1 * ges, 'lin'); if (raus) return q.t1; const l = seg(it, 'lock', q.t1, 1.4, null, (kk, o) => { LAGE.lock(it, 1, o); o.stk = 1; }); return l.t1;
    }
    F.T = t + 0.8;
    // 4. Züge am Ende: alle reihen sich vor der Halle auf
    if (!kette) Object.values(ZG).sort((a, b) => a.frei - b.frei).forEach((f, i) => { const l = f.rund[f.rund.length - 1], o = f.path; const s = f.zug.finde(o, 0, SU, site.z, l.b - 10, l.b + 26) - i * (P.zugLang + 3); if (f.frei != null && s > f.s + 1) F.T = Math.max(F.T, Math.min(f.fahre(f.frei + 0.2, s), F.T + 6)); });
    else if (N) { const it = items[N - 1], l = it.g.rund, s = shut.zug.finde(shut.path, 0, SU, site.z, l.b - 10, l.b + 26); shut.fahre(it.gabe + 0.25, s); }
    F.zuege = ZG;
    // Sichtbar auf dem Dolly: ab der Halle beziehungsweise bis zur Halle
    items.forEach(it => { const f = it.g && it.g.f; if (kette || !f || it.bulk) return; if (!raus) { const s = f.dock(it.g.rund); it.ab = f.z.at(0) >= s - 1 ? -1 : f.wann(s, 0, it.t0 + 60); } else { const s = f.zug.finde(f.path, it.j, SU, site.z, it.g.rund.b - 10, it.g.rund.b + 26); const e = f.z.at(F.T + 200) >= s - 0.5 ? f.wann(s, it.t0, F.T + 200) : 1e9; it.bis = e; } });
    if (kette) items.forEach((it, i) => { const g3 = Math.floor(i / 3) * 3; it.ab = g3 === 0 ? -1 : items[g3 - 1].auf0 != null ? items[g3 - 1].auf0 + 3 : items[g3 - 1].t0; });

    // 5. Lena im Hauptdeck: Wartepunkt neben dem Weg, dann Riegel
    const lena = new Gang(P.xM == null ? 0 : P.xM, P.zM - 1.1, 0, P.yM); const haupt = items.filter(q => q.main); let lenaAuf = null;
    if (haupt.length && P.xM != null) {
      const bruecke = lok(P.fz.mdl, g.mdl.stand.hinten[0], g.mdl.stand.hinten[1]);
      haupt.forEach((it, i) => {
        const vor = it.xe - it.x, d = Math.abs(vor) < 0.3 ? 0 : Math.sign(vor), sg = it.z >= 0 ? 1 : -1, kante = it.x + d * it.hx, wege = [{x0:it.xe - (it.dreh === 'tuer' ? 1.62 : it.hx), x1:it.xe + (it.dreh === 'tuer' ? 1.62 : it.hx), z0:Math.min(it.z0, it.dreh === 'tuer' ? -it.hx : 9), z1:9}, {x0:Math.min(it.xe, it.x) - it.hx, x1:Math.max(it.xe, it.x) + it.hx, z0:it.z0, z1:it.z1}]; if (it.dreh === 'tuer') wege.push({x0:it.xe - 1.75, x1:it.xe + 1.75, z0:-1.75, z1:1.75});
        const frei = (q, r) => it.bel.every(b => abstand(q[0], q[1], b) > r) && wege.every(b => abstand(q[0], q[1], b) > r), quer = Math.abs(it.z) < 0.2, kand = quer ? [[it.x, 1.99], [it.x, -1.99], [kante + d * 1.0, 1.99], [kante + d * 1.0, -1.99], [it.x - 1.2, -1.99], [it.x + 1.2, -1.99]] : [[it.x + d * 0.9, -sg * 1.3], [kante + d * 1.5, -sg * 1.35], [it.x, -sg * 1.3], [P.xM, -1.45], [P.xM + 1.2, -1.45], [P.xM - 1.2, -1.45]];
        let w = kand.find(q => frei(q, quer ? 0.24 : 0.34)); it.warte = w ? {x:w[0], z:w[1], y:P.yM} : {x:bruecke[0], z:bruecke[1], y:P.yM, aussen:true};
        it.riegel = d ? {x:kante + d * 0.46, z:clamp(it.z, -1.3, 1.3), h:d > 0 ? PI : 0} : {x:it.x, z:it.z1 + 0.46, h:H}; if (quer && !d) it.riegel = {x:it.x, z:w && w[1] < 0 ? -2.02 : 2.02, h:w && w[1] < 0 ? -H : H};
      });
      const geheZu = (q, tEnde, it, act) => { const dx = q.x - lena.x, dz = q.z - lena.z, d = Math.hypot(dx, dz); if (d < 0.06) return; const pts = []; const m = [(q.x + lena.x) / 2, (q.z + lena.z) / 2]; if (it && it.bel.some(b => abstand(m[0], m[1], b) < 0.2)) { const s = Math.sign(it.xe - it.x) || 1, x = s > 0 ? Math.max(q.x, lena.x) + 0.3 : Math.min(q.x, lena.x) - 0.3; pts.push([x, lena.z], [x, q.z]); } pts.push([q.x, q.z, q.y]); const v = clamp(d / Math.max(0.3, tEnde - lena.t - 0.35), 1.2, 3.4); lena.geh(pts, v, act); };
      const w0 = haupt[0].warte; lena.x = w0.x; lena.z = w0.z; if (raus) { lena.x = haupt[0].riegel.x; lena.z = haupt[0].riegel.z; }
      haupt.forEach((it, i) => { const S1 = n => it.segs.find(q => q.k === n), tuer = S1('door'), ro = S1('roll') || S1('side') || tuer, lo = S1('lock'), w = it.warte, r = it.riegel;
        if (!raus) { geheZu(w, tuer.t0, it); const zu = M.heading(P.xM - lena.x, P.zM - lena.z); if (ro.t1 - 0.7 > lena.t) lena.steh(tuer.t0 - lena.t > 0 ? tuer.t0 - lena.t : 0.01, 'warten', zu).steh(Math.max(0.1, ro.t1 - 0.65 - Math.max(lena.t, tuer.t0)), 'zeigen', zu); if (lena.t < ro.t1 - 0.65) lena.t = ro.t1 - 0.65; geheZu(r, lo.t0 + 0.1, null); lena.steh(Math.max(0.4, lo.t1 - lena.t), 'riegel', r.h); }
        else { geheZu(r, lo.t0, it); if (lena.t < lo.t0) lena.steh(lo.t0 - lena.t, 'stehen', r.h); lena.steh(0.95, 'riegel', r.h); geheZu(w, lo.t1 + 0.2, null); const zu = M.heading(P.xM - lena.x, P.zM - lena.z); lena.steh(Math.max(0.1, tuer.t1 - lena.t), 'zeigen', zu); }
      });
      lena.steh(1e4, 'warten'); lenaAuf = lena.sp;
    }

    // 6. Zeitpunkt auswerten
    const alleSegs = []; items.forEach(it => it.segs.forEach(q => alleSegs.push(q))); alleSegs.sort((a, b) => a.t0 - b.t0); F.segs = alleSegs;
    const segAt = u => { let a = 0, b = alleSegs.length - 1; if (b < 0 || u < alleSegs[0].t0) return null; while (a < b) { const m = (a + b + 1) >> 1; if (alleSegs[m].t0 <= u) a = m; else b = m - 1; } return alleSegs[a]; };
    const trk = {}; Object.keys(ZG).forEach(k => { trk[k] = ZG[k].zug; });
    F.at = (u, S) => {
      R.turn(P, u, S); u = clamp(u, 0, F.T); const z = S.fz;
      if (AC.cargoMain) { z.mdl.hm = hz.main.at(u); z.mdl.roll = roll.main.at(u); } z.ldlF.hm = hz.lfwd.at(u); z.ldlF.roll = roll.lfwd.at(u); z.ldlA.hm = hz.laft.at(u); z.ldlA.roll = roll.laft.at(u); z.belt.run = bandZ.at(u);
      // Züge
      ['L', 'R', 'S'].forEach(k => { const f = ZG[k], q = S.zug[k]; if (!f) { if (k !== 'S') zugStand(P, S, k, k === 'L' ? 'w1' : 'w2', P.stand[k === 'L' ? 'w1' : 'w2']); return; } q.path = f.path; q.s = f.z.at(u); q.n = f.n; q.art = kette && f.tausch != null && u >= f.tausch ? 'wagen' : f.art === 'wagen' ? 'wagen' : 'dolly'; f.zug.set(f.path, q.s, 0, false); });
      S.wagenAmZug = kette && S.zug.S.art === 'wagen';
      // Ladung
      const sg = segAt(u); items.forEach((it, i) => {
        const o = S.uld[i] || (S.uld[i] = {}); o.id = it.id; o.it = it; o.vis = true; o.bau = 1; o.sich = 1; o.zug = null; o.stk = it.bulk ? (raus ? (u < it.segs[0].t0 ? 1 : 0) : 0) : null; const a = it.segs[0], b = it.segs[it.segs.length - 1]; let q = null;
        if (u < a.t0) { if (raus) { LAGE.lock(it, 1, o); if (it.bulk) o.stk = 1; return; } if (kette) { o.vis = u >= it.ab; if (it.bulk) { o.vis = shut.tausch != null && u >= shut.tausch; o.stk = 0; return; } o.x = it.st; o.y = BODEN + site.hoch; o.z = site.z; o.ry = 0; o.bau = 0; o.sich = 0; return; } if (it.bulk) { o.stk = 0; return; } o.vis = u >= it.ab; q = {zug:true}; }
        else if (u >= b.t1) { if (raus) { if (it.bulk) { o.stk = 0; return; } o.vis = u < it.bis; q = {zug:true}; } else { LAGE.lock(it, 1, o); if (it.bulk) o.stk = 1; return; } }
        else { q = b; for (let n = 0; n < it.segs.length; n++) if (u < it.segs[n].t1) { q = it.segs[n]; break; } }
        if (q.zug) { if (it.bulk) { o.stk = 0; return; } const f = it.g.f, w = f.zug.wp[kette ? 0 : it.j]; o.x = w.x; o.z = w.z; o.y = BODEN + hub; o.ry = w.h + it.r0; o.zug = f.key; o.j = it.j; return; }
        q.f(clamp((u - q.t0) / q.d, 0, 1), o); });
      S.uld.length = N;
      if (sg) { const kk = clamp((u - sg.t0) / sg.d, 0, 1); S.cur = _cur; _cur.it = sg.it; _cur.i = sg.it.i; _cur.k = sg.k; _cur.e = kk; _cur.seg = sg; } else S.cur = null;
      leute(u, S, sg); S.cam = R.kamera(P, F, u, S); return S;
    };
    const _cur = {};
    function leute(u, S, sg) {
      const L = S.leute, it = sg && sg.it, o = it && S.uld[it.i], akt = it ? LADER[it.tuer] : null;
      [['mdlOp', 'mdl'], ['ldlFOp', 'ldlF'], ['ldlAOp', 'ldlA']].forEach(([id, l]) => { const q = L[id], an = akt === l && ['take', 'lift', 'door', 'dolly'].includes(sg.k); q.act = an ? 'pult' : 'warten'; if (akt === l && o && o.x != null) q.blick = zuPerson(q, o.x, o.y + 1.0, o.z); });
      if (AC.cargoMain) { const q = L.lm; q.act = akt === 'mdl' ? (sg.k === 'door' ? 'zeigen' : 'klemmbrett') : 'warten'; if (akt === 'mdl' && o && sg.k !== 'dolly') q.blick = zuPerson(q, o.x, o.y + 1.0, o.z); }
      if (lenaAuf) person(lenaAuf, u, hole(S, 'inMain')); else if (AC.cargoMain) L.inMain.act = 'warten';
      const bk = items.find(q => q.bulk); if (bk && bk.band && u > bk.band.t0 - 1.2 && u < bk.band.t1 + 0.8) R.bandLeute(P, bk, u, S, raus);
      if (kette && it) halle(u, S, sg, it, o);
      if (kette && it && ['take', 'lift', 'door'].includes(sg.k)) L.shut.blick = null;
    }
    function halle(u, S, sg, it, o) {
      const L = S.leute, sx = it.st == null ? site.stationen[2] : it.st, zP = site.z - 2.55, zW = site.z + 2.35, inH = ['build', 'net', 'gauge', 'weigh'].includes(sg.k); S.halle.roll = 0;
      const nx = items[it.i + 1], ort = inH && !it.bulk ? sx : nx && !nx.bulk ? nx.st : sx, a = L.bld1, b = L.bld2, c = L.chk, T0 = it.t0;
      // Zur Station gehen, sobald die nächste ULD dran ist
      const vorher = it.i > 0 && !items[it.i - 1].bulk && items[it.i - 1].st != null ? items[it.i - 1].st : ort, wechsel = inH ? 0 : 1, auf = !inH ? sg.it.auf0 || sg.t0 : 0, kW = wechsel && nx ? W((u - auf) / 5) : 1, X0 = wechsel ? lerp(sx, ort, kW) : sx, geht = wechsel && nx && kW > 0 && kW < 1 ? 1 : 0, ri = ort > sx ? 0 : PI;
      setz(a, X0 - 1.15, BODEN, zP, geht ? ri : -H, 'warten'); setz(b, X0 + 0.9, BODEN, zW, geht ? ri : H, 'warten'); if (geht) { a.gehen = b.gehen = Math.min(1, 5 * Math.min(kW, 1 - kW)); a.weg = b.weg = Math.abs(X0 - sx); }
      if (sg.k === 'build') { const p = (u - sg.t0) / 1.25, f = p - Math.floor(p); a.h = f < 0.5 ? H : -H; a.h = M.lerpA(H, -H, f < 0.5 ? W(f * 4 - 1) : 1 - W((f - 0.5) * 4 - 0.6)); a.act = f < 0.3 ? 'heben' : 'tragen'; a.k = clamp(f / 0.3, 0, 1); if (f > 0.62) { a.act = 'ablegen'; a.k = (f - 0.62) / 0.38; } a.act2 = null; b.act = 'pruefen'; b.k = (p * 0.5) % 1; b.h = H; }
      else if (sg.k === 'net') { const kk = (u - sg.t0) / sg.d; a.h = -H; a.act = b.act = it.con ? 'riegel' : kk < 0.6 ? 'netz' : 'gurt'; a.k = b.k = it.con ? kk : clamp(kk / 0.6, 0, 1); a.x = X0 - 0.7; b.x = X0 + 0.6; a.z = zP + 0.35; b.z = zW - 0.3; if (kk > 0.6 && !it.con) { a.act2 = b.act2 = 'netz'; a.mix = b.mix = 1 - W((kk - 0.6) / 0.12); } }
      if (it.lehre && u >= it.lehre[0] && u < it.lehre[1] + 1) { const xx = o.x; if (xx > site.lehre - 1.9 && xx < site.lehre + 1.7) S.halle.lehre = it.passt === false ? 'rot' : 'ok'; S.halle.roll = xx - sx; }
      if (it.waage && u >= it.waage[0] && u < (it.rollDock ? it.rollDock[1] : it.waage[1] + 1)) S.halle.waage = Math.round((it.kg || 0) * W((u - it.waage[0]) / 1.4) / 5) * 5; if (it.rollDock && u > it.rollDock[0]) S.halle.roll = o.x - site.waage;
      if (sg.k === 'gauge' || sg.k === 'weigh') { const kx = sg.k === 'gauge' ? site.lehre + 1.3 : lerp(site.lehre + 1.3, site.waage - 0.6, W((u - sg.t0) / 1.6)); setz(c, kx, BODEN, site.z + 2.75, H, sg.k === 'gauge' ? 'pruefen' : 'klemmbrett'); c.k = clamp((u - sg.t0) / sg.d, 0, 1); c.blick = o && o.x != null ? zuPerson(c, o.x, o.y + 1.2, o.z) : null; if (sg.k === 'weigh' && u - sg.t0 < 1.6) { c.gehen = 0.8; c.weg = kx - site.lehre; c.h = 0.2; } }
    }
    return F;
  };

  /* ---------- Lose Stücke: Wagen, Band, Laderaum. u von 0 bis ges ---------- */
  R.wagenPlatz = (P, teile) => { // Stücke auf dem Wagen, in zwei Reihen und Lagen
    const out = [], L = P.g.wagen.l - 0.2, B = P.g.wagen.b - 0.16, reihe = [[], []], lx = [0, 0]; let lage = 0, y0 = [0, 0], hm = [0, 0]; teile.forEach((q, i) => { let r = lx[0] <= lx[1] ? 0 : 1; if (lx[r] + q.w > L) { y0[r] += hm[r]; hm[r] = 0; lx[r] = 0; } const x = -L / 2 + lx[r] + q.w / 2; out.push({x, y:y0[r] + q.h / 2, z:(r ? 1 : -1) * B / 4, ry:0}); lx[r] += q.w + 0.03; hm[r] = Math.max(hm[r], q.h); }); return out; };
  // Lage vom Stück i zur Bandzeit u. unten: Punkt auf dem Band, B(k): Punkt auf der Bandfläche {x, y, z}
  R.stueck = (P, b, i, u, von, zu, q, B, o) => {
    const n = b.n, v = u - i * b.tak; o.ry = 0; o.rz = 0; o.phase = 0; const oben = k => { B(k, o); o.y += q.h / 2; };
    if (v <= 0) { Object.assign(o, von); o.phase = 0; return o; } if (v < b.TL) { const e = W(v / b.TL); B(0.05, o); o.y += q.h / 2; o.x = lerp(von.x, o.x, e); o.z = lerp(von.z, o.z, e); o.y = lerp(von.y, o.y, e) + 0.42 * 4 * e * (1 - e); o.ry = lerp(von.ry || 0, H, e); o.rz *= e; o.phase = 1; return o; }
    if (v < b.TL + b.BD) { oben(lerp(0.05, 0.99, (v - b.TL) / b.BD)); o.ry = H; o.phase = 2; return o; }
    if (v < b.TL + b.BD + b.TI) { const e = W((v - b.TL - b.BD) / b.TI); oben(0.99); o.x = lerp(o.x, zu.x, e); o.z = lerp(o.z, zu.z, e); o.y = lerp(o.y, zu.y, e) + 0.16 * 4 * e * (1 - e); o.ry = M.lerpA(H, zu.ry || 0, e); o.rz *= 1 - e; o.phase = 3; return o; }
    Object.assign(o, zu); o.phase = 4; return o;
  };
  R.bandLeute = (P, it, u, S, raus) => {
    const b = it.band, L = S.leute, nina = hole(S, 'bulkOut'), ali = hole(S, 'bulkIn'), bp = P.bulkPlatz, v0 = raus ? b.ges - clamp(u - b.t0, 0, b.ges) : clamp(u - b.t0, 0, b.ges); setz(nina, bp.nina[0], BODEN, bp.nina[1], bp.nina[2], 'stehen'); setz(ali, bp.ali[0], P.yU, bp.ali[1], bp.ali[2], 'knien');
    const i = Math.floor(v0 / b.tak), v = v0 - i * b.tak, trag = i >= 0 && i < b.n && v < b.TL, w = S.stueckLage; if (!w) return;
    if (trag && w[i]) { const q = w[i], c = zuPerson(nina, q.x, q.y, q.z), hb = Math.min(0.3, (it.teile[i].d || 0.4) / 2); nina.h = M.heading(q.x - nina.x, q.z - nina.z); const p = zuPerson(nina, q.x, q.y, q.z), e = Math.sin(PI * clamp(v / b.TL, 0, 1)); nina.hl = [p[0], p[1] - 0.05, p[2] - hb]; nina.hr = [p[0], p[1] - 0.05, p[2] + hb]; nina.griff = W(Math.min(1, e * 3)); }
    const j = i - Math.floor((b.TL + b.BD) / b.tak); for (let n = Math.max(0, j - 1); n <= Math.min(b.n - 1, j + 1); n++) if (w[n] && w[n].phase === 3) { const q = w[n], hb = Math.min(0.28, (it.teile[n].d || 0.4) / 2); ali.h = M.heading(q.x - ali.x, q.z - ali.z); const p = zuPerson(ali, q.x, q.y, q.z); ali.hl = [p[0], p[1], p[2] - hb]; ali.hr = [p[0], p[1], p[2] + hb]; break; }
  };

  R.kamera = () => null;
})(typeof window !== 'undefined' ? window : this);
