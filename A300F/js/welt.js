/* A300F.welt: die ganze 3D Welt. Setzt Flugzeug, Vorfeld, Geräte, Leute und Fracht zusammen.
   Die Regie rechnet, wer wann wo ist. Hier wird es gezeigt. Jedes Bild entsteht neu aus der Zeit. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {}; if (typeof THREE === 'undefined' || !A.kit) { A.welt = null; return; }
  const kit = A.kit, R = A.regie, M = A.motion, V3 = THREE.Vector3, PI = Math.PI, H = PI / 2, BODEN = R.BODEN, clamp = kit.clamp, W = M.weich, lerp = (a, b, k) => a + (b - a) * k;

  // Aussehen der Leute. Weste und Name kommen aus dem Team
  const TYP = {
    sup:{h:1.70, figur:'w', frisur:'zopf', hair:0x5a3a22, skin:0xe9b893, kopf:'ohren'}, lm:{h:1.80, bart:true, hair:0x201814, skin:0xc98d5c, kopf:'kappe', breit:1.05},
    mdlOp:{h:1.84, hair:0xc9a45c, skin:0xf0c8a4, kopf:'ohren'}, inMain:{h:1.68, figur:'w', frisur:'zopf', hair:0x8a5a2c, skin:0xf0c8a4, kopf:'ohren'},
    ldlFOp:{h:1.82, bart:true, hair:0x6b4a2c, skin:0xe9b893, kopf:'ohren', breit:1.06}, ldlAOp:{h:1.77, hair:0x15100d, skin:0x7a4a2c, kopf:'kappe'},
    bulkIn:{h:1.74, bart:true, hair:0x1c1512, skin:0xc98d5c, kopf:'kappe'}, bulkOut:{h:1.66, figur:'w', frisur:'dutt', hair:0x3a2618, skin:0xe9b893, kopf:'ohren'},
    tugL:{h:1.78, hair:0x5a3a22, skin:0xf0c8a4, kopf:'kappe'}, tugR:{h:1.69, figur:'w', frisur:'zopf', hair:0xc9a45c, skin:0xf0c8a4, kopf:'ohne'},
    marsh:{h:1.86, hair:0xd0ae6a, skin:0xf0c8a4, kopf:'ohren'}, tech:{h:1.79, bart:true, hair:0x4a3222, skin:0xe9b893, kopf:'headset'},
    fuel:{h:1.80, hair:0x3a2618, skin:0xf0c8a4, kopf:'kappe', breit:1.05}, push:{h:1.78, bart:true, hair:0x1c1512, skin:0xc98d5c, kopf:'ohren'},
    wing:{h:1.67, figur:'w', frisur:'dutt', hair:0x15100d, skin:0x7a4a2c, kopf:'ohren'}, cpt:{h:1.83, hair:0x8d8d8d, skin:0xe9b893, kopf:'uniformkappe'},
    bsup:{h:1.72, figur:'w', frisur:'lang', hair:0x4a2f1d, skin:0xe9b893, kopf:'ohne'}, bld1:{h:1.85, bart:true, hair:0x8a5a2c, skin:0xf0c8a4, kopf:'ohne', breit:1.08},
    bld2:{h:1.65, figur:'w', frisur:'dutt', hair:0x1c1512, skin:0xd3a070, kopf:'ohne'}, chk:{h:1.71, figur:'w', frisur:'zopf', hair:0x7a4a22, skin:0xf0c8a4, kopf:'helm'},
    dgc:{h:1.81, frisur:'glatze', bart:true, hair:0x6b5a4a, skin:0xe9b893, kopf:'ohne', breit:1.07}, fork:{h:1.76, hair:0x5a3a22, skin:0xf0c8a4, kopf:'helm'},
    shut:{h:1.77, bart:true, hair:0x15100d, skin:0x7a4a2c, kopf:'kappe'}
  };
  const STATION = {sup:0.4, lm:3.1, mdlOp:5.2, inMain:1.7, ldlFOp:7.7, ldlAOp:9.4, tech:2.2, bsup:4.4, chk:6.1}; // eigene Uhr je Person, sonst atmen alle gleich
  const DINGE = {tablet:'tablet', klemmbrett:'klemmbrett', einwinken:'kellen', stopp:'kellen', fluegel:'kellen'};
  const VIEWS = {
    iso:{pos:[-9, 16, 38], tgt:[20.5, -1.2, 0], fit:24}, side:{pos:[24, 0.6, 58], tgt:[24, -0.8, 0], fit:29}, top:{pos:[24, 64, 0.01], tgt:[24, 0, 0], fit:29},
    lower:{pos:[12, 8, -36], tgt:[22.5, -1.6, 0], fit:22}, door:{tuer:true}, apron:{pos:[-24, 33, 58], tgt:[25.5, -2.6, 0], fit:28},
    lager:{pos:[-20, 9.5, 78], tgt:[-43.5, -3.0, 50], abs:true}, chain:{pos:[-30, 44, 96], tgt:[-14, -4, 30], abs:true}
  };
  const HULL = {xray:'roentgen', paint:'lack', cut:'schnitt', off:'aus'}, GEIST = '#8ea3b8';

  /* ---------- Ladung: aus Plan und Aufbau wird ein Auftrag für cargo3d ---------- */
  const basis = poly => { let a = 1e9, b = -1e9; poly.forEach(q => { if (q[1] < 0.5) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); } }); return [a, b]; };
  // Querschnitt um die Mitte der Grundfläche in m. Container auf der rechten Seite sind gespiegelt
  function form(p, uld, name) {
    const C = A.CONTOURS[name || A.contourFor(p, uld)]; if (!C) return null; const con = !!C.container, Q = con ? C.outer : C.poly, b = basis(Q), m = (b[0] + b[1]) / 2, rechts = con && p.side === 'R'; let poly = Q.map(q => [(q[0] - m) / 100, q[1] / 100]); if (rechts) poly = poly.map(q => [-q[0], q[1]]).reverse();
    return {C, con, m, rechts, poly, len:con ? (uld === 'RAP' ? 2.24 : 1.53) : C.len / 100, name:name || A.contourFor(p, uld), hoch:Math.max(...poly.map(q => q[1]))};
  }
  function stuecke(e, F) {
    const L = e.build && e.build.pieces ? e.build.pieces.filter(q => !q.unplaced) : []; if (!L.length) return null;
    return L.map(q => { const f = A.rules.footprint(q), z = (q.z + f.W / 2 - F.m) / 100; return {x:(q.x + f.L / 2) / 100 - F.C.len / 200, y:(q.y + q.h / 2) / 100 + (F.con ? 0.05 : 0.03), z:F.rechts ? -z : z, w:f.L / 100, h:q.h / 100, d:f.W / 100, cat:q.cat || e.cat, id:q.id, pack:q.pack}; });
  }
  const schluessel = (p, e) => JSON.stringify([p.id, p.prof, p.len, p.x0, p.y0, p.z0, e.uld, e.cat, e.kg || 0, e.note || '', e.dg || 0, e.un || '', e.num || '', e.build && e.build.pieces ? [e.build.contour, e.build.pieces.map(q => [q.x, q.y, q.z, q.rot, q.l, q.w, q.h, q.cat, q.pack, q.unplaced ? 1 : 0])] : 0]);

  function create(stage, host) {
    let renderer; try { renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'}); } catch (e) { return null; }
    const cv = renderer.domElement, st = host.state, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.3, 900), controls = new THREE.OrbitControls(camera, cv);
    cv.className = 'gl'; cv.setAttribute('aria-label', '3D Modell. Tippen wählt eine Position oder eine Person.'); stage.insertBefore(cv, stage.firstChild); renderer.localClippingEnabled = true; renderer.info.autoReset = false;
    controls.enableDamping = true; controls.dampingFactor = 0.09; controls.minDistance = 2.2; controls.maxDistance = 190; controls.screenSpacePanning = true; controls.rotateSpeed = 0.75;
    const L = A.look.setup(renderer, scene, {quality:st.quali || 'hoch', mood:'studio'}), schilder = A.labels.create(stage);
    const X = {canvas:cv, renderer, scene, camera, controls, look:L, schilder, auto:true, adapt:true, leute:{}, fz:{}, zug:{}, bilder:0};
    let rest = 24, uhr = 0, AC = null, P = null, plane = null, S = R.zustand(), hull = 'roentgen', ziel = null; const planes = {}, plaene = {}, punkte = {};
    Object.defineProperty(X, 'dirty', {get:() => rest > 0, set:v => { if (v) rest = Math.max(rest, 24); }});
    L.onMood.push(() => { X.dirty = true; }); L.onQuality.push(() => { X.dirty = true; });
    // Merkt sich den letzten Wert, damit nur gesetzt wird, was neu ist
    const alt = {}, neu = (k, v) => alt[k] === v ? false : (alt[k] = v, true), neu3 = (k, a, b, c) => { const q = alt[k]; if (q && q[0] === a && q[1] === b && q[2] === c) return false; alt[k] = [a, b, c]; return true; };

    /* ---------- Aufbau der festen Teile ---------- */
    const flug = new THREE.Group(), vf = new THREE.Group(), ort = A.site.build(L), ladung = new THREE.Group(), platzG = [new THREE.Group(), new THREE.Group()], studio = A.look.boden({r:120, weit:100, raster:10}); studio.position.set(27, BODEN, 0);
    ort.root.position.y = BODEN; scene.add(flug, vf, ort.root, studio); flug.add(ladung, platzG[0], platzG[1]); vf.name = 'vorfeld'; X.ort = ort;
    const G = A.gse3d, fz = X.fz = {mdl:G.mainLoader({nr:'L 04'}), ldlF:G.lowerLoader({nr:'L 07'}), ldlA:G.lowerLoader({nr:'L 09', spiegel:true}), belt:G.beltLoader({nr:'B 03'}), stairs:G.stairs({nr:'S 21'}), gpu:G.gpu({nr:'G 05'}), fuel:G.fuel({nr:'F 08'}), push:G.pushback({nr:'P 02'}), fork:G.forklift({nr:'R 06'})};
    const KS = {mdl:[9.2, 4.6, -4.5], ldlF:[9.6, 3.9, -4.8], ldlA:[9.6, 3.9, -4.8], belt:[7.3, 1.9, -3.6], stairs:[7.8, 1.6, -4], gpu:[3.1, 1.7, 0], fuel:[7.7, 2.5, -0.17], push:[5.5, 2.7, 0], fork:[2.8, 1.25, -0.2]};
    for (const k in fz) { vf.add(fz[k].root); L.blobs.add(fz[k].root, KS[k][0], KS[k][1], {dx:KS[k][2]}); fz[k]._i = k.charCodeAt(0) + k.length; }
    [['L', 'weiss', 'T 12'], ['R', 'gelb', 'T 15'], ['S', 'blau', 'T 18']].forEach(([k, farbe, nr], i) => {
      const z = X.zug[k] = {tug:G.tug({farbe, nr}), dolly:[0, 1, 2].map(j => G.dolly({nr:'D 3' + (1 + (i * 3 + j) % 4)})), wagen:k === 'S' ? [G.wagen({nr:'D 32'})] : [], mz:{}}; z.tug._i = i * 3;
      const dr = z.tug.drive; z.tug.drive = (w, l) => { z.tug._l = l; return dr(w, l); }; vf.add(z.tug.root); L.blobs.add(z.tug.root, 2.9, 1.5); z.dolly.forEach(d => { vf.add(d.root); L.blobs.add(d.root, 3.5, 2.6); }); z.wagen.forEach(d => { vf.add(d.root); d.root.visible = false; L.blobs.add(d.root, 2.7, 1.5); });
    });
    const cart = G.wagen({nr:'D 34'}); vf.add(cart.root); L.blobs.add(cart.root, 2.7, 1.5);
    const klotz = G.chocks([]), kegel = G.cones([]); klotz.root.position.y = kegel.root.position.y = BODEN; vf.add(klotz.root, kegel.root);
    // Palette am Stapler
    const pal = (() => { const b = new kit.Batch(); [-0.42, 0, 0.42].forEach(z => { b.box(1.2, 0.022, 0.1, 0, 0.011, z, 0x9a7650, {m:'wood'}); [-0.5, 0, 0.5].forEach(x => b.box(0.14, 0.08, 0.1, x, 0.062, z, 0x8b6a47, {m:'wood'})); }); for (let k = 0; k < 6; k++) b.box(1.2, 0.022, 0.12, 0, 0.113, -0.39 + k * 0.156, 0xa98358, {m:'wood'});
      const c = [0xb98f5f, 0xc49a68, 0xad8354]; [[-0.3, 0], [0.3, 0]].forEach((q, i) => [0, 1].forEach(j => { b.box(0.58, 0.42, 0.78, q[0], 0.335 + j * 0.425, 0, c[(i + j) % 3], {m:'matte'}); b.box(0.585, 0.02, 0.09, q[0], 0.54 + j * 0.425, 0, 0xd9c08a, {m:'gloss', b:0}); })); b.box(0.16, 0.002, 0.12, 0.32, 0.4, 0.391, 0xf5f6f7, {m:'clean', b:0, rx:H}); return b.build({name:'palette'}); })(); vf.add(pal); L.blobs.add(pal, 1.25, 0.95);
    // Leute
    (host.team || []).forEach((w, i) => { const D = Object.assign({id:w.id, vest:w.vest, uniform:!!w.uniform}, TYP[w.id] || {}), Q = A.people.create(D), q = X.leute[w.id] = {w, P:Q, auf:null, ding:null, da:false, t:STATION[w.id] == null ? i * 1.37 : STATION[w.id], ort:new V3()}; vf.add(Q.root); q.blob = L.blobs.add(Q.root, 0.66, 0.56); });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.58, 40), new THREE.MeshBasicMaterial({color:0xffd43b, transparent:true, opacity:0.95, depthWrite:false, toneMapped:false, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4})); ring.rotation.x = -H; ring.renderOrder = 4; ring.visible = false; vf.add(ring);



    /* ---------- Licht der Masten bei Nacht, Regen ---------- */
    const lachen = (() => { const t = kit.canvasTex(128, 128, x => { const r = x.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); }, {repeat:false}), O = [[-27.2, 35.6, 34, 26], [58, -46, 46, 46], [58, 46, 46, 46], [-66, 66, 40, 40], [-70, -48, 40, 40], [70, 96, 40, 40], [66, -96, 40, 40], [-45, 50, 40, 24], [12, 24, 54, 38], [14, -24, 54, 38]];
      const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-H); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({map:t, color:0xffe2b0, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, fog:false, toneMapped:false, polygonOffset:true, polygonOffsetFactor:-2.5, polygonOffsetUnits:-3}), O.length), T = new THREE.Matrix4(), Q = new THREE.Quaternion(); O.forEach((q, i) => m.setMatrixAt(i, T.compose(new V3(q[0], BODEN + 0.012, q[1]), Q, new V3(q[2], 1, q[3])))); m.frustumCulled = false; m.renderOrder = 0; m.visible = false; scene.add(m); return m; })();
    const regen = (() => { const N = 1500, p = [], a = [], rnd = kit.rng('regen'); for (let k = 0; k < N; k++) { const x = rnd(), y = rnd(), z = rnd(); p.push(x, y, z, x, y, z); a.push(0, 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(a, 1));
      const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({transparent:true, depthWrite:false, uniforms:{uT:{value:0}, uC:{value:new V3()}}, vertexShader:'attribute float aE; uniform float uT; uniform vec3 uC; varying float vA; void main(){ vec3 g = vec3(46.0, 26.0, 46.0); vec3 q = position * g + vec3(-1.6 * uT, -17.0 * uT, 0.8 * uT); vec3 w = mod(q - uC, g) - g * 0.5 + uC; w += aE * vec3(0.05, 0.55, -0.025); vec4 v = viewMatrix * vec4(w, 1.0); vA = smoothstep(-1.0, -5.0, v.z) * (1.0 - smoothstep(-18.0, -26.0, v.z) * 0.6) * step(' + (BODEN + 0.02).toFixed(2) + ', w.y); gl_Position = projectionMatrix * v; }', fragmentShader:'varying float vA; void main(){ gl_FragColor = vec4(0.80, 0.86, 0.92, 0.34 * vA); }'})); m.frustumCulled = false; m.renderOrder = 20; m.visible = false; scene.add(m); return m; })();
    // Abgas über dem Bodenstromgerät: weiche Punkte, die nur aus der Uhr folgen
    const dunst = (() => { const N = 34, p = [], a = [], rnd = kit.rng('dunst'); for (let k = 0; k < N; k++) { p.push(0, 0, 0); a.push((k + rnd()) / N, rnd() * 6.28); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(a, 2));
      const m = new THREE.Points(g, new THREE.ShaderMaterial({transparent:true, depthWrite:false, uniforms:{uT:{value:0}, uQ:{value:new V3()}, uF:{value:900}, uC:{value:new THREE.Color(1, 1, 1)}}, vertexShader:'attribute vec2 aP; uniform float uT, uF; uniform vec3 uQ; varying float vA; void main(){ float l = fract(uT * 0.3 + aP.x); vec3 q = uQ + vec3(-0.9 * l * l, 0.05 + 1.5 * l, 0.5 * l * l) + vec3(sin(aP.y + l * 3.0), 0.0, cos(aP.y * 1.7 + l * 2.0)) * (0.03 + 0.16 * l); vA = 0.17 * smoothstep(0.0, 0.1, l) * (1.0 - l); vec4 v = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = uF * (0.12 + 0.62 * l) / max(0.5, -v.z); }', fragmentShader:'uniform vec3 uC; varying float vA; void main(){ gl_FragColor = vec4(uC, vA * smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5))); }'}));
      m.frustumCulled = false; m.renderOrder = 6; m.visible = false; vf.add(m); return m; })();
    // Warme Luft hinter laufenden Triebwerken und über dem Bodenstromgerät. Nur hohe Qualität und nur, wenn sie im Bild liegt
    const luft = A.look.waerme(3), luA = new V3(), luB = new V3(), luC = new V3(); scene.add(luft.mesh);
    const imBild = (x, y, z, weit) => { if (luC.set(x, y, z).distanceTo(camera.position) > weit) return false; luC.project(camera); return luC.z < 1 && Math.abs(luC.x) < 1.15 && Math.abs(luC.y) < 1.15; };
    function waermen() {
      const an = st.apron && L.quality === 'hoch', h = an && !film && ph.n !== 'turn' ? S.flug.heiss || 0 : 0, E = plane.eng; let da = false;
      [-1, 1].forEach((s, i) => { let k = 0; if (h > 0.01 && E) { luA.set(flug.position.x + E.x + E.len * 0.5, AC.cy + E.y, s * E.z); luB.set(E.r * 9, E.r * 0.35, 0); if (imBild(luA.x, luA.y, luA.z, 150) || imBild(luA.x + luB.x, luA.y, luA.z, 150)) { k = 0.085 * h; da = true; } } luft.set(i, luA, luB, E ? E.r * 0.62 : 1, E ? E.r * 1.9 : 1, k); });
      { let k = 0; if (an && dunst.visible) { luA.copy(dunst.material.uniforms.uQ.value); luB.set(-0.5, 2.3, 0.3); if (imBild(luA.x, luA.y, luA.z, 34)) { k = 0.045; da = true; } } luft.set(2, luA, luB, 0.13, 0.5, k); }
      luft.mesh.visible = da; if (da) luft.uhr.value = uhr % 1000;
    }
    // Lampen strahlen bei Dunkelheit, nur in hoher Qualität
    const strahlen = () => { const s = st.apron && L.quality === 'hoch' ? L.night > 0.5 ? 1 : L.night > 0.2 ? 0.55 : L.wet > 0 ? 0.45 : 0 : 0; kit.SCHEIN.value = s; if (s) camera.layers.enable(1); else camera.layers.disable(1); };
    X.setMood = () => { const m = st.apron ? (st.mood || 'tag') : 'studio'; if (L.mood !== m) L.setMood(m); lachen.visible = st.apron && L.night > 0.2; lachen.material.opacity = L.night > 0.5 ? 0.3 : 0.12; regen.visible = st.apron && L.wet > 0; strahlen(); X.dirty = true; };
    X.setQuality = q => { L.setQuality(q); strahlen(); dichte = null; probe = null; satt = false; zeiten = []; X.resize(); };

    /* ---------- Flugzeug wechseln ---------- */
    X.setAircraft = () => {
      AC = host.AC(); if (plane) flug.remove(plane.root); plane = planes[AC.id] || (planes[AC.id] = A.plane3d.build(AC)); plane.root.position.y = AC.cy; flug.position.x = 0; flug.add(plane.root); P = plaene[AC.id] || (plaene[AC.id] = R.bau(AC)); if (!plane.pilot) { const g = new THREE.Group(); g.position.set(P.pilot.x, P.pilot.y - AC.cy, P.pilot.z); g.rotation.y = P.pilot.h; plane.root.add(g); plane.pilot = {root:g, sitz:[0, 0.42, 0], bodenY:0, frei:true}; } ort.layout(AC); Object.keys(alt).forEach(k => delete alt[k]);
      geisterWeg(); flug.updateMatrixWorld(true); X.plane = plane; X.P = P; if (!punkte[AC.id]) { plane.setMode('lack'); punkte[AC.id] = messen(); } ziel = punkte[AC.id]; plane.setMode(HULL[st.hull] || 'roentgen'); ringG(); demo(); ph.t0 = uhr; X.dirty = true;
    };
    // Punkt unter dem Rumpf für das Stromkabel, Punkt unter dem Flügel für den Tankschlauch
    function messen() {
      const r = new THREE.Raycaster(), hoch = (x, z, ab, not) => { r.set(new V3(x, ab, z), new V3(0, 1, 0)); r.far = 7; const l = []; plane.root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry && !(o.material && o.material.transparent && o.renderOrder === 5 && !o.castShadow)) o.raycast(r, l); }); l.sort((a, b) => a.distance - b.distance); return l.length ? l[0].point.y : not; };
      const gx = P.strom[0], u = AC.cy - AC.R; return {kabel:[gx, hoch(gx, -0.45, BODEN + 1.2, u + 0.25) - 0.03, -0.45], tank:[P.tank.punkt[0], hoch(P.tank.punkt[0], P.tank.punkt[1], BODEN + 1.2, AC.cy - AC.R * 0.45), P.tank.punkt[1]]};
    }
    let cg = null; function ringG() { if (cg) { flug.remove(cg); cg.geometry.dispose(); } cg = new THREE.Mesh(new THREE.TorusGeometry(AC.R + 0.24, 0.045, 8, 80), cg ? cg.material : new THREE.MeshBasicMaterial({color:0xffd43b, toneMapped:false})); cg.rotation.y = H; cg.position.y = AC.cy; cg.visible = false; flug.add(cg); }

    /* ---------- Positionen: freie Plätze, Riegel, Auswahl ---------- */
    let POS = [], PL = {}; const linien = [null, null], felder = [null, null]; let riegel = null, wahl = null;
    X.setPositions = () => {
      POS = host.pos(); PL = {}; [0, 1].forEach(d => { [linien, felder].forEach(l => { if (l[d]) { platzG[d].remove(l[d]); l[d].geometry.dispose(); } }); const lp = [], lc = [], fp = [], fc = [], fi = [];
        POS.filter(p => (p.deck === 'main') === (d === 0)).forEach(p => {
          const prof = host.prof(p.prof), t = R.teil(p, prof), bz = basis(prof.map(q => [q[0], q[1] < 0.02 ? 0 : 9])), q = PL[p.id] = {p, t, d, prof, z0:bz[0], z1:bz[1], mitte:new V3(t.x, p.y0, t.z), l0:lp.length / 3, f0:fp.length / 3, hoch:p.hMax, frei:null, rk:null}, a = p.x0 + 0.02, b = p.x0 + p.len - 0.02, y = p.y0 + 0.02;
          const linie = (x0, y0, z0, x1, y1, z1, al) => { lp.push(x0, y0, z0, x1, y1, z1); lc.push(0.80, 0.90, 0.98, al, 0.80, 0.90, 0.98, al); }, feld = (x0, z0, x1, z1, al) => { const n = fp.length / 3; fp.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1); for (let i = 0; i < 4; i++) fc.push(0.80, 0.90, 0.98, al); fi.push(n, n + 2, n + 1, n, n + 3, n + 2); };
          feld(a, q.z0, b, q.z1, 0.11); const s = 0.035; feld(a, q.z0, b, q.z0 + s, 0.75); feld(a, q.z1 - s, b, q.z1, 0.75); feld(a, q.z0 + s, a + s, q.z1 - s, 0.75); feld(b - s, q.z0 + s, b, q.z1 - s, 0.75);
          prof.forEach((v, i) => { const w = prof[(i + 1) % prof.length]; if (v[1] > 0.02 || w[1] > 0.02) { linie(a, p.y0 + v[1], v[0], a, p.y0 + w[1], w[0], 0.26); linie(b, p.y0 + v[1], v[0], b, p.y0 + w[1], w[0], 0.26); } if (v[1] > 0.02) linie(a, p.y0 + v[1], v[0], b, p.y0 + v[1], v[0], 0.20); });
          q.l1 = lp.length / 3; q.f1 = fp.length / 3; });
        const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); gl.setAttribute('color', new THREE.Float32BufferAttribute(lc, 4)); const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); gf.setAttribute('color', new THREE.Float32BufferAttribute(fc, 4)); gf.setIndex(fi);
        linien[d] = new THREE.LineSegments(gl, matL); felder[d] = new THREE.Mesh(gf, matF); linien[d].alpha0 = lc.filter((v, i) => i % 4 === 3); felder[d].alpha0 = fc.filter((v, i) => i % 4 === 3); [linien[d], felder[d]].forEach(m => { m.frustumCulled = false; m.renderOrder = 3; platzG[d].add(m); }); });
      // Riegel: vier je Position
      if (riegel) { flug.remove(riegel); riegel.geometry.dispose(); } const lg = POS.filter(p => p.id !== 'BULK'); riegel = new THREE.InstancedMesh(new THREE.BoxBufferGeometry(0.07, 0.07, 0.16), matR, Math.max(1, lg.length * 4)); riegel.frustumCulled = false; riegel.castShadow = false; lg.forEach((p, i) => { PL[p.id].r = i * 4; }); for (let i = 0; i < riegel.count; i++) riegel.setColorAt(i, FR[0]); flug.add(riegel); POS.forEach(p => { if (PL[p.id].r != null) setRiegel(PL[p.id], 0); });
      [fracht, geister].forEach(m => m.forEach((o, id) => { if (PL[id]) o.pl = PL[id]; })); schilderPlaetze(); ruesten(); auswahl(); X.dirty = true;
    };
    const matL = new THREE.LineBasicMaterial({vertexColors:true, transparent:true, depthWrite:false, toneMapped:false}), matF = new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, depthWrite:false, toneMapped:false, side:THREE.DoubleSide}), matR = new THREE.MeshStandardMaterial({color:0xffffff, roughness:0.45, metalness:0.25}), FR = [new THREE.Color(0x59646e), new THREE.Color(0x2fe07c)], _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _P = new V3(), _E = new V3(1, 1, 1), _C = new THREE.Color();
    function setRiegel(q, k) { if (q.r == null || q.rk === k) return; q.rk = k; const p = q.p, y = p.y0 + 0.012 + 0.045 * k; let i = q.r; [p.x0 + 0.02, p.x0 + p.len - 0.02].forEach(x => [q.z0 + 0.22, q.z1 - 0.22].forEach(z => { riegel.setMatrixAt(i, _M.compose(_P.set(x, y, z), _Q, _E)); riegel.setColorAt(i, _C.copy(FR[0]).lerp(FR[1], k)); i++; })); riegel.instanceMatrix.needsUpdate = true; riegel.instanceColor.needsUpdate = true; }
    function setFrei(q, an) { if (q.frei === an) return; q.frei = an; [[linien[q.d], q.l0, q.l1], [felder[q.d], q.f0, q.f1]].forEach(([m, a, b]) => { const c = m.geometry.attributes.color; for (let i = a; i < b; i++) c.setW(i, an ? m.alpha0[i] : 0); c.needsUpdate = true; }); }
    function auswahl() {
      if (wahl) { wahl.children.forEach(c => c.geometry.dispose()); flug.remove(wahl); vf.remove(wahl); wahl = null; } const q = st.selected && PL[st.selected]; if (!q) return; const p = q.p, b = new kit.Batch(), l = [], a = -p.len / 2 + 0.01, e = p.len / 2 - 0.01, z = v => v[0] - q.t.z, f = 1.012, P2 = q.prof.map(v => [z(v) * f, v[1] < 0.02 ? 0.015 : v[1] * f]);
      P2.forEach((v, i) => { const w = P2[(i + 1) % P2.length]; [[[a, v[1], v[0]], [a, w[1], w[0]]], [[e, v[1], v[0]], [e, w[1], w[0]]], [[a, v[1], v[0]], [e, v[1], v[0]]]].forEach(k => { b.bar(k[0], k[1], 0.02, 0xffffff, {rad:4}); l.push(...k[0], ...k[1]); }); });
      wahl = new THREE.Group(); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); const m = new THREE.Mesh(b.geometry(), matW), n = new THREE.LineSegments(lg, matWL); m.renderOrder = n.renderOrder = 30; m.frustumCulled = n.frustumCulled = false; wahl.add(m, n); wahl.q = q; flug.add(wahl);
    }
    const matW = new THREE.MeshBasicMaterial({color:0xffd43b, toneMapped:false, transparent:true, opacity:0.9, depthTest:false, depthWrite:false, fog:false}), matWL = new THREE.LineBasicMaterial({color:0xffd43b, toneMapped:false, transparent:true, depthTest:false, depthWrite:false, fog:false});

    /* ---------- Fracht ---------- */
    const fracht = new Map(), geister = new Map(); let wartet = [];
    const HALLE = {stapelSeite:'-z', stapelAbstand:2.95, bodenY:-0.55}, TI = A.sitePlan.buehne, WG = TI.wagen, HAND = {y:TI.y + WG.y - A.sitePlan.hoch + 0.002, pal:[{x:-WG.x, z:WG.z, ry:H}, {x:WG.x, z:WG.z, ry:-H}], con:[{x:WG.x, z:WG.z, ry:H}, {x:WG.x, z:-WG.z, ry:-H}]}; // Rollwagen im Raum der ULD, erst der von Erik, dann der von Fatma
    function baue(p, e, farbe) {
      const t = PL[p.id].t; if (p.id === 'BULK') { const rm = R.bulkRaum(P, p, t), B = A.cargo3d.bulk({cat:e.cat, key:p.id + (e.note || '') + e.cat, len:rm.len, wid:rm.wid, hoch:Math.min(1.15, p.hMax * 0.8), dg:e.dg}); return {B, root:B.root, raum:rm, hoch:p.hMax * 0.7, heim:true}; }
      const uld = e.uld || p.uld[0], b = e.build, F = form(p, uld, b && b.contour && A.CONTOURS[b.contour] ? b.contour : null) || form(p, uld); if (!F) return null; const C = A.cargo3d.build(Object.assign({key:p.id, uld, cat:e.cat, len:F.len, poly:F.poly, code:e.num || uld, kg:+e.kg || 0, note:e.note || '', dg:e.dg || [], un:e.un || '', color:farbe, pieces:stuecke(e, F), film:true, hand:HAND}, HALLE));
      return {C, F, root:C.root, hoch:F.con ? F.hoch : Math.max(C.hoch, 0.3), detail:'voll'};
    }
    // Was fehlt, kommt in die Warteschlange. Was nicht mehr im Plan ist, verschwindet
    function ruesten() {
      wartet = []; const da = new Set(); POS.forEach(p => { const e = host.entry(p.id); if (!e) return; da.add(p.id); const k = schluessel(p, e), o = fracht.get(p.id); if (!o || o.key !== k) wartet.push(p.id); }); fracht.forEach((o, id) => { if (!da.has(id) || !PL[id]) weg(fracht, id); });
    }
    function weg(map, id) { const o = map.get(id); if (!o) return; ladung.remove(o.root); L.blobs.clear(b => b === o.blob); if (o.C) o.C.dispose(); map.delete(id); }
    function setzeFracht(map, id, e, farbe) { const p = PL[id].p, k = schluessel(p, e), o = baue(p, e, farbe); weg(map, id); if (!o) return null; o.key = k; o.id = id; o.pl = PL[id]; o.e = e; o.farbe = farbe; o.blob = L.blobs.add(o.root, p.id === 'BULK' ? 0.01 : o.F.len + 0.05, p.id === 'BULK' ? 0.01 : o.pl.z1 - o.pl.z0 + 0.05); ladung.add(o.root); map.set(id, o); return o; }
    function geisterWeg() { [...geister.keys()].forEach(id => weg(geister, id)); }
    const _t0 = () => (root.performance || Date).now();
    function schlange(ms) { const a = _t0(); while (wartet.length && (ms == null || _t0() - a < ms)) { const id = wartet.shift(), e = PL[id] && host.entry(id); if (e) setzeFracht(fracht, id, e, host.farbe(PL[id].p)); } if (wartet.length) X.dirty = true; }
    X.fertig = () => schlange(); X.fracht = fracht; X.schluessel = schluessel;
    const stell = (o, x, y, z, ry) => { const r = o.root; r.position.set(x, y, z); r.rotation.y = ry || 0; };
    function amPlatz(o) { const t = o.pl.t; if (o.B) { if (!o.heim) { o.B.heimwaerts(); o.heim = true; } stell(o, o.raum.x, o.raum.y, o.raum.z, 0); } else { stell(o, t.x, t.y, t.z, 0); if (o.bk !== 1) { o.C.setBuild(1); o.bk = 1; o.blob.off = false; } if (o.sk !== 1) { o.C.setSecure(1); o.sk = 1; } } o.gleich = true; }
    const naheTuer = q => { const t = q.t, x = t.tuer === 'main' ? P.xM : t.tuer === 'lfwd' ? P.xF : t.tuer === 'laft' ? P.xA : P.xB; return Math.abs(t.x - x) < (t.main ? 5.2 : 3.6); };
    function zeigeFracht() {
      const lack = hull === 'lack', im = film ? film.idx : null, Z = film && film.geist ? geister : fracht;
      fracht.forEach((o, id) => { if (film && (film.geist || im[id] != null)) return; const noch = !!(film && film.spaeter[id]); o.root.visible = !noch && (o.pl.d ? st.showLower : st.showMain) && (!lack || naheTuer(o.pl)); if (o.root.visible) amPlatz(o); setFrei(o.pl, noch); setRiegel(o.pl, noch ? 0 : 1); });
      if (film && film.geist) fracht.forEach(o => { o.root.visible = false; }); geister.forEach(o => { if (!film || !film.geist) o.root.visible = false; });
      if (film) film.items.forEach((it, i) => { const o = Z.get(it.id), s = S.uld[i], q = PL[it.id]; if (!o || !s || !q) return; o.root.visible = s.vis && ((q.d ? st.showLower : st.showMain) || Math.abs(s.z) > AC.R);
        if (o.B) { const l = s.lage; o.heim = false; stell(o, 0, 0, 0, 0); let zu = 0; if (l) for (let n = 0, nn = Math.min(o.B.n, l.length); n < nn; n++) { const a = l[n]; o.B.set(n, a.x, a.y, a.z, a.ry, a.rz); if (a.phase === 4) zu++; } setFrei(q, !s.vis || zu < o.B.n); return; }
        o.gleich = false; stell(o, s.x, s.y, s.z, s.ry); if (o.bk !== s.bau) { o.C.setBuild(s.bau); o.bk = s.bau; o.blob.off = s.bau < 0.6; if (s.hand && s.bau < 1) s.hand.forEach((a, n) => o.C.setHand(n, a.x, a.y, a.z, a.ry)); } if (o.sk !== s.sich) { o.C.setSecure(s.sich); o.sk = s.sich; }
        const da = s.vis && Math.abs(s.x - it.x) + Math.abs(s.y - it.y) + Math.abs(s.z - it.z) < 0.04, lo = it.segs[it.segs.length - 1], l1 = film.f.mode === 'unload' ? it.segs[0] : lo; setFrei(q, !da); const e = clamp((filmU - l1.t0) / l1.d * 1.5 - 0.25, 0, 1); setRiegel(q, !da ? 0 : film.f.mode === 'unload' ? 1 - e : e); });
      for (const id in PL) if (!Z.has(id) && !(film && im[id] != null)) { setFrei(PL[id], true); setRiegel(PL[id], 0); }
      for (const o of demos) if (o.wo === 'halle') o.root.visible = st.apron && !(film && film.f.mode === 'chain');
    }
    const _d = new V3();
    // Nahe ULD fein, ferne grob. Netz, Folie und Etikett blenden mit der Entfernung weich ein
    function detail(dt, sofort) {
      const nah = L.quality === 'hoch' ? 30 : 17, tun = o => {
        if (!o.C || !o.root.visible) return; const d = _d.setFromMatrixPosition(o.root.matrixWorld).distanceTo(camera.position), z = film && S.cur && S.cur.it.id === o.id ? 1 + (S.cur.k === 'net' ? W((o.sk || 0) / 0.32) * (1 - W(((o.sk || 0) - 0.86) / 0.14)) : 0) : M.weich((nah * 1.15 - d) / (nah * 0.25));
        const n = sofort || o.n == null ? z : o.n + clamp(z - o.n, -3 * dt, 3 * dt); if (n !== z) X.dirty = true; if (n === o.n) return; o.n = n; o.detail = n > 0 ? 'voll' : 'einfach'; o.C.setDetail(o.detail, n);
      }; fracht.forEach(tun); geister.forEach(tun); demos.forEach(tun);
    }
    // ULD für andere Flüge: auf den Zügen und in der Halle
    let demos = [], bleche = null;
    function demo() {
      demos.forEach(o => { ladung.remove(o.root); vf.remove(o.root); L.blobs.clear(b => b === o.blob); if (o.C) o.C.dispose(); }); demos = []; const gross = AC.cargoMain, dazu = (wo, j, uld, kon, cat, kg, code) => { const F = form({side:'L'}, uld, kon), C = A.cargo3d.build(Object.assign({key:wo + j, uld, cat, len:F.len, poly:F.poly, code, kg, dg:cat === 'dgr' ? ['3'] : []}, HALLE)), o = {C, F, wo, j, root:C.root, detail:'voll', quer:F.poly.length && basis(F.poly.map(q => [q[0], q[1] * 100]))[1] * 2 > 2.7}; o.blob = L.blobs.add(C.root, F.len, 2.2); vf.add(C.root); demos.push(o); return o; };
      if (gross) { const b7 = AC.id === 'B777F', l = b7 ? 'Q6_L' : 'MD_SBS_L', r = b7 ? 'Q6_R' : 'MD_SBS_R', u = b7 ? 'PMC' : 'PAG', lo = b7 ? 'LD_PMC' : 'LD_PAL'; dazu('L', 0, u, l, 'gen', 2350, u + ' 40718'); dazu('L', 1, u, r, 'xps', 1480, u + ' 40733'); dazu('R', 0, 'AKE', null, 'mal', 540, 'AKE 21906'); dazu('R', 1, u, lo, 'per', 1720, u + ' 40752'); dazu('halle', 0, u, l, 'gen', 2100, u + ' 40760'); dazu('halle', 1, u, r, 'per', 1890, u + ' 40761'); dazu('halle', 2, u, lo, 'xps', 1340, u + ' 40764'); }
      else { dazu('R', 0, 'AKH', null, 'gen', 610, 'AKH 11832'); dazu('R', 1, 'AKH', null, 'xps', 380, 'AKH 11840'); dazu('halle', 0, 'AKH', null, 'gen', 590, 'AKH 11851'); dazu('halle', 1, 'AKH', null, 'mal', 450, 'AKH 11853'); dazu('halle', 2, 'AKH', null, 'xps', 420, 'AKH 11860'); }
      const pl = ort.plan; bleche = [0, 0, 0, 0, 0, 0]; demos.filter(o => o.wo === 'halle').forEach(o => { bleche[o.j * 2] = bleche[o.j * 2 + 1] = clamp(TI.innen - basis(o.F.poly.map(q => [q[0], q[1] * 100]))[1] - 0.05, 0, 0.6); o.C.setBuild(o.j ? 1 : Math.round(0.55 * o.C.n) / o.C.n).setSecure([0, 0.22, 1][o.j]); stell(o, pl.stationen[o.j], BODEN + pl.hoch, pl.z, 0); }); X.demos = demos;
    }
    function zeigeDemo() { for (const o of demos) if (o.wo !== 'halle') { const an = !film && !(ph.n === 'dep') && S.zug[o.wo].vis !== false, z = X.zug[o.wo]; o.root.visible = an; if (an && z.jetzt) { const w = z.jetzt.wp[o.j]; stell(o, w.x, BODEN + 0.5, w.z, w.h + (o.quer ? -H : 0)); } } }

    /* ---------- Geräte und Leute zeigen ---------- */
    const lichtAn = () => L.night > 0.2 || L.wet > 0.5 ? 1 : 0;
    function fahre(g, q, vis) { const r = g.root; if (r.visible !== vis) r.visible = vis; if (!vis) return false; r.position.set(q.x, BODEN, q.z); r.rotation.y = q.h; const w = q.weg || 0, l = q.lenk || 0; if (g._w !== w || g._l !== l) { if (g._w != null && Math.abs(g._w - w) > 1e-5) g._zt = uhr; g.drive(w, l); g._w = w; g._l = l; } return true; }
    function lampe(g) { const an = lichtAn(), f = g._zt != null && uhr - g._zt < 1.6 ? Math.round(Math.pow(0.5 + 0.5 * Math.sin(uhr * 7.5 + g._i), 3) * 10) / 10 : 0; if (g._an !== an || g._rd !== f) { g.licht(an, f); g._an = an; g._rd = f; } }
    const raum = (f, p) => R.zuPerson({x:f.x, y:BODEN, z:f.z, h:f.h}, p[0], p[1], p[2]), hin = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
    function zeigeGeraete() {
      const q = S.fz; for (const k in fz) { if (!fahre(fz[k], q[k], q[k].vis !== false)) continue; lampe(fz[k]); }
      [['mdl', q.mdl], ['ldlF', q.ldlF], ['ldlA', q.ldlA]].forEach(([k, v]) => { const g = fz[k]; if (neu(k + 'b', v.hb)) g.setBridge(v.hb); if (neu(k + 'm', v.hm)) g.setMain(v.hm); if (neu(k + 'r', v.roll)) g.setRoll(v.roll); if (neu(k + 's', v.st)) g.setStuetzen(v.st); });
      if (neu('tip', q.belt.tip)) fz.belt.setTip(q.belt.tip); if (neu('run', q.belt.run)) fz.belt.run(q.belt.run); if (neu('top', q.stairs.top)) fz.stairs.setTop(q.stairs.top); if (neu('stange', q.push.stange)) fz.push.setStange(q.push.stange); if (neu('gabel', q.fork.gabel)) fz.fork.setGabel(q.fork.gabel); if (neu('hub', q.fuel.hub)) fz.fuel.setBuehne(q.fuel.hub); if (neu('ftuer', q.fuel.tuer)) fz.fuel.setTuer(q.fuel.tuer);
      { const e = q.gpu.spitze, w = e || [0, 0, 0]; if (neu3('kabel', q.gpu.kabel + w[1] * 7, q.gpu.x + w[0] * 13, q.gpu.z + w[2] * 13)) fz.gpu.kabel(q.gpu.kabel < 0.03 ? null : e ? raum(q.gpu, e) : hin(fz.gpu.kabelAb, raum(q.gpu, ziel.kabel), q.gpu.kabel)); }
      if (neu3('schlauch', q.fuel.schlauch, q.fuel.x, q.fuel.z)) fz.fuel.schlauch(q.fuel.schlauch < 0.03 ? null : raum(q.fuel, ziel.tank), q.fuel.schlauch);
      const nk = Math.round(S.klein.kloetze * P.kloetze.length), ng = Math.round(S.klein.kegel * P.kegel.length); if (neu('kl', nk)) klotz.set(P.kloetze.slice(0, nk)); if (neu('kg', ng)) kegel.set(P.kegel.slice(0, ng));
      // Züge
      for (const k in X.zug) { const z = X.zug[k], v = S.zug[k], n = v.n, art = v.art, id = art + n, mz = z.mz[id] || (z.mz[id] = new M.Zug(z.tug, (art === 'wagen' ? z.wagen : z.dolly).slice(0, n))), an = v.vis !== false && !!v.path; z.jetzt = mz; if (neu(k + 'an', an + id)) { z.tug.root.visible = an; z.dolly.forEach((d, i) => { d.root.visible = an && art === 'dolly' && i < n; }); z.wagen.forEach((d, i) => { d.root.visible = an && art === 'wagen' && i < n; }); mz._s = null; }
        if (an && (mz._s !== v.s || mz._p !== v.path)) { if (mz._s != null && Math.abs(mz._s - v.s) > 1e-5) z.tug._zt = uhr; mz.set(v.path, v.s, BODEN, true); mz._s = v.s; mz._p = v.path; } if (an) lampe(z.tug); }
      fahre(cart, S.cart, S.cart.vis !== false);
      // Palette am Stapler
      const f = q.fork, l = f.last ? R.lok(f, 1.62, 0) : f.ziel; pal.visible = !!l; if (l) { pal.position.set(l[0], BODEN + (f.last ? Math.max(0, f.gabel - 0.1) : 0), l[1]); pal.rotation.y = f.last ? f.h : l[2]; } // Die Gabel greift 10 cm hoch unter das Deck
    }
    const AUS = {x:[[0, 1], [0, 1], [0, 1]], cockpit:[[0.45, 0.55], [0, 1], [0.1, 0.6]], fuel:[[0, 0.5], [0.34, 0.66], [0.16, 0.84], 0.95, 0.5]}; // Aussteigen, je Achse Beginn und Dauer, dann wie tief er sich duckt und wann er sich fertig gedreht hat
    const sitzGeraet = s => s === 'cockpit' ? plane.pilot : s === 'L' || s === 'R' || s === 'S' ? X.zug[s].tug : fz[s], innen = (id, p) => id === 'inMain' || id === 'bulkIn' || p.auf === plane.pilot;
    function ding(id, o) {
      const zu = (a, k) => { if (a === 'pruefen') return id === 'chk' ? 'scanner' : id === 'cpt' && L.night > 0.5 ? 'lampe' : null; const d = DINGE[a] || null; return d === 'kellen' && L.night > 0.2 ? 'stab' : d; };
      return o.act2 && o.mix > 0.5 ? zu(o.act2, o.k2) : zu(o.act, o.k);
    }
    const _o = {};
    function zeigeLeute() {
      for (const id in X.leute) {
        const p = X.leute[id], o = S.leute[id], Q = p.P, r = Q.root, t = uhr + p.t, da = !!o && o.vis !== false; p.da = da; if (r.visible !== da) r.visible = da; if (!da) continue;
        if (o.sitzt) { const g = sitzGeraet(o.sitzt); if (p.auf !== g) { g.root.add(r); p.auf = g; p.blob.off = true; r.rotation.set(0, 0, 0); } const q = A.people.sitzPose(g, g._l || 0, t); r.position.set(q.pos[0], q.pos[1], q.pos[2]); if (p.ding) { Q.prop(p.ding, false); p.ding = null; } Q.pose(q.pose); continue; }
        if (p.auf) { vf.add(r); p.auf = null; p.blob.off = false; } r.position.set(o.x, o.y, o.z); r.rotation.set(0, o.h, o.neig || 0); const d = o.steigt ? null : ding(id, o); if (d !== p.ding) { if (p.ding) Q.prop(p.ding, false); if (d) Q.prop(d, true); p.ding = d; }
        _o.act = o.act; _o.act2 = o.act2; _o.mix = o.mix; _o.k = o.k; _o.k2 = o.k2; _o.t = t; _o.gehen = o.gehen; _o.schwung = o.schwung; _o.weg = o.weg; _o.tempo = o.tempo; _o.hl = o.hl; _o.hr = o.hr; _o.griff = o.griff; _o.knie = o.knie; _o.blick = o.blick; _o.blickK = o.blickK; _o.beuge = o.beuge; _o.richt = o.richt; _o.flach = o.flach; _o.boden = o.boden; _o.takt = o.takt;
        // Ein und aussteigen: vom Sitz weich an den Boden daneben
        if (o.steigt) { const g = sitzGeraet(o.steigt), f = o.steigt === 'cockpit' ? P.pilot : S.fz[o.steigt], q = A.people.sitzPose(g, g._l || 0, t), l = R.lok(f, q.pos[0], q.pos[2]), k = M.weich(o.steigK), cp = f === P.pilot, E = AUS[o.steigt] || AUS.x, ks = [0, 1, 2].map(i => M.weich((o.steigK - E[i][0]) / E[i][1])); r.position.set(lerp(l[0], o.x, ks[0]), lerp((cp ? f.y : BODEN) + q.pos[1], o.y, ks[1]), lerp(l[1], o.z, ks[2])); r.rotation.y = M.lerpA(f.h, o.h, E[4] ? M.weich(o.steigK / E[4]) : k); Object.assign(_o, q.pose); _o.act = o.act; _o.act2 = q.pose.act; _o.mix = 1 - o.steigK; _o.beuge = (o.beuge || 0) * (cp ? M.weich(o.steigK / 0.5) * (1 + 1.5 * (1 - k)) : k) + (E[3] || 0) * 4 * k * (1 - k); }
        Q.pose(_o);
      }
      const w = st.selWorker && X.leute[st.selWorker]; ring.visible = !!(w && w.da && !w.auf); if (ring.visible) { ring.position.copy(w.P.root.position); ring.position.y += 0.025; }
    }
    function zeigeFlugzeug() {
      const f = S.flug; flug.position.x = st.apron ? f.x : 0; if (neu('weg', f.weg)) plane.rollen(f.weg); if (neu('bug', f.bug || 0)) plane.bug(f.bug || 0); if (neu('fan', f.fan)) plane.fan(f.fan); if (neu3('licht', f.blitz, f.nav, f.lande)) plane.licht({blitz:f.blitz, nav:f.nav, lande:f.lande});
      for (const k in plane.tueren) { const v = st.apron ? S.tuer[k] || 0 : tuer; if (neu('t' + k, v)) plane.tueren[k].set(v); }
      const m = !film && cgX != null && hull !== 'lack' && st.showCg !== false; cg.visible = m; if (m) cg.position.x = cgX;
      if (wahl) { matW.opacity = film ? 0.32 : 0.9; matWL.opacity = film ? 0.45 : 1; const q = wahl.q, o = film && film.idx[q.p.id] != null ? S.uld[film.idx[q.p.id]] : null; wahl.visible = o ? o.vis && !o.it.bulk : (q.d ? st.showLower : st.showMain); if (o && !o.it.bulk) { wahl.position.set(o.x, o.y, o.z); wahl.rotation.y = o.ry; } else { wahl.position.copy(q.mitte); wahl.rotation.y = 0; } }
    }

    /* ---------- Schilder ---------- */
    let cgX = null; const HIN = {main:'Hauptdeck Tür', lfwd:'Unterdeck vorne', laft:'Unterdeck hinten', bulk:'Bulk'};
    const da = v => { let o = v; while (o) { if (!o.visible) return false; o = o.parent; } return true; };
    function schilderPlaetze() {
      schilder.remove(q => q.fest !== true); const tafel = (text, col, ab, get, rang) => schilder.add({art:'tafel', rang:rang || 4, get, text:px => px > ab ? {a:text, col} : null});
      POS.forEach(p => { const q = PL[p.id], h = p.hMax + (p.deck === 'main' ? 0.32 : 0.2); schilder.add({art:'platz', id:p.id, rang:3, wahl:() => st.selected === p.id, get(v) {
          const sel = st.selected === p.id, i = film ? film.idx[p.id] : null, o = i != null ? S.uld[i] : null; if (!st.labels || (!sel && hull === 'lack') || !(q.d ? st.showLower : st.showMain) || (film && film.spaeter[p.id])) return false; if (o && !o.it.bulk) { if (!o.vis) return false; v.set(o.x, o.y + h, o.z); if (film.f.mode === 'chain' && !sel && S.cur && S.cur.it !== o.it && o.x < 0) return false; } else v.set(q.t.x, p.y0 + h, (p.z0 + p.z1) / 2); v.x += flug.position.x; return true; },
          text(px) { const l = p.len * px, sel = st.selected === p.id; if (l < 26 && !sel) return null; const f = host.farbe(p); return l < 46 && !sel ? {a:p.label || p.id, col:f || ''} : {a:p.label || p.id, b:host.code(p) || 'frei', col:f || ''}; }}); });
      for (const k in HIN) if (AC.doors[k]) { const t = plane.tueren[k]; if (t) tafel(HIN[k], '#a3231b', 6.5, v => { if (!st.labels || film || (k === 'main' && !st.showMain)) return false; v.set(t.schild[0] + flug.position.x, t.schild[1] + AC.cy + 0.25, t.schild[2] + (t.seite || 0) * 0.5); return true; }); }
      if (AC.cargoMain) tafel('9g Barriere', '#6b5a10', 15, v => { if (!st.labels || film || hull === 'lack' || !st.showMain) return false; v.set((AC.barrier || AC.noseLen || 5.6) + flug.position.x + 0.2, AC.cy + AC.mainOff + 2.9, 0); return true; }, 5);
      if (AC.wingBox) tafel('Flügelkasten', '#2c3b4a', 15, v => { if (!st.labels || film || hull === 'lack' || !st.showLower) return false; v.set((AC.wingBox[0] + AC.wingBox[1]) / 2 + flug.position.x, AC.cy + AC.lowOff + 0.9, 0); return true; }, 5);
      tafel('Schwerpunkt Ladung', '#6b5a10', 5, v => { if (!st.labels || !cg || !cg.visible) return false; v.set(cg.position.x + flug.position.x, AC.cy + AC.R + 0.5, 0); return true; }, 2.5);
    }
    // Leute, Halle und rote Linie bleiben gleich
    for (const id in X.leute) { const p = X.leute[id]; schilder.add({fest:true, art:'person', id, rang:2, wahl:() => st.selWorker === id, get(v) { const sel = st.selWorker === id; if (!st.apron || !p.da || (!st.labels && !sel) || (hull === 'lack' && !sel && innen(id, p)) || !da(p.P.root)) return false; p.P.root.updateWorldMatrix(true, false); v.setFromMatrixPosition(p.P.root.matrixWorld); p.ort.copy(v); v.y += p.P.h + (p.auf ? 0.34 : 0.24); return true; }, text(px) { const n = host.name(id); if (st.selWorker !== id && px < 8.5) return null; return st.selWorker === id || px > 27 ? {a:n.a, b:n.b, col:n.col} : {a:n.a, col:n.col}; }}); }
    { const pl = ort.plan, hl = (text, col, ab, x, y, z) => schilder.add({fest:true, art:'tafel', rang:4, get:v => { if (!st.apron || !st.labels) return false; v.set(x, BODEN + y, z); return true; }, text:px => px > ab ? {a:text, col} : null}); hl('Lager und Palettenbau', '#2c3b4a', 3.4, (pl.halle.x0 + pl.halle.x1) / 2, 9.6, pl.halle.z1 - 1); hl('Konturlehre', '#6b5a10', 11, pl.lehre, 4.9, pl.z); hl('Waage', '#2c3b4a', 11, pl.waage, 3.6, pl.z - 2.4); hl('Übergabe', '#2c3b4a', 11, pl.dolly, 2.7, pl.z + 2.2); pl.stationen.forEach((x, i) => hl('Station ' + (i + 1), '#2c3b4a', 15, x, 3.3, pl.z + 1.2));
      schilder.add({fest:true, art:'tafel', rang:5, get:v => { if (!st.apron || !st.labels || film || !P) return false; v.set(-8, BODEN + 0.5, P.rot - 3); return true; }, text:px => px > 9 ? {a:'Rote Linie (ERA)', col:'#a3231b'} : null}); }

    /* ---------- Übernahme vom Plan ---------- */
    X.apply = () => {
      hull = HULL[st.hull] || 'roentgen'; if (plane.modus !== hull) plane.setMode(hull); if (st.quali && L.quality !== st.quali) X.setQuality(st.quali); plane.deckHaupt.visible = platzG[0].visible = st.showMain; plane.deckUnten.visible = platzG[1].visible = st.showLower; if (hull === 'lack') platzG[0].visible = platzG[1].visible = false; riegel.visible = hull !== 'lack' && st.showMain && st.showLower; vf.visible = ort.root.visible = st.apron; studio.visible = !st.apron; ort.far.visible = st.apron; X.setMood();
      ruesten(); fracht.forEach((o, id) => { const f = host.farbe(o.pl.p); if (f && f !== o.farbe && host.entry(id)) { o.farbe = f; if (o.C) o.C.setColor(f); } }); auswahl(); cgX = host.cg(); if (!st.apron && film) X.filmStop(true); X.dirty = true;
    };

    /* ---------- Phasen ---------- */
    let tuer = st.doors ? 1 : 0; const ph = {n:'turn', soll:'turn', u:0, lauf:false, t0:0, bis:0}; X.ph = ph;
    let blende = null; // {k, fn, raus, rein}
    const nachholen = () => { const f = blende && blende.fn; blende = null; deck(1); if (f) f(); }; // wartet noch etwas in der Blende, passiert es jetzt
    const ueber = (fn, sofort) => { if (sofort || host.reduced || X.sofort) { nachholen(); fn(); X.dirty = true; return; } if (blende && !blende.fn) { blende = {k:1 - blende.al, fn, al:blende.al}; return; } if (blende) { const g = blende.fn; blende.fn = () => { g(); fn(); }; return; } blende = {k:0, fn, al:1}; };
    const deck = a => { cv.style.opacity = a >= 1 ? '' : a.toFixed(3); schilder.canvas.style.opacity = cv.style.opacity; };
    function blenden(dt) { if (!blende) return; const b = blende; if (b.fn) { b.k += dt / 0.2; b.al = clamp(1 - b.k, 0, 1); if (b.k >= 1) { const f = b.fn; b.fn = null; b.k = 0; f(); X.dirty = true; } } else { b.k += dt / 0.32; b.al = clamp(b.k, 0, 1); if (b.k >= 1) blende = null; } deck(blende ? b.al : 1); }
    X.setPhase = (name, sofort) => {
      const von = ph.soll, setz = (n, u, lauf, bis) => () => { ph.n = n; ph.u = u; ph.lauf = lauf; ph.bis = bis || 0; ph.nach = null; ph.t0 = uhr; };
      if (sofort || host.reduced || !st.apron) { nachholen(); ph.soll = name; setz(name, name === 'dep' ? R.dauer(P, 'dep') : 0, false)(); X.dirty = true; return; }
      ph.soll = name; if (name === 'arr') ueber(setz('arr', -R.TROLL, true, 0)); else if (name === 'turn') { if (von === 'arr') { const weiter = () => { ph.bis = R.dauer(P, 'arr'); ph.nach = 'turn'; ph.lauf = true; }; if (blende && blende.fn) { const g = blende.fn; blende.fn = () => { g(); weiter(); }; } else weiter(); } else if (von !== 'turn') ueber(setz('turn', 0, false)); } else ueber(setz('dep', 0, true, R.dauer(P, 'dep')));
    };
    function phase(dt) { if (!ph.lauf || (blende && blende.fn)) return; ph.u += dt * (ph.nach && ph.u < 0 ? 3.2 : 1.3); if (ph.u >= ph.bis) { ph.u = ph.bis; ph.lauf = false; if (ph.nach === 'turn') { ph.n = 'turn'; ph.t0 = uhr; ph.u = 0; ph.nach = null; } } }

    /* ---------- Film ---------- */
    let film = null, filmU = 0, plaeneNr = 0;
    // liste: Positionen in beliebiger Folge. geist: graue Platzhalter, wenn der Plan leer ist
    X.filmPlan = (mode, liste, geist) => {
      plaeneNr++;
      const items = liste.map(p => { const t = R.teil(p, host.prof(p.prof)); let e = host.entry(p.id), o; if (geist) { e = {cat:'gen', uld:p.uld[0], kg:0}; o = geister.get(p.id); if (!o || o.key !== schluessel(p, e)) o = setzeFracht(geister, p.id, e, GEIST); } else { o = fracht.get(p.id); if (!o || o.key !== schluessel(p, e)) { o = setzeFracht(fracht, p.id, e, host.farbe(p)); wartet = wartet.filter(i => i !== p.id); } }
        t.kg = +e.kg || 0; t.con = !!(o && o.F && o.F.con); { const bad = e.build ? A.rules.checkBuild(e.build).list.filter(m => m.lvl === 'bad') : []; t.passt = !bad.some(m => m.art === 'kontur'); const U = A.ULD[e.uld], g = U && U.mgw[p.deck === 'main' ? 'main' : 'lower']; t.grenze = g ? g.v : 0; t.schwer = !!(g && t.kg > g.v); } if (o && o.B) { t.n = o.B.n; t.teile = o.B.heim; t.raum = o.raum; } if (o && o.C) { const C = o.C; t.hand = C.hand; t.bauzeit = C.bauzeit; t.tueren = C.tueren; t.halb = C.spec.len / 2; t.vorn = C.vorn; t.hinten = C.hinten; t.kalt = C.spec.kalt; t.hochBau = C.hoch; t.leer = C.spec.cat === 'uld' && !C.spec.pieces; } t.cat = geist ? '' : e.cat; return t; });
      // Was nach der gewählten Position durch dieselbe Tür kommt, steht im Film noch nicht drin. Sonst führe die ULD durch andere hindurch
      const drin = {}, spaeter = {}; liste.forEach(p => { drin[p.id] = true; }); const fest = POS.filter(p => !drin[p.id] && host.entry(p.id)).map(p => R.teil(p, host.prof(p.prof))).filter(b => !(items.some(it => it.tuer === b.tuer && b.order > it.order) && (spaeter[b.id] = true))), f = R.film(P, mode, items, geist ? [] : fest); return {f, items:f.items, geist:!!geist, spaeter, idx:Object.fromEntries(f.items.map((it, i) => [it.id, i]))};
    };
    // F aus filmPlan. dann wird aufgerufen, sobald das Bild dunkel ist
    X.filmStart = (F, u, dann) => ueber(() => { film = F; filmU = u || 0; ph.n = ph.soll = 'turn'; ph.lauf = false; ph.t0 = uhr; X.film = film; filmCam.key = null; fest = null; Object.keys(alt).forEach(k => { if (/an$/.test(k)) delete alt[k]; }); S.uld.length = 0; if (dann) dann(); });
    X.filmZeit = u => { filmU = u; X.dirty = true; };
    X.filmStop = sofort => { if (!film && !(blende && blende.fn)) return; const nr = plaeneNr; ueber(() => { film = null; X.film = null; if (nr === plaeneNr) geisterWeg(); S.uld.length = 0; S.cur = null; S.cam = null; ph.t0 = uhr; Object.keys(alt).forEach(k => { if (/an$/.test(k)) delete alt[k]; }); X.dirty = true; }, sofort); };
    X.jetzt = () => S.cur;

    /* ---------- Kamera ---------- */
    let tween = null, folge = null, fest = null, altA = 0; const vA = new V3(), vB = new V3(), filmCam = {key:null, k:1, p:new V3(), t:new V3()};
    // Freier Teil der Bühne ohne Knöpfe und Tafeln. Das Ziel sitzt in seiner Mitte, nicht unter der Tafel
    const rand = [0, 0, 0, 0]; let randX = 0, randY = 0; const frei = neu => { const r = host.rand ? host.rand(neu) : rand; return {r, w:Math.max(bw * 0.4, bw - r[0] - r[2]), h:Math.max(bh * 0.4, bh - r[1] - r[3])}; };
    function ausschnitt(dt) { const r = frei().r, x = (r[2] - r[0]) / 2, y = (r[3] - r[1]) / 2, e = X.sofort || host.reduced ? 1 : 1 - Math.exp(-dt * 7); if (Math.abs(x - randX) + Math.abs(y - randY) < 0.6 && camera.view) return; randX += (x - randX) * e; randY += (y - randY) * e; camera.setViewOffset(bw, bh, randX, randY, bw, bh); X.dirty = true; }
    const weite = (d0, fit) => { const f = frei(), a = f.w / f.h; return Math.max(d0 * (a < 1.2 ? 1 : 0.85), fit / (Math.tan(camera.fov * PI / 360) * f.h / bh * Math.min(a, 1.9))); };
    X.viewPose = name => { const v = VIEWS[name] || VIEWS.iso, tgt = new V3(), pos = new V3(), k = v.abs ? 1 : AC.L / 54.08; if (v.tuer) { const m = AC.cargoMain, d = AC.doors[m ? 'main' : 'lfwd'], x = d.x0 + d.w / 2; tgt.set(x, AC.cy + (m ? AC.mainOff : AC.lowOff) + 0.6, 0); pos.set(x - 9.5, tgt.y + 3.3, (m ? 1 : -1) * 16); const r = pos.clone().sub(tgt); pos.copy(tgt).add(r.setLength(weite(r.length(), 4.6))); return {pos, tgt}; }
      tgt.fromArray(v.tgt); pos.fromArray(v.pos); if (v.fit) { const r = pos.clone().sub(tgt).multiplyScalar(k); tgt.x *= k; pos.copy(tgt).add(r.setLength(weite(r.length(), v.fit * k))); } else if (camera.aspect < 1.2) { const r = pos.clone().sub(tgt); pos.copy(tgt).add(r.multiplyScalar(Math.min(1.7, 1.25 / camera.aspect))); } return {pos, tgt}; };
    function fliege(pos, tgt, dauer, sofort) { if (sofort || host.reduced || X.sofort) { camera.position.copy(pos); controls.target.copy(tgt); controls.update(); tween = null; } else tween = {fp:camera.position.clone(), ft:controls.target.clone(), tp:pos.clone(), tt:tgt.clone(), k:0, d:dauer || 1.0}; X.dirty = true; }
    X.goView = (name, sofort) => { folge = null; fest = name; const v = X.viewPose(name); fliege(v.pos, v.tgt, 1.05, sofort); };
    // Freie Sicht auf eine Person. Strahlen von ihr zur Kamera gegen Fahrzeuge, Fracht, Halle und Flugzeug
    const strahl = new THREE.Raycaster(), luftM = new THREE.Matrix4(), luftR = new THREE.Ray(), treffer = [];
    const kisten = g => g.userData.kisten || (g.userData.kisten = (() => { const p = g.attributes.position, s = g.attributes.skinIndex, k = []; for (let i = 0; i < p.count; i++) { const j = s.getX(i); (k[j] || (k[j] = new THREE.Box3())).expandByPoint(vA.fromBufferAttribute(p, i)); } return k; })());
    // Dreiecke je Knochen. So zählt am Loader nur, was wirklich da ist, und nicht die Luft zwischen den Geländern
    const flaechen = g => g.userData.flaechen || (g.userData.flaechen = (() => { const s = g.attributes.skinIndex, I = g.index, n = I ? I.count : s.count, T = []; for (let i = 0; i < n; i += 3) { const j = s.getX(I ? I.getX(i) : i); (T[j] || (T[j] = [])).push(i); } return T; })());
    const dA = new V3(), dB = new V3(), dC = new V3();
    function versperrt(a, b, ich) {
      const r = b.clone().sub(a), weit = r.length(); r.divideScalar(weit); strahl.set(a, r); strahl.near = 0.3; strahl.far = weit; let n = 0;
      const pruef = q => { if (n || !q.isMesh || q.isInstancedMesh || q === dunst || !q.castShadow) return; const m = Array.isArray(q.material) ? q.material[0] : q.material; if (!m || m.transparent) return;
        if (!q.isSkinnedMesh) { treffer.length = 0; q.raycast(strahl, treffer); if (treffer.length) n = 1; return; }
        const K = kisten(q.geometry); for (let i = 0; i < K.length && !n; i++) { if (!K[i]) continue; const B = q.skeleton.bones[i]; luftM.copy(B.matrixWorld); if (Math.abs(luftM.determinant()) < 1e-6) continue; luftR.copy(strahl.ray).applyMatrix4(luftM.invert()); if (!luftR.intersectBox(K[i], vA)) continue; const g = q.geometry, P = g.attributes.position, I = g.index, D = flaechen(g)[i];
          for (let k = 0; k < D.length; k++) { const j = D[k]; dA.fromBufferAttribute(P, I ? I.getX(j) : j); dB.fromBufferAttribute(P, I ? I.getX(j + 1) : j + 1); dC.fromBufferAttribute(P, I ? I.getX(j + 2) : j + 2); const h = luftR.intersectTriangle(dA, dB, dC, false, vA); if (h) { const e = h.applyMatrix4(B.matrixWorld).distanceTo(a); if (e > 0.3 && e < weit) { n = 1; break; } } } } };
      const lauf = g => { if (n || !g.visible || g === ich || /^Figur/.test(g.name)) return; pruef(g); for (const c of g.children) lauf(c); };
      vf.children.forEach(lauf); ladung.children.forEach(lauf); if (plane) lauf(plane.root); [ort.solid, ort.regal].forEach(q => { if (q && q.visible && !n) pruef(q); }); return n; }
    // Die Kamera steht zuerst schräg vorne. Ist dort etwas im Weg, probiert sie andere Seiten, höher und näher
    const BLICK = [[-0.45, 0.36, 0.9], [0.45, 0.36, 0.9], [-0.9, 0.36, 0.45], [0.9, 0.36, 0.45], [-0.45, 0.7, 0.8], [0.45, 0.7, 0.8], [-0.95, 0.36, -0.3], [0.95, 0.36, -0.3], [-0.45, 0.36, -0.9], [0.45, 0.36, -0.9]];
    // Drei Strahlen zur Person zählen voll, vier Strahlen dicht neben ihr nur als Zugabe. Auch andere Leute können davor stehen.
    // Jede spätere Blickrichtung kostet etwas. So wechselt die Kamera nur, wenn es sich lohnt
    function blickAuf(ich, o, s, d) {
      const andere = []; for (const id in X.leute) { const p = X.leute[id]; if (!p.da || p.P.root === ich) continue; p.P.root.updateWorldMatrix(true, false); andere.push(new V3().setFromMatrixPosition(p.P.root.matrixWorld)); }
      const mensch = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz; return andere.some(f => { const k = ((f.x - a.x) * dx + (f.z - a.z) * dz) / q; if (k < 0.04 || k > 1) return false; const y = a.y + (b.y - a.y) * k; return y > f.y && y < f.y + 1.85 && Math.hypot(a.x + dx * k - f.x, a.z + dz * k - f.z) < 0.34; }); };
      let gut = null, min = 99; const a = new V3();
      for (const f of [1, 0.72, 0.5]) { for (let i = 0; i < BLICK.length; i++) { const q = BLICK[i]; let n = i * 0.35; if (n >= min) break; const p = o.clone(); p.y += 1.05; p.add(vB.set(q[0], q[1], q[2] * s).setLength(d * f)); for (const y of [0.55, 1.1, 1.65]) { a.copy(o); a.y += y; if (versperrt(a, p, ich) || mensch(a, p)) n += 9; }
          const w = 0.9 / Math.hypot(q[0], q[2]); for (const k of [-w, w]) for (const y of [0.5, 1.4]) { if (n >= min) break; a.copy(o); a.x += q[2] * s * k; a.z -= q[0] * k; a.y += y; n += versperrt(a, p, ich); }
          if (n < min) { min = n; gut = p; } }
        if (min < 9) break; }
      return gut; }
    // Sitzt oder steht der Kapitän gerade im Flugzeug?
    X.drinnen = id => { const o = S.leute[id]; return !!o && (o.sitzt === 'cockpit' || o.steigt === 'cockpit' || o.y > P.pilot.y - 0.05 && Math.abs(o.z) < P.crew[2] - 0.2); };
    X.focusWorker = (id, sofort) => { const p = X.leute[id]; if (!p) return; if (blende && blende.fn) { const g = blende.fn; blende.fn = () => { g(); X.focusWorker(id, true); }; return; } schritt(0); if (!p.da) { X.goView(/^(bsup|bld|chk|dgc|fork|shut)/.test(id) ? 'lager' : 'apron', sofort); return; } p.P.root.updateWorldMatrix(true, false); const o = new V3().setFromMatrixPosition(p.P.root.matrixWorld); p.ort.copy(o); const halle = o.x < -27 && o.z > 38, s = halle ? 1 : o.z >= -0.5 ? 1 : -1, d = camera.aspect < 1 ? 9.5 : 8, t = o.clone().add(vA.set(0, 1.05, 0)); fliege(blickAuf(p.P.root, o, s, d), t, 1.1, sofort); folge = {id, alt:o.clone()}; fest = null; };
    X.folgeAus = () => { folge = null; };
    function kamera(dt) {
      if (folge) { const p = X.leute[folge.id]; if (!p || !p.da || (film && host.folgt())) folge = null; else { vA.copy(p.ort).sub(folge.alt); folge.alt.copy(p.ort); if (vA.lengthSq() < 25) { if (tween) { tween.tp.add(vA); tween.tt.add(vA); } else { camera.position.add(vA); controls.target.add(vA); } } } }
      if (tween) { tween.k = Math.min(1, tween.k + dt / tween.d); const e = W(tween.k); camera.position.lerpVectors(tween.fp, tween.tp, e); controls.target.lerpVectors(tween.ft, tween.tt, e); if (tween.k >= 1) tween = null; X.dirty = true; }
      else if (film && host.folgt() && S.cam) {
        const c = S.cam, q = filmCam; vB.fromArray(c.tgt); vA.fromArray(c.pos).sub(vB); vA.setLength(weite(vA.length(), c.fit)).add(vB); if (vA.y < BODEN + 1.1) vA.y = BODEN + 1.1;
        if (q.key == null || X.sofort) { camera.position.copy(vA); controls.target.copy(vB); q.key = c.key; q.k = 1; } else { if (q.key !== c.key) { q.key = c.key; q.k = 0; q.p.copy(camera.position); q.t.copy(controls.target); }
          if (c.key === 'fahrt') { q.k = Math.min(1, q.k + dt / 1.6); const e = W(q.k); camera.position.lerpVectors(q.p, vA, e); controls.target.lerpVectors(q.t, vB, e); } else { const e = 1 - Math.exp(-dt * 2.6); camera.position.lerp(vA, e); controls.target.lerp(vB, e); } } X.dirty = true; }
      else if (film) filmCam.key = 'frei';
      ausschnitt(dt); if (controls.update()) X.dirty = true; const min = st.apron ? BODEN + 0.35 : BODEN + 0.2; if (camera.position.y < min) { camera.position.y = min; camera.lookAt(controls.target); }
    }
    controls.addEventListener('start', () => { tween = null; fest = null; if (film) host.onUserCam(); X.dirty = true; });

    /* ---------- Antippen ---------- */
    const ray = new THREE.Raycaster(), maus = new THREE.Vector2(), box = new THREE.Box3(), punkt = new V3();
    X.pick = (cx, cy) => {
      const r = cv.getBoundingClientRect(), px = cx - r.left, py = cy - r.top, t = schilder.treffer(px, py); if (t && t.id) return {kind:t.art === 'person' ? 'worker' : 'pos', id:t.id};
      maus.set(px / r.width * 2 - 1, 1 - py / r.height * 2); ray.setFromCamera(maus, camera); let best = null, bd = 1e9;
      if (st.apron) for (const id in X.leute) { const p = X.leute[id]; if (!p.da || (hull === 'lack' && innen(id, p))) continue; p.P.root.updateWorldMatrix(true, false); punkt.setFromMatrixPosition(p.P.root.matrixWorld); punkt.y += p.P.h * (p.auf ? 0.72 : 0.5); const d = punkt.distanceTo(camera.position), f = r.height / (2 * Math.tan(camera.fov * PI / 360)) / d; punkt.project(camera); if (punkt.z > 1) continue; const dx = Math.abs((punkt.x + 1) / 2 * r.width - px), dy = Math.abs((1 - punkt.y) / 2 * r.height - py); if (dx < Math.max(11, 0.34 * f) && dy < Math.max(15, 0.95 * f) && d < bd) { bd = d; best = {kind:'worker', id}; } }
      const treffe = (id, x, y, z, ry, q) => { const m = q.p, hx = m.len / 2, a = Math.abs(Math.cos(ry)), b = Math.abs(Math.sin(ry)), wz = (m.z1 - m.z0) / 2, mz = (m.z0 + m.z1) / 2 - q.t.z, ex = hx * a + wz * b, ez = hx * b + wz * a; box.min.set(x - ex, y, z + mz * a - ez); box.max.set(x + ex, y + m.hMax, z + mz * a + ez); if (ray.ray.intersectBox(box, punkt)) { const d = punkt.distanceTo(camera.position); if (d < bd) { bd = d; best = {kind:'pos', id}; } } };
      if (hull !== 'lack' || film) for (const id in PL) { const q = PL[id]; if (!(q.d ? st.showLower : st.showMain)) continue; const i = film ? film.idx[id] : null, o = i != null ? S.uld[i] : null; if (hull === 'lack' && !(o && o.vis)) continue; if (o && !o.it.bulk) { if (o.vis) treffe(id, o.x, o.y, o.z, o.ry, q); } else treffe(id, q.t.x + flug.position.x, q.p.y0, q.t.z, 0, q); }
      return best;
    };
    { let ab = null; cv.addEventListener('pointerdown', e => { ab = {x:e.clientX, y:e.clientY, t:_t0(), n:(ab ? ab.n : 0) + 1}; if (e.isPrimary === false) ab.viele = true; }); cv.addEventListener('pointerup', e => { if (!ab) return; const dx = e.clientX - ab.x, dy = e.clientY - ab.y, ok = _t0() - ab.t < 600 && !ab.viele; ab = null; if (dx * dx + dy * dy > 64 || !ok) return; const h = X.pick(e.clientX, e.clientY); host.onPick(h ? h.kind : null, h ? h.id : null); }); cv.addEventListener('pointercancel', () => { ab = null; }); cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || ab || film && host.folgt()) return; cv.style.cursor = X.pick(e.clientX, e.clientY) ? 'pointer' : 'grab'; }); }

    /* ---------- Ein Bild ---------- */
    let bw = 0, bh = 0, dichte = null, zeiten = [], sicht = true;
    X.resize = () => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; bw = w; bh = h; const pr = dichte || Math.min(root.devicePixelRatio || 1, L.quality === 'hoch' ? 2 : 1.5); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.setViewOffset(w, h, randX, randY, w, h); schilder.size(w, h); X.dirty = true; const a = w / h, neu = altA && Math.abs(Math.log(a / altA)) > 0.2; if (neu || !altA) altA = a; if (neu && fest && !film) { frei(true); X.goView(fest, true); } if (X.bilder) malen(); };
    if (root.ResizeObserver) new ResizeObserver(() => X.resize()).observe(stage); if (root.IntersectionObserver) new IntersectionObserver(l => { sicht = l[l.length - 1].isIntersecting; if (sicht) X.dirty = true; }).observe(stage);
    // Zustand für diesen Augenblick rechnen und zeigen
    function schritt(dt) {
      if (st.apron) { if (film) film.f.at(filmU, S); else if (ph.n === 'turn') { S.uld.length = 0; R.turn(P, uhr - ph.t0, S, uhr); } else { S.uld.length = 0; R.phase(P, ph.n, ph.u, uhr, S); } zeigeGeraete(); zeigeLeute(); zeigeDemo(); halle(); }
      else { const f = S.flug; f.x = f.weg = f.blitz = f.lande = f.fan = f.bug = 0; f.nav = 1; S.uld.length = 0; const z = st.doors ? 1 : 0; if (tuer !== z) { tuer = host.reduced || X.sofort ? z : clamp(tuer + Math.sign(z - tuer) * dt / 1.3, 0, 1); X.dirty = true; } }
      zeigeFlugzeug(); zeigeFracht();
    }
    X.schritt = schritt;
    function halle() { const h = S.halle, c = S.cur, it = film && film.f.mode === 'chain' ? (c ? c.it : film.items[0]) : null; ort.setRoll(h.roll || 0); if (h.bleche || bleche) ort.setBleche(h.bleche || bleche); ort.setLehre(h.lehre); ort.setWaage(h.waage == null ? '0 kg' : host.kg(h.waage) + ' kg'); const o = it && !it.bulk ? (film.geist ? geister : fracht).get(it.id) : null, F = o ? o.F : demos.length ? demos[demos.length - 1].F : null; if (F) ort.setKontur(F.name + (F.rechts ? 'r' : ''), F.poly); }
    X.takt = dt => {
      uhr += dt; host.vorBild(dt); blenden(dt); phase(dt); if (wartet.length) schlange(X.auto ? 12 : null); schritt(dt); kamera(dt); scene.updateMatrixWorld(); detail(dt, X.sofort);
      if (regen.visible) { regen.material.uniforms.uT.value = uhr % 1000; regen.material.uniforms.uC.value.copy(camera.position); }
      { const g = X.fz.gpu, an = st.apron && L.quality !== 'sparsam' && g && g.root.visible && S.fz.gpu.kabel > 0.5; dunst.visible = !!an; if (an) { const u = dunst.material.uniforms; u.uT.value = uhr % 1000; g.root.localToWorld(u.uQ.value.set(-0.92, 1.85, 0.1)); u.uF.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); u.uC.value.setScalar(0.82 - 0.55 * L.night); } }
      waermen();
      // Weit weg sieht man vom Regal nur die Wand. Sparsam: Schatten nur in jedem zweiten Bild
      ort.setVerkehr(uhr); ort.regal.visible = vA.set(-45, 0, 45).distanceTo(camera.position) < (L.quality === 'sparsam' ? 70 : 120); const sm = renderer.shadowMap; sm.autoUpdate = L.quality !== 'sparsam'; if (!sm.autoUpdate && (X.sofort || X.bilder % 2 === 0)) sm.needsUpdate = true;
      malen();
    };
    // Eine neue Größe leert die Leinwand. Darum malt X.resize gleich noch einmal, sonst blitzt das Bild schwarz
    function malen() { L.tick(camera, controls.target); renderer.info.reset(); renderer.render(scene, camera); X.bilder++; X.ruhig = schilder.draw(camera, true, host.sperr()); if (!X.ruhig) rest = Math.max(rest, 2); }
    let letzt = 0; function bild(now) {
      if (X.tot) return; root.requestAnimationFrame(bild); if (!X.auto) return; const ms = now - letzt; if (L.quality === 'sparsam' && ms < 30) return; letzt = now; if (!sicht || document.hidden || !bw) return; const dt = Math.min(0.1, Math.max(0.001, ms / 1000)); if (rest > 0) rest--; else if (!st.apron && !film && !tween && !blende && !wartet.length && !controls.update()) { host.vorBild(dt); return; }
      X.takt(dt); if (X.adapt) anpassen(ms);
    }
    // Zu langsam: weniger Bildpunkte. Bringen zwei Schritte nichts, bremst etwas anderes. Dann wird es wieder scharf und bleibt so
    let probe = null, satt = false;
    function anpassen(ms) {
      if (satt || ms > 250) return; zeiten.push(ms); if (zeiten.length < 70) return; const m = zeiten.slice().sort((a, b) => a - b)[35], pr = renderer.getPixelRatio(), soll = L.quality === 'sparsam' ? 46 : 30; zeiten = [];
      if (probe && m < probe.m * 0.9) probe = null; if (probe && ++probe.n >= 2) { dichte = probe.pr; probe = null; satt = true; X.resize(); return; }
      if (m > soll && pr > 0.9) { if (!probe) probe = {m, pr, n:0}; dichte = Math.max(0.85, pr * 0.84); X.resize(); } else if (probe) { dichte = probe.pr; probe = null; satt = true; X.resize(); }
    }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); X.weg = true; if (host.onKontext) host.onKontext(false); });
    cv.addEventListener('webglcontextrestored', () => { X.weg = false; L.neu(); if (host.onKontext) host.onKontext(true); X.dirty = true; });
    X.start = () => { X.resize(); root.requestAnimationFrame(bild); };
    X.info = () => ({rufe:renderer.info.render.calls, dreiecke:renderer.info.render.triangles, dichte:renderer.getPixelRatio()});
    X.zustand = () => S; X.uhr = () => uhr; X.stelleUhr = t => { uhr = t; };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { schilder.leeren(); X.dirty = true; });
    A.welt.jetzt = X; return X;
  }
  A.welt = {create, VIEWS, TYP, form};
})(typeof window !== 'undefined' ? window : this);
