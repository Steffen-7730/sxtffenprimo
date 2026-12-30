/* A300F.look: Licht, Himmel, Schatten, Farbwirkung und Qualität. Reines THREE r128. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {}; if (typeof THREE === 'undefined') { A.look = null; return; }
  const kit = A.kit;

  /* Sanfte Tonkurve nach Khronos PBR Neutral. Kräftige Farben wie Gelb und Rot bleiben, was sie sind. */
  const key = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  const hasCustom = chunk.indexOf(key) >= 0;
  if (hasCustom) THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace(key,
    'vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; const float sc = 0.76; const float ds = 0.15; float x = min(color.r, min(color.g, color.b)); float o = x < 0.08 ? x - 6.25 * x * x : 0.04; color -= o; float p = max(color.r, max(color.g, color.b)); if (p < sc) return color; float d = 1.0 - sc; float np = 1.0 - d * d / (p + d - sc); color *= np / p; float g = 1.0 - 1.0 / (ds * (p - np) + 1.0); return mix(color, vec3(np), g); }');

  // Stimmungen. sun: Richtung zur Sonne
  const MOODS = {
    tag:{zen:0x4c7eb4, hor:0xccd9e4, gnd:0x8d8f90, sunC:0xfff1dc, sunI:2.1, dir:[-0.42, 0.72, 0.56], envI:1.0, glow:0.9, cloud:0.55, fog:[170, 520], exp:0.80},
    abend:{zen:0x3d5f94, hor:0xf2c9a4, gnd:0x7a746f, sunC:0xffd8b0, sunI:2.1, dir:[-0.72, 0.36, 0.6], glow:1.3, cloud:0.5, fog:[150, 460], exp:0.92, envOf:'abendlicht'},
    abendlicht:{zen:0x4f73aa, hor:0xaeb6cc, gnd:0x6c6f78, sunC:0xffdcbc, dir:[-0.72, 0.36, 0.6], glow:0.7, cloud:0.4}, // nur Streulicht: kühle Schatten zur warmen Sonne
    nacht:{zen:0x060b16, hor:0x182338, gnd:0x15181d, sunC:0xe2ecff, sunI:0.62, dir:[-0.38, 0.82, 0.43], glow:0.0, cloud:0.12, fog:[120, 380], exp:1.0, envOf:'nachtlicht'},
    nachtlicht:{zen:0x424b5c, hor:0x78828e, gnd:0x7a756b, sunC:0xe2ecff, dir:[-0.38, 0.82, 0.43], glow:0.0, cloud:0.1}, // nur Streulicht: die Masten hellen die Schatten auf
    regen:{zen:0x75828e, hor:0xb3bec8, gnd:0x6d7276, sunC:0xe9f0f6, sunI:0.42, dir:[-0.3, 0.86, 0.4], envI:1.05, glow:0.1, cloud:1.0, fog:[90, 330], exp:1.0},
    studio:{zen:0x33475a, hor:0x1c2a37, gnd:0x0f171f, sunC:0xfff4e4, sunI:1.9, dir:[-0.42, 0.72, 0.56], envI:1.0, glow:0.0, cloud:0.0, fog:[150, 420], exp:0.80, envOf:'tag'}
  };
  const SKY_V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }';
  const SKY_F = [
    'uniform vec3 zen, hor, gnd, sunC, sunD; uniform float glow, cloud, disc, stars, grau; varying vec3 vD;',
    'float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }',
    'float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * ns(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }',
    'void main(){ vec3 d = normalize(vD); float h = d.y; vec3 c = mix(hor, zen, pow(clamp(h, 0.0, 1.0), 0.52));',
    ' c = mix(c, gnd, smoothstep(0.012 - disc * 0.072, -0.05 - disc * 0.2, h));', // im Bild bleibt der Horizont hell wie der Dunst
    ' float sd = max(0.0, dot(d, sunD)); c += sunC * glow * (0.22 * pow(sd, 8.0) + 0.55 * pow(sd, 90.0)) * smoothstep(-0.06, 0.06, h); c += sunC * disc * smoothstep(0.99955, 0.9998, sd) * 9.0;',
    ' if (h > 0.02 && cloud > 0.0){ vec2 q = d.xz / (h + 0.16) * 1.15; float f = fbm(q + 3.7); float g = fbm(q + 3.7 + sunD.xz * 0.16); float k = smoothstep(0.62 - cloud * 0.30, 0.92 - cloud * 0.22, f) * smoothstep(0.02, 0.22, h); vec3 cl = mix(hor * 0.72, vec3(1.02, 1.01, 1.0) * (0.55 + 0.6 * dot(hor, vec3(0.333))), clamp(0.62 + (f - g) * 2.6, 0.0, 1.0)); c = mix(c, cl, k * 0.86); }',
    ' if (stars > 0.0 && h > 0.05){ vec2 s = floor(d.xz / (h + 0.4) * 130.0); float r = h2(s); c += vec3(0.8, 0.88, 1.0) * step(0.9965, r) * stars * h2(s + 3.0) * smoothstep(0.05, 0.4, h); }',
    ' c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), grau); gl_FragColor = vec4(c, 1.0);',
    '#include <tonemapping_fragment>',
    '#include <encodings_fragment>', '}'].join('\n');
  function skyMesh(disc) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({vertexShader:SKY_V, fragmentShader:SKY_F, side:THREE.BackSide, depthWrite:false, fog:false,
      uniforms:{zen:{value:new THREE.Color()}, hor:{value:new THREE.Color()}, gnd:{value:new THREE.Color()}, sunC:{value:new THREE.Color()}, sunD:{value:new THREE.Vector3(0, 1, 0)}, glow:{value:1}, cloud:{value:0.5}, disc:{value:disc ? 1 : 0}, stars:{value:0}, grau:{value:disc ? 0 : 0.55}}}));
    m.frustumCulled = false; m.renderOrder = -100; return m;
  }
  function fillSky(m, M) { const u = m.material.uniforms; u.zen.value.set(M.zen); u.hor.value.set(M.hor); u.gnd.value.set(M.gnd); u.sunC.value.set(M.sunC); u.sunD.value.set(...M.dir).normalize(); u.glow.value = M.glow; u.cloud.value = M.cloud; }

  // Der Nebel wird in r128 erst nach Tonkurve und Farbraum gemischt. Darum bekommt er gleich die fertige Bildschirmfarbe
  function fogColor(out, M) {
    out.set(M.hor).multiplyScalar(M.exp); let r = out.r, g = out.g, b = out.b; const x = Math.min(r, g, b), o = x < 0.08 ? x - 6.25 * x * x : 0.04; r -= o; g -= o; b -= o; const p = Math.max(r, g, b);
    if (p >= 0.76) { const d = 0.24, np = 1 - d * d / (p + d - 0.76), k = np / p, w = 1 - 1 / (0.15 * (p - np) + 1); r = kit.mix(r * k, np, w); g = kit.mix(g * k, np, w); b = kit.mix(b * k, np, w); }
    return out.setRGB(r, g, b).convertLinearToSRGB();
  }

  function setup(renderer, scene, o) {
    o = Object.assign({quality:'hoch', mood:'tag'}, o || {});
    const L = {renderer, scene, quality:null, mood:null, night:0, wet:0, onMood:[], onQuality:[]};
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = hasCustom ? THREE.CustomToneMapping : THREE.LinearToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const sky = L.sky = skyMesh(true); scene.add(sky);
    const sun = L.sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true; sun.shadow.bias = -0.00035; sun.shadow.normalBias = 0.035; scene.add(sun, sun.target);
    const fill = L.fill = new THREE.DirectionalLight(0xe6edf6, 0.22); fill.position.set(30, 14, -40); scene.add(fill);
    scene.fog = new THREE.Fog(0xc9dbea, 170, 520);
    let pm = new THREE.PMREMGenerator(renderer), envs = {}; const envScene = new THREE.Scene(), envSky = skyMesh(false); envScene.add(envSky);
    const envFor = name => { if (envs[name]) return envs[name]; const M = MOODS[name]; fillSky(envSky, M); const tm = renderer.toneMapping; const rt = pm.fromScene(envScene, 0.03, 0.1, 1000); renderer.toneMapping = tm; return envs[name] = rt.texture; };

    L.setMood = function (name) {
      const M = MOODS[name] || MOODS.tag; L.mood = name; L.M = M; fillSky(sky, M); sky.material.uniforms.disc.value = name === 'tag' || name === 'abend' ? 1 : 0; sky.material.uniforms.stars.value = name === 'nacht' ? 0.9 : 0;
      sun.color.set(M.sunC); sun.intensity = M.sunI; L.dir = new THREE.Vector3(...M.dir).normalize(); if (scene.fog) { fogColor(scene.fog.color, M); scene.fog.near = M.fog[0]; scene.fog.far = M.fog[1]; }
      scene.environment = envFor(M.envOf || name); renderer.toneMappingExposure = M.exp; fill.intensity = name === 'nacht' ? 0.12 : name === 'regen' ? 0 : 0.22; L.night = name === 'nacht' ? 1 : name === 'abend' ? 0.35 : 0; L.wet = name === 'regen' ? 1 : 0;
      L.onMood.forEach(f => f(L)); L.dirty = true;
    };
    // Nach einem verlorenen Grafikspeicher sind die Umgebungsbilder leer
    L.neu = function () { envs = {}; pm = new THREE.PMREMGenerator(renderer); L.setMood(L.mood); };
    L.setQuality = function (q) {
      if (q === L.quality) return; L.quality = q; const hi = q === 'hoch', n = hi ? 2048 : 1024;
      renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, hi ? 2 : 1.5));
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } sun.shadow.mapSize.set(n, n); sun.shadow.radius = hi ? 2.2 : 1.4;
      L.onQuality.forEach(f => f(L)); L.dirty = true;
    };
    // Schattenfeld folgt dem Blick. dist = Abstand Kamera zu Ziel. Auf ganze Schattenpunkte gerundet, damit nichts flimmert
    const right = new THREE.Vector3(), up = new THREE.Vector3(), c = new THREE.Vector3(); let half = 0;
    L.follow = function (target, dist) {
      const want = kit.clamp(dist * 0.72, 9, L.quality === 'hoch' ? 74 : 52), step = Math.pow(1.35, Math.ceil(Math.log(want) / Math.log(1.35)));
      if (step !== half) { half = step; const s = sun.shadow.camera; s.left = s.bottom = -half; s.right = s.top = half; s.near = 5; s.far = 260; s.updateProjectionMatrix(); sun.shadow.normalBias = 0.012 + half * 0.0011; }
      const D = L.dir; right.crossVectors(new THREE.Vector3(0, 1, 0), D).normalize(); up.crossVectors(D, right); const tx = 2 * half / sun.shadow.mapSize.x;
      const a = Math.round(target.dot(right) / tx) * tx, b = Math.round(target.dot(up) / tx) * tx, d = target.dot(D);
      c.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up, b).addScaledVector(D, d); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(D, 120); sun.target.updateMatrixWorld();
      sky.position.copy(L.eye || target);
    };

    /* Weiche Kontaktschatten unter Füßen, Rädern und ULD. Ein Zeichenaufruf für alle */
    const bt = kit.canvasTex(64, 64, x => { const im = x.createImageData(64, 64); for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const u = Math.max(0, Math.abs(i - 31.5) / 32 - 0.45) / 0.55, v = Math.max(0, Math.abs(j - 31.5) / 32 - 0.45) / 0.55, r = Math.min(1, Math.hypot(u, v)), k = (j * 64 + i) * 4; im.data[k + 3] = 255 * Math.pow(1 - r, 1.7); } x.putImageData(im, 0, 0); }, {repeat:false, data:true});
    const MAX = 160, bg = new THREE.PlaneGeometry(1, 1); bg.rotateX(-Math.PI / 2);
    const bm = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({map:bt, color:0x000000, transparent:true, opacity:0.5, depthWrite:false, toneMapped:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-3}), MAX);
    bm.frustumCulled = false; bm.count = 0; bm.renderOrder = 1; scene.add(bm); const list = [], M4 = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
    L.blobs = {
      mesh:bm,
      // obj: Object3D. w, d: Größe in x und z des Objekts. o.y: Höhe über dem Nullpunkt, o.dx, o.dz: Versatz
      add(obj, w, d, o) { const b = Object.assign({obj, w, d, y:0, dx:0, dz:0}, o || {}); list.push(b); return b; },
      clear(f) { for (let i = list.length - 1; i >= 0; i--) if (!f || f(list[i])) list.splice(i, 1); },
      update() { let n = 0; for (const b of list) { if (n >= MAX) break; let v = b.off ? null : b.obj; while (v && v.visible && v.parent) v = v.parent; if (!v || !v.visible) continue;
        b.obj.updateWorldMatrix(true, false); P.set(b.dx, b.y, b.dz).applyMatrix4(b.obj.matrixWorld); E.setFromRotationMatrix(b.obj.matrixWorld, 'YXZ'); Q.setFromEuler(E.set(0, E.y, 0, 'YXZ')); P.y += 0.014; bm.setMatrixAt(n++, M4.compose(P, Q, S.set(b.w, 1, b.d))); }
        bm.count = n; bm.instanceMatrix.needsUpdate = true; }
    };
    L.tick = function (camera, target) { L.eye = camera.position; L.follow(target, camera.position.distanceTo(target)); L.blobs.update(); };
    L.setQuality(o.quality); L.setMood(o.mood); return L;
  }
  /* Dunkler Boden mit weichem Rand und feinem Raster. o: r Radius, weit halbe Breite vom Raster, raster Abstand, farbe, stark */
  function boden(o) {
    o = Object.assign({r:120, weit:100, raster:10, farbe:0x2b3a47, stark:0.16}, o || {}); const g = new THREE.Group();
    const t = kit.canvasTex(512, 512, x => { const r = x.createRadialGradient(256, 256, 20, 256, 256, 256); r.addColorStop(0, '#fff'); r.addColorStop(0.45, '#d8d8d8'); r.addColorStop(1, '#000'); x.fillStyle = r; x.fillRect(0, 0, 512, 512); }, {repeat:false, data:true});
    const m = new THREE.Mesh(new THREE.CircleGeometry(o.r, 64), new THREE.MeshStandardMaterial({color:o.farbe, roughness:0.86, metalness:0, transparent:true, alphaMap:t, depthWrite:false})); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.renderOrder = -2; g.add(m);
    const n = [], c = [], W = o.weit, lp = (a, b, k) => a + (b - a) * k, put = (a, b, d, e, s) => { for (let k = 0; k < 24; k++) [k / 24, (k + 1) / 24].forEach(u => { const x = lp(a, d, u), z = lp(b, e, u); n.push(x, W * 0.0001, z); c.push(0.62, 0.75, 0.86, kit.clamp(1 - Math.hypot(x, z) / (W * 1.05), 0, 1) * s); }); };
    for (let k = -Math.round(W / o.raster); k * o.raster <= W + 1e-6; k++) { put(k * o.raster, -W, k * o.raster, W, o.stark); put(-W, k * o.raster, W, k * o.raster, o.stark); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(n, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); const l = new THREE.LineSegments(q, new THREE.LineBasicMaterial({vertexColors:true, transparent:true, depthWrite:false, toneMapped:false})); l.renderOrder = -1; g.add(l); return g;
  }
  /* Warme Luft hinter Triebwerken und über einem Auspuff. Das fertige Bild wird dort leicht verzerrt gezeichnet, die Kopie davon entsteht direkt davor.
     set(i, Ort, Richtung mal Länge, Radius vorn, Radius hinten, Stärke in m) */
  function waerme(n) {
    const p = [], e = [], ix = [], N = 10; for (let i = 0; i < n; i++) for (let k = 0; k <= N; k++) { p.push(0, 0, 0, 0, 0, 0); e.push(k / N, -1, i, k / N, 1, i); if (k < N) { const o = (i * (N + 1) + k) * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 3)); g.setIndex(ix);
    const V = () => Array.from({length:n}, () => new THREE.Vector3()), U = {tB:{value:null}, uB:{value:new THREE.Vector2(1, 1)}, uT:{value:0}, uP:{value:V()}, uD:{value:V()}, uR:{value:V()}};
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({depthWrite:false, transparent:true, side:THREE.DoubleSide, uniforms:U,
      vertexShader:'attribute vec3 aE; uniform vec3 uP[' + n + '], uD[' + n + '], uR[' + n + ']; varying vec3 vE; varying vec2 vK; void main() { int i = int(aE.z + 0.5); vec3 P = uP[i], D = uD[i], R = uR[i]; vec4 v = viewMatrix * vec4(P + D * aE.x, 1.0); vec3 a = normalize((viewMatrix * vec4(D, 0.0)).xyz), s = cross(a, normalize(v.xyz)); float l = length(s), r = mix(R.x, R.y, aE.x); v.xyz += s / max(l, 0.05) * aE.y * r; vK = vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * 0.5 * R.z * smoothstep(0.06, 0.3, l) / max(0.5, -v.z); vE = vec3(aE.x * length(D), aE.y * r, aE.x + float(i) * 7.0); gl_Position = R.z > 0.0 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0); vE.y = aE.y; }',
      fragmentShader:'uniform sampler2D tB; uniform vec2 uB; uniform float uT; varying vec3 vE; varying vec2 vK; void main() { float s = fract(vE.z / 7.0) * 7.0, i = vE.z - s, y = vE.y * 3.0 + i, x = vE.x, q = 1.0 - vE.y * vE.y, k = q * q * smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.35, 1.0, s)); vec2 o = vec2(sin(x * 7.3 - uT * 31.0 + 1.7 * sin(y * 1.9 + uT * 5.0)) + 0.6 * sin(x * 13.1 - uT * 53.0 + y * 3.1), sin(x * 6.1 - uT * 27.0 + y * 2.3) + 0.6 * sin(x * 15.7 - uT * 61.0 - y * 2.7)) * vK * k * 0.6; vec2 f = gl_FragCoord.xy * uB; gl_FragColor = vec4(0.5 * (texture2D(tB, f + o).rgb + texture2D(tB, f + o * 0.5).rgb), 1.0); }'}));
    m.frustumCulled = false; m.renderOrder = 15; m.visible = false; m.name = 'waerme'; let b = null; const q = new THREE.Vector2(), null2 = new THREE.Vector2();
    m.onBeforeRender = r => { r.getDrawingBufferSize(q); if (!b || b.image.width !== q.x || b.image.height !== q.y) { if (b) b.dispose(); b = new THREE.DataTexture(null, q.x, q.y, THREE.RGBFormat); b.minFilter = b.magFilter = THREE.LinearFilter; b.generateMipmaps = false; b.needsUpdate = true; U.tB.value = b; U.uB.value.set(1 / q.x, 1 / q.y); } r.copyFramebufferToTexture(null2, b); };
    return {mesh:m, uhr:U.uT, set(i, p, d, r0, r1, s) { U.uP.value[i].copy(p); U.uD.value[i].copy(d); U.uR.value[i].set(r0, r1, s); }};
  }
  A.look = {setup, boden, waerme, MOODS};
})(typeof window !== 'undefined' ? window : this);
