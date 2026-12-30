/* A300F.site: Vorfeld, Markierung, Halle mit Rollenbahn, Konturlehre, Waage, Umgebung.
   Boden ist y = 0. Die App setzt root auf die Bodenhöhe. Reines THREE r128. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {}; if (typeof THREE === 'undefined' || !A.kit) { A.site = null; return; }
  const kit = A.kit, Y = 0xffcc00, R = 0xc8102e, W = 0xf2f4f5, DK = 0x2b3238, ST = 0x9aa3aa;
  // Feste Punkte. line: Rollenbahn im Lager, alle Plätze liegen auf z = 50
  const P = A.sitePlan = {z:50, hoch:0.55, stationen:[-50, -44, -38], lehre:-32.2, waage:-27.6, ende:-24.05, dolly:-22.6, halle:{x0:-62, x1:-28, z0:39, z1:61}, strasse:[-26.4, -17.4],
    // Arbeitsbühne links und rechts der Rollenbahn. innen und aussen: Abstand der Kanten von der Mitte der Bahn, y: Höhe
    // wagen: Mitte der Rollwagen ab Mitte der Station und Höhe der Ladefläche. Vorne stehen zwei, hinten rechts einer für Container. steg: von dort bis dort liegen Trittbleche zwischen den Rollen
    buehne:{x0:-53.2, x1:-35.0, innen:1.70, aussen:2.84, y:0.60, wagen:{x:2.3, z:2.43, y:0.22}, steg:[0.85, 3.0]}};

  /* ---------- Beton ---------- */
  function slabTex() {
    const n = 1024, rnd = kit.rng('beton'), a = kit.noise(256, 4, 5, 'b1');
    return kit.canvasTex(n, n, x => {
      x.fillStyle = '#9b9d9c'; x.fillRect(0, 0, n, n); const q = n / 4;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = Math.round(146 + rnd() * 18); x.fillStyle = `rgb(${v + 2},${v + 2},${v})`; x.fillRect(i * q, j * q, q, q); }
      const im = x.getImageData(0, 0, n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, f = 0.86 + a[(j >> 2) * 256 + (i >> 2)] * 0.26 + (rnd() - 0.5) * 0.07; im.data[k] *= f; im.data[k + 1] *= f; im.data[k + 2] *= f; } x.putImageData(im, 0, 0);
      for (let i = 0; i < 26; i++) { const px = rnd() * n, py = rnd() * n, r = 6 + rnd() * 34, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(48,46,42,${0.10 + rnd() * 0.2})`); g.addColorStop(1, 'rgba(48,46,42,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
      x.strokeStyle = 'rgba(70,68,64,.35)'; for (let i = 0; i < 9; i++) { x.lineWidth = 1; x.beginPath(); let px = rnd() * n, py = rnd() * n; x.moveTo(px, py); for (let k = 0; k < 7; k++) { px += (rnd() - 0.5) * 60; py += (rnd() - 0.2) * 40; x.lineTo(px, py); } x.stroke(); }
      for (let k = 0; k < 4; k++) { [k * q, (k * q + n) % n].forEach(e => { x.fillStyle = 'rgba(74,71,66,.62)'; x.fillRect(e - 1.5, 0, 3, n); x.fillRect(0, e - 1.5, n, 3); x.fillStyle = 'rgba(214,214,208,.22)'; x.fillRect(e + 1.5, 0, 2, n); x.fillRect(0, e + 1.5, n, 2); }); if (!k) { x.fillStyle = 'rgba(74,71,66,.62)'; x.fillRect(n - 1.5, 0, 1.5, n); x.fillRect(0, n - 1.5, n, 1.5); } }
    }, {aniso:8});
  }
  function groundMat(tex, macro, o) {
    const m = new THREE.MeshStandardMaterial(Object.assign({map:tex, roughness:0.93, metalness:0}, o || {})), u = m.userData.u = {uWet:{value:0}, tMac:{value:macro}};
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.0)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW; uniform sampler2D tMac; uniform float uWet;\nfloat wP;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n float grob = texture2D(tMac, vW * 0.0061).g, fein = texture2D(tMac, vW * 0.023 + 0.4).g; diffuseColor.rgb *= 0.80 + 0.26 * grob + 0.16 * fein;\n wP = uWet * smoothstep(0.50, 0.60, texture2D(tMac, vW * 0.017 + 0.13).g * 0.7 + fein * 0.3); diffuseColor.rgb *= 1.0 - 0.38 * uWet - 0.18 * wP;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, mix(0.46, 0.09, wP), uWet);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), wP));'); };
    m.customProgramCacheKey = () => 'boden'; return m;
  }
  function macroTex() { const n = 256, a = kit.noise(n, 5, 5, 'mac'); return kit.canvasTex(n, n, x => { const im = x.createImageData(n, n); for (let i = 0; i < n * n; i++) { im.data[i * 4 + 1] = 255 * kit.clamp((a[i] - 0.25) * 2, 0, 1); im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); }, {data:true}); }
  function flat(x0, z0, x1, z1, y, rep) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / rep, p.getZ(i) / rep); return g; }

  /* ---------- Wiese und Waldrand ---------- */
  function wieseTex() { const n = 256, a = kit.noise(n, 6, 4, 'gras1'), b = kit.noise(n, 24, 3, 'gras2'), r = kit.rng('halme'); return kit.canvasTex(n, n, x => { const im = x.createImageData(n, n); for (let i = 0; i < n * n; i++) { const g = kit.clamp((a[i] - 0.5) * 2.4 + 0.5, 0, 1), f = 0.80 + b[i] * 0.34 + (r() - 0.5) * 0.12; im.data[i * 4] = (112 + 40 * g) * f; im.data[i * 4 + 1] = (134 + 22 * g) * f; im.data[i * 4 + 2] = (80 + 22 * g) * f; im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); }, {aniso:8}); }
  // Der Wald am Horizont ist gemalt. Laubflecken werden zu Bäumen gestempelt, unten dunkel, oben und links hell
  function waldTex() {
    const n = 2048, h = 256, r = kit.rng('waldrand'), leer = (w, q) => { const c = document.createElement('canvas'); c.width = w; c.height = q; return c; };
    const ton = [[31, 42, 28], [43, 59, 35], [58, 77, 43], [77, 97, 53], [101, 119, 67]], fleck = ton.map(c => { const s = leer(40, 40), x = s.getContext('2d'); for (let i = 0; i < 48; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 15, q = 0.8 + r() * 0.4; x.fillStyle = `rgb(${c[0] * q | 0},${c[1] * q | 0},${c[2] * q | 0})`; x.beginPath(); x.arc(20 + Math.cos(a) * d, 20 + Math.sin(a) * d, 1.2 + r() * 2.6, 0, 6.283); x.fill(); } return s; });
    const cv = leer(n, h), x = cv.getContext('2d'), stempel = (t, px, py, g) => { const s = fleck[Math.max(0, Math.min(4, Math.round(t)))]; [0, px < 60 ? n : px > n - 60 ? -n : null].forEach(d => { if (d != null) x.drawImage(s, px + d - g / 2, py - g / 2, g, g); }); };
    const baum = (cx, H, B, spitz, dunkel) => { x.fillStyle = 'rgb(38,33,27)'; x.fillRect(cx - B * 0.03, h - H * 0.42, B * 0.06, H * 0.42); const N = Math.round(H * B / 210); for (let i = 0; i < N; i++) { const v = Math.min(1, (i + r()) / N), y = spitz ? 0.1 + 0.9 * v : 0.2 + 0.8 * v, w = B / 2 * (spitz ? Math.pow(1 - v, 0.85) * (0.8 + 0.2 * Math.abs(Math.sin(v * 21))) + 0.03 : Math.sqrt(Math.max(0, 1 - Math.pow(2 * v - 0.86, 2))) + 0.05), u = r() * 2 - 1; stempel((spitz ? 0.2 : 0.6) + v * 2.3 - u * 0.75 + (r() - 0.5) * 1.3 - dunkel, cx + u * w, h - H * y, (spitz ? 14 : 20) + r() * 14); } };
    // Hintere Reihe, ein Hauch Dunst darüber, dann die vordere Reihe und Büsche am Boden
    for (let k = 0; k < 44; k++) baum(k * n / 44 + r() * 26, 150 + r() * 88, 62 + r() * 46, r() < 0.42, 0.7);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(150,170,186,.20)'; x.fillRect(0, 0, n, h); x.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 40; k++) baum(k * n / 40 + r() * 34, 104 + r() * 84, 66 + r() * 56, r() < 0.28, 0);
    for (let k = 0; k < 420; k++) { const y = r(); stempel(0.2 + y * 1.7 + r() * 0.8, r() * n, h - 4 - y * 34, 16 + r() * 16); }
    // Leere Bildpunkte bekommen Waldgrün, sonst werden die Ränder in der Ferne schwarz
    const im = x.getImageData(0, 0, n, h).data, d = new Uint8Array(im.length); for (let j = 0; j < h; j++) for (let i = 0; i < n; i++) { const q = (j * n + i) * 4, z = ((h - 1 - j) * n + i) * 4, a = im[q + 3]; d[z] = a ? im[q] : 62; d[z + 1] = a ? im[q + 1] : 80; d[z + 2] = a ? im[q + 2] : 52; d[z + 3] = a; }
    const t = new THREE.DataTexture(d, n, h, THREE.RGBAFormat); t.encoding = THREE.sRGBEncoding; t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  function waldrand() {
    const p = [], u = [], nn = [], ix = [], wand = (x0, z0, x1, z1, H, s) => { const k = p.length / 3, l = Math.hypot(x1 - x0, z1 - z0) / (H * 8); p.push(x0, -0.5, z0, x1, -0.5, z1, x1, H, z1, x0, H, z0); u.push(s, 0, s + l, 0, s + l, 0.99, s, 0.99); for (let i = 0; i < 4; i++) nn.push(0, 1, 0); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    // Geschlossene Ringe von außen nach innen. So liegt nie ein ferner Baum vor einem nahen
    const ring = (xa, za, xb, zb, H, s) => [[xa, za, xb, za], [xb, za, xb, zb], [xb, zb, xa, zb], [xa, zb, xa, za]].forEach(q => { wand(...q, H, s); s += (Math.abs(q[2] - q[0]) + Math.abs(q[3] - q[1])) / (H * 8); });
    wand(306, -290, 306, 304, 25, 0.13); ring(-196, -262, 272, 276, 22, 0.55); ring(-174, -232, 244, 246, 17, 0.8);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({map:waldTex(), roughness:1, metalness:0, transparent:true, alphaTest:0.12, depthWrite:false, side:THREE.DoubleSide})); m.renderOrder = -50; m.frustumCulled = false; return m;
  }

  /* ---------- Markierung: flache Streifen in einer Geometrie ---------- */
  function Paint() { this.p = []; this.c = []; this.i = []; this.col = new THREE.Color(); }
  Paint.prototype = {
    quad(a, b, c, d, hex, y) { const s = this.p.length / 3; this.col.set(hex); [a, b, c, d].forEach(q => { this.p.push(q[0], y || 0.012, q[1]); this.c.push(this.col.r, this.col.g, this.col.b); }); this.i.push(s, s + 1, s + 2, s, s + 2, s + 3); return this; },
    rect(x0, z0, x1, z1, hex, y) { return this.quad([x0, z1], [x1, z1], [x1, z0], [x0, z0], hex, y); },
    line(x0, z0, x1, z1, w, hex, y) { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; return this.quad([x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x0 - nx, z0 - nz], hex, y); },
    dash(x0, z0, x1, z1, w, on, off, hex) { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(l / (on + off)); for (let k = 0; k <= n; k++) { const a = k * (on + off) / l, b = Math.min(1, a + on / l); if (a >= 1) break; this.line(x0 + (x1 - x0) * a, z0 + (z1 - z0) * a, x0 + (x1 - x0) * b, z0 + (z1 - z0) * b, w, hex); } return this; },
    frame(x0, z0, x1, z1, w, hex) { return this.rect(x0, z0, x1, z0 + w, hex).rect(x0, z1 - w, x1, z1, hex).rect(x0, z0 + w, x0 + w, z1 - w, hex).rect(x1 - w, z0 + w, x1, z1 - w, hex); },
    hatch(x0, z0, x1, z1, st, w, hex) { const H = z1 - z0; for (let x = x0 - H; x < x1; x += st) { const a = Math.max(x0, x), b = Math.min(x1, x + H); if (b - a < 0.2) continue; this.line(a, z0 + (a - x), b, z0 + (b - x), w, hex); } return this; },
    arc(cx, cz, r, a0, a1, w, hex) { const n = 24; for (let k = 0; k < n; k++) { const p = a0 + (a1 - a0) * k / n, q = a0 + (a1 - a0) * (k + 1) / n; this.quad([cx + Math.cos(p) * (r + w / 2), cz + Math.sin(p) * (r + w / 2)], [cx + Math.cos(q) * (r + w / 2), cz + Math.sin(q) * (r + w / 2)], [cx + Math.cos(q) * (r - w / 2), cz + Math.sin(q) * (r - w / 2)], [cx + Math.cos(p) * (r - w / 2), cz + Math.sin(p) * (r - w / 2)], hex); } return this; },
    mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); const n = []; for (let k = 0; k < this.p.length / 3; k++) n.push(0, 1, 0); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      const ix = []; for (let k = 0; k < this.i.length; k += 3) { const [a, b, c] = [this.i[k], this.i[k + 1], this.i[k + 2]], P = this.p, cr = (P[b * 3 + 2] - P[a * 3 + 2]) * (P[c * 3] - P[a * 3]) - (P[b * 3] - P[a * 3]) * (P[c * 3 + 2] - P[a * 3 + 2]); cr > 0 ? ix.push(a, b, c) : ix.push(a, c, b); } g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 0; return m; }
  };
  const paintMat = () => new THREE.MeshStandardMaterial({vertexColors:true, roughness:0.72, metalness:0, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2, transparent:true, opacity:0.9, depthWrite:false});
  function groundText(txt, w, hex, o) { const cv = 512, t = kit.canvasTex(cv, 160, x => { x.clearRect(0, 0, cv, 160); x.font = '700 150px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = hex; x.fillText(txt, cv / 2, 88, cv - 16); }, {repeat:false, aniso:8});
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 160 / cv), new THREE.MeshStandardMaterial({map:t, transparent:true, depthWrite:false, roughness:0.75, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-3})); m.rotation.set(-Math.PI / 2, 0, (o && o.dreh) || 0); m.position.y = 0.016; m.receiveShadow = true; return m; }

  /* ---------- Halle ---------- */
  function hall(b, lamp) {
    const H = P.halle, x0 = H.x0, x1 = H.x1, z0 = H.z0, z1 = H.z1, h = 8.6, wand = 0xdde2e5, L = x1 - x0;
    // Rückwand zum Vorfeld (z0) und Seitenwand (x0), Trapezblech
    b.box(L, 0.9, 0.34, (x0 + x1) / 2, 0.45, z0, 0x8d9499, {m:'concrete'}); b.box(0.34, 0.9, z1 - z0, x0, 0.45, (z0 + z1) / 2, 0x8d9499, {m:'concrete'});
    b.box(L, h - 0.9, 0.16, (x0 + x1) / 2, 0.9 + (h - 0.9) / 2, z0, wand, {m:'clean', b:0}); b.box(0.16, h - 0.9, z1 - z0, x0, 0.9 + (h - 0.9) / 2, (z0 + z1) / 2, wand, {m:'clean', b:0});
    for (let x = x0 + 0.5; x < x1; x += 0.5) { b.box(0.16, h - 0.95, 0.05, x, 0.92 + (h - 0.95) / 2, z0 + 0.1, wand, {m:'clean', b:0.015}); b.box(0.16, h - 0.95, 0.05, x, 0.92 + (h - 0.95) / 2, z0 - 0.1, 0xc9d0d4, {m:'clean', b:0.015}); }
    for (let z = z0 + 0.5; z < z1; z += 0.5) b.box(0.05, h - 0.95, 0.16, x0 + 0.1, 0.92 + (h - 0.95) / 2, z, wand, {m:'clean', b:0.015});
    b.box(L + 0.5, 0.42, 0.46, (x0 + x1) / 2, h, z0, Y, {m:'clean'}); b.box(0.46, 0.42, z1 - z0 + 0.3, x0, h, (z0 + z1) / 2, Y, {m:'clean'}); b.box(L + 0.52, 0.12, 0.48, (x0 + x1) / 2, h - 0.3, z0, R, {m:'clean'});
    // Offene Seiten: Sockel, Stützen, Kopfträger
    b.box(L, 0.18, 0.3, (x0 + x1) / 2, 0.09, z1, 0x8d9499, {m:'concrete'});
    const stz = (x, z) => { b.box(0.34, h, 0.06, x, h / 2, z - 0.15, 0x6b757d, {m:'paint'}); b.box(0.34, h, 0.06, x, h / 2, z + 0.15, 0x6b757d, {m:'paint'}); b.box(0.05, h, 0.28, x, h / 2, z, 0x6b757d, {m:'paint'}); b.box(0.5, 0.05, 0.5, x, 0.03, z, DK, {m:'steel'}); b.box(0.42, 1.1, 0.42, x, 0.58, z, Y, {m:'matte'}); [0.25, 0.55, 0.85].forEach(y => b.box(0.43, 0.14, 0.43, x, y, z, 0x1c2024, {m:'matte', b:0.005})); };
    for (let k = 0; k <= 4; k++) stz(x0 + 0.3 + k * (L - 0.6) / 4, z1 - 0.1); [z0 + 0.4, z0 + 5.6, z1 - 5.4].forEach(z => stz(x1 - 0.2, z));
    b.box(L, 0.36, 0.2, (x0 + x1) / 2, h, z1 - 0.1, 0x6b757d); b.box(0.2, 0.36, z1 - z0, x1 - 0.2, h, (z0 + z1) / 2, 0x6b757d);
    // Dachbinder als Fachwerk. Dach bleibt offen, damit man hineinsieht
    for (let k = 0; k <= 4; k++) { const x = x0 + 0.3 + k * (L - 0.6) / 4, n = 8, dz = (z1 - z0) / n; b.box(0.14, 0.14, z1 - z0, x, h + 0.02, (z0 + z1) / 2, 0x77818a); b.box(0.14, 0.14, z1 - z0, x, h + 0.92, (z0 + z1) / 2, 0x77818a); for (let j = 0; j < n; j++) b.beam([x, h + 0.02, z0 + j * dz], [x, h + 0.92, z0 + (j + 0.5) * dz], 0.07, 0.07, 0x77818a).beam([x, h + 0.92, z0 + (j + 0.5) * dz], [x, h + 0.02, z0 + (j + 1) * dz], 0.07, 0.07, 0x77818a); }
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) { const x = x0 + 4.5 + k * 8.2, z = z0 + 4 + j * 7; b.box(0.02, 0.8, 0.02, x, h - 0.35, z, DK, {b:0}); b.box(1.5, 0.12, 0.34, x, h - 0.8, z, 0xe8ecef, {m:'clean'}); lamp.box(1.4, 0.03, 0.26, x, h - 0.875, z, 0xfff4dc, {m:'lamp', b:0}); lamp.schein.push({p:[x, h - 0.9, z], d:[0, -1, 0], c:0xfff4dc, g:1.5, s:0.7}); }
    // Fassade zum Vorfeld: drei Rolltore und Fenster
    [x0 + 5, x0 + 14, x0 + 23].forEach(x => { b.box(4.6, 4.7, 0.1, x, 2.35, z0 - 0.16, 0x9fa9b0, {m:'clean', b:0}); for (let j = 0; j < 11; j++) b.box(4.4, 0.05, 0.04, x, 0.3 + j * 0.42, z0 - 0.22, 0x7f8a92, {m:'clean', b:0}); b.box(0.22, 4.9, 0.3, x - 2.35, 2.45, z0 - 0.2, Y, {m:'matte'}); b.box(0.22, 4.9, 0.3, x + 2.35, 2.45, z0 - 0.2, Y, {m:'matte'}); b.box(4.9, 0.3, 0.3, x, 4.95, z0 - 0.2, 0x59636b); });
    for (let k = 0; k < 9; k++) { b.box(2.4, 1.1, 0.05, x0 + 2.6 + k * 3.6, 6.7, z0 - 0.12, 0x1d2a35, {m:'gloss', b:0.01}); b.box(2.52, 0.06, 0.1, x0 + 2.6 + k * 3.6, 6.12, z0 - 0.14, W, {m:'clean'}); }
  }
  function racks(b) {
    const rnd = kit.rng('regal'), kar = [0xb98d5d, 0xc79a68, 0xa97c4e, 0xd1a878, 0x9c7347], z = P.halle.z0 + 1.25, n = 9, bay = 2.8, x0 = P.halle.x0 + 2.4;
    for (let i = 0; i <= n; i++) [-0.52, 0.52].forEach(dz => { b.box(0.09, 5.4, 0.08, x0 + i * bay, 2.7, z + dz, 0x24558c, {m:'paint'}); b.box(0.16, 0.02, 0.14, x0 + i * bay, 0.02, z + dz, ST, {m:'steel', b:0}); b.box(0.12, 0.5, 0.12, x0 + i * bay, 0.25, z + dz + (dz > 0 ? 0.02 : 0), Y, {m:'matte'}); });
    for (let i = 0; i <= n; i++) for (let k = 0; k < 4; k++) b.bar([x0 + i * bay, 0.3 + k * 1.25, z - 0.5], [x0 + i * bay, 1.35 + k * 1.25, z + 0.5], 0.018, 0x24558c, {rad:4});
    for (let i = 0; i < n; i++) for (let lv = 0; lv < 3; lv++) {
      const y = lv ? 0.1 + lv * 1.75 : 0.06, cx = x0 + (i + 0.5) * bay; if (lv) [-0.5, 0.5].forEach(dz => b.box(bay - 0.1, 0.13, 0.06, cx, y, z + dz, 0xe2701c, {m:'paint'}));
      [-0.68, 0.68].forEach(dx => { if (rnd() < 0.1) return; const px = cx + dx, py = y + (lv ? 0.07 : 0); [-0.42, 0, 0.42].forEach(dz => b.box(1.18, 0.09, 0.1, px, py + 0.045, z + dz, 0x9a7650, {m:'wood', b:0.005})); b.box(1.2, 0.025, 1.0, px, py + 0.105, z, 0xa98358, {m:'wood', b:0.004});
        const art = rnd(), top = py + 0.12; if (art < 0.55) { const hx = 2, hz = 2, hy = 1 + Math.floor(rnd() * 3), c = kar[Math.floor(rnd() * 5)]; for (let a = 0; a < hx; a++) for (let q = 0; q < hy; q++) for (let e = 0; e < hz; e++) if (q < hy - 1 || rnd() < 0.8) b.box(0.56, 0.36, 0.46, px + (a - 0.5) * 0.585, top + 0.185 + q * 0.37, z + (e - 0.5) * 0.48, c, {m:'card'}); }
        else if (art < 0.75) { b.box(1.1, 0.7 + rnd() * 0.5, 0.92, px, top + 0.5, z, 0xb7bfc5, {m:'plastic', rough:0.25}); b.box(1.12, 0.1, 0.94, px, top + 0.42, z, [Y, 0x2e6fb0, 0x2bb673][Math.floor(rnd() * 3)], {m:'clean'}); }
        else if (art < 0.9) [[-0.29, -0.24], [0.29, -0.24], [-0.29, 0.24], [0.29, 0.24]].forEach(q => b.cyl(0.255, 0.8, px + q[0], top + 0.4, z + q[1], [0x2e6fb0, 0x35404a][Math.floor(rnd() * 2)], {m:'metal', rough:0.45, metal:0.3, seg:14}));
        else b.box(1.0, 0.85, 0.9, px, top + 0.43, z, 0xb08a58, {m:'wood'}); });
    }
  }
  function conveyor(b) { // fester Teil der Rollenbahn
    const x0 = -53.4, x1 = P.ende, h = P.hoch, z = P.z, w = 1.78;
    [-w, w].forEach(d => { b.box(x1 - x0, 0.2, 0.09, (x0 + x1) / 2, h - 0.12, z + d, 0x4c5761, {m:'paint'}); b.box(x1 - x0, 0.05, 0.13, (x0 + x1) / 2, h + 0.005, z + d, Y, {m:'paint'}); });
    b.box(x1 - x0, 0.1, 0.08, (x0 + x1) / 2, h - 0.17, z, 0x4c5761, {m:'paint'});
    for (let x = x0 + 0.4; x <= x1; x += 2.35) { [-w, 0, w].forEach(d => { b.box(0.1, h - 0.2, 0.1, x, (h - 0.2) / 2, z + d, 0x59646e, {m:'steel'}); b.box(0.22, 0.02, 0.22, x, 0.012, z + d, DK, {m:'steel', b:0}); }); b.box(0.07, 0.08, 2 * w, x, h - 0.24, z, 0x59646e, {m:'steel'}); }
    [x0 - 0.08, x1 + 0.05].forEach((x, i) => { if (!i) { b.box(0.12, 0.5, 2 * w + 0.2, x, h + 0.1, z, R, {m:'paint'}); b.box(0.06, 0.12, 2 * w, x + 0.09, h + 0.16, z, 0x1b1e20, {m:'rubber'}); } });
    P.stationen.forEach(x => { const q = z + P.buehne.aussen - 0.09; b.box(0.08, 1.08, 0.08, x - 2.96, 1.14, q, 0x59646e, {m:'steel'}); b.box(0.34, 0.26, 0.12, x - 2.96, 1.72, q, W, {m:'clean', rx:-0.35}); b.cyl(0.03, 0.03, x - 3.03, 1.76, q + 0.08, 0x2bb673, {axis:'z', m:'lamp', glow:0.4}); b.cyl(0.03, 0.03, x - 2.89, 1.76, q + 0.08, 0xe23b3b, {axis:'z', m:'lamp', glow:0.4});
      // Trittbleche zwischen den Rollen, knapp unter ihrer Oberkante. So kommt man über die Bahn und vor die offene Seite der Container
      for (let k = 0; k < 90; k++) { const m = -53.2 + (k + 0.5) * 0.3; if (m > x + P.buehne.steg[0] && m < x + P.buehne.steg[1]) b.box(0.165, 0.02, 3.42, m, h - 0.02, z, 0x7d878e, {m:'steel', dirt:0.8, b:0}); } });
  }
  // Arbeitsbühne: oben auf Höhe der Rollen, damit die Palettenbauer direkt an der ULD stehen. Die Bühne deckt die Seitenschiene ab
  function buehne(b) {
    const B = P.buehne, L = B.x1 - B.x0, xm = (B.x0 + B.x1) / 2, n = 8, t = L / n, w = B.aussen - B.innen, BL = 0x99a3aa, BG = 0x59646e;
    [-1, 1].forEach(s => { const za = P.z + s * B.aussen, zi = P.z + s * (B.innen + 0.26), zm = P.z + s * (B.innen + B.aussen) / 2;
      for (let k = 0; k < n; k++) b.box(t - 0.012, 0.03, w, B.x0 + (k + 0.5) * t, B.y - 0.015, zm, BL, {m:'steel', dirt:0.85, b:0.003});
      b.box(L, 0.08, 0.04, xm, B.y - 0.037, za + s * 0.015, Y, {m:'paint'}); b.box(L, 0.07, 0.05, xm, B.y - 0.066, zi, 0x4c5761, {m:'paint'});
      for (let k = 0; k <= n; k++) { const x = B.x0 + Math.min(L - 0.05, Math.max(0.05, k * t)); [za - s * 0.05, zi].forEach(z => { b.box(0.07, B.y - 0.05, 0.07, x, (B.y - 0.05) / 2, z, BG, {m:'steel'}); b.box(0.16, 0.018, 0.16, x, 0.012, z, DK, {m:'steel', b:0}); }); b.box(0.05, 0.06, Math.abs(za - zi) - 0.1, x, B.y - 0.07, (za + zi) / 2, BG, {m:'steel'}); }
      // Tritte an beiden Enden
      [[B.x0, -1], [B.x1, 1]].forEach(([x, d]) => [0.4, 0.2].forEach((y, i) => { const xs = x + d * (0.17 + i * 0.3), z = zm + s * 0.1; b.box(0.3, 0.03, 0.8, xs, y - 0.015, z, BL, {m:'steel', dirt:0.8}); b.box(0.025, 0.05, 0.8, xs + d * 0.15, y - 0.025, z, Y, {m:'paint'}); [-0.37, 0.37].forEach(q => b.box(0.05, y - 0.03, 0.05, xs + d * 0.1, (y - 0.03) / 2, z + q, BG, {m:'steel'})); })); });
    // Rollwagen für Stücke, die von Hand auf die ULD kommen. Der Griff zeigt weg von der ULD
    const G = B.wagen; P.stationen.forEach(x0 => [[-1, 1], [1, 1], [1, -1]].forEach(([s, t]) => { const x = x0 + s * G.x, z = P.z + t * G.z, y = B.y + G.y, g = x + s * 0.4; b.box(0.78, 0.035, 0.64, x, y - 0.0175, z, 0xb4bcc2, {m:'steel', dirt:0.5}); b.box(0.80, 0.03, 0.66, x, y - 0.045, z, 0x2e6fb0, {m:'paint'});
      [-1, 1].forEach(p => [-1, 1].forEach(q => { b.box(0.05, G.y - 0.13, 0.05, x + p * 0.31, B.y + 0.10 + (G.y - 0.16) / 2, z + q * 0.24, 0x59646e, {m:'steel', b:0}); b.cyl(0.055, 0.035, x + p * 0.31, B.y + 0.055, z + q * 0.24, 0x1c2024, {axis:'z', m:'rubber', seg:12, b:0}); }));
      [-1, 1].forEach(q => b.bar([g - s * 0.02, y - 0.03, z + q * 0.27], [g + s * 0.03, y + 0.74, z + q * 0.27], 0.016, 0x2e6fb0, {rad:6})); b.bar([g + s * 0.03, y + 0.74, z - 0.28], [g + s * 0.03, y + 0.74, z + 0.28], 0.018, 0x1c2024, {rad:6}); }));
  }
  function rollerGeo() { const b = new kit.Batch(); b.cyl(0.055, 3.44, 0, 0, 0, 0xc3cacf, {axis:'z', seg:10, m:'metal', b:0.01, dirt:0.7}); [-1.0, -0.3, 0.4, 1.1].forEach(z => b.box(0.03, 0.113, 0.1, 0, 0, z, 0x8f989f, {m:'steel', b:0})); return b.geometry(); }

  /* ---------- Umgebung: weit weg, wenige Flächen ---------- */
  // b wirft Schatten (Flugzeuge, Masten), h nicht (Häuser, Bäume)
  // fen: beleuchtete Fenster, nur bei Dunkelheit zu sehen
  function city(b, h2, lamp, fen) {
    const g = 0xb9c1c6, wuerfel = kit.rng('fenster'), scheibe = (x, y, z, w, h, ry) => { const u = wuerfel(); if (u < 0.46) fen.box(w, h, 0.02, x, y, z, u < 0.09 ? 0xdfe9f5 : u < 0.2 ? 0xffd9a0 : 0xffe9c8, {m:'lamp', glow:0.12 + 0.3 * wuerfel(), ry, b:0}); };
    const reihe = (x, y, z, w, t) => { [-1, 1].forEach(s => { for (let q = -t / 2 + 2.6; q <= t / 2 - 2.6; q += 2.9) scheibe(x + s * (w / 2 + 0.075), y, z + q, 2.5, 1.36, Math.PI / 2); for (let q = -w / 2 + 2.6; q <= w / 2 - 2.6; q += 2.9) scheibe(x + q, y, z + s * (t / 2 + 0.075), 2.5, 1.36, 0); }); };
    const haus = (x, z, w, h, t, c, f) => { const b = h2; b.box(w, h, t, x, h / 2, z, c || g, {m:'clean', b:0}); b.box(w + 0.6, 0.5, t + 0.6, x, h + 0.2, z, 0x8b959b, {m:'clean', b:0}); if (f) { const n = Math.floor(h / 3.6); for (let k = 0; k < n; k++) { b.box(w + 0.12, 1.5, t - 2, x, 2.2 + k * 3.5, z, 0x2a3b49, {m:'gloss', b:0}); b.box(w - 2, 1.5, t + 0.12, x, 2.2 + k * 3.5, z, 0x2a3b49, {m:'gloss', b:0}); reihe(x, 2.2 + k * 3.5, z, w, t); } } };
    haus(-104, -8, 26, 13, 92, 0xc9cfd3, 1); haus(-100, 72, 22, 9, 46, 0xbcc4c9, 1); haus(-118, 128, 40, 17, 52, 0xb4bdc3);
    haus(-50, 152, 30, 13, 34, 0xb0bac1, 1); haus(8, 178, 60, 12, 28, 0xbfc7cc, 1); haus(96, 184, 44, 16, 34, 0xa9b3ba); haus(30, -168, 80, 11, 26, 0xc3cacf, 1);
    h2.cyl([3.2, 2.5], 34, -86, 17, 46, 0xd5dadd, {m:'clean', seg:16}); h2.cyl([4.4, 5.6], 4, -86, 36, 46, 0x24333f, {m:'gloss', seg:16}); h2.cyl(5.9, 0.7, -86, 38.4, 46, 0xe4e8ea, {m:'clean', seg:16}); h2.cyl(0.18, 8, -86, 42.5, 46, R, {seg:6});
    fen.cyl([4.86, 5.36], 1.6, -86, 36.2, 46, 0xbfe0d6, {m:'lamp', glow:0.09, seg:16, open:true, b:0}); lamp.schein.push({p:[-86, 46.7, 46], c:0xff3a2a, g:1.7}, {p:[-86, 40.2, 46], c:0xff3a2a, g:0.7, s:0.7});
    // Abgestellte Flugzeuge als ruhige Silhouetten
    const jet = (x, z, ry, s, c) => b.at(x, 0, z, {ry, s}, q => { const y = 4.2; q.lathe([[0, 0], [0.9, 0.7], [1.55, 2.2], [1.95, 5], [1.95, 24], [1.5, 30], [0.45, 36], [0, 36.6]], 0, y, 0, c, {axis:'x', rx:0, seg:14, m:'gloss'}); [1, -1].forEach(e => { q.plate([[12, e * 1.4], [19.5, e * 16.8], [21, e * 16.8], [18.4, e * 1.4]], 0.32, 0, y - 0.9, 0, 0xaab4bb, {m:'gloss'}); q.cyl([0.95, 1.05], 3.6, 12, y - 2.0, e * 5.6, 0x8d99a2, {axis:'x', m:'gloss', seg:12}); q.plate([[31.2, e * 0.3], [34, e * 6], [35.4, e * 6], [34.6, e * 0.3]], 0.2, 0, y + 0.8, 0, 0xaab4bb, {m:'gloss'}); q.cyl(0.55, 0.9, 16.4, 0.55, e * 2.6, 0x15181a, {axis:'z', m:'rubber', seg:10}); q.cyl(0.12, 3, 16.4, 2, e * 2.6, ST, {seg:6}); }); q.plate([[29.6, 1.5], [34, 8.4], [36, 8.4], [35.6, 1]], 0.26, 0, y, 0, [0x3b6ea5, 0x8a949c, 0x2f7f6d][Math.abs(Math.round(x + z)) % 3], {plane:'xy', m:'gloss'}); q.cyl(0.4, 0.5, 4.4, 0.4, 0, 0x15181a, {axis:'z', m:'rubber', seg:10}); q.cyl(0.1, 2.6, 4.4, 1.6, 0, ST, {seg:6}); });
    // Lagerhallen, Büros, Bäume und stehende Lkw aus dem freien Modell Katalog
    const M = A.modelle; if (M) {
      [-116, -96, -76].forEach((z, k) => M.setze(h2, 'halle', -92, 0, z, {dirt:0.2, farben:k === 1 ? {} : null}));
      [-66, -46, -26].forEach(x => M.setze(h2, 'halle', x, 0, -138, {ry:-Math.PI / 2, dirt:0.2}));
      M.setze(h2, 'buero', -124, 0, -34, {ry:0.0}); M.setze(h2, 'buero', -128, 0, 24, {ry:Math.PI / 2, sy:0.84}); M.setze(h2, 'buero', -122, 0, 92, {sy:0.7});
      const r = kit.rng('allee'); for (let k = 0; k < 12; k++) { const z = -58 + k * 13.4; if (Math.abs(z - 46) < 9) continue; M.setze(h2, 'baum', -84.6 + r() * 0.8, 0, z + r() * 3, {ry:r() * 6.28, s:0.6 + r() * 0.22}); }
      [43, 47.6, 56.8].forEach((z, k) => M.setze(b, 'lkw', P.halle.x0 - 4.35, 0, z, {ry:Math.PI, raeder:true})); M.setze(b, 'transporter', P.halle.x0 - 3.6, 0, 62.4, {ry:Math.PI, raeder:true});
      [-112, -92].forEach(z => M.setze(b, 'lkw', -80.6 - 1.2, 0, z + 5.4, {raeder:true}));
    }
    jet(74, 132, 0, 1.15, 0xe9edef); jet(2, -84, 0, 1.1, 0xdfe5e8); jet(8, -126, 0, 0.98, 0xe9edef); jet(150, 40, Math.PI / 2 + 0.05, 1.2, 0xe4e9ec);
    [[-66, 66], [-70, -48], [70, 96], [66, -96]].forEach(([x, z]) => mast(b, lamp, x, z));
  }
  /* ---------- Verkehr auf der Straße hinter der Halle ---------- */
  // Ort kommt allein aus der Zeit. Die Enden der Straße liegen hinter Gebäuden. Auf einer Spur fahren alle gleich schnell
  function verkehr(rt) {
    const M = A.modelle; if (!M) return () => {}; const Z0 = -146, Z1 = 156, L = Z1 - Z0;
    const wagen = [['lkw', -77.4, 1, 8.4, 40], ['transporter', -73.4, -1, 9.2, 150], ['lkw', -73.4, -1, 9.2, 330], ['transporter', -77.4, 1, 8.4, 260]].map(q => {
      const g = new THREE.Group(), b = new kit.Batch(), m = M.mass(q[0]); M.setze(b, q[0], 0, 0, 0); [-1, 1].forEach(s => { b.box(0.05, 0.16, 0.26, m[0] - 0.02, 0.92, s * (m[2] - 0.42), 0xfff4dc, {m:'lamp', glow:0.8, b:0}); b.box(0.05, 0.14, 0.2, -m[0] + 0.04, 0.95, s * (m[2] - 0.3), 0xe0202a, {m:'lamp', glow:0.45, b:0}); });
      const w = kit.wheels(M.raeder(q[0])), l = []; [-1, 1].forEach(s => l.push({p:[m[0], 0.92, s * (m[2] - 0.42)], d:[1, 0, 0], c:0xfff4dc, g:1.3}, {p:[-m[0], 0.95, s * (m[2] - 0.3)], d:[-1, 0, 0], c:0xe0202a, g:0.7, s:0.6})); g.add(b.build(), w.mesh, kit.schein(kit.scheinForm(l))); g.visible = false; g.rotation.y = q[2] > 0 ? -Math.PI / 2 : Math.PI / 2; g.position.x = q[1]; rt.add(g); return {g, w, q}; });
    return t => wagen.forEach(({g, w, q}) => { const s = (t * q[3] + q[4]) % (L + 120), an = s < L; if (g.visible !== an) g.visible = an; if (!an) return; g.position.z = q[2] > 0 ? Z0 + s : Z1 - s; w.set(s, 0); });
  }
  function mast(b, lamp, x, z) { b.cyl([0.34, 0.2], 24, x, 12, z, 0xaab3ba, {m:'metal', seg:10, b:0}); b.cyl(0.62, 0.5, x, 0.25, z, 0x8d9499, {m:'concrete', seg:12}); b.box(0.3, 0.3, 3.4, x, 23.8, z, 0x59636b); const a = Math.atan2(-(0 - z), 26 - x), n = 4;
    for (let k = 0; k < n; k++) { const dz = (k - 1.5) * 0.85; b.at(x, 24.1, z, {ry:a}, q => { q.box(0.3, 0.5, 0.7, 0.2, 0, dz, DK, {rz:-0.6}); }); lamp.at(x, 24.1, z, {ry:a}, q => { q.box(0.03, 0.42, 0.62, 0.345, -0.09, dz, 0xfff0cf, {m:'lamp', rz:-0.6, b:0}); });
      const c = Math.cos(a), s = Math.sin(a); lamp.schein.push({p:[x + c * 0.36 + s * dz, 24.0, z - s * 0.36 + c * dz], d:[c * 0.825, -0.565, -s * 0.825], c:0xfff0cf, g:2.1}); } }

  /* ---------- Bodenspuren: Reifen und Öl ---------- */
  function trackTex() { const rnd = kit.rng('spur'); return kit.canvasTex(256, 256, x => { x.clearRect(0, 0, 256, 256); for (let k = 0; k < 46; k++) { const y = 30 + rnd() * 196, a = 0.03 + rnd() * 0.10; x.strokeStyle = `rgba(20,19,18,${a})`; x.lineWidth = 3 + rnd() * 10; x.beginPath(); x.moveTo(-5, y); x.bezierCurveTo(80, y + (rnd() - 0.5) * 14, 170, y + (rnd() - 0.5) * 14, 261, y); x.stroke(); } }, {aniso:8}); }

  function build(L) {
    const S = {root:new THREE.Group(), plan:P}, rt = S.root, macro = macroTex(), tex = slabTex();
    const gm = groundMat(tex, macro), g = new THREE.Mesh(flat(-150, -190, 128, 190, 0, 30), gm); g.receiveShadow = true; rt.add(g); S.ground = g;
    // Wiese, Rollweg, Rasen vorne
    // Die Wiese liegt tiefer und wird beim Zeichnen nach hinten gerückt. Sonst flimmert sie in der Ferne durch den Rollweg
    const wiese = groundMat(wieseTex(), macro, {roughness:1, polygonOffset:true, polygonOffsetFactor:4, polygonOffsetUnits:32}), far = new THREE.Mesh(flat(-700, -700, 900, 700, -0.3, 26), wiese); far.receiveShadow = false; rt.add(far); S.far = far;
    const wald = waldrand(); rt.add(wald);
    const asp = new THREE.Mesh(flat(128, -700, 196, 700, -0.02, 30), groundMat(tex, macro, {color:0x8b8f94})); rt.add(asp);
    const pm = paintMat(), st = new Paint();
    // Fahrstraße
    const [s0, s1] = P.strasse, sm = (s0 + s1) / 2; st.line(s0, -120, s0, 47, 0.16, W).line(s0, 53, s0, 120, 0.16, W).line(s1, -120, s1, 38, 0.16, W).line(s1, 62, s1, 120, 0.16, W).dash(sm, -120, sm, 120, 0.14, 3, 3, W);
    [-79.5, -71.3].forEach(x => st.line(x, -190, x, 190, 0.16, W)); st.dash(-75.4, -190, -75.4, 190, 0.14, 3, 5, W); // Straße hinter der Halle
    for (let k = 0; k < 9; k++) st.rect(s0 + 0.6 + k * 1.0, 26.2, s0 + 1.1 + k * 1.0, 29.4, W); // Fußweg über die Straße
    st.frame(P.dolly - 1.75, P.z - 2.4, P.dolly + 1.75, P.z + 2.4, 0.12, Y);
    // Halle innen: Staplergasse vor dem Regal, blaue Felder für wartende Stücke, Gehweg vorne, Gefahrgut Ecke
    const H = P.halle; st.line(H.x0 + 0.8, 41.2, H.x1 - 1, 41.2, 0.1, Y).line(H.x0 + 0.8, 44.25, H.x1 - 1, 44.25, 0.1, Y); P.stationen.forEach(x => st.frame(x - 1.75, 44.6, x + 1.75, 47.05, 0.08, 0x2e6fb0));
    st.line(H.x0 + 0.8, 52.9, H.x1, 52.9, 0.1, Y).line(H.x0 + 0.8, 55.4, H.x1, 55.4, 0.1, Y); for (let k = 0; k < 11; k++) st.rect(H.x0 + 3 + k * 2.9, 54.05, H.x0 + 4.2 + k * 2.9, 54.2, W); st.frame(H.x0 + 1, 56.1, H.x0 + 6.6, 60.2, 0.14, 0xd01d2a); st.hatch(H.x0 + 1.2, 59.3, H.x0 + 6.4, 60.0, 0.7, 0.12, 0xd01d2a);
    const fl = new THREE.Mesh(flat(H.x0, H.z0, H.x1, H.z1, 0.006, 9), new THREE.MeshStandardMaterial({color:0xb7bcbf, roughness:0.42, metalness:0, map:tex, emissive:0xffdcae, emissiveMap:tex, emissiveIntensity:0, polygonOffset:true, polygonOffsetFactor:-0.5, polygonOffsetUnits:-1})); fl.receiveShadow = true; rt.add(fl); S.hallFloor = fl;
    // Rollweg hinten
    // Breiter und blasser als echt. So bleiben die Linien aus der Ferne ruhig
    // Eigene Fläche, weil der Wald sie verdecken muss. Er wird als erste durchsichtige Fläche gemalt, die Linien also noch davor
    const rw = new Paint(); rw.line(162, -700, 162, 700, 1.2, 0xb8994a); [128.8, 195.2].forEach(x => rw.line(x, -700, x, 700, 0.9, 0xacaeb0)); st.arc(150, 12, 12, -Math.PI / 2, 0, 0.8, 0xb8994a);
    const rwm = rw.mesh(pm); rwm.renderOrder = -60; rt.add(rwm);
    const sm1 = st.mesh(pm); rt.add(sm1); S.pm = pm;
    [['LANGSAM', sm + 2.1, 22, Math.PI / 2, 5, '#f2f4f5'], ['STOPP', sm - 2.2, 34, -Math.PI / 2, 4.4, '#f2f4f5'], ['GEFAHRGUT', H.x0 + 3.8, 57.2, 0, 3.6, '#e23b3b'], ['ABHOLUNG', P.dolly + 2.6, 50, Math.PI / 2, 3.6, '#ffcc00']].forEach(q => { const m = groundText(q[0], q[4], q[5], {dreh:q[3]}); m.position.x = q[1]; m.position.z = q[2]; rt.add(m); });
    // Feste Bauten
    const b = new kit.Batch(), lamp = new kit.Batch(), rg0 = new kit.Batch(); lamp.schein = []; hall(b, lamp); racks(rg0); conveyor(b); buehne(b);
    [[-27.2, 35.6], [58, -46], [58, 46]].forEach(q => mast(b, lamp, q[0], q[1]));
    // Gefahrgut Ecke und Pult
    { const gx = H.x0 + 3.8, gz = 58.4; [-0.4, 0, 0.4].forEach(d => b.box(1.18, 0.09, 0.1, gx - 1.3, 0.045, gz + d, 0x9a7650, {m:'wood'})); b.box(1.2, 0.03, 1.0, gx - 1.3, 0.11, gz, 0xa98358, {m:'wood'}); [[-0.29, -0.24], [0.29, -0.24], [-0.29, 0.24], [0.29, 0.24]].forEach(q => { b.cyl(0.255, 0.8, gx - 1.3 + q[0], 0.53, gz + q[1], 0x2e6fb0, {m:'metal', rough:0.45, metal:0.3, seg:16}); [0.36, 0.7].forEach(y => b.cyl(0.264, 0.03, gx - 1.3 + q[0], y, gz + q[1], 0x25598f, {m:'metal', rough:0.5, metal:0.3, seg:16, b:0})); });
      b.box(1.3, 0.06, 0.7, gx + 1.2, 0.95, gz, 0xd7dcdf, {m:'clean'}); [[-0.55, -0.28], [0.55, -0.28], [-0.55, 0.28], [0.55, 0.28]].forEach(q => b.box(0.06, 0.93, 0.06, gx + 1.2 + q[0], 0.465, gz + q[1], 0x59646e, {m:'steel'})); b.box(0.5, 0.32, 0.03, gx + 1.35, 1.17, gz - 0.16, 0x15191c, {m:'plastic', rx:-0.15}); b.box(0.3, 0.012, 0.21, gx + 0.95, 0.987, gz + 0.1, W, {m:'clean', b:0}); }
    // Lehre: Portal
    const lx = P.lehre; [-1, 1].forEach(s => { b.box(0.24, 3.9, 0.24, lx, 1.95, P.z + s * 2.35, Y); [0.4, 0.8, 1.2].forEach(y => b.box(0.25, 0.16, 0.25, lx, y, P.z + s * 2.35, 0x1c2024, {m:'matte', b:0.004})); b.box(0.5, 0.04, 0.5, lx, 0.03, P.z + s * 2.35, DK, {m:'steel'}); b.box(0.12, 2.9, 0.06, lx + 0.14, 2.1, P.z + s * 2.2, 0x23292e, {m:'gloss'}); }); b.box(0.24, 0.26, 4.94, lx, 3.98, P.z, Y); b.box(0.3, 0.42, 0.7, lx, 4.32, P.z, DK);
    // Waage: Rahmen und Anzeige
    const wx = P.waage; [-1.75, 1.75].forEach(d => { for (let k = 0; k < 10; k++) b.box(0.34, 0.06, 0.15, wx - 1.53 + k * 0.34, P.hoch + 0.012, P.z + d, k % 2 ? 0x1c2024 : Y, {m:'matte', b:0.004}); }); b.box(3.5, 0.12, 3.2, wx, 0.12, P.z, 0x7f8a92, {m:'steel'}); b.box(0.13, 2.5, 0.13, wx, 1.25, P.z - 2.45, 0x59646e, {m:'steel'}); b.box(0.36, 0.03, 0.36, wx, 0.02, P.z - 2.45, DK, {m:'steel'}); b.box(2.3, 0.92, 0.16, wx, 2.75, P.z - 2.45, 0x15191c, {m:'plastic'});
    const c2 = new kit.Batch(), h2 = new kit.Batch(), fen = new kit.Batch(); city(c2, h2, lamp, fen); const fenster = fen.build({cast:false, receive:false, mat:kit.uber({key:'lampe'})}); fenster.visible = false; rt.add(fenster);
    const solid = b.build(), lights = lamp.build({cast:false, receive:false, mat:kit.uber({key:'lampe'})}); rt.add(solid, lights, c2.build(), h2.build({cast:false})); rt.add(kit.schein(kit.scheinForm(lamp.schein))); S.solid = solid; S.lights = lights; S.regal = rg0.build(); rt.add(S.regal); // von weit weg ausgeblendet
    // Rollen der Bahn
    S.setVerkehr = verkehr(rt); S.setVerkehr(0);
    const N = Math.floor((P.ende + 53.2) / 0.3), rg = rollerGeo(), ro = kit.weiss(new THREE.InstancedMesh(rg, kit.solidMat(), N)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), E1 = new THREE.Vector3(1, 1, 1), AZ = new THREE.Vector3(0, 0, 1); ro.receiveShadow = true; ro.castShadow = false; ro.frustumCulled = false; rt.add(ro); let lastR = null;
    S.setRoll = d => { if (d === lastR) return; lastR = d; Q.setFromAxisAngle(AZ, -d / 0.055); for (let k = 0; k < N; k++) ro.setMatrixAt(k, M.compose(V.set(-53.2 + k * 0.3, P.hoch - 0.055, P.z), Q, E1)); ro.instanceMatrix.needsUpdate = true; }; S.setRoll(0);
    // Schiebebleche der Bühne, je Station zwei. m: Weg ab Bühnenkante in m, Folge [Station 1 Seite -z, Station 1 Seite +z, Station 2 Seite -z, ...]
    const bb = new kit.Batch(), YA = new THREE.Vector3(0, 1, 0), bw = []; bb.box(3.7, 0.014, 0.66, 0, 0, 0.33, 0xaeb7bd, {m:'steel', dirt:0.6, b:0}).box(3.7, 0.017, 0.05, 0, 0, 0.026, Y, {m:'paint', b:0}); const bl = kit.weiss(new THREE.InstancedMesh(bb.geometry(), kit.solidMat(), 6)); bl.castShadow = bl.receiveShadow = true; bl.frustumCulled = false; rt.add(bl);
    S.setBleche = m => { let neu = false; for (let k = 0; k < 6; k++) { const v = m[k], s = k & 1 ? 1 : -1; if (bw[k] === v) continue; bw[k] = v; neu = true; bl.setMatrixAt(k, M.compose(V.set(P.stationen[k >> 1], P.buehne.y - 0.009, P.z + s * (P.buehne.innen - v)), Q.setFromAxisAngle(YA, s > 0 ? 0 : Math.PI), E1)); } if (neu) bl.instanceMatrix.needsUpdate = true; }; S.setBleche([0, 0, 0, 0, 0, 0]);
    // Kontur aus Licht
    const lm = new THREE.MeshStandardMaterial({color:0x111111, emissive:0xffffff, emissiveIntensity:1.5, roughness:0.4}), KC = {aus:0xc9a227, ok:0x21d07a, rot:0xff3030}, cache = {}; let kon = null; const kg = new THREE.Group(); kg.position.set(lx, P.hoch, P.z); rt.add(kg);
    // poly [[z,y],...] in m um die Mitte, quer zur Bahn. Rahmen liegt 5 cm außerhalb
    S.setKontur = (key, poly) => { if (key === kon) return; kon = key; kg.clear(); let m = cache[key]; if (!m) { const q = new kit.Batch(), n = poly.length, pts = poly.map(v => [v[0] + (v[0] > 0 ? 0.05 : -0.05), v[1] + (v[1] > 0.05 ? 0.05 : 0.02)]); for (let k = 0; k < n; k++) { const a = pts[k], c = pts[(k + 1) % n]; if (a[1] < 0.06 && c[1] < 0.06) continue; q.bar([0.1, a[1], a[0]], [0.1, c[1], c[0]], 0.028, 0xffffff, {rad:6}); } m = cache[key] = new THREE.Mesh(q.geometry(), lm); } kg.add(m); };
    S.setLehre = z => { lm.emissive.set(KC[z] || KC.aus); ampel.material.emissive.set(KC[z] || KC.aus); };
    const ampel = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshStandardMaterial({color:0x222222, emissive:KC.aus, emissiveIntensity:1.6})); ampel.position.set(lx + 0.16, 4.34, P.z); rt.add(ampel); S.setLehre('aus');
    // Anzeige der Waage
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const cx = cv.getContext('2d'), ct = new THREE.CanvasTexture(cv); ct.encoding = THREE.sRGBEncoding; ct.anisotropy = 4; const an = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 0.8), new THREE.MeshBasicMaterial({map:ct, toneMapped:false})); an.position.set(wx, 2.75, P.z - 2.36); rt.add(an); let lastT = null;
    S.setWaage = t => { if (t === lastT) return; lastT = t; cx.fillStyle = '#07110c'; cx.fillRect(0, 0, 512, 192); cx.fillStyle = '#39ff8a'; cx.font = '700 118px "IBM Plex Mono",Consolas,monospace'; cx.textAlign = 'right'; cx.textBaseline = 'middle'; cx.fillText(t, 486, 104, 460); ct.needsUpdate = true; }; S.setWaage('0 kg');
    // Schilder an der Halle
    const sg = (l, w, h, x, y, z, ry) => { const m = kit.sign(kit.textTex(l, {w:1024, h:Math.round(1024 * h / w), bg:'#ffcc00', fg:'#1a1300', size:Math.round(1024 * h / w * 0.7)}), w, h); m.position.set(x, y, z); m.rotation.y = ry; rt.add(m); };
    sg(['FRACHTHALLE'], 9, 1.5, -45, 7.75, H.z0 - 0.3, Math.PI); sg(['PALETTENBAU'], 7, 1.1, -48, 6.7, H.z0 + 0.2, 0);
    // Spuren
    const tm = new THREE.MeshStandardMaterial({map:trackTex(), vertexColors:true, transparent:true, depthWrite:false, roughness:0.85, polygonOffset:true, polygonOffsetFactor:-1.5, polygonOffsetUnits:-2});
    // Reifenspur: Streifen mit weichen Enden. x, z Mitte, l Länge, w Breite, dreh um y
    const spur = (x, z, l, w, dreh) => { const f = Math.min(9, l * 0.3), xs = [-l / 2, -l / 2 + f, l / 2 - f, l / 2], al = [0, 1, 1, 0], g = new THREE.BufferGeometry(), p = [], u = [], c = [], n = [], ix = [];
      xs.forEach((v, i) => [-1, 1].forEach((e, j) => { p.push(v, 0.009, e * w / 2); u.push(v / 9, j); c.push(1, 1, 1, al[i]); n.push(0, 1, 0); })); for (let i = 0; i < 3; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix);
      const m = new THREE.Mesh(g, tm); m.position.set(x, 0, z); m.rotation.y = dreh || 0; m.receiveShadow = true; rt.add(m); };
    spur(-2, 12.35, 46, 4.6); spur(18, -11.65, 74, 4.6); spur(70, 0, 170, 7.5); spur(-22.2, 6, 124, 5, Math.PI / 2);

    /* Markierung, die zum Flugzeug passt */
    const dyn = new THREE.Group(); rt.add(dyn);
    S.layout = AC => {
      dyn.children.slice().forEach(c => { dyn.remove(c); c.geometry.dispose(); if (c.material !== pm) { c.material.map.dispose(); c.material.dispose(); } }); const p = new Paint(), hs = AC.span / 2 + 3.4, x0 = -8, x1 = AC.L + 5, nx = AC.gear.nose;
      p.frame(x0, -hs, x1, hs, 0.32, 0xd01d2a); p.frame(x0 - 0.42, -hs - 0.42, x1 + 0.42, hs + 0.42, 0.18, W);
      p.line(-3.5, 0, 138, 0, 0.24, Y); p.line(nx, -3.2, nx, 3.2, 0.3, Y); p.line(nx + 6, -1.6, nx + 6, 1.6, 0.18, Y); p.line(nx - 3, -1.6, nx - 3, 1.6, 0.18, Y);
      const E = AC.eng; [1, -1].forEach(s => { p.arc(E.x - E.len / 2 - 0.4, s * E.z, 3.4, Math.PI * 0.5, Math.PI * 1.5, 0.12, 0xd01d2a); });
      // Stellflächen hinter der roten Linie
      const g0 = hs + 4.6, g1 = hs + 16.8, gx1 = Math.max(34, AC.doors.main ? AC.doors.main.x0 + 8 : 0), gx2 = AC.doors.bulk.x0 + 14; p.frame(-8, g0, gx1, g1, 0.16, W); p.frame(-8, -g1, gx2, -g0, 0.16, W); p.hatch(gx1 + 0.4, g0, gx1 + 6, g1, 1.4, 0.14, W); p.hatch(gx2 + 0.4, -g1, gx2 + 6, -g0, 1.4, 0.14, W);
      [[1, gx1], [-1, gx2]].forEach(q => { const m = groundText('GERÄTE', 8, '#f2f4f5'); m.position.x = q[1] - 6; m.position.z = q[0] * (g1 - 1.9); dyn.add(m); });
      dyn.add(p.mesh(pm)); const t = groundText('F 12', 9, '#ffcc00', {dreh:-Math.PI / 2}); t.position.x = -13.2; dyn.add(t); const u = groundText(AC.short || AC.id, 3.4, '#ffcc00', {dreh:-Math.PI / 2}); u.position.set(nx - 1.7, 0.016, 5.2); dyn.add(u);
    };
    S.setMood = L2 => { gm.userData.u.uWet.value = asp.material.userData.u.uWet.value = L2.wet; fl.material.roughness = 0.42; fl.material.emissiveIntensity = 0.2 * L2.night; lights.material.color.setScalar(0.25 + 0.95 * Math.max(L2.night, L2.wet * 0.4)); fenster.visible = L2.night > 0.2; fenster.material.color.setScalar(L2.night > 0.5 ? 1.15 : 0.8); far.material.color.set(L2.night > 0.5 ? 0x646c74 : 0xc6c8c0); wald.material.color.set(L2.night > 0.5 ? 0x5c6672 : L2.wet ? 0xd2d8dc : 0xffffff); };
    if (L) { S.setMood(L); L.onMood.push(S.setMood); }
    return S;
  }
  A.site = {build, plan:P};
})(typeof window !== 'undefined' ? window : this);
