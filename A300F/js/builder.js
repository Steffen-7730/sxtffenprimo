/* A300F Simulator · ULD Aufbau
   Eigene 3D Ansicht für eine ULD. Nutzt A300F.ULD, A300F.CONTOURS und A300F.rules.
   Verbindung zur Haupt App über ctx: {cats, catOrder, getBuild, setBuild, save, positions, assign, onChange} */
window.A300F = window.A300F || {};
(function (A) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const kg = n => Math.round(n).toLocaleString('de-DE');
  const f1 = n => (Math.round(n * 10) / 10).toLocaleString('de-DE');
  const R = () => A.rules;
  let ctx = null, root = null, V = null, sel = null, drag = null, last = null;

  const SCEN = [
    {id:'s1', title:'PAG für das Hauptdeck links', goal:'Baue eine PAG für eine linke Position im Hauptdeck. Alles muss in die Kontur. Auf der Kiste mit 950 kg darf nichts stehen. Leg am Ende Netz und Gurte an und übernimm die PAG auf eine linke Position.',
     uld:'PAG', contour:'MD_SBS_L', needAssign:true,
     pieces:[[120,80,100,180,3,'gen','Karton',true,false],[100,100,80,260,4,'gen','Kiste',true,false],[150,110,120,950,1,'gen','Kiste',false,true],[60,40,40,25,8,'xps','Karton',true,false]]},
    {id:'s2', title:'PMC mit einer zu hohen Kiste', goal:'Die lange Kiste ist 215 cm hoch, die Kontur erlaubt nur 208 cm. Finde eine Lösung, ohne die Kontur zu verletzen. Die Kiste darf gekippt werden.',
     uld:'PMC', contour:'MD_SR', needAssign:false,
     pieces:[[100,60,215,320,1,'gen','Kiste',false,false],[120,100,100,410,6,'gen','Palette (Holz)',true,false],[80,60,60,90,6,'per','Karton',true,true]]},
    {id:'s3', title:'AKE mit Gefahrgut Klasse 9', goal:'Fülle einen AKE für das Unterdeck. Zwei Kartons sind Lithium Batterien (Klasse 9, UN3481). Tipp die beiden Stücke in der Liste an und trag Klasse und UN Nummer ein. Alles muss in die Innenkontur passen.',
     uld:'AKE', contour:'AKE', needAssign:false,
     pieces:[[50,40,40,15,10,'gen','Karton',true,false],[40,30,30,12,2,'dgr','Karton',true,true],[120,80,60,140,1,'gen','Kiste',true,false]]},
    {id:'s4', title:'Zu schwer für das Unterdeck', goal:'Diese PAG soll ins Unterdeck. Prüfe das Gesamtgewicht gegen die Grenze im Unterdeck. Nimm so lange Teile weg, bis es passt.',
     uld:'PAG', contour:'LD_PAL', needAssign:false,
     pieces:[[120,100,70,620,7,'gen','Kiste',true,false],[100,80,50,180,2,'gen','Kiste',true,false]]}
  ];


  /* Beispiel ULDs: [L, B, H, kg, Stück, Frachtart, Verpackung, stapelbar]. over: 'top' = etwas zu hoch, 'side' = über die Schräge */
  const EXAMPLES = [
    {t:'PMC Q6 QM', d:'777F Hauptdeck, in der Kontur', uld:'PMC', contour:'Q6_L', pieces:[[120,100,110,380,6,'gen','Palette (Holz)',true],[80,60,60,70,10,'xps','Karton',true],[60,40,40,22,8,'xps','Karton',true]]},
    {t:'PMC Q7 QM', d:'777F Hauptdeck, in der Kontur', uld:'PMC', contour:'Q7_L', pieces:[[120,100,140,420,6,'gen','Palette (Holz)',true],[100,80,100,180,6,'gen','Kiste',true],[60,40,40,20,12,'xps','Karton',true]]},
    {t:'PMC QL', d:'777F Unterdeck, 4 cm zu hoch', uld:'PMC', contour:'LD_PMC', over:'top', pieces:[[120,80,75,210,8,'gen','Kiste',true],[60,40,40,22,8,'gen','Karton',true]]},
    {t:'PAG QL', d:'A300 Unterdeck, ragt über die Schräge', uld:'PAG', contour:'LD_PAL', over:'side', pieces:[[120,80,70,200,6,'gen','Kiste',true],[60,40,40,20,6,'gen','Karton',true]]},
    {t:'PAG', d:'A300 Hauptdeck links', uld:'PAG', contour:'MD_SBS_L', pieces:[[120,80,100,180,3,'gen','Karton',true],[100,100,80,260,4,'gen','Kiste',true],[150,110,120,950,1,'gen','Kiste',false],[60,40,40,25,8,'xps','Karton',true]]},
    {t:'PAJ', d:'A300 Hauptdeck rechts', uld:'PAJ', contour:'MD_SBS_R', pieces:[[120,80,100,190,5,'gen','Karton',true],[100,100,80,240,4,'gen','Kiste',true],[60,40,40,25,8,'mal','Sack',true]]},
    {t:'PMC', d:'A300 eine Reihe', uld:'PMC', contour:'MD_SR', pieces:[[120,100,100,380,6,'gen','Palette (Holz)',true],[80,60,60,90,8,'xps','Karton',true]]},
    {t:'AKE', d:'A300 Unterdeck', uld:'AKE', contour:'AKE', pieces:[[60,40,40,18,16,'gen','Karton',true],[50,40,30,12,6,'xps','Karton',true]]},
    {t:'AKH', d:'A319 und A320 Unterdeck', uld:'AKH', contour:'AKH', pieces:[[50,40,40,15,14,'gen','Karton',true],[60,40,30,14,6,'mal','Sack',true]]},
    {t:'RKN', d:'Pharma, 2 bis 8 °C', uld:'RKN', contour:'RKN', pieces:[[60,40,40,16,18,'per','Karton',true]]},
    {t:'RAP', d:'Pharma, 2 bis 8 °C', uld:'RAP', contour:'RAP', pieces:[[120,80,110,260,4,'per','Palette (Holz)',true],[60,40,40,16,10,'per','Karton',true]]},
    {t:'RLP', d:'Pharma, 15 bis 25 °C', uld:'RLP', contour:'RLP', pieces:[[120,80,110,240,2,'per','Palette (Holz)',true],[60,40,40,15,6,'per','Karton',true]]}
  ];
  function exampleBuild(i){
    const ex = EXAMPLES[i]; if (!ex) return null;
    const b = newBuild(ex.uld, ex.contour); b.secured = A.ULD[ex.uld].kind === 'pallet'; b.num = ex.uld + ' ' + (10100 + i * 37) + ' XX'; b.example = ex.t;
    ex.pieces.forEach(([l, w, h, k, n, cat, pack, stack]) => { for (let j = 0; j < n; j++) b.pieces.push({id:b.nextId++, l, w, h, kg:k, cat, pack, awb:'', stack, up:false, dg:'', un:'', x:0, y:0, z:0, rot:0}); });
    R().autoPlace(b);
    const C = A.CONTOURS[ex.contour], placed = b.pieces.filter(p => !p.unplaced);
    b.pieces = placed;
    if (ex.over && placed.length){
      let topP = placed[0]; placed.forEach(p => { if (p.y + p.h > topP.y + topP.h) topP = p; });
      const f = R().footprint(topP), top = topP.y + topP.h;
      if (ex.over === 'top') b.pieces.push({id:b.nextId++, l:Math.min(60, f.L), w:Math.min(40, f.W), h:Math.max(10, C.hMax - top + 4), kg:20, cat:'gen', pack:'Karton', awb:'', stack:true, up:false, dg:'', un:'', x:topP.x, z:topP.z, y:top, rot:0});
      else { const q = {id:b.nextId++, l:60, w:40, h:40, kg:20, cat:'gen', pack:'Karton', awb:'', stack:true, up:false, dg:'', un:'', x:0, z:C.wid - 40, y:9999, rot:0, unplaced:false}; b.pieces.push(q); R().settle(b.pieces); q.h = Math.max(30, C.poly[2][1] + 10 - q.y); }
      R().settle(b.pieces);
    }
    return b;
  }
  // Ein anderer Bau kommt auf den Tisch. Alte Meldungen verschwinden
  function meldungenWeg(){ if (root) ['#b-exinfo','#b-assign','#p-msg'].forEach(s => { root.querySelector(s).textContent = ''; }); }
  function neuerBau(b){ ctx.setBuild(b); sel = null; ctx.save(); meldungenWeg(); if (root) refresh(); }
  // Angefangene Arbeit wird erst nach einem zweiten Tippen ersetzt
  const offen = () => { const b = B(); return !!(b.offen && b.pieces.length); };
  const darfErsetzen = k => !offen() || ctx.nachfragen(k, 'Deine ULD ersetzen? Noch einmal tippen');
  // Beispiele und Übungen stehen weit unter dem 3D Fenster. Danach rollt die Seite dorthin
  function zumFenster(){
    const o = root.querySelector('#b-oben'), s = root.querySelector('#b-stage'), t = document.querySelector('.tabs');
    const weit = () => (o.offsetHeight ? o : s).getBoundingClientRect().top - Math.max(0, parseFloat(getComputedStyle(t).top) || 0) - t.offsetHeight - 12;
    if (weit() < -14 || s.getBoundingClientRect().bottom > innerHeight + 2) A.kit.rolle(weit, ruhig());
  }
  function loadExampleBuild(i){
    const b = exampleBuild(i); if (!b) return; neuerBau(b);
    const box = root.querySelector('#b-exinfo'); const res = R().checkBuild(b), bad = res.list.filter(m => m.lvl === 'bad').length;
    if (box) box.innerHTML = `<div class="explain" style="--c:${bad ? '#D93232' : '#2BB673'}"><i></i><span><b>${esc(EXAMPLES[i].t)}.</b> ${esc(EXAMPLES[i].d)}. ${bad ? `${bad} Fehler, die betroffenen Stücke sind rot.` : 'Alles in der Kontur.'}</span></div>`;
    zumFenster();
  }

  const DGK = ['1.4S','2.1','2.2','3','4.1','4.2','4.3','5.1','5.2','6.1','6.2','7','8','9'];
  function newBuild(uld, contour){ return {uld, contour, num:'', pieces:[], spreader:false, secured:false, straps:4, nextId:1, scenario:null}; }
  function B(){ let b = ctx.getBuild(); if (!b || !A.ULD[b.uld] || !A.CONTOURS[b.contour]){ b = newBuild('PAG', 'MD_SBS_L'); ctx.setBuild(b); } return b; }
  function contoursFor(uld){ return Object.entries(A.CONTOURS).filter(([, c]) => c.ulds.includes(uld)); }
  function changed(resettle){ const b = B(); b.assignedTo = null; if (resettle) R().settle(b.pieces); ctx.save(); meldungenWeg(); refresh(); }
  const arbeit = () => { const b = B(); b.offen = true; b.assignedTo = null; };

  /* ---------- 3D ---------- */
  // Die ULD kommt aus cargo3d, genau wie im Lager und im Flugzeug. Dazu Kanten in der Farbe der Frachtart, Kontur, Maße und eine Person als Maßstab
  const ruhig = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function initView(){
    if (typeof THREE === 'undefined' || !THREE.OrbitControls || !A.look || !A.cargo3d) return null;
    const stage = root.querySelector('#b-stage');
    let renderer; try { renderer = new THREE.WebGLRenderer({antialias:true, alpha:true, powerPreference:'high-performance'}); } catch (e) { return null; }
    renderer.setClearColor(0, 0);
    renderer.domElement.className = 'bgl'; renderer.domElement.setAttribute('aria-label', '3D Ansicht der ULD. Ziehen am Stück verschiebt es.'); stage.prepend(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 120), controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.1; controls.screenSpacePanning = true; controls.minDistance = 1.4; controls.maxDistance = 22; controls.maxPolarAngle = Math.PI * 0.495;
    const L = A.look.setup(renderer, scene, {quality:ctx.quali ? ctx.quali() : 'hoch', mood:'studio'}); L.sky.visible = false; scene.fog = null;
    scene.add(A.look.boden({r:12, weit:9, raster:0.5, farbe:0x34434f, stark:0.2}));
    const v = {renderer, scene, camera, controls, stage, L, grp:new THREE.Group(), pcs:new THREE.Group(), deco:new THREE.Group(), meshes:{}, ray:new THREE.Raycaster(), dirty:true, C:null, kb:1, ks:0, ziel:0, film:null, schilder:A.labels ? A.labels.create(stage) : null, masse:[]};
    scene.add(v.grp, v.pcs, v.deco); v.blob = L.blobs.add(v.grp, 3, 2, {y:-0.04});
    const w = ctx.person && A.people ? ctx.person('bld1') : null;
    if (w){ v.mann = A.people.create(Object.assign({id:'bld1', vest:w.vest}, (A.welt && A.welt.TYP.bld1) || {})); v.mann.pose({act:'klemmbrett', t:0.6}); v.mann.prop('klemmbrett', true); scene.add(v.mann.root); L.blobs.add(v.mann.root, 0.66, 0.56);
      if (v.schilder) v.schilder.add({art:'person', rang:1, get:o => { o.copy(v.mann.root.position); o.y += v.mann.h + 0.12; return true; }, text:() => { const q = ctx.person('bld1'); return {a:q.name, b:q.rolle, col:q.vest}; }}); }
    if (v.schilder) [0, 1, 2].forEach(i => v.schilder.add({art:'platz', rang:2 + i, get:o => { const q = v.masse[i]; if (!q) return false; o.set(q[0], q[1], q[2]); return true; }, text:() => ({a:v.masse[i][3], b:'', col:''})}));
    new ResizeObserver(() => size(v)).observe(stage);
    let alt = 0;
    const tick = t => {
      requestAnimationFrame(tick); const dt = Math.min(0.1, (t - alt) / 1000 || 0); alt = t; if (document.hidden || !stage.offsetParent) return;
      if (controls.update()) v.dirty = true;
      if (v.film){ const f = v.film; f.t += dt; v.kb = Math.min(1, f.t / f.d); if (v.kb >= 1){ v.film = null; v.ziel = B().secured ? 1 : 0; zeigen(v); } if (v.C) v.C.setBuild(v.kb); v.dirty = true; }
      else if (v.ks !== v.ziel){ v.ks = ruhig() ? v.ziel : v.ziel > v.ks ? Math.min(1, v.ks + dt / 1.8) : Math.max(0, v.ks - dt / 0.5); if (v.C) v.C.setSecure(v.ks); zeigen(v); v.dirty = true; }
      if (v.dirty){ v.dirty = false; malen(v); }
    };
    requestAnimationFrame(tick);
    const weg3D = an => { const e = root.querySelector('#b-nogl'); e.textContent = an ? '3D macht kurz Pause. Der Browser gibt den Speicher gleich zurück.' : ''; e.hidden = !an; };
    renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); weg3D(true); });
    renderer.domElement.addEventListener('webglcontextrestored', () => { weg3D(false); v.L.neu(); v.dirty = true; });
    controls.addEventListener('start', () => { v.bewegt = true; });
    bindPointer(v); size(v);
    return v;
  }
  function malen(v){ v.da = true; v.L.tick(v.camera, v.controls.target); v.renderer.render(v.scene, v.camera); if (v.schilder && !v.schilder.draw(v.camera, true, v.sperr || [])) v.dirty = true; }
  function size(v){
    const w = v.stage.clientWidth, h = v.stage.clientHeight; if (!w || !h) return;
    v.renderer.setSize(w, h, false); v.camera.aspect = w / h; v.camera.updateProjectionMatrix(); if (v.schilder) v.schilder.size(w, h);
    const r = v.stage.getBoundingClientRect(); v.sperr = [...v.stage.querySelectorAll('.bviews,.bsel')].filter(e => !e.hidden).map(e => { const q = e.getBoundingClientRect(); return [q.left - r.left, q.top - r.top, q.width, q.height]; }); v.dirty = true; if (v.da) malen(v); // sonst blitzt das Bild leer
    const a = w / h, neu = v.alt && Math.abs(Math.log(a / v.alt)) > 0.2; if (neu || !v.alt) v.alt = a; if (neu && V === v && v.view && !v.bewegt) setView(v.view, true);
  }
  // Kanten und Kontur nur zeigen, wenn nichts läuft und kein Netz davor liegt
  function zeigen(v){ v.pcs.visible = !v.film; v.kanten && (v.kanten.visible = !v.film && v.ks < 0.5); if (v.kontur) v.kontur.visible = v.ks < 0.98 || !!v.schlecht; }
  const M = () => ({len:A.CONTOURS[B().contour].len, wid:A.CONTOURS[B().contour].wid, th:(A.ULD[B().uld].thick || 0) / 100});
  function toW(x, y, z){ const m = M(); return new THREE.Vector3(x / 100 - m.len / 200, y / 100 + m.th, z / 100 - m.wid / 200); }
  function weg(g){ g.children.slice().forEach(o => { g.remove(o); o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material && q.material.userData.eigen) q.material.dispose(); }); }); }
  const eigen = m => { m.userData.eigen = true; return m; };
  const linie = (farbe, deck) => eigen(new THREE.LineBasicMaterial({color:farbe, transparent:deck < 1, opacity:deck == null ? 1 : deck, toneMapped:false}));

  function extrudePoly(poly, len, mat, edgeMat, th){
    const C = A.CONTOURS[B().contour], s = new THREE.Shape();
    poly.forEach((p, i) => { const u = -(p[0] / 100 - C.wid / 200), w = p[1] / 100 + th; if (i) s.lineTo(u, w); else s.moveTo(u, w); });
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {depth:len / 100, bevelEnabled:false}); g.rotateY(Math.PI / 2); g.translate(-len / 200, 0, 0);
    const grp = new THREE.Group(); if (mat) grp.add(new THREE.Mesh(g, mat)); if (edgeMat) grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), edgeMat));
    return grp;
  }
  // Außenmaß am Boden in cm. Beim Container ist die Kontur nur der Platz innen
  function boden(U, C){ if (!C.container) return {quer:C.wid, lang:C.len, z0:0, z1:C.wid}; const l = C.outer.filter(p => !p[1]).map(p => p[0]), z0 = Math.min(...l), z1 = Math.max(...l), quer = z1 - z0; return {quer, lang:Math.abs(U.base.a - quer) < 1 ? U.base.b : U.base.a, z0, z1}; }
  function buildBase(){
    if (!V) return;
    weg(V.grp); weg(V.deco);
    const b = B(), U = A.ULD[b.uld], C = A.CONTOURS[b.contour], m = M(), l2 = C.len / 200, w2 = C.wid / 200, hm = C.hMax / 100, bo = boden(U, C), a2 = bo.lang / 200;
    if (U.kind !== 'pallet'){ // Container: Rahmen aus Alu, Wände durchsichtig, damit man die Ladung sieht
      const k = new A.kit.Batch(), x = a2, P = C.outer.map(p => [p[0] / 100 - w2, Math.max(0.02, p[1] / 100)]);
      P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.03) return; k.beam([-x, p[1], p[0]], [x, p[1], p[0]], 0.045, 0.045, 0xc6cdd2, {m:'metal'}); [-x, x].forEach(e => k.beam([e, p[1], p[0]], [e, q[1], q[0]], 0.045, 0.045, 0xc6cdd2, {m:'metal'})); });
      V.grp.add(k.build({name:'rahmen'}));
      V.grp.add(extrudePoly(C.outer, bo.lang, eigen(new THREE.MeshStandardMaterial({color:0xcfe0ee, metalness:0, roughness:0.12, transparent:true, opacity:0.10, depthWrite:false, side:THREE.DoubleSide})), null, 0));
    }
    V.kontur = extrudePoly(C.poly, C.len, eigen(new THREE.MeshBasicMaterial({color:0xf2c200, transparent:true, opacity:0.03, depthWrite:false, side:THREE.DoubleSide, toneMapped:false})), linie(0xf2c200, 0.8), m.th); V.grp.add(V.kontur);
    // Maße am Boden und an der Seite
    const p = [], strich = (a, c, t) => { p.push(...a, ...c, a[0] - t[0], a[1] - t[1], a[2] - t[2], a[0] + t[0], a[1] + t[1], a[2] + t[2], c[0] - t[0], c[1] - t[1], c[2] - t[2], c[0] + t[0], c[1] + t[1], c[2] + t[2]); }, z = w2 + 0.3, x = a2 + 0.3, g = new THREE.BufferGeometry(), za = bo.z0 / 100 - w2, zb = bo.z1 / 100 - w2;
    strich([-a2, 0.01, z], [a2, 0.01, z], [0, 0, 0.07]); strich([x, 0.01, za], [x, 0.01, zb], [0.07, 0, 0]); strich([x, m.th, -z], [x, m.th + hm, -z], [0.05, 0, 0.05]); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); V.grp.add(new THREE.LineSegments(g, linie(0xa9bccb, 0.9)));
    V.masse = [[0, 0, z + 0.02, f1(bo.lang) + ' cm'], [x + 0.02, 0, (za + zb) / 2, f1(bo.quer) + ' cm'], [x, m.th + hm, -z, (C.container ? 'H innen ' : 'H ') + f1(C.hMax) + ' cm']];
    V.blob.w = bo.lang / 100 * 1.12; V.blob.d = C.wid / 100 * 1.12; if (V.mann){ V.mann.root.position.set(-l2 - 0.95, 0, w2 * 0.55); V.mann.root.rotation.y = 0.12; }
    setView(V.view || 'iso', true);
  }
  // Die Pfeile schieben so, wie man es gerade im Bild sieht. Welche Seite der ULD das ist, hängt vom Blick ab
  function schub(r){ const k = V && V.controls ? Math.round(V.controls.getAzimuthalAngle() / (Math.PI / 2)) : 0; return [[5, 0], [0, 5], [-5, 0], [0, -5]][((({re:0, zu:1, li:2, we:3})[r] - k) % 4 + 4) % 4]; }
  function setView(name, instant){
    if (!V) return; V.view = name; V.bewegt = false;
    const C = A.CONTOURS[B().contour], s = Math.max(C.len, C.wid) / 100, h = C.hMax / 100;
    // Richtung zur Kamera, dann so weit weg, dass Kontur und Maße genau in den freien Teil vom Bild passen
    const D = new THREE.Vector3(...{iso:[0.62, 0.42, 0.72], front:[1, 0.1, 0.0004], top:[0, 1, 0.0004], side:[0.0004, 0.1, 1]}[name]).normalize(), cam = V.camera, T = V.controls.target, l2 = C.len / 200, w2 = C.wid / 200, q = new THREE.Vector3(), up = new THREE.Vector3(), re = new THREE.Vector3();
    const X = [-l2 - (cam.aspect > 1.25 && name !== 'front' && V.mann ? 1.35 : 0.1), l2 + 0.42], Y = [0, h + 0.1], Z = [-w2 - 0.36, w2 + 0.42], hoch = V.stage.clientHeight || 400, frei = [-0.96, 0.96, -1 + 28 / hoch * 2, 1 - 62 / hoch * 2]; let d = s * 2; T.set(0, h * 0.4, 0);
    for (let i = 0; i < 14; i++){
      cam.position.copy(T).addScaledVector(D, d); cam.lookAt(T); cam.updateMatrixWorld(); let a = 9, b = -9, e = 9, f = -9; X.forEach(x => Y.forEach(y => Z.forEach(z => { q.set(x, y, z).project(cam); a = Math.min(a, q.x); b = Math.max(b, q.x); e = Math.min(e, q.y); f = Math.max(f, q.y); })));
      const g = d * Math.tan(cam.fov * Math.PI / 360); cam.matrixWorld.extractBasis(re, up, q); T.addScaledVector(re, ((a + b) / 2 - (frei[0] + frei[1]) / 2) * g * cam.aspect * 0.9).addScaledVector(up, ((e + f) / 2 - (frei[2] + frei[3]) / 2) * g * 0.9); d *= 1 + (Math.max((b - a) / (frei[1] - frei[0]), (f - e) / (frei[3] - frei[2])) - 1) * 0.85;
    }
    cam.position.copy(T).addScaledVector(D, d); V.controls.maxDistance = Math.max(22, d * 1.6); V.controls.update(); V.dirty = true;
    root.querySelectorAll('[data-bview]').forEach(x => x.classList.toggle('on', x.dataset.bview === name));
  }
  // Auftrag für cargo3d. Mitte der Grundfläche ist dort der Nullpunkt
  function auftrag(b, C, U){
    const unten = C.poly.filter(p => p[1] < 0.5).map(p => p[0]), mitte = (Math.min(...unten) + Math.max(...unten)) / 2, m = M(), kg = {};
    b.pieces.forEach(p => { if (!p.unplaced) kg[p.cat] = (kg[p.cat] || 0) + p.kg; }); const cat = Object.keys(kg).sort((x, y) => kg[y] - kg[x])[0] || 'gen';
    return {mitte:mitte / 100 - C.wid / 200, spec:{key:'bau', uld:U.kind === 'pallet' ? b.uld : 'PMC', cat, len:C.len / 100, poly:C.poly.map(p => [(p[0] - mitte) / 100, p[1] / 100]), code:b.num || b.uld, kg:Object.values(kg).reduce((s, x) => s + x, 0), bodenY:0, stapelSeite:'-z',
      dg:[...new Set(b.pieces.filter(p => p.cat === 'dgr' && p.dg).map(p => p.dg))], color:ctx.cats[cat] ? ctx.cats[cat].color : '#9AA6B2',
      pieces:b.pieces.filter(p => !p.unplaced).map(p => { const f = R().footprint(p); return {id:p.id, pack:p.pack, cat:p.cat, x:(p.x + f.L / 2) / 100 - C.len / 200, y:(p.y + p.h / 2) / 100 + m.th, z:(p.z + f.W / 2 - mitte) / 100, w:f.L / 100, h:p.h / 100, d:f.W / 100}; })}};
  }
  function drawPieces(res){
    if (!V) return;
    weg(V.pcs); weg(V.deco); V.meshes = {}; V.kanten = null; if (V.C){ V.scene.remove(V.C.root); V.C.dispose(); V.C = null; }
    const b = B(), C = A.CONTOURS[b.contour], U = A.ULD[b.uld], q = auftrag(b, C, U), P = [], F = [], f3 = new THREE.Color(), wahl = [], rot = eigen(new THREE.MeshBasicMaterial({color:0xff2b2b, transparent:true, opacity:0.42, depthWrite:false, toneMapped:false})), leer = !q.spec.pieces.length;
    q.spec.leer = leer; // Leere ULD: nur die Grundplatte
    V.C = A.cargo3d.build(q.spec); V.C.root.position.z = q.mitte; V.scene.add(V.C.root); V.schlecht = 0; V.film = null; V.kb = 1; V.ziel = b.secured && !leer && U.kind === 'pallet' ? 1 : 0; if (drag) V.ks = V.ziel; V.C.setBuild(1); V.C.setSecure(V.ks);
    const kante = (a, c, farbe) => { f3.set(farbe); const e = [[a.x, a.y, a.z], [c.x, a.y, a.z], [c.x, a.y, c.z], [a.x, a.y, c.z], [a.x, c.y, a.z], [c.x, c.y, a.z], [c.x, c.y, c.z], [a.x, c.y, c.z]]; [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7].forEach(i => { P.push(...e[i]); F.push(f3.r, f3.g, f3.b); }); };
    for (const p of b.pieces){
      if (p.unplaced) continue;
      const f = R().footprint(p), ms = res.piece[p.id] || [], bad = ms.some(m => m.lvl === 'bad'), warn = ms.some(m => m.lvl === 'warn'), c = ctx.cats[p.cat] ? ctx.cats[p.cat].color : '#9AA6B2';
      const a = toW(p.x, p.y, p.z), e = toW(p.x + f.L, p.y + p.h, p.z + f.W), mesh = new THREE.Mesh(new THREE.BoxGeometry(e.x - a.x + 0.006, e.y - a.y + 0.006, e.z - a.z + 0.006), rot); mesh.position.copy(a).add(e).multiplyScalar(0.5); mesh.userData.pid = p.id; mesh.visible = bad; mesh.renderOrder = 3; if (bad) V.schlecht++;
      V.pcs.add(mesh); V.meshes[p.id] = mesh; kante(a, e, bad ? '#ff5a5a' : warn ? '#ffb347' : c);
      if (sel === p.id) wahl.push([a, e]);
      if (b.spreader && p.y < 0.5 && p.kg / (f.L * f.W / 1e4) > A.TRAIN.floorLoad.v){ const k = new A.kit.Batch(); k.box(f.L / 100 + 0.12, 0.025, f.W / 100 + 0.12, 0, 0, 0, 0xc49a62, {m:'wood'}); const pl = k.build({name:'verteiler'}); pl.position.copy(toW(p.x + f.L / 2, 0.9, p.z + f.W / 2)); V.deco.add(pl); }
    }
    if (P.length){ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(F, 3)); V.kanten = new THREE.LineSegments(g, eigen(new THREE.LineBasicMaterial({vertexColors:true, toneMapped:false}))); V.pcs.add(V.kanten); }
    wahl.forEach(([a, e]) => { const k = new A.kit.Batch(), r = 0.012, o = 0.008, X = [a.x - o, e.x + o], Y = [a.y - o, e.y + o], Z = [a.z - o, e.z + o], w = (p, q) => k.beam(p, q, r, r, 0xffd43b, {m:'lamp', b:0}); Y.forEach(y => { Z.forEach(z => w([X[0], y, z], [X[1], y, z])); X.forEach(x => w([x, y, Z[0]], [x, y, Z[1]])); }); X.forEach(x => Z.forEach(z => w([x, Y[0], z], [x, Y[1], z]))); V.pcs.add(k.build({name:'wahl', cast:false})); });
    zeigen(V); V.dirty = true;
  }
  // Zeigt, wie die ULD Stück für Stück entsteht
  function aufbauFilm(){ if (!V || !V.C || !V.C.n || !B().pieces.length) return; V.ks = 0; V.ziel = 0; V.C.setSecure(0); V.film = {t:0, d:ruhig() ? 0.01 : Math.min(24, Math.max(3, V.C.n * 0.7))}; zeigen(V); setView('iso'); }
  function bindPointer(v){
    const el = v.renderer.domElement;
    const ndc = e => { const r = el.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
    el.addEventListener('pointerdown', e => {
      v.ray.setFromCamera(ndc(e), v.camera);
      const h = v.ray.intersectObjects(Object.values(v.meshes), false)[0];
      down = {x:e.clientX, y:e.clientY};
      if (h){
        const id = h.object.userData.pid; sel = id; const p = B().pieces.find(q => q.id === id);
        plane.constant = -h.point.y;
        if (v.ray.ray.intersectPlane(plane, hit)){ const m = M(); drag = {id, dx:(hit.x + m.len / 200) * 100 - p.x, dz:(hit.z + m.wid / 200) * 100 - p.z, moved:false}; }
        v.controls.enabled = false; el.setPointerCapture && el.setPointerCapture(e.pointerId);
        refresh();
      }
    });
    let down = null;
    el.addEventListener('pointermove', e => {
      if (!drag) return;
      v.ray.setFromCamera(ndc(e), v.camera);
      if (!v.ray.ray.intersectPlane(plane, hit)) return;
      const b = B(), p = b.pieces.find(q => q.id === drag.id), m = M(), f = R().footprint(p);
      let nx = Math.round(((hit.x + m.len / 200) * 100 - drag.dx) / 5) * 5, nz = Math.round(((hit.z + m.wid / 200) * 100 - drag.dz) / 5) * 5;
      nx = Math.max(-40, Math.min(m.len - f.L + 40, nx)); nz = Math.max(-40, Math.min(m.wid - f.W + 40, nz));
      if (nx !== p.x || nz !== p.z){ p.x = nx; p.z = nz; p.y = 9999; p.unplaced = false; drag.moved = true; arbeit(); R().settle(b.pieces); if (!last){ last = requestAnimationFrame(() => { last = null; refresh(); }); } }
    });
    const end = e => { if (drag){ drag = null; v.controls.enabled = true; ctx.save(); refresh(); } else if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6){ v.ray.setFromCamera(ndc(e), v.camera); if (!v.ray.intersectObjects(Object.values(v.meshes), false)[0]){ sel = null; refresh(); } } down = null; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }

  /* ---------- Oberfläche ---------- */
  function ruleTag(r){ const s = A.STATUS[r] || A.STATUS.ok; return `<span class="st ${s.cls}">${s.label}</span>`; }
  function shell(){
    const b = B();
    root.innerHTML = `
    <div class="card" style="display:flex;flex-direction:column;gap:12px">
      <h3 style="font-size:24px">ULD Aufbau</h3>
      <p class="lead">Wähle eine leere ULD, lade Packstücke darauf und prüfe die Kontur. Nach jeder Änderung rechnet das Programm neu. Rote Teile verletzen eine Regel.</p>
      <div class="field"><span class="flabel">ULD Typ</span><div class="chips" id="b-uld">${A.ULD_ORDER.map(k => `<button class="cchip" data-buld="${k}" style="--c:${A.ULD[k].color};--ci:#111B24"><i></i><b>${k}</b>${esc(A.ULD[k].baseIn)}</button>`).join('')}</div></div>
      <label class="field"><span class="flabel">Kontur für Position</span><select id="b-contour"></select></label>
      <div id="b-cinfo" class="src"></div>
      <div class="grid2">
        <label class="field"><span class="flabel">ULD Nummer</span><input type="text" id="b-num" maxlength="16" placeholder="z. B. PAG 12345 XX" autocomplete="off"></label>
        <div class="field"><span class="flabel">Sicherung</span>
          <label class="check"><input type="checkbox" id="b-sec"><span>Netz und Gurte angelegt</span></label>
          <label class="check"><input type="checkbox" id="b-spr"><span>Lastverteilplatte unter schweren Stücken</span></label></div>
      </div>
    </div>
    <div id="b-oben"><div id="b-scen"></div><div id="b-exinfo"></div></div>
    <div class="bstage" id="b-stage">
      <div class="ov bviews">${[['iso','Schräg'],['front','Kontur'],['top','Oben'],['side','Seite']].map(([k,l]) => `<button class="gbtn" data-bview="${k}">${l}</button>`).join('')}<button class="gbtn" data-bact="film">Aufbau zeigen</button></div>
      <div class="ov bsel" id="b-sel" hidden></div>
      <div class="ov bnogl" id="b-nogl" hidden>3D startet hier nicht. Die Prüfung und die Liste funktionieren trotzdem.</div>
    </div>
    <div class="card" id="b-sum"></div>
    <div id="b-issues"></div>
    <div class="card" style="display:flex;flex-direction:column;gap:12px">
      <div class="sec-title">Packstück hinzufügen</div>
      <div class="grid4">
        <label class="field"><span class="flabel">Länge cm</span><input type="number" id="p-l" min="1" value="120" inputmode="decimal"></label>
        <label class="field"><span class="flabel">Breite cm</span><input type="number" id="p-w" min="1" value="80" inputmode="decimal"></label>
        <label class="field"><span class="flabel">Höhe cm</span><input type="number" id="p-h" min="1" value="100" inputmode="decimal"></label>
        <label class="field"><span class="flabel">Gewicht kg</span><input type="number" id="p-kg" min="0" value="150" inputmode="decimal"></label>
        <label class="field"><span class="flabel">Stückzahl</span><input type="number" id="p-n" min="1" max="60" value="1" inputmode="numeric"></label>
        <label class="field"><span class="flabel">Frachtart</span><select id="p-cat">${ctx.catOrder.filter(k => k !== 'uld').map(k => `<option value="${k}">${ctx.cats[k].code} ${esc(ctx.cats[k].name)}</option>`).join('')}</select></label>
        <label class="field"><span class="flabel">Verpackung</span><select id="p-pack">${A.PACK.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>
        <label class="field"><span class="flabel">AWB Nummer</span><input type="text" id="p-awb" placeholder="z. B. 020-12345675" autocomplete="off"></label>
      </div>
      <div class="grid4" id="p-dgrow" hidden>
        <label class="field"><span class="flabel">Gefahrgut Klasse</span><select id="p-dg"><option value="">wählen</option>${DGK.map(c => `<option>${c}</option>`).join('')}</select></label>
        <label class="field"><span class="flabel">UN Nummer</span><input type="text" id="p-un" placeholder="z. B. UN3481" autocomplete="off"></label>
      </div>
      <div class="pos-actions">
        <label class="check"><input type="checkbox" id="p-stack" checked><span>Stapelbar</span></label>
        <label class="check"><input type="checkbox" id="p-up"><span>Diese Seite oben (nicht kippen)</span></label>
      </div>
      <div class="pos-actions"><button class="btn primary" data-bact="add">Hinzufügen und stapeln</button><span class="lead" id="p-msg" style="font-size:13px"></span></div>
    </div>
    <div class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="sec-title">Packstücke</div>
      <div class="tablewrap" id="b-table"></div>
      <div class="dgbox" id="b-dgsel" hidden><div class="sec-title" id="b-dgt"></div><div class="grid2">
        <label class="field"><span class="flabel">Gefahrgut Klasse</span><select id="s-dg"><option value="">wählen</option>${DGK.map(c => `<option>${c}</option>`).join('')}</select></label>
        <label class="field"><span class="flabel">UN Nummer</span><input type="text" id="s-un" placeholder="z. B. UN3481" autocomplete="off"></label></div></div>
      <div class="pos-actions"><button class="btn" data-bact="auto">Automatisch neu stapeln</button><button class="btn danger" data-bact="clear">Alles leeren</button></div>
    </div>
    <div class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="sec-title">Auf Position übernehmen</div>
      <p class="lead" style="font-size:14px">Nur Positionen mit passender Kontur und passendem ULD Typ stehen zur Auswahl. Das Programm prüft Gewicht, Tür und Kontur.</p>
      <div class="pos-actions"><select id="b-pos" aria-label="Position im Ladeplan" style="max-width:260px"></select><button class="btn primary" data-bact="assign">Übernehmen</button></div>
      <div id="b-assign"></div>
    </div>
    <div class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="sec-title">Beispiel ULDs</div>
      <p class="lead" style="font-size:14px">Fertig gebaute ULDs zum Ansehen. QM liegt in der Kontur, QL ragt bewusst etwas darüber.</p>
      <div class="scen">${EXAMPLES.map((e, i) => `<button class="btn" data-bex="${i}" title="${esc(e.d)}"><b class="mono">${esc(e.t)}</b> <span class="lead" style="font-size:12px">${esc(e.d)}</span></button>`).join('')}</div>
    </div>
    <div class="card" style="display:flex;flex-direction:column;gap:10px">
      <div class="sec-title">Lernmodus</div>
      <p class="lead" style="font-size:14px">Übungen mit echten Maßen und Gewichten. Die Aufgabe steht dann über dem 3D Fenster. Löse sie selbst, dann auf Auswerten tippen.</p>
      <div class="scen">${SCEN.map(s => `<button class="btn" data-scen="${s.id}">${esc(s.title)}</button>`).join('')}</div>
    </div>`;
  }

  function refresh(){
    if (!root) return;
    const b = B(), U = A.ULD[b.uld], C = A.CONTOURS[b.contour];
    root.querySelectorAll('[data-buld]').forEach(x => x.classList.toggle('on', x.dataset.buld === b.uld));
    const sc = root.querySelector('#b-contour');
    sc.innerHTML = contoursFor(b.uld).map(([k, c]) => `<option value="${k}"${k === b.contour ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
    const bo = boden(U, C), innen = C.poly.filter(p => !p[1]).map(p => p[0]);
    root.querySelector('#b-cinfo').innerHTML = `${C.container ? `Boden außen ${f1(bo.quer)} × ${f1(bo.lang)} cm, innen ${f1(Math.max(...innen) - Math.min(...innen))} × ${f1(C.len)} cm, Höhe innen` : `Grundfläche ${f1(C.len)} × ${f1(C.wid)} cm, Höhe`} bis ${f1(C.hMax)} cm ${ruleTag(C.st.h)} · Form ${ruleTag(C.st.shape)} · ${esc(C.note)}`;
    { const nu = root.querySelector('#b-num'); if (document.activeElement !== nu) nu.value = b.num || ''; }
    root.querySelector('#b-sec').checked = !!b.secured; root.querySelector('#b-spr').checked = !!b.spreader;
    root.querySelector('#b-sec').disabled = U.kind !== 'pallet';
    const res = R().checkBuild(b), T = res.totals;
    // Zusammenfassung
    const pct = T.mgw ? Math.min(100, T.gross / T.mgw * 100) : 0;
    root.querySelector('#b-sum').innerHTML = `
      <div class="sum-top"><span class="big-num">${kg(T.gross || 0)}</span><span class="big-unit">kg Gesamt von ${kg(T.mgw || 0)} kg erlaubt (${C.deck === 'main' ? 'Hauptdeck' : 'Unterdeck'}) ${ruleTag(U.mgw[C.deck].st)}</span></div>
      <div class="bar${T.gross > T.mgw ? ' over' : ''}"><span style="width:${pct}%"></span></div>
      <dl class="facts">
        <div><dt>Fracht</dt><dd class="num">${kg(T.cargo || 0)} kg, ${T.count || 0} Stück</dd></div>
        <div><dt>Eigengewicht ${b.uld}</dt><dd class="num">${kg(T.tare || 0)} kg ${ruleTag(U.tare.st)}</dd></div>
        <div><dt>Netz und Gurte</dt><dd class="num">${kg(T.net || 0)} kg ${ruleTag('train')}</dd></div>
        <div><dt>Lastverteilung</dt><dd class="num">${kg(T.spr || 0)} kg</dd></div>
        <div><dt>Volumen Fracht</dt><dd class="num">${f1(T.vol || 0)} m³ von ${f1(T.contourVol || 0)} m³ (${Math.round((T.util || 0) * 100)} %)</dd></div>
        <div><dt>Höchster Punkt</dt><dd class="num">${f1(T.top || 0)} cm von ${f1(C.hMax)} cm</dd></div>
      </dl>`;
    const iss = root.querySelector('#b-issues');
    iss.innerHTML = res.list.length ? `<ul class="warns">${res.list.map(m => `<li class="w w-${m.lvl}"><span class="w-pos">${m.lvl === 'bad' ? 'Stopp' : m.lvl === 'warn' ? 'Achtung' : 'Tipp'}</span><span>${esc(m.txt)} ${ruleTag(m.rule)}</span></li>`).join('')}</ul>`
      : (b.pieces.length ? `<ul class="warns"><li class="w w-ok"><span class="w-pos">OK</span><span>Alles in der Kontur. Gewicht, Auflage und Stapelung passen.</span></li></ul>` : '');
    // Tabelle
    root.querySelector('#b-table').innerHTML = b.pieces.length ? `<table><thead><tr><th>#</th><th>AWB</th><th class="r">L × B × H cm</th><th class="r">kg</th><th>Art</th><th>Verp.</th><th>Stapel</th><th>Status</th><th></th></tr></thead><tbody>${b.pieces.map(p => {
      const ms = res.piece[p.id] || [], bad = ms.some(m => m.lvl === 'bad'), warn = ms.some(m => m.lvl === 'warn'); const c = ctx.cats[p.cat];
      return `<tr data-pid="${p.id}" tabindex="0"${sel === p.id ? ' class="sel" aria-current="true"' : ''}><td class="mono"><b>${p.id}</b></td><td class="mono">${esc(p.awb || '')}</td><td class="r num">${f1(p.l)} × ${f1(p.w)} × ${f1(p.h)}</td><td class="r num">${kg(p.kg)}</td><td><span class="tchip" style="--c:${c.color};--ci:${c.ink}">${c.code}${p.dg ? ' ' + esc(p.dg) : ''}</span></td><td>${esc(p.pack)}</td><td>${p.stack ? 'ja' : 'nein'}${p.up ? ', oben' : ''}</td><td><span class="dotst ${bad ? 'bad' : warn ? 'warn' : 'ok'}">${bad ? 'Fehler' : warn ? 'Achtung' : 'OK'}</span></td><td><button class="btn sm" data-del="${p.id}" aria-label="Packstück ${p.id} löschen">✕</button></td></tr>`; }).join('')}</tbody></table>` : '<p class="lead" style="padding:12px">Noch keine Packstücke. Trag oben Maße und Gewicht ein und tipp auf Hinzufügen. Oder starte unten eine Übung im Lernmodus.</p>';
    // Auswahl Werkzeug
    const bs = root.querySelector('#b-sel'); const sp = b.pieces.find(p => p.id === sel);
    if (sp){ bs.hidden = false; bs.innerHTML = `<span class="bsel-id">#${sp.id}</span><button class="gbtn" data-mv="li" aria-label="im Bild nach links">◀</button><button class="gbtn" data-mv="re" aria-label="im Bild nach rechts">▶</button><button class="gbtn" data-mv="we" aria-label="im Bild nach hinten">▲</button><button class="gbtn" data-mv="zu" aria-label="im Bild nach vorne">▼</button><button class="gbtn" data-mv="rot">Drehen</button><button class="gbtn" data-mv="tilt"${sp.up ? ' disabled' : ''}>Kippen</button><button class="gbtn" data-mv="del">Löschen</button>`; }
    else bs.hidden = true;
    { const d = root.querySelector('#b-dgsel'), an = !!sp && sp.cat === 'dgr'; d.hidden = !an; if (an){ root.querySelector('#b-dgt').textContent = 'Packstück ' + sp.id; const k = root.querySelector('#s-dg'), u = root.querySelector('#s-un'); if (document.activeElement !== k) k.value = sp.dg || ''; if (document.activeElement !== u) u.value = sp.un || ''; } }
    // Positionen
    const ps = ctx.positions().filter(p => A.contourFor(p, b.uld) === b.contour && p.uld.includes(b.uld));
    const selPos = root.querySelector('#b-pos'); const prev = selPos.value;
    selPos.innerHTML = ps.length ? ps.map(p => `<option value="${p.id}"${p.id === prev ? ' selected' : ''}>${esc(p.label || p.id)} · ${p.deck === 'main' ? 'Hauptdeck' : 'Unterdeck'}${ctx.occupied(p.id) ? ' (belegt)' : ''}</option>`).join('') : '<option value="">Keine passende Position im gewählten Plan</option>';
    if (V){ if (V.key !== b.uld + b.contour){ V.key = b.uld + b.contour; buildBase(); } drawPieces(res); }
    root.querySelector('#p-dgrow').hidden = root.querySelector('#p-cat').value !== 'dgr'; zeigeUebung();
    return res;
  }

  function addPieces(spec){
    const b = B(); const msg = root && root.querySelector('#p-msg');
    const n = Math.max(1, Math.min(60, Math.round(spec.n || 1)));
    if (!(spec.l > 0 && spec.w > 0 && spec.h > 0) || !(spec.kg >= 0)){ if (msg) msg.textContent = 'Bitte Länge, Breite, Höhe und Gewicht eintragen.'; return; }
    if (b.pieces.length + n > 120){ if (msg) msg.textContent = 'Höchstens 120 Packstücke pro ULD.'; return; }
    for (let i = 0; i < n; i++) b.pieces.push({id:b.nextId++, l:+spec.l, w:+spec.w, h:+spec.h, kg:+spec.kg, cat:spec.cat || 'gen', pack:spec.pack || 'Karton', awb:spec.awb || '', stack:spec.stack !== false, up:!!spec.up, dg:spec.dg || '', un:spec.un || '', x:0, y:9999, z:0, rot:0});
    R().autoPlace(b); arbeit();
    const un = b.pieces.filter(p => p.unplaced).length;
    changed(); if (msg) msg.textContent = un ? `${un} Stück ${un === 1 ? 'passt' : 'passen'} nicht mehr in die Kontur.` : `${n} Stück hinzugefügt.`;
  }

  // Gibt es für diese Kontur gerade keine Position, steht hier, welches Flugzeug passt
  const keinPlatz = b => !ctx.positions().some(p => A.contourFor(p, b.uld) === b.contour && p.uld.includes(b.uld));
  const woPasst = b => { const o = ctx.wo(b.contour, b.uld); return o ? `Stell dafür in der Leiste unter dem Modell ${o} ein.` : 'Für diese Kontur gibt es hier in keinem Flugzeug eine Position.'; };
  function evalScenario(){
    const b = B(), s = SCEN.find(x => x.id === b.scenario), box = root.querySelector('#b-scenres'); if (!s || !box) return;
    const res = R().checkBuild(b), bad = res.list.filter(m => m.lvl === 'bad');
    const notes = [];
    if (s.id === 's3') b.pieces.filter(p => p.cat === 'dgr').forEach(p => { if (p.dg !== '9' || !/3481/.test(p.un || '')) notes.push(`#${p.id} braucht Klasse 9 und UN3481. Ohne diese Angaben gibt es keine NOTOC.`); });
    if (s.needAssign && !b.assignedTo) notes.push('Noch nicht auf eine linke Hauptdeck Position übernommen.' + (keinPlatz(b) ? ' ' + woPasst(b) : ''));
    if (A.ULD[b.uld].kind === 'pallet' && !b.secured) notes.push('Netz und Gurte fehlen. Ohne Sicherung fliegt keine Palette.');
    if (b.uld !== s.uld || b.contour !== s.contour) notes.unshift(`Die Übung verlangt ${s.uld} mit der Kontur ${A.CONTOURS[s.contour].name}. Stell beides wieder ein.`);
    const ok = !bad.length && !notes.length && b.pieces.length, hin = ok ? res.list.filter(m => m.lvl === 'warn') : []; if (ok){ b.offen = false; ctx.save(); }
    box.innerHTML = `<div class="explain" style="--c:${ok ? '#2BB673' : '#D93232'}"><i></i><span><b>${ok ? 'Geschafft.' : 'Noch nicht fertig.'}</b> ${ok ? (hin.length ? 'Es gibt keinen Stopp mehr. Diese Hinweise bleiben, sieh sie dir noch an.' : 'Alle Regeln sind eingehalten.') + ' Das ist ein Training und keine Ladefreigabe.' : 'Das fehlt noch.'}</span></div>
      ${hin.length ? `<ul class="plain">${hin.map(m => `<li>${esc(m.txt)} ${ruleTag(m.rule)}</li>`).join('')}</ul>` : ''}
      ${ok ? '' : `<ul class="plain">${bad.map(m => `<li>${esc(m.txt)} ${ruleTag(m.rule)}</li>`).join('')}${notes.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`}`;
  }
  function startScenario(id){
    const s = SCEN.find(x => x.id === id); if (!s) return;
    const b = newBuild(s.uld, s.contour); b.scenario = id; b.uebung = (B().uebung || 0) + 1;
    s.pieces.forEach(([l, w, h, k, n, cat, pack, stack, up]) => { for (let i = 0; i < n; i++) b.pieces.push({id:b.nextId++, l, w, h, kg:k, cat, pack, awb:'', stack, up, dg:'', un:'', x:0, y:9999, z:0, rot:0}); });
    R().autoPlace(b); neuerBau(b); zumFenster();
  }
  // Ziel der laufenden Übung. Wird nur neu gezeichnet, wenn eine andere Übung läuft
  let gezeigt = '';
  function zeigeUebung(){
    const s = SCEN.find(x => x.id === B().scenario), fehlt = !!s && s.needAssign && B().uld === s.uld && B().contour === s.contour && keinPlatz(B()), k = s ? s.id + B().uebung + fehlt : ''; if (k === gezeigt) return; gezeigt = k;
    root.querySelectorAll('[data-scen]').forEach(x => x.classList.toggle('primary', !!s && x.dataset.scen === s.id));
    root.querySelector('#b-scen').innerHTML = s ? `<div class="explain" style="--c:#F2C200"><i></i><span><b>${esc(s.title)}.</b> ${esc(s.goal)}${fehlt ? ' ' + esc(woPasst(B())) : ''}</span></div><div class="pos-actions" style="margin:10px 0"><button class="btn primary" data-bact="eval">Auswerten</button></div><div id="b-scenres" role="status"></div>` : '';
  }

  function bind(){
    root.addEventListener('keydown', e => { if (e.key !== 'Escape' || sel == null || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; e.stopPropagation(); sel = null; refresh(); });
    root.addEventListener('click', e => {
      const t = e.target, b = B();
      const u = t.closest('[data-buld]'); if (u){ if (b.uld !== u.dataset.buld){ b.uld = u.dataset.buld; b.contour = contoursFor(b.uld)[0][0]; R().autoPlace(b); sel = null; changed(); } return; }
      const v = t.closest('[data-bview]'); if (v){ setView(v.dataset.bview); return; }
      const d = t.closest('[data-del]'); if (d){ arbeit(); b.pieces = b.pieces.filter(p => p.id !== +d.dataset.del); if (sel === +d.dataset.del) sel = null; changed(true); return; }
      const sc = t.closest('[data-scen]'); if (sc){ if (darfErsetzen(sc)) startScenario(sc.dataset.scen); return; }
      const bxe = t.closest('[data-bex]'); if (bxe){ if (darfErsetzen(bxe)) loadExampleBuild(+bxe.dataset.bex); return; }
      const tr = t.closest('tr[data-pid]'); if (tr){ sel = +tr.dataset.pid; refresh(); return; }
      const mv = t.closest('[data-mv]');
      if (mv){
        const p = b.pieces.find(q => q.id === sel); if (!p) return; const a = mv.dataset.mv; arbeit();
        if (a === 'del'){ b.pieces = b.pieces.filter(q => q !== p); sel = null; changed(true); return; }
        if (a === 'rot') p.rot = p.rot ? 0 : 1;
        else if (a === 'tilt'){ if (p.up) return; const h = p.h; p.h = p.l; p.l = h; }
        else { const s = schub(a); p.x += s[0]; p.z += s[1]; }
        p.y = 9999; p.unplaced = false; changed(true); return;
      }
      const ac = t.closest('[data-bact]'); if (!ac) return; const a = ac.dataset.bact;
      if (a === 'add'){
        const g = id => root.querySelector(id);
        addPieces({l:parseFloat(g('#p-l').value), w:parseFloat(g('#p-w').value), h:parseFloat(g('#p-h').value), kg:parseFloat(g('#p-kg').value), n:parseInt(g('#p-n').value, 10), cat:g('#p-cat').value, pack:g('#p-pack').value, awb:g('#p-awb').value.trim(), stack:g('#p-stack').checked, up:g('#p-up').checked, dg:g('#p-cat').value === 'dgr' ? g('#p-dg').value : '', un:g('#p-cat').value === 'dgr' ? g('#p-un').value.trim() : ''});
      }
      if (a === 'film'){ aufbauFilm(); return; }
      if (a === 'auto'){ b.pieces.forEach(p => { p.y = 9999; }); R().autoPlace(b); changed(); }
      if (a === 'clear'){
        if (ac.classList.contains('armed')){ b.pieces = []; b.secured = false; sel = null; ac.classList.remove('armed'); ac.textContent = 'Alles leeren'; changed(); }
        else { ac.classList.add('armed'); ac.textContent = 'Wirklich leeren?'; setTimeout(() => { ac.classList.remove('armed'); ac.textContent = 'Alles leeren'; }, 3000); }
      }
      if (a === 'assign'){
        const pid = root.querySelector('#b-pos').value, out = root.querySelector('#b-assign');
        if (!pid){ out.innerHTML = `<p class="lead">Im aktuellen Ladeplan gibt es keine Position für diese Kontur. ${esc(woPasst(b))}</p>`; return; }
        if (!b.pieces.some(p => !p.unplaced)){ out.innerHTML = `<ul class="warns"><li class="w w-warn"><span class="w-pos">Leer</span><span>${b.pieces.length ? 'Kein Packstück hat in der Kontur Platz.' : `Auf der ${esc(b.uld)} liegt noch nichts.`} Leg zuerst ein Packstück ${A300F.CONTOURS[b.contour].container ? 'hinein' : 'darauf'}. Eine leere ULD trägst du im Reiter Position mit der Frachtart ULD leer ein.</span></li></ul>`; return; }
        const res = R().checkBuild(b), bad = res.list.filter(m => m.lvl === 'bad');
        b.offen = false; const r = ctx.assign(pid, b, res);
        b.assignedTo = pid; ctx.save();
        out.innerHTML = `<ul class="warns">${bad.length ? `<li class="w w-bad"><span class="w-pos">Stopp</span><span>Übernommen, aber der Aufbau hat noch ${bad.length} Fehler. Im echten Betrieb darf diese ULD so nicht fliegen.</span></li>` : ''}${r.map(m => `<li class="w w-${m.lvl}"><span class="w-pos">${m.lvl === 'bad' ? 'Stopp' : 'Tipp'}</span><span>${esc(m.txt)} ${ruleTag(m.rule)}</span></li>`).join('')}<li class="w w-ok"><span class="w-pos">${esc(pid)}</span><span>Im Ladeplan eingetragen mit ${kg(res.totals.gross)} kg brutto.</span></li></ul>`;
      }
      if (a === 'eval') evalScenario();
    });
    root.addEventListener('change', e => {
      const b = B(), t = e.target;
      if (t.id === 'b-contour'){ b.contour = t.value; R().autoPlace(b); sel = null; changed(); }
      if (t.id === 'b-sec'){ b.secured = t.checked; changed(); }
      if (t.id === 'b-spr'){ b.spreader = t.checked; changed(); }
      if (t.id === 'p-cat') root.querySelector('#p-dgrow').hidden = t.value !== 'dgr';
      if (t.id === 's-dg' || t.id === 's-un'){ const p = b.pieces.find(q => q.id === sel); if (p){ arbeit(); if (t.id === 's-dg') p.dg = t.value; else p.un = t.value.trim().toUpperCase().slice(0, 12); changed(); } }
    });
    root.addEventListener('input', e => { if (e.target.id === 'b-num'){ B().num = e.target.value.trim().slice(0, 16); ctx.save(); } });
  }

  A.Builder = {
    mount(el, c){ root = el; ctx = c; B(); shell(); bind(); refresh(); },
    refresh(){ if (root) refresh(); },
    // Die 3D Ansicht entsteht erst, wenn der Reiter offen ist. Das spart Speicher auf dem Handy
    resize(){ if (V){ size(V); return; } if (V === false || !root.querySelector('#b-stage').clientWidth) return; V = initView() || false; root.querySelector('#b-nogl').hidden = !!V; refresh(); if (V) setView('iso', true); },
    get view(){ return V; }, offen,
    openFor(pos, entry){
      let b;
      if (entry && entry.build) b = JSON.parse(JSON.stringify(entry.build));
      else { const uld = entry && entry.uld && entry.uld !== 'BULK' && pos.uld.includes(entry.uld) ? entry.uld : pos.uld[0]; b = newBuild(uld, A.contourFor(pos, uld)); }
      b.assignedTo = null; neuerBau(b);
    },
    scenarios:SCEN, examples:EXAMPLES, exampleBuild
  };
})(window.A300F);
