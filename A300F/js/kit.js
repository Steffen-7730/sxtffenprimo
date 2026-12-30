/* A300F.kit: gemeinsamer Baukasten für die 3D Teile. Reines THREE r128, keine Modell Dateien.
   Farben: jeder Hex Wert ist sRGB und wird beim Setzen in lineares Licht umgerechnet.
   Batch: sammelt viele kleine Formen und macht daraus höchstens zwei Meshes (fest und Glas).
   Maße in Metern, y nach oben, Fahrzeuge schauen nach +x. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {};
  if (typeof THREE === 'undefined') { A.kit = null; return; }
  const kit = A.kit = {};

  /* ---------- Farbverwaltung ---------- */
  const CP = THREE.Color.prototype;
  if (!CP.isLinHex) {
    const setStyle0 = CP.setStyle;
    CP.isLinHex = true;
    CP.setHex = function (hex) {
      hex = Math.floor(hex);
      this.r = (hex >> 16 & 255) / 255; this.g = (hex >> 8 & 255) / 255; this.b = (hex & 255) / 255;
      return this.convertSRGBToLinear();
    };
    CP.setStyle = function (s) {
      const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(s).trim());
      if (m) { let h = m[1]; if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; return this.setHex(parseInt(h, 16)); }
      setStyle0.call(this, s);
      return /^(rgb|hsl)/i.test(String(s).trim()) ? this.convertSRGBToLinear() : this; // Namen laufen schon über setHex
    };
    const tmp = {r:0, g:0, b:0}, l2s = c => c < 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
    CP.getHex = function () {
      tmp.r = l2s(this.r); tmp.g = l2s(this.g); tmp.b = l2s(this.b);
      const f = v => Math.max(0, Math.min(255, Math.round(v * 255)));
      return f(tmp.r) << 16 ^ f(tmp.g) << 8 ^ f(tmp.b) << 0;
    };
  }

  /* ---------- Zufall mit Startwert, damit jedes Bild gleich bleibt ---------- */
  kit.rng = function (seed) {
    let h = 2166136261; const s = String(seed);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    let a = h >>> 0;
    return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  };
  kit.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  kit.mix = (a, b, k) => a + (b - a) * k;
  kit.smooth = (a, b, v) => { const k = kit.clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  kit.ease = k => { k = kit.clamp(k, 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); };

  // Rollt die Seite weich, bis weit() null ergibt. Das Ziel wird in jedem Bild neu gemessen, weil sich der Text darüber ändern kann. Wer selbst rollt oder tippt, hat Vorrang
  let rollNr = 0; const EIGEN = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  kit.rolle = (weit, sofort) => {
    const n = ++rollNr, d0 = weit(), T = 350 + Math.min(350, Math.abs(d0) * 0.15), t0 = performance.now(), hin = d => { if (Math.abs(d) >= 0.5) window.scrollBy({top:d, left:0, behavior:'instant'}); };
    if (sofort) return hin(d0);
    const halt = () => { rollNr++; ab(); }, ab = () => EIGEN.forEach(e => window.removeEventListener(e, halt, true)), bild = () => { if (n !== rollNr) return ab(); const e = Math.min(1, (performance.now() - t0) / T); hin(weit() - d0 * (1 - kit.smooth(0, 1, e))); if (e < 1) requestAnimationFrame(bild); else ab(); };
    EIGEN.forEach(e => window.addEventListener(e, halt, {capture:true, passive:true})); requestAnimationFrame(bild);
  };

  /* ---------- Texturen ---------- */
  kit.canvasTex = function (w, h, draw, o) {
    o = o || {}; const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); draw(x, w, h);
    const t = new THREE.CanvasTexture(cv); t.encoding = o.data ? THREE.LinearEncoding : THREE.sRGBEncoding;
    if (o.repeat !== false) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    if (Array.isArray(o.repeat)) t.repeat.set(o.repeat[0], o.repeat[1]);
    t.anisotropy = o.aniso || 4; return t;
  };
  // Kachelbares Rauschen 0..1, Größe n, Startfrequenz f, Oktaven oc
  kit.noise = function (n, f, oc, seed) {
    const out = new Float32Array(n * n), rnd = kit.rng(seed || 'n'); let amp = 1, sum = 0;
    for (let o = 0; o < oc; o++) {
      const g = f << o, lat = new Float32Array(g * g); for (let i = 0; i < lat.length; i++) lat[i] = rnd();
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const u = x / n * g, v = y / n * g, i = Math.floor(u), j = Math.floor(v); let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const i1 = (i + 1) % g, j1 = (j + 1) % g, p = lat[j * g + i], q = lat[j * g + i1], r = lat[j1 * g + i], s = lat[j1 * g + i1];
        out[y * n + x] += amp * (p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b);
      }
      sum += amp; amp *= 0.5;
    }
    for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
  };
  // Feine Spuren für alle lackierten Teile. R Schmutz, G Rauheit, B Kratzer
  let detail = null;
  kit.detailTex = function () {
    if (detail) return detail;
    const n = 256, a = kit.noise(n, 4, 5, 'schmutz'), b = kit.noise(n, 16, 3, 'rau'), rnd = kit.rng('kratzer');
    detail = kit.canvasTex(n, n, x => {
      const im = x.createImageData(n, n);
      for (let i = 0; i < n * n; i++) { const d = kit.smooth(0.46, 0.78, a[i]); im.data[i * 4] = 255 * d; im.data[i * 4 + 1] = 255 * b[i]; im.data[i * 4 + 2] = 0; im.data[i * 4 + 3] = 255; }
      x.putImageData(im, 0, 0);
      x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(0,0,255,.5)';
      for (let i = 0; i < 70; i++) { x.lineWidth = 0.4 + rnd() * 0.7; const px = rnd() * n, py = rnd() * n, an = rnd() * 6.28, l = 4 + rnd() * 26; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); x.stroke(); }
    }, {data:true});
    return detail;
  };
  // Schild mit Text. lines: [text, ...] oder [{t, size, color, bold}]
  kit.textTex = function (lines, o) {
    o = Object.assign({w:256, h:128, bg:'#ffffff', fg:'#111820', size:48, pad:10, font:'"Barlow Condensed","Arial Narrow",Arial,sans-serif'}, o || {});
    return kit.canvasTex(o.w, o.h, x => {
      if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, o.w, o.h); }
      if (o.border) { x.strokeStyle = o.border; x.lineWidth = o.bw || 6; x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, o.w - x.lineWidth, o.h - x.lineWidth); }
      const L = lines.map(l => typeof l === 'string' ? {t:l} : l), tot = L.reduce((s, l) => s + (l.size || o.size) * 1.08, 0); let y = (o.h - tot) / 2;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      L.forEach(l => { let sz = l.size || o.size; x.font = (l.bold === false ? '500 ' : '700 ') + sz + 'px ' + o.font; const mw = x.measureText(l.t).width; if (mw > o.w - 2 * o.pad) { sz *= (o.w - 2 * o.pad) / mw; x.font = (l.bold === false ? '500 ' : '700 ') + sz + 'px ' + o.font; }
        x.fillStyle = l.color || o.fg; x.fillText(l.t, o.w / 2, y + (l.size || o.size) * 0.56); y += (l.size || o.size) * 1.08; });
    }, {repeat:false, aniso:8});
  };

  /* ---------- Materialien ---------- */
  // Klassen: [Rauheit, Metall, Schmutz, Leuchten]
  const CLS = kit.CLS = {
    paint:[0.42, 0, 0.55, 0], gloss:[0.22, 0, 0.2, 0], clean:[0.5, 0, 0.12, 0], matte:[0.86, 0, 0.45, 0], metal:[0.36, 0.85, 0.5, 0], steel:[0.52, 0.75, 0.6, 0], chrome:[0.14, 1, 0.08, 0],
    rubber:[0.93, 0, 0.5, 0], fabric:[0.95, 0, 0.18, 0], wood:[0.8, 0, 0.45, 0], card:[0.88, 0, 0.3, 0], plastic:[0.55, 0, 0.25, 0], concrete:[0.92, 0, 0.6, 0], skin:[0.6, 0, 0, 0], lamp:[0.5, 0, 0, 1], glass:[0.08, 0, 0.1, 0]
  };
  /* Ein Material für alles Feste. Farbe kommt aus den Ecken, Rauheit, Metall, Schmutz und Leuchten aus aM.
     o.skinning für Figuren, o.vert und o.defs für eigene Bewegung im Vertex Shader (auch im Schatten nutzbar über kit.depthFor). */
  kit.uber = function (o) {
    o = o || {}; const own = o.vert || '', defs = o.defs || '', uni = o.uniforms || null, key = 'uber|' + (o.key || '') + own.length + '|' + defs.length;
    const p = {vertexColors:true, roughness:1, metalness:1};
    ['skinning', 'side', 'transparent', 'opacity', 'depthWrite', 'color', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'envMapIntensity', 'flatShading', 'alphaTest', 'map'].forEach(k => { if (o[k] !== undefined) p[k] = o[k]; });
    const m = new THREE.MeshStandardMaterial(p);
    m.onBeforeCompile = sh => {
      sh.uniforms.tDetail = {value:kit.detailTex()}; if (uni) Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM; varying vec4 vM; varying vec2 vDuv;\n' + defs)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = aM; vDuv = uv;\n' + own);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vM; varying vec2 vDuv; uniform sampler2D tDetail;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 dt1 = texture2D(tDetail, vDuv * 0.37).rgb; vec3 dt2 = texture2D(tDetail, vDuv * 1.9 + 0.31).rgb;\n float drt = vM.z * clamp(dt1.r * 0.75 + dt2.r * 0.35, 0.0, 1.0);\n diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.42 + vec3(0.012, 0.010, 0.008), drt * 0.55);\n diffuseColor.rgb += vec3(0.10) * dt2.b * vM.z * 0.5;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vM.x * roughness + (dt1.g + dt2.g - 1.0) * 0.16 + drt * 0.22, 0.04, 1.0);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(vM.y * metalness * (1.0 - drt * 0.6), 0.0, 1.0);')
        // Wenig Himmelslicht nah am Boden, vor allem an Flächen, die nach unten zeigen. Der Boden vom Vorfeld liegt bei -5
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n float bnH = max(0.0, cameraPosition.y - dot(viewMatrix[1].xyz, vViewPosition) + 5.0), bnA = 1.0 - exp(-1.7 * bnH) * mix(0.6, 0.0, smoothstep(-0.55, 0.85, inverseTransformDirection(normal, viewMatrix).y));\n reflectedLight.indirectDiffuse *= bnA; reflectedLight.indirectSpecular *= mix(1.0, bnA, 0.7);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vM.w * 1.6;');
      m.userData.shader = sh;
    };
    m.customProgramCacheKey = () => key;
    return m;
  };
  // Tiefenmaterial mit derselben eigenen Bewegung, damit der Schatten stimmt
  kit.depthFor = function (o) {
    const m = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking, skinning:!!o.skinning});
    m.onBeforeCompile = sh => { if (o.uniforms) Object.assign(sh.uniforms, o.uniforms); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + (o.defs || '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vert || '')); };
    m.customProgramCacheKey = () => 'dep|' + (o.key || '') + (o.vert || '').length; return m;
  };
  /* Schein um Lampen: weiche Lichtpunkte in einem Aufruf je Gruppe. Liegt in Ebene 1, die Kamera schaltet sie bei Dunkelheit ein.
     L: [{p Ort, d Richtung, c Farbe, g Größe in m, k Kanal 0 immer, 1 Lampe, 2 Rundumlicht, s Stärke}] */
  kit.SCHEIN = {value:0};
  kit.scheinForm = function (L) {
    const a = {position:[], aE:[], aC:[], aD:[]}, ix = [], c = new THREE.Color(); let m = 0;
    L.forEach((l, i) => { c.set(l.c).convertLinearToSRGB().multiplyScalar(l.s == null ? 1 : l.s); m = Math.max(m, l.g); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(e => { a.position.push(l.p[0], l.p[1], l.p[2]); a.aE.push(e[0], e[1], l.g, l.k || 0); a.aC.push(c.r, c.g, c.b); a.aD.push(...(l.d || [0, 0, 0])); }); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a.position, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(a.aE, 4)); g.setAttribute('aC', new THREE.Float32BufferAttribute(a.aC, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(a.aD, 3)); g.setIndex(ix); g.computeBoundingSphere(); g.boundingSphere.radius += m * 2; return g;
  };
  kit.schein = function (form, kanal) {
    const m = new THREE.ShaderMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, uniforms:{uS:kit.SCHEIN, uG:{value:kanal || new THREE.Vector3(1, 1, 0)}},
      vertexShader:'attribute vec4 aE; attribute vec3 aC, aD; uniform float uS; uniform vec3 uG; varying vec2 vE; varying vec3 vC; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); float d = length(p.xyz); vec3 z = -p.xyz / d; float k = uS * (aE.w < 0.5 ? 1.0 : aE.w < 1.5 ? uG.x : uG.y); if (dot(aD, aD) > 0.5) k *= smoothstep(-0.12, 0.8, dot(normalize(normalMatrix * aD), z)); k *= exp(-d * 0.0035); float g = aE.z * clamp(d / 7.0, 0.3, 1.7) * step(0.004, k); vE = aE.xy; vC = aC * k; p.xyz += z * min(0.35 * g, d * 0.3); p.xy += aE.xy * g; gl_Position = projectionMatrix * p; }',
      fragmentShader:'varying vec2 vE; varying vec3 vC; void main() { float r = min(1.0, length(vE)); gl_FragColor = vec4(vC * (0.42 * pow(1.0 - r, 2.6) + 0.5 * pow(max(0.0, 1.0 - r * 3.4), 2.0)), 1.0); }'});
    const o = new THREE.Mesh(form, m); o.layers.set(1); o.renderOrder = 5; o.name = 'schein'; return o;
  };
  let mSolid = null, mGlass = null;
  kit.solidMat = () => mSolid || (mSolid = kit.uber());
  // Teilen sich mehrere InstancedMesh ein Material, müssen alle eine Farbe je Stück haben. Sonst bricht r128 ab
  kit.weiss = im => { im.instanceColor = new THREE.BufferAttribute(new Float32Array(im.instanceMatrix.count * 3).fill(1), 3); return im; };
  kit.glassMat = () => mGlass || (mGlass = new THREE.MeshStandardMaterial({color:0x9fc0d6, roughness:0.06, metalness:0, transparent:true, opacity:0.26, depthWrite:false, side:THREE.DoubleSide, envMapIntensity:1.6}));

  /* ---------- Formen. Jede gibt {p,n,uv,i} zurück, UV in Metern ---------- */
  const F = kit.form = {};
  F.box = function (w, h, d, b) {
    const X = w / 2, Y = h / 2, Z = d / 2; b = Math.min(b, X * 0.9, Y * 0.9, Z * 0.9); if (!(b > 0)) b = 0;
    const p = [], n = [], uv = [], i = [], x = X - b, y = Y - b, z = Z - b;
    const f = (nx, ny, nz, q, uvs) => { const s = p.length / 3; q.forEach((v, k) => { p.push(v[0], v[1], v[2]); n.push(nx, ny, nz); uv.push(uvs[k][0], uvs[k][1]); }); i.push(s, s + 1, s + 2, s, s + 2, s + 3); return s; };
    const px = f(1, 0, 0, [[X, -y, z], [X, -y, -z], [X, y, -z], [X, y, z]], [[-z, -y], [z, -y], [z, y], [-z, y]]);
    const nx = f(-1, 0, 0, [[-X, -y, -z], [-X, -y, z], [-X, y, z], [-X, y, -z]], [[-z, -y], [z, -y], [z, y], [-z, y]]);
    const py = f(0, 1, 0, [[-x, Y, z], [x, Y, z], [x, Y, -z], [-x, Y, -z]], [[-x, -z], [x, -z], [x, z], [-x, z]]);
    const ny = f(0, -1, 0, [[-x, -Y, -z], [x, -Y, -z], [x, -Y, z], [-x, -Y, z]], [[-x, -z], [x, -z], [x, z], [-x, z]]);
    const pz = f(0, 0, 1, [[-x, -y, Z], [x, -y, Z], [x, y, Z], [-x, y, Z]], [[-x, -y], [x, -y], [x, y], [-x, y]]);
    const nz = f(0, 0, -1, [[x, -y, -Z], [-x, -y, -Z], [-x, y, -Z], [x, y, -Z]], [[-x, -y], [x, -y], [x, y], [-x, y]]);
    if (b > 0) {
      const q = (a, c, e, g) => i.push(a, c, e, a, e, g), t = (a, c, e) => i.push(a, c, e);
      q(pz + 1, px, px + 3, pz + 2); q(px + 1, nz, nz + 3, px + 2); q(nz + 1, nx, nx + 3, nz + 2); q(nx + 1, pz, pz + 3, nx + 2);           // senkrechte Kanten
      q(pz + 3, pz + 2, py + 1, py); q(px + 3, px + 2, py + 2, py + 1); q(nz + 3, nz + 2, py + 3, py + 2); q(nx + 3, nx + 2, py, py + 3);   // oben
      q(ny + 3, ny + 2, pz + 1, pz); q(ny + 2, ny + 1, px + 1, px); q(ny + 1, ny, nz + 1, nz); q(ny, ny + 3, nx + 1, nx);                   // unten
      t(pz + 2, px + 3, py + 1); t(px + 2, nz + 3, py + 2); t(nz + 2, nx + 3, py + 3); t(nx + 2, pz + 3, py);
      t(pz + 1, ny + 2, px); t(px + 1, ny + 1, nz); t(nz + 1, ny, nx); t(nx + 1, ny + 3, pz);
    }
    return {p, n, uv, i};
  };
  // Drehkörper um die y Achse. prof: [[r, y], ...] von unten nach oben
  F.lathe = function (prof, seg, smooth) {
    const p = [], n = [], uv = [], i = [], m = prof.length; seg = seg || 16;
    const add = (a, b, na, nb, v0, v1) => {
      const s = p.length / 3;
      for (let k = 0; k <= seg; k++) { const an = k / seg * Math.PI * 2, c = Math.cos(an), q = Math.sin(an);
        p.push(a[0] * c, a[1], a[0] * q, b[0] * c, b[1], b[0] * q); n.push(na[0] * c, na[1], na[0] * q, nb[0] * c, nb[1], nb[0] * q);
        const R = Math.max(a[0], b[0]); uv.push(an * R, v0, an * R, v1); }
      for (let k = 0; k < seg; k++) { const o = s + k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    };
    const nr = []; for (let k = 0; k < m - 1; k++) { const dr = prof[k + 1][0] - prof[k][0], dy = prof[k + 1][1] - prof[k][1], l = Math.hypot(dr, dy) || 1; nr.push([dy / l, -dr / l]); }
    let v = 0;
    for (let k = 0; k < m - 1; k++) { const l = Math.hypot(prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]); let na = nr[k], nb = nr[k];
      if (smooth) { const av = (u, w) => { if (!u || !w || u[0] * w[0] + u[1] * w[1] < (smooth === true ? 0.3 : smooth)) return null; const x = u[0] + w[0], y = u[1] + w[1], q = Math.hypot(x, y) || 1; return [x / q, y / q]; }; na = av(nr[k - 1], nr[k]) || na; nb = av(nr[k], nr[k + 1]) || nb; }
      add(prof[k], prof[k + 1], na, nb, v, v + l); v += l; }
    return {p, n, uv, i};
  };
  F.cyl = function (r0, r1, len, seg, b, open) { // r0 unten, r1 oben
    const h = len / 2; b = Math.min(b || 0, Math.max(r0, r1) * 0.45, h * 0.45); const pr = [];
    if (!open) pr.push([0, -h]);
    if (b > 0) { pr.push([r0 - b, -h], [r0, -h + b], [r1, h - b], [r1 - b, h]); } else pr.push([r0, -h], [r1, h]);
    if (!open) pr.push([0, h]);
    return F.lathe(pr, seg || 16, b > 0 ? 0.6 : 0);
  };
  F.ball = function (r, seg, rows) { const pr = []; rows = rows || 8; for (let k = 0; k <= rows; k++) { const a = -Math.PI / 2 + k / rows * Math.PI; pr.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r]); } return F.lathe(pr, seg || 12, -1); };
  // Rohr entlang von Punkten [[x,y,z],...]
  F.tube = function (pts, r, o) {
    o = o || {}; const rad = o.rad || 6, V = pts.map(q => new THREE.Vector3(q[0], q[1], q[2]));
    const c = o.straight ? null : new THREE.CatmullRomCurve3(V, !!o.closed, 'centripetal'), P = c ? c.getPoints(o.seg || Math.max(6, pts.length * 4)) : V;
    const p = [], n = [], uv = [], i = []; let N = new THREE.Vector3(0, 1, 0), len = 0; const T = new THREE.Vector3(), B = new THREE.Vector3(), tmp = new THREE.Vector3();
    for (let k = 0; k < P.length; k++) {
      T.copy(P[Math.min(P.length - 1, k + 1)]).sub(P[Math.max(0, k - 1)]).normalize();
      if (Math.abs(N.dot(T)) > 0.98) N.set(1, 0, 0); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
      if (k) len += P[k].distanceTo(P[k - 1]);
      for (let j = 0; j <= rad; j++) { const a = j / rad * Math.PI * 2; tmp.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); p.push(P[k].x + tmp.x * r, P[k].y + tmp.y * r, P[k].z + tmp.z * r); n.push(tmp.x, tmp.y, tmp.z); uv.push(a * r, len); }
    }
    const w = rad + 1; for (let k = 0; k < P.length - 1; k++) for (let j = 0; j < rad; j++) { const a = k * w + j, b = a + w; i.push(a, a + 1, b, b, a + 1, b + 1); }
    return {p, n, uv, i};
  };
  // Platte aus einer Kontur. pts [[u,v],...], Dicke t. plane 'xz' liegt flach, 'xy' steht längs, 'zy' steht quer
  F.plate = function (pts, t, plane, bevel) {
    const s = new THREE.Shape(pts.map(q => new THREE.Vector2(q[0], q[1]))), g = new THREE.ExtrudeGeometry(s, {depth:Math.max(0.0001, t - 2 * (bevel || 0)), bevelEnabled:!!bevel, bevelThickness:bevel || 0, bevelSize:bevel || 0, bevelOffset:-(bevel || 0), bevelSegments:1, curveSegments:8});
    g.translate(0, 0, -(t - 2 * (bevel || 0)) / 2);
    if (plane === 'xz') g.rotateX(Math.PI / 2); else if (plane === 'zy') g.rotateY(-Math.PI / 2);
    return kit.fromGeo(g);
  };
  kit.fromGeo = function (g) {
    if (!g.attributes.normal) g.computeVertexNormals(); const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, p = [], n = [], uv = [], i = [];
    for (let k = 0; k < pa.count; k++) { p.push(pa.getX(k), pa.getY(k), pa.getZ(k)); n.push(na.getX(k), na.getY(k), na.getZ(k)); uv.push(ua ? ua.getX(k) : 0, ua ? ua.getY(k) : 0); }
    if (g.index) for (let k = 0; k < g.index.count; k++) i.push(g.index.getX(k)); else for (let k = 0; k < pa.count; k++) i.push(k);
    return {p, n, uv, i};
  };

  /* ---------- Batch ---------- */
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n3 = new THREE.Matrix3(), _c = new THREE.Color();
  function Batch() { this.solid = bucket(); this.glass = bucket(); this.stack = []; this.mat = null; }
  function bucket() { return {p:[], n:[], uv:[], c:[], m:[], i:[], x:null}; }
  kit.Batch = Batch;
  const AX = {x:[0, 0, -Math.PI / 2], y:[0, 0, 0], z:[Math.PI / 2, 0, 0]};
  Batch.prototype = {
    // Alles in fn wird zusätzlich verschoben und gedreht: b.at(x,y,z, {ry:1}, () => {...})
    at:function (x, y, z, r, fn) { if (typeof r === 'function') { fn = r; r = {}; } r = r || {}; const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.rx || 0, r.ry || 0, r.rz || 0, 'YXZ')), new THREE.Vector3(r.sx || r.s || 1, r.sy || r.s || 1, r.sz || r.s || 1)); this.stack.push(this.mat); this.mat = this.mat ? this.mat.clone().multiply(M) : M; fn(this); this.mat = this.stack.pop(); return this; },
    // Rohform einfügen. o: {m, rx, ry, rz, sx, sy, sz, dirt, glow, rough, metal, extra}
    add:function (f, x, y, z, color, o) {
      o = o || {}; const B = o.m === 'glass' ? this.glass : this.solid, base = B.p.length / 3, cl = CLS[o.m || 'paint'] || CLS.paint;
      const sx = o.sx || o.s || 1, sy = o.sy || o.s || 1, sz = o.sz || o.s || 1;
      _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(sx, sy, sz));
      if (this.mat) _m.premultiply(this.mat);
      _n3.getNormalMatrix(_m); const flip = _m.determinant() < 0; _c.set(color == null ? 0xffffff : color);
      const N = f.p.length / 3;
      for (let k = 0; k < N; k++) {
        _v.set(f.p[k * 3], f.p[k * 3 + 1], f.p[k * 3 + 2]).applyMatrix4(_m); B.p.push(_v.x, _v.y, _v.z);
        _v.set(f.n[k * 3], f.n[k * 3 + 1], f.n[k * 3 + 2]).applyMatrix3(_n3).normalize(); B.n.push(_v.x, _v.y, _v.z);
        B.uv.push(f.uv[k * 2] * (o.uvs || 1), f.uv[k * 2 + 1] * (o.uvs || 1)); B.c.push(_c.r, _c.g, _c.b);
        B.m.push(o.rough != null ? o.rough : cl[0], o.metal != null ? o.metal : cl[1], o.dirt != null ? o.dirt : cl[2], o.glow != null ? o.glow : cl[3]);
      }
      for (let k = 0; k < f.i.length; k += 3) { if (flip) B.i.push(base + f.i[k], base + f.i[k + 2], base + f.i[k + 1]); else B.i.push(base + f.i[k], base + f.i[k + 1], base + f.i[k + 2]); }
      if (o.extra) { B.x = B.x || {}; Object.keys(o.extra).forEach(key => { const v = o.extra[key], a = B.x[key] || (B.x[key] = {size:v.length, v:[]}); while (a.v.length < base * a.size) a.v.push(0); for (let k = 0; k < N; k++) for (let j = 0; j < a.size; j++) a.v.push(v[j]); }); }
      return this;
    },
    // Quader mit gefasten Kanten. Mitte bei x,y,z. o.b = Fase
    box:function (w, h, d, x, y, z, color, o) { o = o || {}; return this.add(F.box(w, h, d, o.b != null ? o.b : Math.min(0.025, Math.min(w, h, d) * 0.18)), x, y, z, color, o); },
    // Zylinder, Mitte bei x,y,z. o.axis 'x','y','z'. r oder [r unten, r oben]
    cyl:function (r, len, x, y, z, color, o) { o = Object.assign({}, o || {}); const a = AX[o.axis || 'y'], r0 = Array.isArray(r) ? r[0] : r, r1 = Array.isArray(r) ? r[1] : r;
      const f = F.cyl(r0, r1, len, o.seg || (Math.max(r0, r1) > 0.4 ? 24 : 12), o.b != null ? o.b : Math.min(0.015, Math.max(r0, r1) * 0.2), o.open);
      if (a[0] || a[2]) { this.at(x, y, z, {rx:o.rx, ry:o.ry, rz:o.rz}, b => { const q = Object.assign({}, o, {rx:a[0], ry:0, rz:a[2]}); b.add(f, 0, 0, 0, color, q); }); return this; }
      return this.add(f, x, y, z, color, o); },
    ball:function (r, x, y, z, color, o) { o = o || {}; return this.add(F.ball(r, o.seg, o.rows), x, y, z, color, o); },
    lathe:function (prof, x, y, z, color, o) { o = Object.assign({}, o || {}); const a = AX[o.axis || 'y'], f = F.lathe(prof, o.seg, o.smooth == null ? true : o.smooth);
      if (a[0] || a[2]) { this.at(x, y, z, {rx:o.rx, ry:o.ry, rz:o.rz}, b => b.add(f, 0, 0, 0, color, Object.assign({}, o, {rx:a[0], ry:0, rz:a[2]}))); return this; } return this.add(f, x, y, z, color, o); },
    // Rohr, Geländer, Kabel, Schlauch. o.straight = Ecken statt Bögen
    tube:function (pts, r, color, o) { o = o || {}; return this.add(F.tube(pts, r, o), 0, 0, 0, color, o); },
    // Gerade Stange von a nach b
    bar:function (a, b, r, color, o) { o = o || {}; return this.add(F.tube([a, b], r, {straight:true, rad:o.rad || 8}), 0, 0, 0, color, o); },
    // Balken mit Rechteck Querschnitt von a nach b
    beam:function (a, b, w, h, color, o) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), yaw = Math.atan2(-d.z, d.x), pit = Math.asin(kit.clamp(d.y / L, -1, 1)); return this.box(L, h, w, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, color, Object.assign({}, o || {}, {ry:yaw, rz:pit})); },
    plate:function (pts, t, x, y, z, color, o) { o = o || {}; return this.add(F.plate(pts, t, o.plane || 'xz', o.bevel), x, y, z, color, o); },
    geo:function (g, x, y, z, color, o) { return this.add(kit.fromGeo(g), x, y, z, color, o); },
    tris:function () { return (this.solid.i.length + this.glass.i.length) / 3; },
    geometry:function (which) {
      const B = which === 'glass' ? this.glass : this.solid, g = new THREE.BufferGeometry(), n = B.p.length / 3;
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(B.m, 4));
      if (B.x) Object.keys(B.x).forEach(k => { const a = B.x[k]; while (a.v.length < n * a.size) a.v.push(0); g.setAttribute(k, new THREE.Float32BufferAttribute(a.v, a.size)); });
      g.setIndex(B.i); g.computeBoundingSphere(); return g;
    },
    // Ergebnis: Mesh oder Gruppe mit festem Teil und Glas
    build:function (o) {
      o = o || {}; const out = [];
      if (this.solid.i.length) { const m = new THREE.Mesh(this.geometry(), o.mat || kit.solidMat()); m.castShadow = o.cast !== false; m.receiveShadow = o.receive !== false; out.push(m); }
      if (this.glass.i.length) { const m = new THREE.Mesh(this.geometry('glass'), kit.glassMat()); m.renderOrder = 3; out.push(m); }
      if (out.length === 1) { out[0].name = o.name || ''; return out[0]; }
      const g = new THREE.Group(); out.forEach(m => g.add(m)); g.name = o.name || ''; return g;
    }
  };

  /* ---------- Räder. Ein Zeichenaufruf je Fahrzeug, drehen und lenken ---------- */
  let wheelGeo = null;
  function wheelGeometry() {
    if (wheelGeo) return wheelGeo; const b = new Batch(), T = 0x17191b;
    // Radius 1, Breite 1, Achse z
    b.lathe([[0.60, -0.42], [0.80, -0.5], [0.93, -0.47], [1.0, -0.34], [1.0, -0.14], [0.955, -0.12], [0.955, -0.06], [1.0, -0.04], [1.0, 0.04], [0.955, 0.06], [0.955, 0.12], [1.0, 0.14], [1.0, 0.34], [0.93, 0.47], [0.80, 0.5], [0.60, 0.42]], 0, 0, 0, T, {axis:'z', seg:28, m:'rubber', smooth:0.75});
    b.lathe([[0.0, -0.20], [0.22, -0.22], [0.42, -0.10], [0.54, -0.16], [0.61, -0.43]], 0, 0, 0, 0xc9cfd4, {axis:'z', seg:20, m:'metal', smooth:0.6});
    b.lathe([[0.61, 0.43], [0.54, 0.16], [0.42, 0.10], [0.22, 0.22], [0.0, 0.20]], 0, 0, 0, 0xc9cfd4, {axis:'z', seg:20, m:'metal', smooth:0.6});
    [-1, 1].forEach(s => { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; b.cyl(0.05, 0.08, Math.cos(a) * 0.33, Math.sin(a) * 0.33, s * 0.19, 0x5a6066, {axis:'z', seg:6, m:'steel', b:0}); } b.cyl(0.11, 0.12, 0, 0, s * 0.24, 0x3a4046, {axis:'z', seg:10, m:'steel'}); });
    [0, 1, 2, 3, 4].forEach(k => { const a = k / 5 * Math.PI * 2 + 0.3; [-1, 1].forEach(s => b.cyl(0.055, 0.02, Math.cos(a) * 0.485, Math.sin(a) * 0.485, s * 0.135, 0x22262a, {axis:'z', seg:8, m:'matte', b:0})); });
    return wheelGeo = b.geometry();
  }
  /* list: [{x, y, z, r, w, steer, color}] Achse z, Fahrt nach +x. set(Weg in m, Lenkwinkel) */
  kit.wheels = function (list) {
    const im = kit.weiss(new THREE.InstancedMesh(wheelGeometry(), kit.solidMat(), list.length)), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), ez = new THREE.Vector3(0, 0, 1), ey = new THREE.Vector3(0, 1, 0);
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; let last = null;
    const set = (dist, steer) => { const key = dist + '|' + steer; if (key === last) return; last = key;
      list.forEach((w, i) => { q.setFromAxisAngle(ez, -dist / w.r + i * 0.7); qs.setFromAxisAngle(ey, w.steer ? steer * (w.steer === true ? 1 : w.steer) : 0); qs.multiply(q); M.compose(P.set(w.x, w.y != null ? w.y : w.r, w.z), qs, S.set(w.r, w.r, w.w)); im.setMatrixAt(i, M); }); im.instanceMatrix.needsUpdate = true; };
    set(0, 0); return {mesh:im, set};
  };

  /* ---------- Kleine Helfer ---------- */
  kit.sign = function (tex, w, h, o) { o = o || {}; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({map:tex, roughness:0.6, metalness:0, side:o.double ? THREE.DoubleSide : THREE.FrontSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2})); m.receiveShadow = true; return m; };
  kit.dispose = function (o) { o.traverse(c => { if (c.geometry && c.geometry !== wheelGeo) c.geometry.dispose(); }); };
})(typeof window !== 'undefined' ? window : this);
