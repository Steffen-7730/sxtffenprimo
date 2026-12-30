/* A300F.cargo3d: ULD, Fracht, Netz, Gurte, Container und lose Stücke. Reines THREE r128, baut auf kit.js auf.
   ULD Raum: Mitte der Grundfläche ist der Nullpunkt, Länge entlang x, y = 0 ist die Unterkante.
   Eine ULD besteht aus höchstens zwei Meshes. fest: alles Deckende, wirft Schatten. fein: Netz, Folie und Etiketten.
   position ist immer die fertige Endlage. aZ und aT sagen dem Shader, woher und wann eine Ecke kommt, aS beschreibt die Oberfläche. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {}, kit = A.kit;
  if (typeof THREE === 'undefined' || !kit) { A.cargo3d = null; return; }
  const MOD = A.cargo3d = {}, clamp = kit.clamp, PI = Math.PI;
  const sm = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const _c = new THREE.Color(), fcache = {}, lin = h => fcache[h] || (_c.set(h), fcache[h] = [_c.r, _c.g, _c.b]);
  const ART = MOD.ARTEN = {
    gen:{code:'GEN', name:'General Cargo', farbe:'#4F86E8'}, xps:{code:'XPS', name:'Express', farbe:'#F2B200'}, dgr:{code:'DGR', name:'Gefahrgut', farbe:'#E23B3B'}, uld:{code:'ULD', name:'ULD leer', farbe:'#9AA6B2'},
    per:{code:'PER', name:'Verderblich', farbe:'#2BB673'}, avi:{code:'AVI', name:'Lebende Tiere', farbe:'#B27B46'}, mal:{code:'MAL', name:'Post', farbe:'#9B6BD3'}
  };
  // Zeiten beim Sichern (setSecure): Folie oder Haube, Netz, Gurte
  const T_FOLIE = 0.3, T_NETZ = [0.28, 0.66], T_GURT = 0.62;

  /* ---------- Shader: Bewegung. Gilt für fest, fein und den Schatten ---------- */
  // aT.x: 0 fest, 1 Stück, 2 Gurt, 3 Haube, 4 Plane, 5 Tür, 6 Wartepalette, 7 Netz, 8 Folie, 9 Etikett am Netz
  const BEW = `
attribute vec4 aZ; attribute vec4 aT; uniform float uK, uS; uniform vec4 uW, uH[8];
float flug() { return clamp((uK - aT.y) * uW.x, 0.0, 1.0); } // uK Anteil vom Aufbau, aT.y Start vom Stück, 1 / uW.x Dauer vom Flug
vec3 weg(vec4 o, float e, float h) {
  if (uW.w < 0.5) { vec3 r = o.xyz * (1.0 - smoothstep(0.18, 0.82, e)); r.y = mix(mix(o.y, h, smoothstep(0.0, 0.32, e)), 0.0, smoothstep(0.68, 1.0, e)); return r; } // Palette: anheben, im Bogen hinüber, absetzen
  float lz = uW.w > 1.5 ? o.z : uW.z; // Container: anheben, außen herum vor die offene Seite, absenken, hinein
  return vec3(mix(mix(o.x, o.w, smoothstep(0.24, 0.58, e)), 0.0, smoothstep(0.76, 1.0, e)),
    mix(mix(mix(o.y, h, smoothstep(0.0, 0.16, e)), uW.y, smoothstep(0.50, 0.72, e)), 0.0, smoothstep(0.92, 1.0, e)),
    mix(mix(o.z, lz, smoothstep(0.10, 0.30, e)), 0.0, smoothstep(0.54, 0.76, e)));
}
vec3 dreh(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
float winkel() { // Drehung um die Hochachse: Tür am Scharnier, Stück in der Hand oder quer gestapeltes Stück auf dem Weg
  if (aT.x > 4.5 && aT.x < 5.5) return aZ.z * (1.0 - smoothstep(0.0, 1.0, uS));
  if (aT.x > 0.5 && aT.x < 1.5) { if (aT.y < -0.5) return uH[int(-aT.y - 0.5)].w; if (uW.w < 0.5 && aZ.w > 0.5) return 1.5708 * (1.0 - smoothstep(0.18, 0.82, flug())); }
  return 0.0;
}
vec3 bewege(vec3 p) {
  float ar = aT.x;
  if (ar < 0.5) return p;
  if (ar < 1.5) { float w = winkel(); if (aT.y < -0.5) return aZ.xyz + dreh(p - aZ.xyz, w) + uH[int(-aT.y - 0.5)].xyz; if (w > 0.0) p = dreh(p, w); return p + weg(aZ, flug(), aT.z); }
  if (ar < 2.5) return uS <= aT.z ? vec3(0.0) : p + aZ.xyz * (1.0 - smoothstep(0.86, 1.0, uS));
  if (ar < 3.5) { if (uS <= aT.y) return vec3(0.0); float e = smoothstep(aT.y, aT.z, uS); vec3 r = p + aZ.xyz * (1.0 - e); r.xz *= smoothstep(0.0, 0.3, e); return r; }
  if (ar < 4.5) return p + aZ.xyz * (1.0 - smoothstep(0.0, 1.0, uS));
  if (ar < 5.5) { vec3 h = vec3(aZ.x, 0.0, aZ.y); return h + dreh(p - h, winkel()); }
  if (ar < 6.5) return uK >= aT.y ? vec3(0.0) : p - vec3(0.0, 0.35 * smoothstep(aT.y - aT.z, aT.y, uK), 0.0);
  if (ar < 7.5) { float v = clamp((uS - ${T_NETZ[0].toFixed(3)}) / ${(T_NETZ[1] - T_NETZ[0]).toFixed(3)}, 0.0, 1.0); if (v >= 1.0) return p;
    // Oben ausbreiten und auflegen. aZ.xyz zeigt zur Kante der Ladung, aZ.w ist die Länge der Seite, aT.y der Weg ab der Kante, aT.z die Höhe beim Ausbreiten
    float b = smoothstep(0.0, 0.34, v), t = smoothstep(0.16, 0.58, v), z = smoothstep(0.26, 1.0, v), r = aZ.w > 0.01 ? clamp((aT.y - aZ.w * (1.0 - z)) / max(aT.y, 0.001), 0.0, 1.0) : 1.0; vec3 e = p + aZ.xyz, n = vec3(normal.x, 0.0, normal.z);
    vec3 k = vec3(e.x * mix(0.42, 1.0, b), mix(aT.z + 0.3 * (1.0 - b) + 0.05 * sin(e.x * 5.0 + e.z * 4.0 + v * 9.0), e.y, t), e.z * mix(0.42, 1.0, b));
    // Seiten: der Saum geht voran, der Rest liegt so lange gefaltet an der Kante
    return k - aZ.xyz * r + (1.0 - r) * (n * (0.03 + 0.05 * fract(aT.y * 1.7)) - vec3(0.0, 0.10 * fract(aT.y * 2.3), 0.0)) + n * 0.07 * sin(3.14159 * r) * (1.0 - z); }
  return p;
}
`;
  const FLAECHE = ' vec3 an = abs(normal); float fa = an.y > 0.72 ? 1.0 : an.x > 0.72 ? 2.0 : 3.0;';
  const FARBE = ' if (aT.w > 0.5) vColor.rgb = (aT.w > 1.5 ? uI : uF) * color; float wi = winkel(); if (wi != 0.0) vNormal = normalize(normalMatrix * dreh(normal, wi));';

  /* ---------- Shader: Oberflächen fürs Feste. q ist die Lage auf der Fläche in m, h die halbe Größe ---------- */
  const F_KOPF = `
varying vec4 vF; varying vec4 vL; varying float vX;
float li(float d, float w, float px) { return clamp((w - abs(d)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px + 0.1); }
float hs(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
`;
  const F_FEST = `
 if (vX < 0.0) discard;
 float lk = vL.x, fa = vL.y, sd = vL.z, rR = 0.5, rM = 0.0, rW = 0.0; vec2 bm = vec2(0.0);
 if (lk > 0.5) {
  vec3 K = diffuseColor.rgb; vec2 q = vF.xy, h = vF.zw, eD = h - abs(q);
  float px = max(length(dFdx(q)), length(dFdy(q))) + 1e-5, nah = clamp(0.012 / px, 0.0, 1.0), ed = min(eD.x, eD.y), rk = 0.0, fu = 0.0;
  if (lk < 1.5) { // Karton: Klebeband, Naht, Wellpappe
    rk = 0.009; fu = 0.5; float s = fa < 1.5 ? (h.x > h.y ? q.y : q.x) : abs(fa - vL.w) < 0.5 ? q.x : 9.0;
    float tp = li(s, 0.027, px) * (fa < 1.5 ? 1.0 : clamp((abs(q.y) - h.y + 0.085) / px + 0.5, 0.0, 1.0));
    K *= 0.92 + 0.16 * texture2D(tDetail, vec2(q.x * 0.11, q.y * 1.7) + sd * 5.0).g; K = mix(K, K * vec3(1.14, 1.04, 0.86) + vec3(0.04, 0.032, 0.014), tp); rR = 0.34; rW = tp * 0.9;
    if (fa < 1.5) K *= 1.0 - 0.55 * li(s, 0.0016, px);
  } else if (lk < 2.5) { // Holzkiste: Bretter und Rahmen
    rk = 0.006; fu = 0.45; bool ho = fa < 1.5 && h.y > h.x; vec2 w = ho ? q.yx : q, hw = ho ? h.yx : h; float t = (w.y + hw.y) / 0.13, f = fract(t), ra = 0.085, id = floor(t); vec2 g = w;
    bool rd = ed < ra; if (rd) { bool st = eD.x < eD.y; id = st ? 40.0 + sign(q.x) : 50.0 + sign(q.y); g = st ? q.yx : q; }
    float z = hs(id + sd * 57.0); K *= 0.66 + 0.30 * z + 0.42 * texture2D(tDetail, vec2(g.x * 0.16, g.y * 2.3) + z * 3.0).g;
    if (!rd) K *= 0.80 * (1.0 - 0.7 * li(min(f, 1.0 - f) * 0.13, 0.004, px)); K *= 1.0 - 0.55 * li(ed - ra - 0.008, 0.010, px);
    if (rd) { vec2 nn = (vec2(1.0) - smoothstep(vec2(0.0), vec2(0.008), abs(eD - ra))) * step(eD, vec2(ra)); bm -= nn * sign(q) * 0.6; }
  } else if (lk < 3.5) { // Styropor
    rk = 0.015; fu = 0.42; if (fa > 1.5) { float l = q.y - h.y * 0.5; K *= 1.0 - 0.42 * li(l, 0.004, px); } K *= 0.95 + 0.08 * texture2D(tDetail, q * 5.0 + sd).g;
  } else if (lk < 4.5) { // Kunststoffkiste mit Rippen, Rand und Griff
    rk = 0.012; fu = 0.5; if (fa > 1.5) { float r = fract(q.x / 0.09) - 0.5, u = step(q.y, h.y - 0.075); bm.x += r * 0.7 * u; K *= 1.0 - 0.22 * u * smoothstep(0.38, 0.5, abs(r)) * nah - 0.35 * li(q.y - h.y + 0.075, 0.005, px);
      if (abs(fa - vL.w) < 0.5) K = mix(K, vec3(0.02), li(q.x, 0.055, px) * li(q.y - h.y + 0.125, 0.017, px)); }
  } else if (lk < 5.5) { // Blech mit Sicken, Nieten und Dellen
    fu = 0.2; vec2 o = q * 0.12 + sd * 9.0; float b0 = texture2D(tDetail, o).g; bm += vec2(b0 - texture2D(tDetail, o + vec2(0.008, 0.0)).g, b0 - texture2D(tDetail, o + vec2(0.0, 0.008)).g) * 0.4; K *= 0.95 + 0.10 * b0;
    float s = (fract(q.x / 0.24 + 0.5) - 0.5) * 0.24, c = step(0.06, eD.y) * step(0.05, eD.x) * nah; bm.x += clamp(s / 0.010, -1.0, 1.0) * (1.0 - smoothstep(0.012, 0.022, abs(s))) * 0.5 * c; K *= 1.0 - 0.10 * (1.0 - smoothstep(0.012, 0.026, abs(s))) * c;
    vec2 n = eD.y < eD.x ? vec2(mod(q.x, 0.07) - 0.035, eD.y - 0.022) : vec2(mod(q.y, 0.07) - 0.035, eD.x - 0.022); float d = length(n); K *= 1.0 - 0.4 * (smoothstep(0.003, 0.007, d) - smoothstep(0.007, 0.011, d)) * nah;
  } else if (lk < 6.5) { // Lamellen
    float f = fract(q.y / 0.034), m = clamp(0.017 / px - 0.6, 0.0, 1.0); K *= mix(0.62, 0.16 + 0.84 * smoothstep(0.2, 0.85, f), m); bm.y += (f - 0.5) * 0.8 * m; fu = 0.4;
  } else if (lk < 7.5) { // Thermohaube, gesteppt
    vec2 f = fract(q / 0.26) - 0.5; float n = 0.13 - max(abs(f.x), abs(f.y)) * 0.26; bm += f * 1.1 * nah; vec2 o = q * 0.9 + sd; float b0 = texture2D(tDetail, o).g; bm += vec2(b0 - texture2D(tDetail, o + vec2(0.012, 0.0)).g, b0 - texture2D(tDetail, o + vec2(0.0, 0.012)).g) * 2.2; K *= (0.86 + 0.2 * b0) * (1.0 - 0.3 * li(n, 0.006, px)); rR = 0.30; rM = 0.88; rW = 1.0;
  } else if (lk < 8.5) { // Plane mit Falten und Gurten
    bm.x += (sin(q.x * 17.0 + sin(q.y * 3.0) * 1.2) * 0.16 + sin(q.x * 41.0 + q.y * 5.0) * 0.06); K *= 0.93 + 0.07 * sin(q.x * 17.0 + sin(q.y * 3.0) * 1.2);
    float g = max(max(li(abs(q.x) - h.x * 0.5, 0.024, px), li(q.y - h.y * 0.42, 0.024, px)), li(q.y + h.y * 0.42, 0.024, px)); K = mix(K, vec3(0.62, 0.64, 0.65), g); K *= 1.0 - 0.3 * (max(max(li(abs(q.x) - h.x * 0.5, 0.030, px), li(q.y - h.y * 0.42, 0.030, px)), li(q.y + h.y * 0.42, 0.030, px)) - g);
  } else if (lk < 9.5) { // Tierbox: Luftschlitze
    rk = 0.014; fu = 0.4; if (fa > 1.5) { vec2 s = vec2(mod(q.x + 0.03, 0.06) - 0.03, q.y - h.y * 0.1); float b = li(s.x, 0.010, px) * li(s.y, min(0.05, h.y * 0.42), px) * step(0.05, eD.x); K = mix(K, vec3(0.015), b); }
  } else if (lk < 10.5) { // Gittertür
    vec2 g = 0.0225 - abs(fract(q / 0.045) - 0.5) * 0.045; float c = max(max(li(g.x, 0.0026, px), li(g.y, 0.0026, px)), li(ed, 0.022, px)); K = mix(vec3(0.010, 0.011, 0.012), vec3(0.50, 0.53, 0.55), c); rR = 0.35; rM = 0.6 * c; rW = 1.0;
  } else if (lk < 11.5) { // Aluplatte mit Laufspuren
    K *= 0.80 + 0.42 * texture2D(tDetail, vec2(q.x * 0.17, q.y * 2.6) + sd).g;
  } else if (lk < 12.5) { // glatte Haut vom Kühlcontainer
    rk = 0.010; fu = 0.22; float s = (fract(q.x / 0.62 + 0.5) - 0.5) * 0.62; K *= 1.0 - 0.16 * li(s, 0.004, px) * step(0.05, ed);
  } else if (lk < 13.5) { // Fass: zwei Sicken
    float d = min(abs(q.y - h.y * 0.34), abs(q.y - h.y * 0.67)), si = abs(q.y - h.y * 0.34) < abs(q.y - h.y * 0.67) ? sign(q.y - h.y * 0.34) : sign(q.y - h.y * 0.67); bm.y += si * smoothstep(0.0, 0.010, d) * (1.0 - smoothstep(0.014, 0.026, d)) * 0.95 * nah; K *= 1.0 - 0.22 * (1.0 - smoothstep(0.012, 0.030, d)) * nah;
  } else if (lk < 14.5) { // Kanister: geprägtes Feld
    rk = 0.03; fu = 0.4; float d = ed - 0.045; bm += sign(q) * step(eD.yx, eD.xy) * (1.0 - smoothstep(0.0, 0.010, abs(d))) * -0.5 * nah; K *= 1.0 - 0.15 * li(d, 0.005, px);
  } else if (lk < 15.5) { // Gurtband
    float r = abs(q.x) / h.x; K *= 0.90 + 0.10 * cos(q.x * 700.0) * nah; K *= 1.0 - 0.28 * li((r - 0.78) * h.x, 0.0022, px); K *= 1.0 - 0.10 * sin(q.y * 420.0) * nah * step(r, 0.74);
  } else if (lk < 16.5) { // Sack
    vec2 o = q * vec2(0.55, 0.30) + sd * 7.0; float b0 = texture2D(tDetail, o).g; bm += vec2(b0 - texture2D(tDetail, o + vec2(0.012, 0.0)).g, b0 - texture2D(tDetail, o + vec2(0.0, 0.012)).g) * 3.2; K *= 0.72 + 0.5 * b0;
  } else if (lk < 17.5) { // Brett
    bool ho = h.y > h.x; vec2 w = ho ? q.yx : q; float z = hs(sd * 91.0); K *= 0.70 + 0.28 * z + 0.42 * texture2D(tDetail, vec2(w.x * 0.16, w.y * 2.3) + z * 3.0).g; fu = 0.3; rk = 0.004;
  } else if (lk < 18.5) { // Randprofil mit Lochreihe
    vec2 c = vec2(mod(q.x, 0.05) - 0.025, q.y); K *= 1.0 - 0.72 * (1.0 - smoothstep(0.007, 0.007 + px, length(c))) * min(1.0, 0.02 / px);
  }
  if (rk > 0.0) bm += (vec2(1.0) - smoothstep(vec2(0.0), vec2(rk), eD)) * sign(q) * 0.75 * nah;
  if (fu > 0.0) K *= 1.0 - fu * (1.0 - smoothstep(0.0, max(0.011, px * 0.8), ed)) * min(1.0, 0.05 / px);
  diffuseColor.rgb = K;
 }
`;
  const F_NORMAL = `
 if (lk > 0.5) {
  vec3 a0 = dFdx(-vViewPosition), a1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vF.xy), s1 = dFdy(vF.xy); float de = s0.x * s1.y - s1.x * s0.y;
  if (abs(de) > 1e-13) { vec3 T = normalize((a0 * s1.y - a1 * s0.y) * sign(de)), B = normalize((a1 * s0.x - a0 * s1.x) * sign(de)); normal = normalize(normal + T * bm.x + B * bm.y); }
  roughnessFactor = mix(roughnessFactor, rR, rW); metalnessFactor = mix(metalnessFactor, rM, rW);
 }
`;
  /* ---------- Shader: Netz, Folie und Etiketten ---------- */
  const F_KOPF2 = `
varying vec4 vF; varying vec3 vL; uniform float uS; uniform float uN;
float seil(float d, float w, float px) { return clamp((w - d) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px); }
`;
  const F_FEIN = `
 float ar = vL.x, hoehe = 0.0, rR = 0.5, rW = 0.0, glanz = 0.0; vec2 bm = vec2(0.0);
 if (ar > 6.5 && ar < 7.5) { // Netz: Rauten aus Seil mit Knoten, dazu ein weicher dunkler Saum als Kontaktschatten
  float v = (uS - ${T_NETZ[0].toFixed(3)}) / ${(T_NETZ[1] - T_NETZ[0]).toFixed(3)}; if (v <= 0.0) discard;
  float a = vF.x + vF.y, b = vF.x - vF.y, wn = clamp(uN - 1.0, 0.0, 1.0), da = (0.5 - abs(fract(a) - 0.5)) * vF.z, db = (0.5 - abs(fract(b) - 0.5)) * vF.z;
  float pa = length(vec2(dFdx(a), dFdy(a))) * vF.z + 1e-5, pb = length(vec2(dFdx(b), dFdy(b))) * vF.z + 1e-5, pr = length(vec2(dFdx(vF.w), dFdy(vF.w))) + 1e-5, p = max(pa, pb), w = max(0.0062, 0.55 * p * wn); // uN über 1: Seile mindestens so breit, dass man sie sieht
  float ca = seil(da, w, pa), cb = seil(db, w, pb), cr = seil(vF.w, max(0.010, 0.9 * pr * wn), pr), kn = 1.0 - smoothstep(w * 1.9 - p * 0.5, w * 1.9 + p * 0.5, length(vec2(da, db)));
  float c = max(max(ca, cb), max(cr, kn * min(1.0, 0.03 / p))), mi = min(min(da, db), vF.w - 0.004), ho = (1.0 - smoothstep(w * 0.5, w + 0.026, mi)) * 0.42 * clamp(0.02 / p, 0.0, 1.0), al = c + ho * (1.0 - c);
  float nah = clamp(0.006 / p, 0.0, 1.0), laengs = da < db ? b : a; float dr = sin((laengs * vF.z + min(da, db) * 0.8) * 300.0); diffuseColor.rgb *= 1.0 + (0.22 * dr - 0.35 * pow(clamp(min(da, db) / w, 0.0, 1.0), 2.0)) * nah;
  hoehe = nah * w * sqrt(max(0.0, 1.0 - pow(min(1.0, min(da, db) / w), 2.0))) * 0.9;
  diffuseColor.rgb *= c / max(al, 1e-3); diffuseColor.a = al * smoothstep(0.0, 0.12, v) * mix(mix(0.35, 1.0, clamp(0.012 / p, 0.0, 1.0)), 1.0, wn); // aus der Ferne tritt das Netz zurück
 } else if (ar > 7.5 && ar < 8.5) { // Folie: wickelt sich in Bahnen von unten nach oben
  float P = uS / ${T_FOLIE.toFixed(3)} * vL.z, m = floor(P - vF.z), g = 0.30; if (uS <= 0.0 || (uS < ${T_FOLIE.toFixed(3)} && (m < 0.0 || vF.w > g * (m + vF.z) + 0.46))) discard;
  vec2 q = vF.xy; float n0 = texture2D(tDetail, vec2(q.x * 0.10, q.y * 0.75 + q.x * 0.04)).g, n1 = texture2D(tDetail, vec2(q.x * 0.10 + 0.004, q.y * 0.75 + q.x * 0.04)).g, n2 = texture2D(tDetail, vec2(q.x * 0.10, q.y * 0.75 + q.x * 0.04 + 0.012)).g; bm = vec2(n0 - n1, n0 - n2) * 1.5;
  float ba = abs(fract((vF.w - g * vF.z) / g) - 0.5) * g, px = length(vec2(dFdx(vF.w), dFdy(vF.w))) + 1e-5; diffuseColor.a = 0.05 + 0.07 * smoothstep(0.5, 0.75, n0) + 0.13 * seil(ba, 0.004, px); rR = 0.13; rW = 1.0; glanz = 0.8;
 } else if (ar > 8.5) { float v = smoothstep(0.96, 0.995, uS); // Etikett erst, wenn die Gurte straff sind
  if (v <= 0.0) discard; diffuseColor.a *= v; }
 diffuseColor.a *= min(uN, 1.0); if (diffuseColor.a < 0.004) discard; // uN blendet mit der Entfernung
`;
  const F_NORMAL2 = `
 if (hoehe > 0.0 || rW > 0.0) {
  vec3 a0 = dFdx(-vViewPosition), a1 = dFdy(-vViewPosition); vec3 qa = cross(a1, normal), qb = cross(normal, a0); float de = dot(a0, qa);
  if (rW > 0.0) { vec2 s0 = dFdx(vF.xy), s1 = dFdy(vF.xy); float e = s0.x * s1.y - s1.x * s0.y; if (abs(e) > 1e-13) { vec3 T = normalize((a0 * s1.y - a1 * s0.y) * sign(e)), B = normalize((a1 * s0.x - a0 * s1.x) * sign(e)); normal = normalize(normal + T * bm.x + B * bm.y); } }
  else { vec3 g = sign(de) * (dFdx(hoehe) * qa + dFdy(hoehe) * qb); normal = normalize(abs(de) * normal - g); }
  roughnessFactor = mix(roughnessFactor, rR, rW);
 }
`;
  const F_GLANZ = ' if (glanz > 0.0) { vec3 sp = reflectedLight.directSpecular * 0.3 + reflectedLight.indirectSpecular * 0.15; diffuseColor.a = clamp(diffuseColor.a + max(0.0, max(sp.r, max(sp.g, sp.b)) - 0.02) * glanz * min(uN, 1.0), 0.0, 0.92); }\n'; // Glanz nur schwach, sonst liegt ein weißer Schleier auf der Fracht

  // Material aus dem Baukasten holen und die eigenen Oberflächen einhängen. Alle ULD teilen sich die Programme
  function stoffFest(uni) {
    const m = kit.uber({key:'c3f', defs:BEW + 'attribute vec4 aS; uniform vec3 uF, uI; varying vec4 vF; varying vec4 vL; varying float vX;', uniforms:uni, vert:' transformed = bewege(transformed);' + FLAECHE + FARBE +
      ' vF = vec4(uv, fa < 1.5 ? aS.xz : fa < 2.5 ? aS.zy : aS.xy); float se = fract(aS.w); vL = vec4(floor(aS.w + 0.001), fa, se, aS.x > aS.z ? 2.0 : 3.0); vDuv = uv + se * vec2(7.3, 3.1); vX = aT.x > 1.5 && aT.x < 2.5 ? (uS - aT.z) / 0.18 - aT.y : 1.0;'});
    haenge(m, 'cargo fest', F_KOPF, F_FEST, F_NORMAL, ''); return m;
  }
  function stoffFein(uni) {
    const m = kit.uber({key:'c3n', map:atlas(), transparent:true, depthWrite:false, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2, defs:BEW + 'attribute vec4 aS; uniform vec3 uF, uI; varying vec4 vF; varying vec3 vL;', uniforms:uni,
      vert:' transformed = bewege(transformed);' + FARBE + ' vF = aS; vL = aT.xyz;'});
    haenge(m, 'cargo fein', F_KOPF2, F_FEIN, F_NORMAL2, F_GLANZ); return m;
  }
  function haenge(m, key, kopf, farbe, normal, glanz) {
    const vor = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { vor(sh, r); sh.fragmentShader = sh.fragmentShader.replace('void main() {', kopf + 'void main() {').replace('#include <alphamap_fragment>', farbe + '#include <alphamap_fragment>').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + glanz); };
    m.customProgramCacheKey = () => key;
  }
  // Lose Stücke: wie fest, dazu der Atlas für Aufkleber (aT.x 9). Ein Material für alle
  let _los = null; const vier8 = () => Array.from({length:8}, () => new THREE.Vector4()); // Lage der Stücke in der Hand, höchstens acht
  function stoffLos() {
    if (_los) return _los.m; atlas(); const w = ZELL.weiss, uni = {uK:{value:1}, uS:{value:1}, uW:{value:new THREE.Vector4()}, uH:{value:vier8()}, uF:{value:new THREE.Color(1, 1, 1)}, uI:{value:new THREE.Color(1, 1, 1)}};
    const m = kit.uber({key:'c3l', map:atlas(), alphaTest:0.5, defs:BEW + 'attribute vec4 aS; varying vec4 vF; varying vec4 vL; varying float vX;', uniforms:uni, vert:FLAECHE +
      ` vF = vec4(uv, fa < 1.5 ? aS.xz : fa < 2.5 ? aS.zy : aS.xy); float se = fract(aS.w); vL = vec4(floor(aS.w + 0.001), fa, se, aS.x > aS.z ? 2.0 : 3.0); vDuv = uv + se * vec2(7.3, 3.1); vX = 1.0; if (aT.x < 8.5) vUv = vec2(${((w[0] + w[2]) / 2).toFixed(5)}, ${((w[1] + w[3]) / 2).toFixed(5)});`});
    haenge(m, 'cargo los', F_KOPF, F_FEST, F_NORMAL, ''); _los = {m}; return m;
  }
  const stoffTiefe = uni => kit.depthFor({key:'c3d', defs:BEW, vert:' transformed = bewege(transformed);', uniforms:uni});

  /* ---------- Atlas: Gefahrzettel, Zeichen, Etiketten, Schrift. 1024 x 1024 für alle ULD ---------- */
  const ZELL = {}, GLY = {}, SCHRIFT = '"Barlow Condensed","Arial Narrow","Liberation Sans Narrow",Arial,sans-serif';
  const KLASSEN = ['1', '1.4S', '2.1', '2.2', '2.3', '3', '4.1', '4.2', '4.3', '5.1', '5.2', '6.1', '6.2', '7', '8', '9'];
  const ZEICHEN = ['ABCDEFGHIJKLMNOPQRSTUVW', 'XYZÄÖÜabcdefghijklmnopqrst', 'uvwxyzäöüß0123456789.,/', '°%+()&!?\'"'];
  let _atlas = null;
  function atlas() {
    if (_atlas) return _atlas; const N = 1024, z = (n, x, y, w, h, r) => { r = r == null ? 1 : r; ZELL[n] = [(x + r) / N, 1 - (y + h - r) / N, (x + w - r) / N, 1 - (y + r) / N]; };
    _atlas = kit.canvasTex(N, N, x => {
      x.clearRect(0, 0, N, N); x.lineJoin = x.lineCap = 'round';
      KLASSEN.forEach((k, i) => { const px = i % 8 * 128, py = (i >> 3) * 128; x.save(); x.translate(px + 64, py + 64); raute(x, k); x.restore(); z('dg' + k, px, py, 128, 128); });
      ['oben', 'glas', 'schirm', 'flocke', 'tier', 'brief', 'eile', 'batterie'].forEach((k, i) => { x.save(); x.beginPath(); x.rect(i * 128, 256, 128, 128); x.clip(); x.translate(i * 128 + 64, 320); zeichen(x, k); x.restore(); z(k, i * 128, 256, 128, 128, 3); });
      const zettel = (n, px, w, f) => { x.save(); x.beginPath(); x.rect(px, 384, w, 128); x.clip(); x.translate(px, 384); f(x, w); x.restore(); z(n, px, 384, w, 128, 3); };
      zettel('versand', 0, 192, versand); zettel('tierzettel', 192, 256, (c, w) => streifen(c, w, '#1f9d57', 'LEBENDE TIERE', 'LIVE ANIMALS', 'tier')); zettel('kuehlzettel', 448, 256, (c, w) => streifen(c, w, '#17a05a', 'VERDERBLICH', '+2 °C bis +8 °C', 'flocke'));
      zettel('gefahrzettel', 704, 256, (c, w) => streifen(c, w, '#d3202a', 'GEFAHRGUT', 'DANGEROUS GOODS', 'aus'));
      x.fillStyle = '#fff'; x.fillRect(960, 384, 64, 64); z('weiss', 960, 384, 64, 64, 16);
      // Schrift: weiß, wird über die Eckenfarbe getönt
      x.font = '700 50px ' + SCHRIFT; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#fff';
      ZEICHEN.forEach((s, r) => { let px = 4; for (const c of s) { const w = x.measureText(c).width, y = 512 + r * 64; x.fillText(c, px, y + 47); GLY[c] = [(px - 2) / N, 1 - (y + 62) / N, (px + w + 2) / N, 1 - (y + 2) / N, w / 50]; px += w + 9; } });
      Object.keys(ART).forEach((k, i) => { const px = i % 4 * 256, py = 768 + (i >> 2) * 128; x.font = '700 132px ' + SCHRIFT; x.textAlign = 'center'; const w = x.measureText(ART[k].code).width, f = Math.min(1, 240 / w); x.save(); x.translate(px + 128, py + 110); x.scale(f, 1); x.fillText(ART[k].code, 0, 0); x.restore(); z('code' + k, px, py, 256, 128, 2); });
      x.save(); x.translate(768 + 64, 896 + 64); luefter(x); x.restore(); z('luefter', 768, 896, 128, 128, 2); x.save(); x.beginPath(); x.rect(898, 896, 126, 128); x.clip(); x.translate(896 + 64, 896 + 64); strich(x); x.restore(); z('strich', 896, 896, 128, 128, 2);
    }, {repeat:false, aniso:8}); return _atlas;
  }
  const FLAMME = (x, s) => { x.save(); x.scale(s, s); x.beginPath(); x.moveTo(1, -25); x.bezierCurveTo(4, -12, 18, -8, 16, 8); x.bezierCurveTo(15, 19, 7, 23, 0, 23); x.bezierCurveTo(-9, 23, -17, 17, -16, 6); x.bezierCurveTo(-16, -2, -11, -6, -11, -14); x.bezierCurveTo(-6, -10, -5, -7, -4, -3); x.bezierCurveTo(1, -9, 2, -17, 1, -25); x.fill(); x.restore(); };
  function schaedel(x) { x.beginPath(); x.arc(0, -5, 13, 0, 7); x.fill(); x.fillRect(-7, 4, 14, 9); x.save(); x.lineWidth = 5; x.beginPath(); x.moveTo(-20, 12); x.lineTo(20, 25); x.moveTo(20, 12); x.lineTo(-20, 25); x.stroke(); x.restore(); x.save(); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#fff'; x.beginPath(); x.arc(-5, -6, 3.6, 0, 7); x.arc(5, -6, 3.6, 0, 7); x.fill(); x.fillRect(-1, 1, 2, 4); x.restore(); }
  // Raute mit 60 px halber Diagonale um 0,0
  function raute(x, k) {
    const s = '#111', w = '#fff', R = '#e0212b', G = '#ffd21f', q = (r, y0, y1) => { x.beginPath(); x.moveTo(0, -r); x.lineTo(r, 0); x.lineTo(0, r); x.lineTo(-r, 0); x.closePath(); };
    const GR = {'1':'#f08a1c', '1.4S':'#f08a1c', '2.1':R, '2.2':'#16924a', '2.3':w, '3':R, '4.1':w, '4.2':w, '4.3':'#1d62c4', '5.1':G, '5.2':R, '6.1':w, '6.2':w, '7':G, '8':w, '9':w}[k], hell = ['2.1', '2.2', '3', '4.3', '5.2'].includes(k), T = hell ? w : s;
    x.fillStyle = w; q(61); x.fill(); x.save(); q(58); x.clip(); x.fillStyle = GR; x.fillRect(-64, -64, 128, 128);
    if (k === '4.1') { x.fillStyle = R; for (let i = -4; i <= 4; i++) x.fillRect(i * 14 - 3.5, -64, 7, 128); }
    if (k === '4.2') { x.fillStyle = R; x.fillRect(-64, 0, 128, 64); } if (k === '5.2') { x.fillStyle = G; x.fillRect(-64, 0, 128, 64); } if (k === '7') { x.fillStyle = w; x.fillRect(-64, 0, 128, 64); } if (k === '8') { x.fillStyle = s; x.fillRect(-64, 0, 128, 64); }
    if (k === '9') { x.fillStyle = s; for (let i = -3; i <= 3; i++) x.fillRect(i * 13 - 3.2, -64, 6.4, 64); }
    x.restore(); x.strokeStyle = T; x.lineWidth = 1.8; q(52); x.stroke(); x.strokeStyle = '#30353a'; x.lineWidth = 1.2; q(60); x.stroke();
    x.fillStyle = x.strokeStyle = T; x.save(); x.translate(0, -14);
    if ('2.1 3 4.1 4.2 4.3 5.2'.split(' ').includes(k)) { FLAMME(x, 0.98); x.fillRect(-19, 25, 38, 3.4); }
    if (k === '5.1') { x.lineWidth = 4; x.beginPath(); x.arc(0, 11, 11, 0, 7); x.stroke(); x.translate(0, -12); FLAMME(x, 0.6); x.translate(0, 12); x.fillRect(-19, 25, 38, 3.4); }
    if (k === '2.2') { x.save(); x.rotate(0.8); x.beginPath(); x.moveTo(-7, -14); x.quadraticCurveTo(-7, -21, 0, -21); x.quadraticCurveTo(7, -21, 7, -14); x.lineTo(7, 22); x.lineTo(-7, 22); x.closePath(); x.fill(); x.fillRect(-3, -28, 6, 8); x.restore(); }
    if (k === '6.1' || k === '2.3') { x.save(); x.translate(0, -2); schaedel(x); x.restore(); }
    if (k === '6.2') { x.lineWidth = 4.5; for (let i = 0; i < 3; i++) { const a = i * 2.094 - PI / 2; x.beginPath(); x.arc(Math.cos(a) * 10, Math.sin(a) * 10 + 4, 10, a - 2.4, a + 2.4); x.stroke(); } x.beginPath(); x.arc(0, 4, 4, 0, 7); x.fill(); }
    if (k === '7') { for (let i = 0; i < 3; i++) { const a = i * 2.094 + PI / 2; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 21, a - 0.52, a + 0.52); x.fill(); } x.fillStyle = GR; x.beginPath(); x.arc(0, 0, 6.4, 0, 7); x.fill(); x.fillStyle = s; x.beginPath(); x.arc(0, 0, 4, 0, 7); x.fill(); }
    if (k === '8') { [-1, 1].forEach(e => { x.save(); x.translate(e * 13, -10); x.rotate(e * -1.15); x.fillRect(-4, -11, 8, 22); x.restore(); [0, 7].forEach(y => x.fillRect(e * 13 - e * 4 - 1.5, -1 + y, 3, 4.5)); }); x.fillRect(-26, 11, 20, 5); x.beginPath(); x.moveTo(6, 9); x.lineTo(26, 9); x.lineTo(26, 14); x.lineTo(14, 16); x.lineTo(6, 14); x.fill(); }
    if (k === '1') { x.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI, r = i % 2 ? 9 : 22; x.lineTo(Math.cos(a) * r, Math.sin(a) * r + 2); } x.fill(); x.fillRect(-19, 24, 38, 3.4); }
    x.restore(); x.textAlign = 'center'; x.textBaseline = 'middle'; const F = n => x.font = '700 ' + n + 'px ' + SCHRIFT;
    if (k === '1.4S') { F(40); x.fillText('1.4', 0, -8); F(24); x.fillText('S', 0, 22); F(20); x.fillText('1', 0, 44); return; }
    if (k === '7') { F(10); x.fillText('RADIOACTIVE', 0, 12); F(26); x.fillText('7', 0, 36); return; }
    x.fillStyle = k === '8' || k === '4.2' ? w : k === '5.2' ? s : T; F(k.length > 1 && k[0] === '5' ? 22 : 28); const t = k[0] === '5' ? k : k[0]; x.fillText(t, 0, 36); if (k === '9') x.fillRect(-9, 48, 18, 2.6);
  }
  // Zeichen in einer 128er Zelle, dunkel auf weißem Aufkleber
  function zeichen(x, k) {
    const s = '#15191c'; x.fillStyle = '#fbfbf8'; x.fillRect(-60, -60, 120, 120); x.strokeStyle = x.fillStyle = s; x.lineWidth = 4; x.strokeRect(-56, -56, 112, 112); x.lineWidth = 7;
    if (k === 'oben') { x.fillStyle = '#d3202a'; [-23, 23].forEach(d => { x.beginPath(); x.moveTo(d, -44); x.lineTo(d + 19, -14); x.lineTo(d + 8, -14); x.lineTo(d + 8, 26); x.lineTo(d - 8, 26); x.lineTo(d - 8, -14); x.lineTo(d - 19, -14); x.fill(); }); x.fillRect(-46, 34, 92, 8); }
    if (k === 'glas') { x.beginPath(); x.moveTo(-24, -42); x.lineTo(24, -42); x.quadraticCurveTo(24, 4, 0, 8); x.quadraticCurveTo(-24, 4, -24, -42); x.fill(); x.fillRect(-4, 4, 8, 32); x.fillRect(-20, 34, 40, 8); x.strokeStyle = '#fbfbf8'; x.lineWidth = 4; x.beginPath(); x.moveTo(6, -44); x.lineTo(-2, -28); x.lineTo(8, -20); x.lineTo(0, -6); x.stroke(); }
    if (k === 'schirm') { x.beginPath(); x.arc(0, 4, 38, PI, 0); x.quadraticCurveTo(26, -6, 19, 4); x.quadraticCurveTo(10, -6, 0, 4); x.quadraticCurveTo(-10, -6, -19, 4); x.quadraticCurveTo(-26, -6, -38, 4); x.fill(); x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 34); x.arc(-7, 34, 7, 0, PI); x.stroke(); [[-36, -44], [-12, -48], [14, -48], [38, -42]].forEach(q => x.fillRect(q[0] - 2, q[1], 4, 9)); }
    if (k === 'flocke') { x.strokeStyle = '#1d62c4'; for (let i = 0; i < 6; i++) { x.save(); x.rotate(i * PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -44); x.moveTo(-12, -38); x.lineTo(0, -26); x.lineTo(12, -38); x.stroke(); x.restore(); } }
    if (k === 'tier') hund(x, 1);
    if (k === 'brief') { x.strokeRect(-42, -28, 84, 56); x.beginPath(); x.moveTo(-42, -28); x.lineTo(0, 8); x.lineTo(42, -28); x.stroke(); }
    if (k === 'eile') { x.beginPath(); x.arc(0, 6, 34, 0, 7); x.stroke(); x.fillRect(-6, -46, 12, 14); x.beginPath(); x.moveTo(0, 6); x.lineTo(0, -16); x.moveTo(0, 6); x.lineTo(16, 14); x.stroke(); }
    if (k === 'batterie') { x.strokeStyle = '#d3202a'; x.lineWidth = 6; x.setLineDash([10, 8]); x.strokeRect(-52, -52, 104, 104); x.setLineDash([]); x.fillStyle = s; [-28, 0, 28].forEach(d => { x.fillRect(d - 9, -18, 18, 38); x.fillRect(d - 4, -25, 8, 8); }); }
  }
  function hund(x, s) { x.save(); x.scale(s, s); x.beginPath(); x.ellipse(-4, 4, 27, 14, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(28, -14, 13, 11, 0.2, 0, 7); x.fill(); x.fillRect(32, -14, 16, 9); x.beginPath(); x.moveTo(18, -20); x.lineTo(18, -38); x.lineTo(29, -23); x.fill(); x.beginPath(); x.moveTo(12, -14); x.lineTo(30, -6); x.lineTo(20, 12); x.lineTo(4, 0); x.fill(); [-26, -16, 8, 17].forEach(d => x.fillRect(d, 8, 7, 32)); x.lineWidth = 6; x.beginPath(); x.moveTo(-28, 0); x.quadraticCurveTo(-42, -4, -42, -22); x.stroke(); x.restore(); }
  function versand(x, w) { x.fillStyle = '#fdfdfb'; x.fillRect(0, 0, w, 128); x.fillStyle = '#15191c'; x.fillRect(6, 6, 78, 9); x.fillRect(6, 20, 58, 6); x.fillRect(6, 30, 66, 6); x.fillRect(6, 40, 40, 6); x.fillRect(100, 6, 84, 34); x.fillStyle = '#fdfdfb'; x.fillRect(106, 12, 30, 22); x.fillStyle = '#15191c'; x.fillRect(0, 52, w, 3); const r = kit.rng('strich'); for (let i = 8; i < w - 10;) { const b = 2 + Math.floor(r() * 4); x.fillRect(i, 62, b, 50); i += b + 2 + Math.floor(r() * 4); } x.fillRect(40, 116, 112, 6); }
  function streifen(x, w, f, a, b, k) {
    x.fillStyle = f; x.fillRect(0, 0, w, 128); x.fillStyle = '#fff'; x.fillRect(5, 5, w - 10, 118); x.fillStyle = f; x.fillRect(9, 9, w - 18, 60); x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle';
    const t = (s, y, n, c, mx) => { x.font = '700 ' + n + 'px ' + SCHRIFT; const m = x.measureText(s).width; if (m > mx) x.font = '700 ' + n * mx / m + 'px ' + SCHRIFT; x.fillStyle = c; x.fillText(s, k === 'aus' ? 20 : 84, y); }; const mx = w - (k === 'aus' ? 40 : 100);
    t(a, 40, 46, '#fff', mx); t(b, 96, 32, '#15191c', mx); if (k === 'aus') return; x.save(); x.translate(44, 40); x.fillStyle = x.strokeStyle = '#fff'; if (k === 'tier') hund(x, 0.6); else { x.lineWidth = 5; for (let i = 0; i < 6; i++) { x.rotate(PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -24); x.moveTo(-7, -20); x.lineTo(0, -13); x.lineTo(7, -20); x.stroke(); } } x.restore();
    x.fillStyle = f; [30, 58].forEach(d => { x.beginPath(); x.moveTo(d, 76); x.lineTo(d + 11, 92); x.lineTo(d + 4, 92); x.lineTo(d + 4, 114); x.lineTo(d - 4, 114); x.lineTo(d - 4, 92); x.lineTo(d - 11, 92); x.fill(); });
  }
  function luefter(x) { x.fillStyle = '#20262b'; x.beginPath(); x.arc(0, 0, 60, 0, 7); x.fill(); x.fillStyle = '#39424a'; for (let i = 0; i < 7; i++) { x.save(); x.rotate(i / 7 * 2 * PI); x.beginPath(); x.moveTo(6, -6); x.quadraticCurveTo(40, -26, 52, -8); x.quadraticCurveTo(34, 0, 6, 8); x.fill(); x.restore(); } x.strokeStyle = '#aab3ba'; x.lineWidth = 2.6; [16, 28, 40, 52, 59].forEach(r => { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }); for (let i = 0; i < 4; i++) { x.rotate(PI / 4); x.beginPath(); x.moveTo(-59, 0); x.lineTo(59, 0); x.stroke(); } x.fillStyle = '#c9d0d5'; x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fill(); }
  function strich(x) { x.fillStyle = '#fff'; for (let i = -4; i < 5; i++) { x.save(); x.translate(i * 26, 0); x.transform(1, 0, -0.5, 1, 0, 0); x.fillRect(-7, -60, 13, 120); x.restore(); } }

  /* ---------- Sammler: feste Felder, schneller als viele kleine Listen ---------- */
  function Sammler(nv, ni) { const F = k => new Float32Array(nv * k); this.p = F(3); this.n = F(3); this.u = F(2); this.c = F(3); this.m = F(4); this.z = F(4); this.t = F(4); this.s = F(4); this.i = new Uint16Array(ni); this.leer(); }
  const SEITE = [{n:[1, 0, 0], U:[0, 0, -1], V:[0, 1, 0]}, {n:[-1, 0, 0], U:[0, 0, 1], V:[0, 1, 0]}, {n:[0, 0, 1], U:[1, 0, 0], V:[0, 1, 0]}, {n:[0, 0, -1], U:[-1, 0, 0], V:[0, 1, 0]}, {n:[0, 1, 0], U:[1, 0, 0], V:[0, 0, -1]}]; // +x -x +z -z oben
  Sammler.prototype = {
    leer() { this.v = this.k = 0; return this.farbe(0xffffff).stoff('card').fest().look(0, 0, 0, 0, 0); },
    farbe(h, f) { const c = lin(h); f = f || 1; this.fr = c[0] * f; this.fg = c[1] * f; this.fb = c[2] * f; this.t3 = 0; return this; },
    kenn(f, schrift) { this.fr = this.fg = this.fb = f || 1; this.t3 = schrift ? 2 : 1; return this; },      // Kennfarbe oder Schrift darauf
    stoff(name, schmutz, glut) { const q = kit.CLS[name]; this.m0 = q[0]; this.m1 = q[1]; this.m2 = schmutz == null ? q[2] : schmutz; this.m3 = glut == null ? q[3] : glut; return this; },
    fest() { return this.bew(0, 0, 0, 0, 0, 0, 0); },
    bew(art, a, b, x, y, z, w) { this.t0 = art; this.t1 = a; this.t2 = b; this.z0 = x; this.z1 = y; this.z2 = z; this.z3 = w || 0; return this; },
    look(nr, sd, x, y, z) { this.s0 = x; this.s1 = y; this.s2 = z; this.s3 = nr + sd * 0.98; return this; },
    ecke(x, y, z, a, b, c, u, v) {
      const i = this.v++, j = i * 3, k = i * 4, p = this.p, n = this.n, f = this.c, m = this.m, q = this.z, t = this.t, s = this.s;
      p[j] = x; p[j + 1] = y; p[j + 2] = z; n[j] = a; n[j + 1] = b; n[j + 2] = c; f[j] = this.fr; f[j + 1] = this.fg; f[j + 2] = this.fb; this.u[i * 2] = u; this.u[i * 2 + 1] = v;
      m[k] = this.m0; m[k + 1] = this.m1; m[k + 2] = this.m2; m[k + 3] = this.m3; q[k] = this.z0; q[k + 1] = this.z1; q[k + 2] = this.z2; q[k + 3] = this.z3; t[k] = this.t0; t[k + 1] = this.t1; t[k + 2] = this.t2; t[k + 3] = this.t3; s[k] = this.s0; s[k + 1] = this.s1; s[k + 2] = this.s2; s[k + 3] = this.s3; return i;
    },
    drei(a, b, c) { const i = this.i; i[this.k++] = a; i[this.k++] = b; i[this.k++] = c; },
    // Viereck gegen den Uhrzeigersinn, uv von -hu,-hv bis hu,hv
    vier(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, a, b, c, hu, hv) { const o = this.ecke(ax, ay, az, a, b, c, -hu, -hv); this.ecke(bx, by, bz, a, b, c, hu, -hv); this.ecke(cx, cy, cz, a, b, c, hu, hv); this.ecke(dx, dy, dz, a, b, c, -hu, hv); this.drei(o, o + 1, o + 2); this.drei(o, o + 2, o + 3); return this; },
    // Quader mit Mitte x,y,z. aus: Flächen weglassen (1 +x, 2 -x, 4 +y, 8 -y, 16 +z, 32 -z)
    kasten(w, h, d, x, y, z, nr, sd, aus) {
      const X = w / 2, Y = h / 2, Z = d / 2, a = x - X, b = x + X, e = y - Y, f = y + Y, g = z - Z, i = z + Z; aus = aus || 0; this.look(nr || 0, sd || 0, X, Y, Z);
      if (!(aus & 1)) this.vier(b, e, i, b, e, g, b, f, g, b, f, i, 1, 0, 0, Z, Y); if (!(aus & 2)) this.vier(a, e, g, a, e, i, a, f, i, a, f, g, -1, 0, 0, Z, Y);
      if (!(aus & 4)) this.vier(a, f, i, b, f, i, b, f, g, a, f, g, 0, 1, 0, X, Z); if (!(aus & 8)) this.vier(a, e, g, b, e, g, b, e, i, a, e, i, 0, -1, 0, X, Z);
      if (!(aus & 16)) this.vier(a, e, i, b, e, i, b, f, i, a, f, i, 0, 0, 1, X, Y); if (!(aus & 32)) this.vier(b, e, g, a, e, g, a, f, g, b, f, g, 0, 0, -1, X, Y); return this;
    },
    lookN(n, nr, sd, hu, hv) { return Math.abs(n[1]) > 0.72 ? this.look(nr, sd, hu, 0, hv) : Math.abs(n[0]) > 0.72 ? this.look(nr, sd, 0, hv, hu) : this.look(nr, sd, hu, hv, 0); },
    // Rechteck um x,y,z mit den Achsen U und V, sichtbar von U x V
    tafel(x, y, z, U, V, hu, hv, nr, sd) {
      const n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], a = U[0] * hu, b = U[1] * hu, c = U[2] * hu, d = V[0] * hv, e = V[1] * hv, f = V[2] * hv; this.lookN(n, nr || 0, sd || 0, hu, hv);
      return this.vier(x - a - d, y - b - e, z - c - f, x + a - d, y + b - e, z + c - f, x + a + d, y + b + e, z + c + f, x - a + d, y - b + e, z - c + f, n[0], n[1], n[2], hu, hv);
    },
    // Ebenes konvexes Vieleck im Querschnitt [[z,y],...] bei x, Blick von seite (+1 oder -1)
    schild(P, x, seite, nr, sd) {
      let z0 = 9, z1 = -9, y0 = 9, y1 = -9; P.forEach(q => { z0 = Math.min(z0, q[0]); z1 = Math.max(z1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }); if (P.length < 3 || z1 - z0 < 1e-4 || y1 - y0 < 1e-4) return this; const zm = (z0 + z1) / 2, ym = (y0 + y1) / 2; this.look(nr || 0, sd || 0, 0, (y1 - y0) / 2, (z1 - z0) / 2);
      const o = this.v; P.forEach(q => this.ecke(x, q[1], q[0], seite, 0, 0, (q[0] - zm) * -seite, q[1] - ym)); for (let k = 1; k < P.length - 1; k++) { if (seite > 0) this.drei(o, o + k + 1, o + k); else this.drei(o, o + k, o + k + 1); } return this;
    },
    // Fertige Vorlage aus dem Baukasten einsetzen, vierteldrehungen über sx,sz und tausch
    vorlage(T, x, y, z, o) {
      o = o || {}; const sx = o.sx || 1, sy = o.sy || 1, sz = o.sz || 1, c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0), b = this.v, f = o.farbe ? lin(o.farbe) : null, m = this.m, n = T.nv, sd = (o.sd || 0) * 0.98;
      for (let k = 0; k < n; k++) {
        const j = k * 3, w = k * 4, px = T.p[j] * sx, pz = T.p[j + 2] * sz; let a = T.n[j] / sx, e = T.n[j + 1] / sy, g = T.n[j + 2] / sz; const l = 1 / Math.hypot(a, e, g); a *= l; e *= l; g *= l;
        const ton = f && T.c[j] > 0.98 && T.c[j + 1] > 0.98 ? f : null; this.fr = ton ? ton[0] : T.c[j]; this.fg = ton ? ton[1] : T.c[j + 1]; this.fb = ton ? ton[2] : T.c[j + 2]; this.t3 = 0; this.s0 = T.s[w] * sx; this.s1 = T.s[w + 1] * sy; this.s2 = T.s[w + 2] * sz; this.s3 = T.s[w + 3] + (T.s[w + 3] > 0.5 ? sd : 0);
        const i = this.ecke(x + c * px + s * pz, y + T.p[j + 1] * sy, z + c * pz - s * px, c * a + s * g, e, c * g - s * a, T.u[k * 2] * (T.s[w + 3] === 14 ? (Math.abs(T.n[j]) > 0.7 ? sz : sx) : 1), T.u[k * 2 + 1] * (T.s[w + 3] === 14 ? (Math.abs(T.n[j + 1]) > 0.7 ? sz : sy) : 1)) * 4; m[i] = T.m[w]; m[i + 1] = T.m[w + 1]; m[i + 2] = T.m[w + 2]; m[i + 3] = T.m[w + 3];
      }
      for (let k = 0; k < T.i.length; k++) this.i[this.k++] = b + T.i[k]; return this;
    },
    // Bild aus dem Atlas, Mitte x,y,z
    bild(zelle, x, y, z, U, V, w, h) { const q = ZELL[zelle] || ZELL.weiss, n = this.v; this.tafel(x, y, z, U, V, w / 2, h / 2); const u = this.u; u[n * 2] = q[0]; u[n * 2 + 1] = q[1]; u[n * 2 + 2] = q[2]; u[n * 2 + 3] = q[1]; u[n * 2 + 4] = q[2]; u[n * 2 + 5] = q[3]; u[n * 2 + 6] = q[0]; u[n * 2 + 7] = q[3]; return this; },
    // Schriftzeile. h ist die Schriftgröße in m, mx die größte Breite. bund: -1 links, 0 Mitte, 1 rechts
    text(t, x, y, z, U, V, h, mx, bund) {
      t = String(t); let b = 0; for (const c of t) b += c === ' ' || !GLY[c] ? 0.24 : GLY[c][4] + 0.02; const f = b * h > mx ? mx / (b * h) : 1, g = h * f; let a = bund < 0 ? 0 : bund > 0 ? -b * g : -b * g / 2;
      for (const c of t) { const q = GLY[c]; if (c === ' ' || !q) { a += 0.24 * g; continue; } const w = (q[4] + 0.08) * g, m = a + q[4] * g / 2, n = this.v; this.tafel(x + U[0] * m, y + U[1] * m, z + U[2] * m, U, V, w / 2, g * 0.6); const u = this.u; u[n * 2] = q[0]; u[n * 2 + 1] = q[1]; u[n * 2 + 2] = q[2]; u[n * 2 + 3] = q[1]; u[n * 2 + 4] = q[2]; u[n * 2 + 5] = q[3]; u[n * 2 + 6] = q[0]; u[n * 2 + 7] = q[3]; a += (q[4] + 0.02) * g; } return this;
    },
    // Alles aus einem anderen Sammler als Aufkleber dazunehmen
    dazu(Q) { const o = this.v; for (const [a, k] of [['p', 3], ['n', 3], ['u', 2], ['c', 3], ['m', 4], ['z', 4], ['t', 4], ['s', 4]]) this[a].set(Q[a].subarray(0, Q.v * k), o * k); for (let i = 0; i < Q.v; i++) this.t[(o + i) * 4] = 9; for (let i = 0; i < Q.k; i++) this.i[this.k++] = o + Q.i[i]; this.v += Q.v; return this; },
    geometrie() {
      const g = new THREE.BufferGeometry(), a = (n, f, k) => g.setAttribute(n, new THREE.BufferAttribute(f.slice(0, this.v * k), k));
      a('position', this.p, 3); a('normal', this.n, 3); a('uv', this.u, 2); a('color', this.c, 3); a('aM', this.m, 4); a('aZ', this.z, 4); a('aT', this.t, 4); a('aS', this.s, 4); g.setIndex(new THREE.BufferAttribute(this.i.slice(0, this.k), 1)); g.computeBoundingSphere(); return g;
    }
  };
  const S = new Sammler(40000, 140000), D = new Sammler(14000, 44000);
  // Kleinteile mit kit.Batch modellieren, einmal je Art. Weiß im Batch heißt: Farbe kommt vom Stück
  const vorl = {}, sq = (nr, x, y, z) => ({aS:[x, y, z, nr]});
  function vorlage(key, bau) { if (vorl[key]) return vorl[key]; const b = new kit.Batch(); bau(b); const q = b.solid, nv = q.p.length / 3, s = new Float32Array(nv * 4); if (q.x && q.x.aS) s.set(q.x.aS.v); const I = []; for (let k = 0; k < q.i.length; k += 3) { const [a, c, d] = [q.i[k] * 3, q.i[k + 1] * 3, q.i[k + 2] * 3], gl = (x, y) => Math.abs(q.p[x] - q.p[y]) + Math.abs(q.p[x + 1] - q.p[y + 1]) + Math.abs(q.p[x + 2] - q.p[y + 2]) < 1e-6; if (!gl(a, c) && !gl(c, d) && !gl(a, d)) I.push(q.i[k], q.i[k + 1], q.i[k + 2]); } return vorl[key] = {nv, p:new Float32Array(q.p), n:new Float32Array(q.n), u:new Float32Array(q.uv), c:new Float32Array(q.c), m:new Float32Array(q.m), s, i:new Uint16Array(I)}; }

  /* ---------- Kontur ---------- */
  function kontur(poly) {
    let P = []; poly.forEach(q => { const l = P[P.length - 1]; if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 0.004) P.push([+q[0], +q[1]]); }); if (P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.004) P.pop();
    let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); if (a < 0) P.reverse();
    P = P.filter((p, i) => { const v = P[(i + P.length - 1) % P.length], n = P[(i + 1) % P.length]; return Math.abs((p[0] - v[0]) * (n[1] - p[1]) - (p[1] - v[1]) * (n[0] - p[0])) > 1e-5; });
    let s = 0; P.forEach((p, i) => { if (p[1] < P[s][1] - 1e-6 || Math.abs(p[1] - P[s][1]) < 1e-6 && p[0] < P[s][0]) s = i; }); P = P.slice(s).concat(P.slice(0, s));
    const E = P.map((p, i) => { const q = P[(i + 1) % P.length], dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy); return [dy / l, -dz / l, (dy * p[0] - dz * p[1]) / l]; });
    const K = {P, E, hMax:Math.max(...P.map(q => q[1])), b0:P[0][0], b1:P[1][0], z0:Math.min(...P.map(q => q[0])), z1:Math.max(...P.map(q => q[0]))};
    // Erlaubter Bereich in z auf Höhe y mit Abstand m zu jeder Schräge
    K.span = (y, m) => { let lo = -1e9, hi = 1e9; for (const e of E) { const r = e[2] - m - e[1] * y; if (e[0] > 1e-6) hi = Math.min(hi, r / e[0]); else if (e[0] < -1e-6) lo = Math.max(lo, r / e[0]); else if (e[1] > 0 && r < -1e-6) return null; } return hi > lo ? [lo, hi] : null; };
    K.fach = (y0, y1, m) => { const a = K.span(y0, m), b = K.span(y1, m); if (!a || !b) return null; const l = Math.max(a[0], b[0]), r = Math.min(a[1], b[1]); return r > l ? [l, r] : null; };
    K.ueber = (z, y) => { let w = -1e9; for (const e of E) w = Math.max(w, e[0] * z + e[1] * y - e[2]); return w; };
    return K;
  }
  // Vieleck nach innen versetzen, die Unterkante nur um du
  function innen(P, d, du) {
    const n = P.length, L = P.map((p, i) => { const q = P[(i + 1) % n], dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy), a = dy / l, b = -dz / l; return [a, b, a * p[0] + b * p[1] - (b < -0.99 ? du : d)]; });
    return P.map((p, i) => { const a = L[(i + n - 1) % n], b = L[i], D = a[0] * b[1] - a[1] * b[0]; return [(a[2] * b[1] - a[1] * b[2]) / D, (a[0] * b[2] - a[2] * b[0]) / D]; });
  }
  // Vieleck an einer Achse abschneiden: k 0 = z, 1 = y. behält die Seite v <= w (s 1) oder v >= w (s -1)
  function schneide(P, k, w, s) { const o = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = (w - p[k]) * s, b = (w - q[k]) * s; if (a >= 0) o.push(p); if (a >= 0 !== b >= 0) { const t = a / (a - b); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); return o; }

  /* ---------- Packen: Lagen aus Zellen, jede Zelle ist ein Stück ---------- */
  const teile = (L, n, rnd) => { const g = []; let s = 0; for (let k = 0; k < n; k++) { const v = 0.8 + rnd() * 0.5; g.push(v); s += v; } return g.map(v => v / s * L); };
  function raster(x0, x1, z0, z1, gl, gb, quer, rnd) {
    const L = quer ? z1 - z0 : x1 - x0, W = quer ? x1 - x0 : z1 - z0, o = [], nW = Math.max(1, Math.round(W / gb)), bw = teile(W, nW, rnd); let b = 0; if (L < 0.12 || W < 0.12) return o;
    for (let r = 0; r < nW; r++) { const tl = teile(L, Math.max(1, Math.round(L / gl * (0.88 + rnd() * 0.24))), rnd); let a = 0; tl.forEach(t => { o.push(quer ? [x0 + b, x0 + b + bw[r], z0 + a, z0 + a + t] : [x0 + a, x0 + a + t, z0 + b, z0 + b + bw[r]]); a += t; }); b += bw[r]; } return o;
  }
  function lagen(K, R, ziel, erste) {
    const top = R.top, G = [R.y0]; if (erste && R.y0 + erste < top - 0.2) G.push(R.y0 + erste);
    const kn = innen(K.P, R.m, 0).map(q => q[1]).filter(y => y > R.y0 + 0.3 && y < top - 0.18).sort((a, b) => a - b); kn.push(top);
    kn.forEach(b => { const a = G[G.length - 1]; if (b - a < 0.15) return; const n = Math.max(1, Math.round((b - a) / ziel)); for (let k = 1; k <= n; k++) G.push(a + (b - a) * k / n); }); return G;
  }
  // o: ziel Lagenhöhe, gl, gb Zellengröße, erste Höhe der ersten Lage, kiste {w,d,n}, zelle(c,y0,y1,l,oben) -> Stück oder Liste
  function packe(K, R, rnd, o) {
    const G = lagen(K, R, o.ziel, o.erste), out = [], nL = G.length - 1; let ks = 0, kr = null;
    if (o.kiste && nL > 1 && R.x1 - R.x0 > 1.2) { const s = K.fach(G[0], G[o.kiste.n], R.m); if (s && s[1] - s[0] > 1.3) { ks = o.kiste.n; const re = rnd() < 0.5, li = rnd() < 0.5 || R.con, w = o.kiste.w, d = o.kiste.d; kr = {x0:li ? R.x0 : R.x1 - w, z0:re ? s[1] - d : s[0], w, d, li, re}; out.push({art:'kiste', x:kr.x0 + w / 2, y:(G[0] + G[ks]) / 2, z:kr.z0 + d / 2, w, h:G[ks] - G[0], d, la:0, au:(li ? 2 : 1) | (re ? 16 : 32)}); } }
    for (let l = 0; l < nL; l++) {
      const y0 = G[l], y1 = G[l + 1], s = K.fach(y0, y1, R.m); if (!s || s[1] - s[0] < 0.3) continue; const quer = (l + (o.dreh || 0)) % 2 === 1;
      const re = l < ks ? (kr.li ? [[R.x0, R.x0 + kr.w, 0], [R.x0 + kr.w, R.x1, 1]] : [[R.x1 - kr.w, R.x1, 0], [R.x0, R.x1 - kr.w, 1]]).map(q => q[2] ? [q[0], q[1], s[0], s[1]] : kr.re ? [q[0], q[1], s[0], kr.z0] : [q[0], q[1], kr.z0 + kr.d, s[1]]) : [[R.x0, R.x1, s[0], s[1]]];
      re.forEach(r => raster(r[0], r[1], r[2], r[3], o.gl, o.gb, quer, rnd).forEach(c => { const au = (c[1] > R.x1 - 0.02 ? 1 : 0) | (c[0] < R.x0 + 0.02 ? 2 : 0) | (c[3] > s[1] - 0.02 ? 16 : 0) | (c[2] < s[0] + 0.02 ? 32 : 0) | (l === nL - 1 ? 4 : 0);
        const e = o.zelle(c, y0, y1, l, l === nL - 1, au); (Array.isArray(e) ? e : [e]).forEach(u => { if (u) { u.la = l; u.au = u.au == null ? au : u.au; out.push(u); } }); }));
    }
    return out;
  }
  const st = (art, c, y0, y1, o) => Object.assign({art, x:(c[0] + c[1]) / 2, y:(y0 + y1) / 2, z:(c[2] + c[3]) / 2, w:c[1] - c[0], h:y1 - y0, d:c[3] - c[2]}, o || {});
  const BRAUN = [0xb98a58, 0xc79a66, 0xa97b4c, 0xd0a876, 0xbf9160, 0xb4854f], XFARB = [0xf2f0ea, 0xf2f0ea, 0xc79a66, 0xb98a58, 0xf4c21a, 0xf4c21a];
  const PACK = {
    gen(K, R, rnd) { return packe(K, R, rnd, {ziel:0.50, gl:0.80, gb:0.66, kiste:{w:1.05 + rnd() * 0.3, d:0.85 + rnd() * 0.2, n:2}, dreh:rnd() < 0.5 ? 1 : 0, zelle:(c, y0, y1, l, ob) => { const r = rnd(); return st('karton', c, y0, ob ? y1 - rnd() * 0.10 : y1, {f:BRAUN[Math.floor(rnd() * 6)], tl:r < 0.55 ? 1 : r < 0.75 ? 2 : r < 0.9 ? 3 : 4}); }}); },
    xps(K, R, rnd) { return packe(K, R, rnd, {ziel:0.42, gl:K.hMax > 2.5 ? 0.90 : 0.76, gb:0.62, dreh:1, zelle:(c, y0, y1, l, ob, au) => { const r = rnd(); if (r < (ob ? 0.4 : 0.16)) return st('beutel', c, y0, y1 - (ob ? rnd() * 0.08 : 0), {f:0xf4c21a}); return st('karton', c, y0, ob ? y1 - rnd() * 0.12 : y1, {bunt:1, tl:au ? (rnd() < (K.hMax > 2.5 ? 0.12 : 0.36) ? 5 : 3) : 1, f:XFARB[Math.floor(rnd() * 6)]}); }}); },
    per(K, R, rnd) { return packe(K, R, rnd, {ziel:0.42, gl:0.78, gb:0.60, zelle:(c, y0, y1, l, ob) => st('styro', c, y0, y1, {f:rnd() < 0.8 ? 0xeef1f2 : 0xdfe8ee})}); },
    mal(K, R, rnd) { const xk = R.x1 - R.x0 > 2 ? R.x0 + (R.x1 - R.x0) * 0.36 : R.x0 - 1; return packe(K, R, rnd, {ziel:0.40, gl:0.86, gb:0.62, zelle:(c, y0, y1, l, ob) => (c[0] + c[1]) / 2 < xk || (R.con && l === 0) ? st('postkiste', c, y0, y1, {f:0xf2b90f}) : st('sack', c, y0, y1, {f:rnd() < 0.55 ? 0x8d959c : 0x7a5aa6})}); },
    dgr(K, R, rnd) {
      const hoch = R.top - R.y0, f1 = hoch > 1.25 ? 0.94 : hoch > 0.95 ? 0.94 : 0; let nr = 0, nk = 0; const fa = [0x1f5fae, 0x1f5fae, 0xb3261e, 0x23292e, 0xd9a520];
      return packe(K, R, rnd, {ziel:0.46, gl:f1 && R.x1 - R.x0 > 2 ? 1.02 : 0.74, gb:f1 && !R.con ? 1.02 : 0.7, erste:f1, zelle:(c, y0, y1, l, ob) => { nr++; const r = rnd(); if (l === 0 && f1) return nr % 4 === 3 || nr % 4 === 2 && ++nk > (K.hMax > 2.5 ? 1 : 2) ? st('kiste', c, y0, y1, {dg:1}) : st(nr % 4 === 2 ? 'kanister' : 'fass', c, y0, y1, {f:nr % 4 === 2 ? [0x2c6fc0, 0xe9eaea][nr >> 2 & 1] : fa[(nr >> 1) % 5], dg:1}); return r < 0.35 ? st('kiste', c, y0, y1, {dg:1}) : r < 0.5 && ++nk < 5 ? st('kanister', c, y0, y1, {f:rnd() < 0.5 ? 0x2c6fc0 : 0xe9eaea, dg:1}) : st('karton', c, y0, ob ? y1 - rnd() * 0.08 : y1, {f:BRAUN[Math.floor(rnd() * 6)], dg:1, tl:1}); }});
    },
    avi(K, R, rnd) {
      const G = lagen(K, R, 0.74), o = []; for (let l = 0; l < G.length - 1; l++) { const y0 = G[l] + (l ? 0.03 : 0.02), y1 = G[l + 1], s = K.fach(G[l], y1, R.m); if (!s || y1 - y0 < 0.3) continue; const L = R.x1 - R.x0, W = s[1] - s[0], nz = Math.max(1, Math.round(W / 0.98)), nx = Math.max(1, Math.round(L / 0.92)), a = W / nz, b = L / nx, g = 0.13;
        for (let i = 0; i < nz; i++) for (let k = 0; k < nx; k++) { if (l === G.length - 2 && l > 0 && rnd() < 0.22) continue; const h = (y1 - y0) * (0.86 + rnd() * 0.12), cx = R.x0 + (k + 0.5) * b, cz = s[0] + (i + 0.5) * a, w = b - g - rnd() * 0.05, d = a - g - rnd() * 0.05; o.push({art:'tierbox', x:cx, y:y0 + h / 2, z:cz, w, h, d, la:l, f:rnd(), holz:l === 0 && rnd() < 0.34, front:nz === 1 ? (R.con ? 0 : i % 2 ? 2 : 3) : i === 0 ? 3 : i === nz - 1 ? 2 : k < nx / 2 ? 1 : 0, au:(k === nx - 1 ? 1 : 0) | (k === 0 ? 2 : 0) | (i === nz - 1 ? 16 : 0) | (i === 0 ? 32 : 0) | (l === G.length - 2 ? 4 : 0), brett:l > 0 ? [b, a] : null}); } } return o;
    },
    uld(K, R, rnd, spec) { const o = []; if (!R.pal) return o; for (let k = 0; k < 5; k++) o.push({art:'platte', x:0, y:R.y0 + 0.10 + k * 0.042 + 0.018, z:(K.b0 + K.b1) / 2, w:spec.len - 0.01, h:0.036, d:K.b1 - K.b0 - 0.03, la:k, au:63, erste:!k}); return o; }
  };
  // Stücke vom Nutzer: genau so zeigen, nur das Aussehen kommt von hier
  const VERPACKUNG = {Karton:'karton', Kiste:'kiste', 'Palette (Holz)':'holzpalette', Fass:'fass', Sack:'saecke', Rolle:'rolle', Gitterbox:'gitterbox', 'Lose Teile':'lose'};
  function eigene(L, cat, zufall) {
    return L.map(p => { const rnd = p.id == null ? zufall : kit.rng('stueck' + p.id), v = p.w * p.h * p.d, c = p.cat || cat, u = {x:p.x, y:p.y, z:p.z, w:p.w, h:p.h, d:p.d, la:0, au:63, cat:c}, q = Math.min(p.w, p.d) / Math.max(p.w, p.d); u.f = BRAUN[Math.floor(rnd() * 6)]; u.tl = 1; u.art = 'karton';
      if (c === 'gen') { if (v > 0.75 || Math.max(p.w, p.h, p.d) > 1.25) u.art = 'kiste'; else if (v > 0.2 && rnd() < 0.3) u.tl = 2; } else if (c === 'xps') { u.f = XFARB[Math.floor(rnd() * 6)]; if (v > 0.1) { u.tl = 5; u.bunt = 1; } } else if (c === 'per') { u.art = 'styro'; u.f = 0xeef1f2; } else if (c === 'mal') { u.art = rnd() < 0.7 && p.h < 0.7 ? 'sack' : 'postkiste'; u.f = u.art === 'sack' ? (rnd() < 0.55 ? 0x8d959c : 0x7a5aa6) : 0xf2b90f; }
      else if (c === 'avi') { u.art = 'tierbox'; u.f = rnd(); u.front = p.w > p.d ? 0 : 2; u.frei = 1; } else if (c === 'dgr') { u.dg = 1; u.art = q > 0.8 && p.w > 0.34 && p.h > 0.5 ? 'fass' : v > 0.35 ? 'kiste' : 'karton'; if (u.art === 'fass') u.f = 0x1f5fae; } else if (c === 'uld') u.art = p.h < 0.3 ? 'kiste' : 'karton';
      const a = VERPACKUNG[p.pack]; if (a && c !== 'avi') { u.id = p.id; u.tl = 1; if (a === 'karton') { if (c !== 'per' && c !== 'mal') u.art = 'karton'; } else { u.art = a; if (a === 'fass') { u.f = c === 'dgr' ? 0x1f5fae : [0x1f5fae, 0x2f6d52, 0x8b2a22][Math.floor(rnd() * 3)]; u.frei = p.h < 0.55; } else if (a === 'saecke') u.f = c === 'mal' ? [0x8d959c, 0x7a5aa6][Math.floor(rnd() * 2)] : [0xd9cdb4, 0xcfc0a0, 0xe4dccb][Math.floor(rnd() * 3)]; } }
      return u; });
  }

  /* ---------- Stücke malen ---------- */
  const fassT = () => vorlage('fass', b => { b.lathe([[0.5, 0.0], [0.5, 0.965]], 0, 0, 0, 0xffffff, {m:'gloss', seg:10, extra:sq(13, 0, 1, 0)}); b.lathe([[0.5, 0.965], [0.49, 1.0], [0.455, 0.972]], 0, 0, 0, 0xffffff, {m:'gloss', seg:10}); b.lathe([[0.460, 0.972], [0, 0.972]], 0, 0, 0, 0xffffff, {m:'gloss', seg:10}); });
  const rolleT = () => vorlage('rolle', b => { b.lathe([[0.5, -0.5], [0.5, 0.5]], 0, 0, 0, 0xffffff, {m:'card', seg:20, axis:'x'}); b.lathe([[0.1, 0.5], [0.5, 0.5]].reverse(), 0, 0, 0, 0xe9ddc6, {m:'card', seg:20, axis:'x'}); b.lathe([[0.1, -0.5], [0.5, -0.5]], 0, 0, 0, 0xe9ddc6, {m:'card', seg:20, axis:'x'}); b.lathe([[0, 0.49], [0.1, 0.49]].reverse(), 0, 0, 0, 0x2b241d, {m:'matte', seg:10, axis:'x'}); b.lathe([[0, -0.49], [0.1, -0.49]], 0, 0, 0, 0x2b241d, {m:'matte', seg:10, axis:'x'}); });
  // k: 1 mit Griff und Deckel, 0 nur der Körper in voller Höhe
  const kanT = k => vorlage('kanister' + k, b => { const h = k ? 0.84 : 1; b.box(1, h, 1, 0, h / 2, 0, 0xffffff, {m:'plastic', b:0, extra:sq(14, 0.5, h / 2, 0.5)}); if (!k) return; b.box(0.56, 0.16, 0.17, -0.14, 0.92, 0, 0xffffff, {m:'plastic', b:0}); b.box(0.2, 0.13, 0.22, 0.33, 0.90, 0, 0xb3261e, {m:'plastic', b:0}); });
  // Sack: Würfel mit 2 x 2 Feldern je Seite, zu einem Kissen gerundet, dazu ein Zipfel. Vier Formen
  const sackT = (k, grob) => vorl['sack' + k + grob] || (vorl['sack' + k + grob] = (() => { // grob: 0 fein, 1 grob, 2 auch oben grob
    const N0 = grob === 1 ? 1 : 2, P = [], I = [], U = [], rnd = kit.rng('sack' + k), wob = []; for (let i = 0; i < 60; i++) wob.push(rnd() - 0.5);
    const ax = [[2, 1, 0, 1], [2, 1, 0, -1], [0, 2, 1, 1], [0, 2, 1, -1], [0, 1, 2, 1], [0, 1, 2, -1]]; const nrm = [], key = {}, sum = [];
    ax.forEach(a => { const N = a[2] === 1 && (a[3] < 0 || grob === 2) ? 1 : N0, o = P.length / 3; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const q = [0, 0, 0]; q[a[0]] = i / N * 2 - 1; q[a[1]] = j / N * 2 - 1; q[a[2]] = a[3]; const e = 3.4, l = Math.pow(Math.pow(Math.abs(q[0]), e) + Math.pow(Math.abs(q[1]), e) + Math.pow(Math.abs(q[2]), e), -1 / e), id = q.join(), h = Math.abs(Math.round(q[0] * 3 + q[1] * 7 + q[2] * 13 + 30)) % 60;
        P.push(q[0] * l * 0.5 * (1 + wob[h] * 0.10), q[1] * l * 0.5 * (1 + wob[(h + 17) % 60] * 0.12) - 0.02 * (q[1] > 0 ? Math.abs(q[0]) : 0), q[2] * l * 0.5 * (1 + wob[(h + 31) % 60] * 0.10)); U.push(q[a[0]] * 0.4, q[a[1]] * 0.25); key[P.length / 3 - 1] = id; }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = o + j * (N + 1) + i, t = s + N + 1; const f = (a[0] === 2 && a[2] === 0) || (a[0] === 0 && a[2] === 1) ? -1 : 1; (a[3] * f > 0 ? [s, s + 1, t + 1, s, t + 1, t] : [s, t + 1, s + 1, s, t, t + 1]).forEach(v => I.push(v)); } });
    const n = P.length / 3; for (let v = 0; v < I.length; v += 3) { const g = m => [P[I[v + m] * 3], P[I[v + m] * 3 + 1], P[I[v + m] * 3 + 2]], a = g(0), b = g(1), c = g(2), x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; for (let m = 0; m < 3; m++) { const id = key[I[v + m]]; const t = sum[id] || (sum[id] = [0, 0, 0]); t[0] += w[0]; t[1] += w[1]; t[2] += w[2]; } }
    for (let v = 0; v < n; v++) { const t = sum[key[v]], l = Math.hypot(t[0], t[1], t[2]) || 1; nrm.push(t[0] / l, t[1] / l, t[2] / l); }
    const s = new Float32Array(n * 4), m = new Float32Array(n * 4), c = new Float32Array(n * 3).fill(1); for (let v = 0; v < n; v++) { s[v * 4] = s[v * 4 + 1] = s[v * 4 + 2] = 0.5; s[v * 4 + 3] = 16; m.set([0.92, 0, 0.35, 0], v * 4); }
    return {nv:n, p:new Float32Array(P), n:new Float32Array(nrm), u:new Float32Array(U), c, m, s, i:new Uint16Array(I)};
  })());
  const MAL = {
    karton(u, rnd, B) {
      const g = () => 0.004 + rnd() * 0.009, box = (x0, x1, y0, y1, z0, z1, f) => { const a = x0 + g(), b = x1 - g(), c = z0 + g(), d = z1 - g(); S.farbe(f).stoff('card', 0.22).kasten(b - a, y1 - y0 - 0.004, d - c, (a + b) / 2, (y0 + y1) / 2, (c + d) / 2, 1, rnd()); return [a, b, y0, y1, c, d]; };
      const X0 = u.x - u.w / 2, X1 = u.x + u.w / 2, Y0 = u.y - u.h / 2, Y1 = u.y + u.h / 2, Z0 = u.z - u.d / 2, Z1 = u.z + u.d / 2, xm = X0 + u.w * (0.4 + rnd() * 0.2), zm = Z0 + u.d * (0.4 + rnd() * 0.2), ym = Y0 + u.h * (0.45 + rnd() * 0.1), fb = () => u.bunt ? XFARB[Math.floor(rnd() * 6)] : rnd() < 0.7 ? u.f : BRAUN[Math.floor(rnd() * 6)]; const T = [];
      if (u.tl === 2) { T.push(box(X0, X1, Y0, ym, Z0, Z1, u.f), box(X0, X1, ym, Y1, Z0, Z1, fb())); }
      else if (u.tl === 3) { if (u.w > u.d) T.push(box(X0, xm, Y0, Y1, Z0, Z1, u.f), box(xm, X1, Y0, Y1, Z0, Z1, fb())); else T.push(box(X0, X1, Y0, Y1, Z0, zm, u.f), box(X0, X1, Y0, Y1, zm, Z1, fb())); }
      else if (u.tl === 4) { T.push(box(X0, xm, Y0, ym, Z0, Z1, u.f), box(xm, X1, Y0, ym, Z0, Z1, fb()), box(X0, X1, ym, Y1, Z0, Z1, fb())); }
      else if (u.tl === 5) { if (u.w > u.d) T.push(box(X0, xm, Y0, ym, Z0, Z1, u.f), box(xm, X1, Y0, Y1, Z0, Z1, fb()), box(X0, xm, ym, Y1, Z0, Z1, fb())); else T.push(box(X0, X1, Y0, ym, Z0, zm, u.f), box(X0, X1, Y0, Y1, zm, Z1, fb()), box(X0, X1, ym, Y1, Z0, zm, fb())); }
      else T.push(box(X0, X1, Y0, Y1, Z0, Z1, u.f));
      if (B.au) T.forEach(t => aufkleber(u, t, rnd, u.dg ? 'dg' : u.bunt ? 'xps' : 'gen'));
    },
    kiste(u, rnd) {
      const w = u.w - 0.014, d = u.d - 0.014, y0 = u.y - u.h / 2, f = [0xc79a62, 0xb98a50, 0xd1a870][Math.floor(rnd() * 3)]; S.farbe(f).stoff('wood', 0.3).kasten(w, u.h - 0.09, d, u.x, y0 + 0.085 + (u.h - 0.09) / 2, u.z, 2, rnd()); [-1, 0, 1].forEach(k => w > d ? S.farbe(0xa87a45).kasten(0.10, 0.085, d, u.x + k * (w / 2 - 0.06), y0 + 0.0425, u.z, 17, rnd(), 4) : S.farbe(0xa87a45).kasten(w, 0.085, 0.10, u.x, y0 + 0.0425, u.z + k * (d / 2 - 0.06), 17, rnd(), 4)); aufkleber(u, [u.x - w / 2, u.x + w / 2, y0 + 0.08, y0 + u.h, u.z - d / 2, u.z + d / 2], rnd, u.dg ? 'dg' : 'kiste');
    },
    styro(u, rnd) { const w = u.w - 0.012, h = u.h - 0.005, d = u.d - 0.012; S.farbe(u.f).stoff('clean', 0.12).kasten(w, h, d, u.x, u.y, u.z, 3, rnd()); aufkleber(u, [u.x - w / 2, u.x + w / 2, u.y - h / 2, u.y + h / 2, u.z - d / 2, u.z + d / 2], rnd, 'per'); },
    postkiste(u, rnd) { const w = u.w - 0.014, h = u.h - 0.006, d = u.d - 0.014, a = u.y - u.h / 2; [0, 1].forEach(k => S.farbe(u.f, 0.9 + rnd() * 0.12).stoff('plastic', 0.3).kasten(w, h / 2 - 0.004, d, u.x, a + h * (0.25 + k * 0.5), u.z, 4, rnd())); aufkleber(u, [u.x - w / 2, u.x + w / 2, a, a + h / 2, u.z - d / 2, u.z + d / 2], rnd, 'mal'); },
    sack(u, rnd) { const q = u.d > u.w; S.vorlage(sackT(Math.floor(rnd() * 4), u.au ? 0 : 1), u.x, u.y, u.z, {ry:q ? PI / 2 : 0, sx:(q ? u.d : u.w) * 1.0, sy:u.h * 1.07, sz:(q ? u.w : u.d) * 1.0, farbe:u.f, sd:rnd()}); },
    beutel(u, rnd) { const q = u.d > u.w, n = 2; for (let k = 0; k < n; k++) { const h = u.h / n; S.vorlage(sackT(Math.floor(rnd() * 4), u.au ? (k ? 0 : u.au & ~4 ? 2 : 1) : 1), u.x, u.y - u.h / 2 + h * (k + 0.5), u.z, {ry:q ? PI / 2 : 0, sx:(q ? u.d : u.w) * 0.99, sy:h * 1.1, sz:(q ? u.w : u.d) * 0.99, farbe:k ? u.f : 0xf4c21a, sd:rnd()}); } },
    fass(u, rnd) {
      const y0 = u.y - u.h / 2, ho = u.frei ? 0 : 0.13; if (ho) bretter(u.x, y0, u.z, u.w - 0.03, ho, u.d - 0.03, rnd); const n = Math.max(1, Math.round(u.w / 0.56)), m = Math.max(1, Math.round(u.d / 0.56)), dm = Math.min(u.w / n, u.d / m, 0.60) - 0.012, h = Math.min(u.h - ho - 0.004, dm * 1.62);
      for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const x = u.x + (i - (n - 1) / 2) * dm * 1.012, z = u.z + (k - (m - 1) / 2) * dm * 1.012; S.vorlage(fassT(), x, y0 + ho, z, {sx:dm, sy:h, sz:dm, farbe:u.f, ry:rnd() * 6, sd:rnd()}); if (u.dg) SEITE.slice(0, 4).forEach((s, j) => { if (u.au & [1, 2, 16, 32][j] && (j < 2 ? i === (j ? 0 : n - 1) : k === (j === 3 ? 0 : m - 1))) rundbild('dg' + klasse(rnd), x, y0 + ho + h * 0.505, z, dm / 2 + 0.004, s, Math.min(0.26, h * 0.32)); }); }
    },
    kanister(u, rnd) { const y0 = u.y - u.h / 2, ho = u.h > 0.6 ? 0.13 : 0.03; bretter(u.x, y0, u.z, u.w - 0.03, ho, u.d - 0.03, rnd); const rl = Math.max(1, Math.round((u.h - ho) / 0.42)), n = Math.max(1, Math.round(u.w / 0.42)), m = Math.max(1, Math.round(u.d / 0.42)), a = (u.w - 0.04) / n, b = (u.d - 0.04) / m, h = (u.h - ho) / rl;
      for (let r = 0; r < rl; r++) for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const x = u.x + (i - (n - 1) / 2) * a, z = u.z + (k - (m - 1) / 2) * b, rand = i === 0 || i === n - 1 || k === 0 || k === m - 1; if (!rand && r < rl - 1) continue; S.vorlage(kanT(r === rl - 1 ? 1 : 0), x, y0 + ho + r * h, z, {sx:a - 0.018, sy:h - 0.006, sz:b - 0.018, farbe:u.f, sd:rnd()}); if (r === 0 || rl === 1) SEITE.slice(0, 4).forEach((s, j) => { if (u.au & [1, 2, 16, 32][j] && (j < 2 ? i === (j ? 0 : n - 1) : k === (j === 3 ? 0 : m - 1)) && rnd() < 0.75) D.farbe(0xffffff).stoff('clean', 0).bild('dg' + klasse(rnd), x + s.n[0] * (a / 2 - 0.006), y0 + ho + r * h + h * 0.42, z + s.n[2] * (b / 2 - 0.006), s.U, s.V, 0.17, 0.17); }); } },
    tierbox(u, rnd) {
      const s = SEITE[u.front], q = u.front > 1, y0 = u.y - u.h / 2, h = u.h; if (u.brett) { const nx = Math.max(1, 2); for (let k = 0; k < 2; k++) S.farbe(0xb58a55).stoff('wood', 0.3).kasten(u.brett[0], 0.025, 0.14, u.x, y0 - 0.0145, u.z + (k - 0.5) * u.d * 0.6, 17, rnd()); }
      if (u.holz) { S.farbe(0xc79a62).stoff('wood', 0.3).kasten(u.w, h, u.d, u.x, y0 + h / 2, u.z, 2, rnd()); }
      else { const F = [[0xcfc6b2, 0x8f8672], [0xd9dbd8, 0x5b7fa6], [0xc9ccd0, 0x6d757c], [0xe2ddcf, 0x9b5b52]][Math.floor(u.f * 4)], hu = h * 0.46, ho = h - hu - 0.03, k = 0.90; S.farbe(F[1]).stoff('plastic', 0.2).kasten(u.w, hu, u.d, u.x, y0 + hu / 2, u.z, 9, rnd()); S.farbe(F[0]).kasten(u.w + 0.024, 0.032, u.d + 0.024, u.x, y0 + hu + 0.012, u.z, 0, 0); kappe(u.x, y0 + hu + 0.026, u.z, u.w, u.d, ho, k, F[0], rnd()); S.farbe(F[1]).kasten(q ? 0.06 : 0.24, 0.028, q ? 0.24 : 0.06, u.x, y0 + h - 0.012 + 0.012, u.z, 0, 0, 8); }
      const b = (q ? u.w : u.d) * 0.66, hh = h * 0.62, t = (q ? u.d : u.w) / 2; S.farbe(0xffffff).stoff('clean', 0).tafel(u.x + s.n[0] * (t + 0.014), y0 + h * 0.47, u.z + s.n[2] * (t + 0.014), s.U, s.V, b / 2, hh / 2, 10, rnd()); S.farbe(0x7d858b).stoff('metal').kasten(q ? b + 0.03 : 0.024, hh + 0.03, q ? 0.024 : b + 0.03, u.x + s.n[0] * (t + 0.001), y0 + h * 0.47, u.z + s.n[2] * (t + 0.001), 0, 0, q ? 48 : 3);
      [0, 1, 2, 3].forEach(j => { if (j !== u.front && u.au & [1, 2, 16, 32][j]) { const e = SEITE[j], tt = (j > 1 ? u.d : u.w) / 2 + 0.005, bb = Math.min(0.34, (j > 1 ? u.w : u.d) * 0.6); D.farbe(0xffffff).stoff('clean', 0).bild('tierzettel', u.x + e.n[0] * tt, y0 + h * 0.25, u.z + e.n[2] * tt, e.U, e.V, bb, bb / 2); } }); D.farbe(0xffffff).stoff('clean', 0).bild('oben', u.x + s.n[0] * (t + 0.016) + s.U[0] * (b / 2 + 0.001), y0 + h * 0.2, u.z + s.n[2] * (t + 0.016) + s.U[2] * (b / 2 + 0.001), s.U, s.V, 0.11, 0.11);
    },
    // Holzpalette mit Kartons darauf
    holzpalette(u, rnd) {
      const w = u.w - 0.014, d = u.d - 0.014, y0 = u.y - u.h / 2, hp = Math.min(0.144, u.h * 0.3), hh = u.h - hp - 0.004, n = Math.min(3, Math.max(1, Math.round(w / 0.6))), m = Math.min(3, Math.max(1, Math.round(d / 0.5))), l = Math.min(4, Math.max(1, Math.round(hh / 0.42))); bretter(u.x, y0, u.z, w, hp, d, rnd);
      const f = u.cat === 'per' ? 0xeef1f2 : u.f, gb = 0.012; for (let r = 0; r < l; r++) for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { if (r < l - 1 && i > 0 && i < n - 1 && k > 0 && k < m - 1) continue; S.farbe(f, 0.93 + rnd() * 0.1).stoff(u.cat === 'per' ? 'clean' : 'card', 0.2).kasten(w / n - gb, hh / l - 0.006, d / m - gb, u.x + (i - (n - 1) / 2) * w / n, y0 + hp + hh / l * (r + 0.5), u.z + (k - (m - 1) / 2) * d / m, u.cat === 'per' ? 3 : 1, rnd()); }
      aufkleber(u, [u.x - w / 2, u.x + w / 2, y0 + hp, y0 + u.h, u.z - d / 2, u.z + d / 2], rnd, u.dg ? 'dg' : u.cat === 'per' ? 'per' : u.cat === 'xps' ? 'xps' : 'kiste');
    },
    // Sackware in Lagen
    saecke(u, rnd) {
      const y0 = u.y - u.h / 2, l = Math.min(5, Math.max(1, Math.round(u.h / 0.3))), n = Math.min(3, Math.max(1, Math.round(u.w / 0.7))), m = Math.min(3, Math.max(1, Math.round(u.d / 0.5))), h = u.h / l, a = u.w / n, b = u.d / m, q = b > a;
      for (let r = 0; r < l; r++) for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) S.vorlage(sackT(Math.floor(rnd() * 4), l * n * m > 12 ? (r === l - 1 ? 2 : 1) : 0), u.x + (i - (n - 1) / 2) * a, y0 + h * (r + 0.5), u.z + (k - (m - 1) / 2) * b, {ry:q ? PI / 2 : 0, sx:(q ? b : a) * 1.0, sy:h * 1.1, sz:(q ? a : b) * 1.0, farbe:u.f, sd:rnd()});
    },
    // Rolle liegend auf zwei Keilen
    rolle(u, rnd) {
      const quer = u.d > u.w, L = (quer ? u.d : u.w) - 0.014, b = quer ? u.w : u.d, r = Math.min(b, u.h) / 2 - 0.004, y0 = u.y - u.h / 2, f = u.dg ? 0x9aa3aa : [0xcdb287, 0xd8c39b, 0xe6e3da][Math.floor(rnd() * 3)];
      S.vorlage(rolleT(), u.x, y0 + r + 0.004, u.z, {ry:quer ? PI / 2 : 0, sx:L, sy:r * 2, sz:r * 2, farbe:f, sd:rnd()}); const kl = Math.min(0.12, r * 0.4), off = r * 0.72;
      [-1, 1].forEach(s => [-1, 1].forEach(t => S.farbe(0xb08850).stoff('wood', 0.3).kasten(quer ? kl : 0.1, kl * 0.8, quer ? 0.1 : kl, u.x + (quer ? t * off : s * L * 0.3), y0 + kl * 0.4, u.z + (quer ? s * L * 0.3 : t * off), 17, rnd())));
      if (u.dg) aufkleber(u, [u.x - u.w / 2, u.x + u.w / 2, y0 + u.h * 0.2, y0 + u.h * 0.8, u.z - u.d / 2, u.z + u.d / 2], rnd, 'dg');
    },
    // Gitterbox aus Stahl mit Ware darin
    gitterbox(u, rnd) {
      const w = u.w - 0.014, d = u.d - 0.014, y0 = u.y - u.h / 2, h = u.h - 0.006, t = 0.035, fu = Math.min(0.1, h * 0.16), st = 0x7f8a92, X = w / 2 - t / 2, Z = d / 2 - t / 2;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => S.farbe(st).stoff('steel', 0.4).kasten(t, h, t, u.x + q[0] * X, y0 + h / 2, u.z + q[1] * Z, 0, 0)); S.farbe(0x5e676e).kasten(w - 0.02, 0.03, d - 0.02, u.x, y0 + fu, u.z, 0, 0);
      S.farbe(BRAUN[Math.floor(rnd() * 6)]).stoff('card', 0.25).kasten(w - 0.09, (h - fu) * 0.82, d - 0.09, u.x, y0 + fu + (h - fu) * 0.41 + 0.01, u.z, 1, rnd()); S.stoff('steel', 0.4);
      for (let r = 1; r <= 4; r++) { const y = y0 + fu + (h - fu - 0.012) * r / 4, e = r === 4 ? 0.024 : 0.009; S.farbe(st); [-1, 1].forEach(s => S.kasten(w - 0.03, e, e, u.x, y, u.z + s * Z, 0, 0, 3).kasten(e, e, d - 0.03, u.x + s * X, y, u.z, 0, 0, 48)); }
      const nx = Math.max(2, Math.min(6, Math.round(w / 0.2))), nz = Math.max(2, Math.min(6, Math.round(d / 0.2))); for (let i = 1; i < nx; i++) [-1, 1].forEach(s => S.kasten(0.009, h - fu, 0.009, u.x - w / 2 + w * i / nx, y0 + fu + (h - fu) / 2, u.z + s * Z, 0, 0, 12)); for (let i = 1; i < nz; i++) [-1, 1].forEach(s => S.kasten(0.009, h - fu, 0.009, u.x + s * X, y0 + fu + (h - fu) / 2, u.z - d / 2 + d * i / nz, 0, 0, 12));
      const q = [u.x - w / 2, u.x + w / 2, y0 + fu, y0 + h * 0.7, u.z - d / 2, u.z + d / 2]; if (u.dg) aufkleber(u, q, rnd, 'dg'); else D.farbe(0xffffff).stoff('clean', 0).bild('versand', u.x + w * 0.2, y0 + h * 0.55, u.z + d / 2 + 0.004, SEITE[2].U, SEITE[2].V, Math.min(0.28, w * 0.4), Math.min(0.19, w * 0.27));
    },
    // Lose Teile: mehrere kleine Stücke auf dem Platz von einem
    lose(u, rnd) { u.tl = u.w * u.d > 0.2 ? 5 : 2; MAL.karton(u, rnd, {au:63}); },
    platte(u, rnd) { if (u.erste) [-0.34, 0, 0.34].forEach(k => S.farbe(0xb58a55).stoff('wood', 0.3).kasten(0.11, 0.095, u.d * 0.94, u.x + k * u.w, u.y - u.h / 2 - 0.05, u.z, 17, rnd())); alu(u.w, u.d, u.x, u.y - u.h / 2, u.z, 0, rnd()); }
  };
  // Oberteil einer Transportbox, nach oben leicht enger
  function kappe(x, y, z, w, d, h, k, f, sd) { const X = w / 2, Z = d / 2, a = X * k, b = Z * k, l = Math.hypot(h, X - a), n = h / l, m = (X - a) / l, l2 = Math.hypot(h, Z - b), n2 = h / l2, m2 = (Z - b) / l2; S.farbe(f).look(9, sd, X, h / 2, Z); S.vier(x + X, y, z + Z, x + X, y, z - Z, x + a, y + h, z - b, x + a, y + h, z + b, n, m, 0, Z, h / 2); S.vier(x - X, y, z - Z, x - X, y, z + Z, x - a, y + h, z + b, x - a, y + h, z - b, -n, m, 0, Z, h / 2); S.vier(x - X, y, z + Z, x + X, y, z + Z, x + a, y + h, z + b, x - a, y + h, z + b, 0, m2, n2, X, h / 2); S.vier(x + X, y, z - Z, x - X, y, z - Z, x - a, y + h, z - b, x + a, y + h, z - b, 0, m2, -n2, X, h / 2); S.look(0, 0, 0, 0, 0).vier(x - a, y + h, z + b, x + a, y + h, z + b, x + a, y + h, z - b, x - a, y + h, z - b, 0, 1, 0, a, b); }
  // Kleine Holzpalette
  function bretter(x, y, z, w, h, d, rnd) { S.stoff('wood', 0.35); const n = Math.max(3, Math.round(d / 0.32)); if (h < 0.06) { S.farbe(0xb58a55).kasten(w, h, d, x, y + h / 2, z, 17, rnd()); return; } for (let k = 0; k < n; k++) S.farbe(0xc09660).kasten(w, 0.022, d / n * 0.72, x, y + h - 0.012, z + (k - (n - 1) / 2) * d / n * (1 + 0.28 / n), 17, rnd()); [-1, 0, 1].forEach(k => S.farbe(0xa87a45).kasten(0.09, h - 0.024, d, x + k * (w / 2 - 0.05), y + (h - 0.024) / 2, z, 17, rnd(), 4)); }
  // Aluplatte mit Randprofil. kf 1: Rand in Kennfarbe
  function alu(L, W, x, y, z, kf, sd) {
    const ring = (a0, y0, a1, y1, nr) => { const X = L / 2, Z = W / 2, dy = y1 - y0, da = a1 - a0, l = Math.hypot(dy, da), n = dy / l, m = da / l; if (kf && nr) S.kenn(1); else S.farbe(0xb4bbc0); S.stoff(kf && nr ? 'paint' : 'metal', 0.5);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(s => { const hl = s[0] ? Z : X; S.lookN([s[0] * n, m, s[1] * n], nr || 0, 0.3, hl, l / 2); const P = (a, h, e) => s[0] ? [x + s[0] * (X - a), y + h, z - s[0] * e * (Z - a)] : [x + s[1] * e * (X - a), y + h, z + s[1] * (Z - a)], p = P(a0, y0, -1), q = P(a0, y0, 1), r = P(a1, y1, 1), t = P(a1, y1, -1); S.vier(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], t[0], t[1], t[2], s[0] * n, m, s[1] * n, hl, l / 2); }); };
    S.farbe(0xc3cacf).stoff('metal', 0.7).tafel(x, y + 0.026, z, SEITE[4].U, SEITE[4].V, L / 2 - 0.05, W / 2 - 0.05, 11, sd); S.farbe(0x8a9298).tafel(x, y + 0.002, z, [1, 0, 0], [0, 0, 1], L / 2 - 0.002, W / 2 - 0.002, 11, sd); ring(0.002, 0.002, 0.002, 0.024, 1); ring(0.002, 0.024, 0.012, 0.034, 1); ring(0.012, 0.034, 0.056, 0.034, 18); ring(0.056, 0.034, 0.064, 0.026, 0);
  }
  /* ---------- Aufkleber auf Stücken ---------- */
  let dgListe = ['3'];
  const klasse = rnd => dgListe[Math.floor(rnd() * dgListe.length)];
  function aufkleber(u, t, rnd, art) {
    const bit = [1, 2, 16, 32]; D.farbe(0xffffff).stoff('clean', 0);
    for (let j = 0; j < 4; j++) {
      if (!(u.au & bit[j])) continue; const s = SEITE[j], b = j < 2 ? t[5] - t[4] : t[1] - t[0], h = t[3] - t[2], mx = (t[0] + t[1]) / 2, my = (t[2] + t[3]) / 2, mz = (t[4] + t[5]) / 2, e = (j < 2 ? t[1] - t[0] : t[5] - t[4]) / 2 + 0.003; if (j < 2 ? (j === 0 ? t[1] < u.x + u.w / 2 - 0.03 : t[0] > u.x - u.w / 2 + 0.03) : (j === 2 ? t[5] < u.z + u.d / 2 - 0.03 : t[4] > u.z - u.d / 2 + 0.03)) continue;
      const kl = (zelle, a, c, w, hh) => D.bild(zelle, mx + s.n[0] * e + s.U[0] * a, my + c, mz + s.n[2] * e + s.U[2] * a, s.U, s.V, w, hh), r = rnd();
      if (art === 'dg') { const g = Math.min(0.30, h * 0.72, b * 0.55); kl('dg' + klasse(rnd), -b * 0.14, 0.01, g, g); if (b > 0.5) kl('oben', b * 0.30, h * 0.14, 0.13, 0.13); }
      else if (art === 'gen') { if (r < 0.5) kl('versand', (rnd() - 0.5) * b * 0.35, h * 0.08, Math.min(0.24, b * 0.5), Math.min(0.16, b * 0.33)); else if (r < 0.85) kl(r < 0.65 ? 'oben' : r < 0.75 ? 'glas' : 'schirm', b * 0.28 * (rnd() < 0.5 ? 1 : -1), -h * 0.12, 0.13, 0.13); }
      else if (art === 'xps') { if (r < 0.62) kl('versand', (rnd() - 0.5) * b * 0.25, (rnd() - 0.5) * h * 0.2, Math.min(0.21, b * 0.6), Math.min(0.14, b * 0.4)); else if (r < 0.75) kl('eile', 0, 0, Math.min(0.13, h * 0.6), Math.min(0.13, h * 0.6)); }
      else if (art === 'kiste') { kl('oben', b * 0.30, h * 0.12, 0.17, 0.17); kl('versand', -b * 0.16, h * 0.1, 0.30, 0.20); }
      else if (art === 'per') { if (r < 0.5) { const w = Math.min(0.34, b * 0.6); kl('kuehlzettel', 0, -h * 0.13, w, w / 2); } else if (r < 0.7) kl('flocke', b * 0.25, -h * 0.13, 0.14, 0.14); }
      else if (art === 'mal') { if (r < 0.7) kl('versand', 0, -h * 0.12, 0.18, 0.12); }
    }
  }
  // Bild auf einem Fass, vier schmale Streifen
  function rundbild(zelle, x, y, z, r, s, g) { const q = ZELL[zelle] || ZELL.dg3, n = 4, a = g / r / 2, o = D.v, w0 = Math.atan2(s.n[2], s.n[0]); D.farbe(0xffffff).stoff('clean', 0).look(0, 0, 0, 0, 0); for (let k = 0; k <= n; k++) { const w = w0 + a - 2 * a * k / n, c = Math.cos(w), e = Math.sin(w), f = q[0] + (q[2] - q[0]) * k / n; D.ecke(x + c * r, y - g / 2, z + e * r, c, 0, e, f, q[1]); D.ecke(x + c * r, y + g / 2, z + e * r, c, 0, e, f, q[3]); if (k) { const i = o + k * 2; D.drei(i - 2, i, i + 1); D.drei(i - 2, i + 1, i - 1); } } }

  /* ---------- Wartestapel: rückwärts gestapelt, das erste Stück liegt oben ---------- */
  // t ist die Richtung weg von der ULD, b die Richtung an ihr entlang
  function warte(U, spec, K) {
    const n = U.length, y0 = spec.bodenY + 0.14, q = spec.stapelSeite[1] === 'z', s = spec.stapelSeite[0] === '+' ? 1 : -1, near = spec.stapelAbstand == null ? (q ? (s > 0 ? K.z1 : -K.z0) : spec.len / 2) + (spec.con && !q && s > 0 ? spec.tuer + 0.1 + U.reduce((m, u) => Math.max(m, u.w), 0) : 0.35) : +spec.stapelAbstand, bMax = q ? 3.4 : 2.6;
    const ort = (t, y, b) => q ? [b, y, s * (near + t)] : [s * (near + t), y, b], fertig = (h, t, b) => { const m = ort(t / 2, 0, 0); return {x:m[0], z:m[2], h, b, t, lx:q ? b : t, lz:q ? t : b, boden:spec.bodenY, seite:spec.stapelSeite, abstand:near, q}; }; if (!n) return fertig(0, 0, 0);
    if (U[0].art === 'platte') { let t = q ? U[0].d : U[0].w, b = q ? U[0].w : U[0].d; const dr = t > b ? 1 : 0; if (dr) [t, b] = [b, t]; U.forEach((u, i) => { u.von = ort(t / 2, y0 + u.h / 2 + (n - 1 - i) * (u.h + 0.006), 0); u.dreh = dr; }); return fertig(0.14 + n * 0.042, t, b); }
    let v = 0, mt = 0, mb = 0; U.forEach(u => { v += u.w * u.h * u.d; mt = Math.max(mt, q ? u.d : u.w); mb = Math.max(mb, q ? u.w : u.d); });
    // Mehrere Packungen versuchen, die niedrigste gewinnt. V: [Nutzfläche, Lücken Strafe], 0 = Grundriss der ULD übernehmen, 1 = ebenso, aber quer gedreht
    const g = 0.1, T0 = Math.min(2.4, Math.max(1.0, mt)), B0 = Math.min(bMax, Math.max(1.0, mb)); let best = null;
    const lege = V => {
      let T, B, t0 = 0, b0 = 0; const P = []; let top = 0;
      const R = Array.isArray(V) ? null : U.map(u => V ? [u.z, -u.x, u.d, u.w] : [u.x, u.z, u.w, u.d]);
      // Schmale obere Lagen der ULD liegen im Stapel unten: auf die volle Breite verteilen, damit oben nichts übersteht
      if (R) [0, 1].forEach(e => { const m = k => R.reduce((w, u) => Math.max(w, k * u[e] + u[2 + e] / 2), -9), W = m(1) + m(-1), M = (m(1) - m(-1)) / 2, L = {}; R.forEach((u, i) => { const k = U[i].la, l = L[k] || (L[k] = {a:9, b:-9, p:9}); l.a = Math.min(l.a, u[e] - u[2 + e] / 2); l.b = Math.max(l.b, u[e] + u[2 + e] / 2); }); R.forEach((u, i) => { const l = L[U[i].la]; if (u[e] - u[2 + e] / 2 < l.a + 0.02 || u[e] + u[2 + e] / 2 > l.b - 0.02) l.p = Math.min(l.p, u[2 + e]); });
        R.forEach((u, i) => { const l = L[U[i].la], w = l.b - l.a, f = w < W - 0.05 && w - l.p > 0.1 ? (W - l.p) / (w - l.p) : 1; u[e] = M + (u[e] - (l.a + l.b) / 2) * f; }); });
      if (R) { let a = 9, b = -9, c = 9, d = -9; R.forEach(u => { a = Math.min(a, u[0] - u[2] / 2); b = Math.max(b, u[0] + u[2] / 2); c = Math.min(c, u[1] - u[3] / 2); d = Math.max(d, u[1] + u[3] / 2); }); T = q ? d - c : b - a; B = q ? b - a : d - c; if (T > 2.401 || B > (best ? 3.4 : bMax) + 0.001) return; t0 = (q ? (s > 0 ? c : -d) : (s > 0 ? a : -b)); b0 = q ? (a + b) / 2 : (c + d) / 2; }
      else { const fl = clamp(v / V[0], 0.8, 2.4 * bMax); T = clamp(Math.sqrt(fl * (q ? 0.7 : 0.9)), T0, 2.4); B = clamp(fl / T, B0, bMax); }
      const nx = Math.floor(T / g + 0.5), nz = Math.floor(B / g + 0.5), H = new Float32Array(nx * nz);
      if (R) { const F = []; for (let i = n - 1; i >= 0; i--) { const u = U[i], k = R[i], t = s * (q ? k[1] : k[0]) - t0, b = (q ? k[0] : k[1]) - b0, ht = (q ? k[3] : k[2]) / 2 - 0.004, hb = (q ? k[2] : k[3]) / 2 - 0.004; let m = 0; for (const f of F) if (Math.abs(f[0] - t) < f[2] + ht && Math.abs(f[1] - b) < f[3] + hb) m = Math.max(m, f[4]); F.push([t, b, ht, hb, m + u.h + 0.004]); P[i] = [t, m, b]; top = Math.max(top, m + u.h); } }
      else for (let i = n - 1; i >= 0; i--) { const u = U[i], a = Math.min(nx, Math.max(1, Math.ceil((q ? u.d : u.w) / g - 0.1))), b = Math.min(nz, Math.max(1, Math.ceil((q ? u.w : u.d) / g - 0.1))); let be = 1e9, bx = 0, bz = 0, bh = 0;
        for (let x = 0; x <= nx - a; x++) for (let z = 0; z <= nz - b; z++) { let m = 0, s = 0; for (let p = x; p < x + a && m <= be; p++) { const o = p * nz; for (let q = z; q < z + b; q++) { const h = H[o + q]; if (h > m) m = h; s += h; } } if (m > be) continue; const w = m + (m - s / (a * b)) * V[1] + x * 0.0003 + z * 0.0002; if (w < be) { be = w; bx = x; bz = z; bh = m; } }
        for (let p = bx; p < bx + a; p++) for (let q = bz; q < bz + b; q++) H[p * nz + q] = bh + u.h + 0.004; top = Math.max(top, bh + u.h); if (best && top >= best.top) return; P[i] = [(bx + a / 2) * g, bh, (bz + b / 2 - nz / 2) * g]; }
      if (!best || top < best.top) best = {top, P, T:R ? T : nx * g, B:R ? B : nz * g, dreh:V === 1 ? 1 : 0};
    };
    [0, ...(spec.con ? [] : [1]), [1.0, 0.4], [1.0, 0.1], [1.0, 0.8]].forEach(V => { if (!best || best.top > 1.7) lege(V); }); if (best.top > 1.9) [[0.4, 0.2], [0.4, 0.5]].forEach(lege); if (best.top > 2.2 && !spec.con) [0, 1].forEach(lege); // sonst würde der Stapel zu hoch, dann lieber breiter
    U.forEach((u, i) => { const p = best.P[i]; u.von = ort(p[0], y0 + p[1] + u.h / 2, p[2]); u.dreh = best.dreh; });
    return fertig(0.14 + best.top, best.T, best.B);
  }
  function warteHolz(W, weg, rnd) { S.bew(6, 1, weg, 0, 0, 0, 0); const a = Math.max(1, Math.round(W.lx / 1.25)), b = Math.max(1, Math.round(W.lz / 1.25)); for (let i = 0; i < a; i++) for (let k = 0; k < b; k++) bretter(W.x + (i - (a - 1) / 2) * W.lx / a, W.boden, W.z + (k - (b - 1) / 2) * W.lz / b, W.lx / a - 0.03, 0.135, W.lz / b - 0.03, rnd); S.fest(); }

  /* ---------- Hülle über der Ladung ---------- */
  // Obere Kette von links nach rechts als [z,y]
  function kette(U) {
    const m = new Map(); U.forEach(u => [u.z - u.d / 2, u.z + u.d / 2].forEach(z => { const k = Math.round(z * 500) / 500, y = u.y + u.h / 2; if (!(m.get(k) >= y)) m.set(k, y); })); const P = [...m.entries()].sort((a, b) => a[0] - b[0]), H = [];
    P.forEach(p => { while (H.length > 1) { const a = H[H.length - 2], b = H[H.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= -1e-5) H.pop(); else break; } H.push(p); }); return H;
  }
  // Offenen Zug nach außen versetzen. Gibt [z, y, nz, ny]
  function versetzt(P, d) {
    const n = P.length, N = []; for (let i = 0; i < n - 1; i++) { const a = P[i + 1][0] - P[i][0], b = P[i + 1][1] - P[i][1], l = Math.hypot(a, b) || 1; N.push([-b / l, a / l]); }
    return P.map((p, i) => { const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)], c = 1 + a[0] * b[0] + a[1] * b[1], z = (a[0] + b[0]) / c, y = (a[1] + b[1]) / c, l = Math.hypot(z, y); return [p[0] + z * d, p[1] + y * d, z / l, y / l]; });
  }
  const FUSS = 0.26; // Höhe, ab der das Netz an der Ladung anliegt
  function huelle(U, gleich, len, K) {
    let x0 = 9, x1 = -9, y1 = 0; U.forEach(u => { x0 = Math.min(x0, u.x - u.w / 2); x1 = Math.max(x1, u.x + u.w / 2); y1 = Math.max(y1, u.y + u.h / 2); }); const n = gleich ? 1 : clamp(Math.round((x1 - x0) / 0.4), 3, 8), G = [], fach = (a, b) => U.filter(u => u.x + u.w / 2 > a + 0.015 && u.x - u.w / 2 < b - 0.015);
    const alle = kette(U); for (let k = 0; k <= n; k++) { const a = x0 + (x1 - x0) * k / n, w = (x1 - x0) / n, L = gleich ? U : fach(Math.max(x0, a - w), Math.min(x1, a + w)); G.push({x:a, H:L.length ? kette(L) : alle}); }
    return {x0, x1, y1, G, alle, gleich, len, K, bei:(a, b) => { const L = gleich ? U : fach(a, b); return L.length ? kette(L) : alle; }};
  }
  // Zug mit Fuß links und rechts, eng genug geteilt. l Bogenlänge, d Abstand unter der Schulter, s Seite
  function netzzug(H, K, d, mx) {
    const f = Math.min(FUSS, H[0][1] * 0.6), g = Math.min(FUSS, H[H.length - 1][1] * 0.6), V = versetzt([[H[0][0], f], ...H, [H[H.length - 1][0], g]], d), P = [[K.b0 + 0.028, 0.038, -0.8, 0.6], ...V, [K.b1 - 0.028, 0.038, 0.8, 0.6]], n = P.length, o = []; let l = 0;
    P.forEach((p, i) => { if (i) { const v = P[i - 1], a = Math.hypot(p[0] - v[0], p[1] - v[1]), m = Math.max(1, Math.ceil(a / mx)); for (let k = 1; k < m; k++) o.push({z:v[0] + (p[0] - v[0]) * k / m, y:v[1] + (p[1] - v[1]) * k / m, nz:0, ny:0, l:l + a * k / m, i:i - k / m}); l += a; } o.push({z:p[0], y:p[1], nz:p[2], ny:p[3], l, i}); });
    o.forEach((p, i) => { if (!p.nz && !p.ny) { const a = o[i - 1], b = o[i + 1], dz = b.z - a.z, dy = b.y - a.y, q = Math.hypot(dz, dy); p.nz = -dy / q; p.ny = dz / q; } }); const li = o.find(p => p.i === 2), re = o.find(p => p.i === n - 3); o.forEach(p => { p.s = p.l < li.l ? -1 : p.l > re.l ? 1 : 0; const k = p.s < 0 ? li : p.s > 0 ? re : p; p.d = Math.abs(p.l - k.l); p.D = p.s < 0 ? li.l : p.s > 0 ? l - re.l : 0; p.ky = k.y; p.kz = k.z; }); o.L = l; o.fuss = [o.findIndex(p => p.i === 1), o.findIndex(p => p.i === n - 2)]; return o;
  }
  // Zwei Punktreihen verbinden. Kein Dreieck darf nur aus Randpunkten bestehen, sonst wird es eine volle Fläche
  function naht(A, B, la, lb) {
    const n = A.length, m = B.length, ra = v => D.s[v * 4 + 3] < 0.004 ? 1 : 0, W = new Float64Array(n * m).fill(1e9), V = new Uint8Array(n * m); W[0] = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const o = i * m + j, d = Math.abs(la(i) - lb(j)); if (i && W[o - m] + d + 50 * (ra(A[i - 1]) & ra(B[j]) & ra(A[i])) < W[o]) { W[o] = W[o - m] + d + 50 * (ra(A[i - 1]) & ra(B[j]) & ra(A[i])); V[o] = 1; } if (j && W[o - 1] + d + 50 * (ra(A[i]) & ra(B[j - 1]) & ra(B[j])) < W[o]) { W[o] = W[o - 1] + d + 50 * (ra(A[i]) & ra(B[j - 1]) & ra(B[j])); V[o] = 2; } }
    let i = n - 1, j = m - 1; while (i || j) { if (V[i * m + j] === 1) { D.drei(A[i - 1], A[i], B[j]); i--; } else { D.drei(A[i], B[j], B[j - 1]); j--; } }
  }
  function netz(Hu, spec) {
    const X0 = Hu.x0 - 0.012, X1 = Hu.x1 + 0.012, xr = Hu.len / 2 - 0.028, Y0 = Hu.y1 + 0.55, K = Hu.K, B = K.b1 - K.b0, pu = Hu.len / Math.round(Hu.len / 0.27), pz = B / Math.round(B / 0.27); D.farbe(0xece8dc).stoff('fabric', 0).look(0, 0, 0, 0, 0); const w = ZELL.weiss, wu = (w[0] + w[2]) / 2, wv = (w[1] + w[3]) / 2;
    let n = Hu.gleich ? Math.max(4, Math.round((X1 - X0) / 0.42)) : Hu.G.length - 1, G = []; for (let k = 0; k <= n; k++) { const g = Hu.gleich ? Hu.G[0] : Hu.G[k], x = X0 + (X1 - X0) * k / n; G.push({x, q:netzzug(g.H, K, 0.012, 0.55)}); } const L0 = G[0].q.L, pv = L0 / Math.round(L0 / 0.27), mm = 1 / Math.hypot(1 / pu, 1 / pv), pk = (x, y, z, a, b, c, k, d, l, A0, A1, r) => { D.bew(7, d, Y0, k[0] - x, k[1] - y, k[2] - z, l); D.s0 = A0; D.s1 = A1; D.s2 = mm; D.s3 = r; return D.ecke(x, y, z, a, b, c, wu, wv); };
    // Mantel über die Längsseiten und oben
    G.forEach((g, k) => { const xk = k === 0 ? 0 : k === n ? 0 : Math.min(g.x - X0, X1 - g.x), fl = g.q[g.q.fuss[0]].l, fr = g.q[g.q.fuss[1]].l; g.v = g.q.map(p => { const am = Math.min(1, p.l < fl ? p.l / fl : p.l > fr ? (g.q.L - p.l) / (g.q.L - fr) : 1), x = k === 0 ? -xr * (1 - am) + g.x * am : k === n ? xr * (1 - am) + g.x * am : g.x; return pk(x, p.y, p.z, 0, p.ny, p.nz, [g.x, p.ky, p.kz], p.d, p.D, x / pu + 0.5, p.l / pv * g.q.L / g.q.L, Math.min(xk + 0.001, Math.abs(p.l - fl), Math.abs(p.l - fr))); }); });
    for (let k = 0; k < n; k++) naht(G[k].v, G[k + 1].v, i => G[k].q[i].l / G[k].q.L, j => G[k + 1].q[j].l / G[k + 1].q.L, false);
    // Stirnseiten
    [[G[0], -1, X0], [G[n], 1, X1]].forEach(([g, s, xe]) => {
      const C = g.q.filter((p, i) => p.s === 0), z0 = C[0].z, z1 = C[C.length - 1].z, sp = []; const R = 4; C.forEach(p => { const fz = K.b0 + 0.028 + (p.z - z0) / (z1 - z0) * (B - 0.056), ro = Math.min(p.z - z0, z1 - p.z) + 0.001, F = Math.min(FUSS, p.y * 0.6), r = []; for (let k = 0; k <= R; k++) { const y = k < R ? p.y + (F - p.y) * k / (R - 1) : 0.038, x = k < R ? xe : s * xr, z = k < R ? p.z : fz, d = p.y - y; r.push(pk(x, y, z, s, 0, 0, [xe, p.y, p.z], d, p.y - 0.038, z / pz + 0.5, y / pv, Math.min(ro, k === R - 1 ? 0 : k === R ? F : Math.min(p.y - y + 0.001, y - F)))); } sp.push(r); });
      for (let c = 0; c < sp.length - 1; c++) for (let k = 0; k < R; k++) { const a = sp[c][k], b = sp[c + 1][k], d = sp[c][k + 1], e = sp[c + 1][k + 1]; const R4 = v => D.s[v * 4 + 3], q = Math.max(R4(a), R4(e)) >= Math.max(R4(b), R4(d)) ? [a, b, e, a, e, d] : [b, e, d, b, d, a]; if (s > 0) { D.drei(q[0], q[1], q[2]); D.drei(q[3], q[4], q[5]); } else { D.drei(q[0], q[2], q[1]); D.drei(q[3], q[5], q[4]); } }
    }); D.fest(); return {pu, pz};
  }
  // Mantel in Höhenringen (Folie, Thermohaube). Y: Höhen, r: Punkte je Ring mit abgeschrägten Ecken
  function mantel(Q, Hu, Y, d, fn) {
    const H = Hu.alle, z = y => { let a = H[0][0], b = H[H.length - 1][0]; for (let i = 0; i < H.length - 1; i++) { const p = H[i], q = H[i + 1]; if (y > Math.min(p[1], q[1]) - 1e-6 && y <= Math.max(p[1], q[1]) + 1e-6 && Math.abs(q[1] - p[1]) > 1e-6) { const t = p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]); if (q[1] > p[1]) a = t; else b = t; } } return [a - d, b + d]; };
    const x0 = Hu.x0 - d, x1 = Hu.x1 + d, r = 0.035, ring = y => { const q = z(y), a = q[0], b = q[1], m = (x0 + x1) / 2, k = (a + b) / 2; return [[x1 - r, b], [m, b], [x0 + r, b], [x0, b - r], [x0, k], [x0, a + r], [x0 + r, a], [m, a], [x1 - r, a], [x1, a + r], [x1, k], [x1, b - r], [x1 - r, b]]; };
    const N = [[0.38, 0.92], [0, 1], [-0.38, 0.92], [-0.92, 0.38], [-1, 0], [-0.92, -0.38], [-0.38, -0.92], [0, -1], [0.38, -0.92], [0.92, -0.38], [1, 0], [0.92, 0.38], [0.38, 0.92]], um = []; let l = 0; ring(Y[0]).forEach((p, i, R) => { if (i) l += Math.hypot(p[0] - R[i - 1][0], p[1] - R[i - 1][1]); um.push(l); });
    const Z = Y.map((y, j) => { const R = ring(y), g = j ? ring(Y[j - 1]) : R, nx = j < Y.length - 1 ? ring(Y[j + 1]) : R; return R.map((p, i) => { const e = Math.abs(nx[i][1]) - Math.abs(g[i][1]), dy = Y[Math.min(Y.length - 1, j + 1)] - Y[Math.max(0, j - 1)], ny = clamp(-e / (dy || 1), 0, 1.6) * Math.abs(N[i][1]), q = Math.hypot(1, ny); return fn(p[0], y, p[1], N[i][0] / q, ny / q, N[i][1] / q, um[i], um[i] / l, j); }); });
    for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < 12; i++) { const a = Z[j][i], b = Z[j][i + 1], c = Z[j + 1][i + 1], e = Z[j + 1][i]; Q.drei(a, b, c); Q.drei(a, c, e); } return Z;
  }
  const hoehen = (Hu, a) => { const y = [a]; Hu.alle.map(p => p[1]).concat(a + (Hu.y1 - a) * 0.5).sort((p, q) => p - q).forEach(v => { if (v > y[y.length - 1] + 0.12) y.push(v); }); if (y[y.length - 1] < Hu.y1 - 0.001) y[y.length - 1] = Hu.y1; return y; };
  function folie(Hu) { const w = ZELL.weiss, wu = (w[0] + w[2]) / 2, wv = (w[1] + w[3]) / 2, a = 0.05, run = (Hu.y1 - a) / 0.30 + 1; D.farbe(0xeaf4fa).stoff('glass', 0).look(0, 0, 0, 0, 0).bew(8, 0, run, 0, 0, 0, 0); mantel(D, Hu, hoehen(Hu, a), 0.005, (x, y, z, n, m, o, u, an) => { D.s0 = u; D.s1 = y; D.s2 = an; D.s3 = y - a; return D.ecke(x, y, z, n, m, o, wu, wv); }); D.fest(); }
  function thermo(Hu, ab) { S.farbe(0xe3e8eb).stoff('metal', 0.1).bew(3, 0.001, T_FOLIE, 0, 0.75, 0, 0); const Y = hoehen(Hu, ab); mantel(S, Hu, Y, 0.007, (x, y, z, n, m, o, u) => { S.s0 = S.s1 = S.s2 = 9; S.s3 = 7.3; return S.ecke(x, y, z, n, m, o, u, y); }); const H = Hu.alle, f = H.filter(p => p[1] > Hu.y1 - 0.02), a = f[0][0], b = f[f.length - 1][0]; S.tafel((Hu.x0 + Hu.x1) / 2, Hu.y1 + 0.006, (a + b) / 2, SEITE[4].U, SEITE[4].V, (Hu.x1 - Hu.x0) / 2, (b - a) / 2, 7, 0.6); S.kenn(1).stoff('fabric').bew(3, 0.001, T_FOLIE, 0, 0.75, 0, 0); mantel(S, Hu, [ab - 0.05, ab + 0.03], 0.010, (x, y, z, n, m, o, u) => { S.look(0, 0, 0, 0, 0); return S.ecke(x, y, z, n, m, o, u, y); }); S.fest(); }

  /* ---------- Gurte und Kantenleisten in Kennfarbe ---------- */
  // P: Punkte [x,y,z], N: Richtung nach außen, W: Breitenrichtung
  function band(P, N, W, br, lose, t0) {
    let L = 0; const l = [0]; for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); l.push(L); } const h = br / 2, dk = 0.007; S.kenn(1).stoff('fabric', 0.12);
    const e = (i, s, n, tief, u) => { const p = P[i], m = N[i], k = l[i] / L, f = lose * Math.sin(PI * clamp(k * 1.06 - 0.03, 0, 1)) ; S.t0 = 2; S.t1 = k * 0.96; S.t2 = t0; S.z0 = m[0] * f; S.z1 = m[1] * f; S.z2 = m[2] * f; return S.ecke(p[0] + W[0] * h * s - m[0] * tief, p[1] + W[1] * h * s - m[1] * tief, p[2] + W[2] * h * s - m[2] * tief, n[0], n[1], n[2], u * h, l[i]); };
    for (let i = 0; i < P.length - 1; i++) { const T = [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1], P[i + 1][2] - P[i][2]], q = Math.hypot(...T) || 1; let n = [(T[1] * W[2] - T[2] * W[1]) / q, (T[2] * W[0] - T[0] * W[2]) / q, (T[0] * W[1] - T[1] * W[0]) / q], v = 1; if (n[0] * N[i][0] + n[1] * N[i][1] + n[2] * N[i][2] < 0) { n = n.map(a => -a); v = -1; } S.lookN(n, 15, 0.2, h, 9);
      const a = e(i, -1, n, 0, -1), b = e(i, 1, n, 0, 1), c = e(i + 1, 1, n, 0, 1), d = e(i + 1, -1, n, 0, -1); if (v < 0) { S.drei(a, b, c); S.drei(a, c, d); } else { S.drei(a, c, b); S.drei(a, d, c); }
      S.look(0, 0, 0, 0, 0); [-1, 1].forEach(s => { const m = [W[0] * s, W[1] * s, W[2] * s], a = e(i, s, m, 0, s), b = e(i + 1, s, m, 0, s), c = e(i + 1, s, m, dk, s), d = e(i, s, m, dk, s); if (v * s < 0) { S.drei(a, b, c); S.drei(a, c, d); } else { S.drei(a, c, b); S.drei(a, d, c); } }); } S.fest();
  }
  function gurte(Hu, quer, laengs, br) {
    const K = Hu.K, Q = [], bw = br || 0.105; quer.forEach(x => { const Z = netzzug(Hu.bei(x - 0.06, x + 0.06), K, 0.020, 9); band(Z.map(p => [x, p.y, p.z]), Z.map((p, i) => i === 0 || i === Z.length - 1 ? [0, 1, 0] : [0, p.ny, p.nz]), [1, 0, 0], bw, 0.10, T_GURT); Q.push([x, Z]); });
    laengs.forEach(z => { let y = 0; Hu.alle.forEach((p, i, H) => { const q = H[i + 1]; if (q && z >= p[0] && z <= q[0]) y = p[1] + (q[1] - p[1]) * (z - p[0]) / (q[0] - p[0]); }); const a = Hu.x0 - 0.022, b = Hu.x1 + 0.022, xr = Hu.len / 2 - 0.026, f = Math.min(FUSS, y * 0.6); y += 0.030; band([[-xr, 0.04, z], [a, f, z], [a, y, z], [(a + b) / 2, y, z], [b, y, z], [b, f, z], [xr, 0.04, z]], [[0, 1, 0], [-1, 0.1, 0], [-0.7, 0.7, 0], [0, 1, 0], [0.7, 0.7, 0], [1, 0.1, 0], [0, 1, 0]], [0, 0, 1], bw, 0.10, T_GURT + 0.04); }); return Q;
  }
  function ratschen(Q, y) { Q.forEach(([x, Z]) => { const r = Z.filter(p => p.s > 0 && p.i >= Z[Z.fuss[1]].i - 1)[0], z = Z[Z.fuss[1]].z; S.bew(2, 0.05, T_GURT, 0, 0, 0.10, 0).farbe(0x3a4046).stoff('steel').kasten(0.125, 0.15, 0.024, x, y, z + 0.001, 0, 0, 32); S.farbe(0xc3cacf).kasten(0.10, 0.035, 0.024, x, y + 0.05, z + 0.009, 0, 0, 32); }); S.fest(); }
  // Farbige Leisten auf allen oberen Kanten
  function leisten(Hu, b) {
    const V = versetzt([[Hu.alle[0][0], 0.1], ...Hu.alle, [Hu.alle[Hu.alle.length - 1][0], 0.1]], 0.007), n = V.length, x0 = Hu.x0 - 0.007, x1 = Hu.x1 + 0.007; S.kenn(1).stoff('clean', 0.15).bew(3, 0.10, T_FOLIE + 0.04, 0, 0.7, 0, 0);
    const qu = (p, q, r, t, m) => { const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [t[0] - p[0], t[1] - p[1], t[2] - p[2]], c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; S.look(0, 0, 0, 0, 0); if (c[0] * m[0] + c[1] * m[1] + c[2] * m[2] < 0) S.vier(...p, ...t, ...r, ...q, ...m, 0.3, 0.05); else S.vier(...p, ...q, ...r, ...t, ...m, 0.3, 0.05); };
    const auf = (p, q, l) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(l, d * 0.5) / d; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
    if (Hu.gleich) for (let i = 1; i < n - 1; i++) [i - 1, i + 1].forEach(j => { const p = V[i], e = auf(p, V[j], b), dz = V[j][0] - p[0], dy = V[j][1] - p[1], l = Math.hypot(dz, dy), m = j > i ? [0, dz / l, -dy / l] : [0, -dz / l, dy / l]; qu([x0, p[1], p[0]], [x1, p[1], p[0]], [x1, e[1], e[0]], [x0, e[1], e[0]], m); });
    // Stirnkanten: Rahmen auf der Stirnfläche und Schenkel nach innen
    [[x0, -1, Hu.G[0]], [x1, 1, Hu.G[Hu.G.length - 1]]].forEach(([x, s, g]) => { const Vg = Hu.gleich ? V : versetzt([[g.H[0][0], 0.1], ...g.H, [g.H[g.H.length - 1][0], 0.1]], 0.007), I = versetzt(Vg.map(q => [q[0], q[1]]), -b); for (let i = 1; i < Vg.length - 2; i++) { const p = Vg[i], q = Vg[i + 1], a = I[i], c = I[i + 1], dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy); qu([x, p[1], p[0]], [x, q[1], q[0]], [x, c[1], c[0]], [x, a[1], a[0]], [s, 0, 0]); qu([x, p[1], p[0]], [x, q[1], q[0]], [x - s * b, q[1], q[0]], [x - s * b, p[1], p[0]], [0, dz / l, -dy / l]); }
      if (Hu.gleich) [[1, 1], [Vg.length - 2, -1]].forEach(([i, r]) => { const p = Vg[i], u = Math.max(0.3, p[1] - 0.32); qu([x, p[1], p[0]], [x, p[1] - 0.001, p[0] + r * b], [x, u, p[0] + r * b], [x, u, p[0]], [s, 0, 0]); qu([x, p[1], p[0]], [x - s * b, p[1], p[0]], [x - s * b, u, p[0]], [x, u, p[0]], [0, 0, -r]); }); }); S.fest();
  }
  function oesen(len, K, N) { S.farbe(0xd3d9dd).stoff('metal'); const n = Math.round(len / N.pu), m = Math.round((K.b1 - K.b0) / N.pz); for (let k = 0; k < n; k += 1) [-1, 1].forEach(s => S.kasten(0.05, 0.016, 0.026, (k + 0.5) * N.pu - len / 2, 0.041, s > 0 ? K.b1 - 0.032 : K.b0 + 0.032, 0, 0, 11)); for (let k = 0; k < m; k++) [-1, 1].forEach(s => S.kasten(0.026, 0.016, 0.05, s * (len / 2 - 0.032), 0.041, K.b0 + (k + 0.5) * N.pz, 0, 0, 56)); }

  /* ---------- Großes Etikett: Kürzel, Name, Nummer, Gewicht ---------- */
  const tausend = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kg';
  const dgG = w => Math.min(0.46, w * 0.72 * 0.84), dgZ = (q, w) => q.cat === 'dgr' ? 0.05 + Math.min(2, q.dg.length) * (dgG(w) + 0.02) : 0; // Zusatzbreite rechts neben dem Etikett
  const passt = (q, w, platz) => { while (w > 0.2 && w + dgZ(q, w) + 0.03 > platz) w *= 0.94; return w; };
  function etikett(spec, x, y, z, s, w) {
    const h = w * 0.72, U = s.U, V = s.V, P = (a, b) => [x + U[0] * a + V[0] * b, y + U[1] * a + V[1] * b, z + U[2] * a + V[2] * b], f = (zelle, a, b, ww, hh) => D.bild(zelle, ...P(a, b), U, V, ww, hh), t = (txt, a, b, g, mx, bd) => D.text(txt, ...P(a, b), U, V, g, mx, bd), k = ART[spec.cat]; D.stoff('clean', 0);
    D.farbe(0x20262b); f('weiss', 0, 0, w + 0.024, h + 0.024); D.farbe(0xfafaf7); f('weiss', 0, 0, w, h); D.kenn(1); f('weiss', 0, h * 0.235, w - 0.03, h * 0.49); D.kenn(1, 1); f('code' + spec.cat, -w * 0.19, h * 0.25, w * 0.56, h * 0.385); t(k.name, w * 0.12, h * 0.33, h * 0.125, w * 0.35, -1);
    D.farbe(0xffffff); f({gen:'oben', xps:'eile', dgr:'gefahrzettel', uld:'oben', per:'flocke', avi:'tier', mal:'brief'}[spec.cat], w * 0.36, h * 0.13, spec.cat === 'dgr' ? h * 0.36 : h * 0.19, h * (spec.cat === 'dgr' ? 0.18 : 0.19)); D.farbe(0x15191c); t(spec.code, -w * 0.46, -h * 0.115, h * 0.19, w * 0.9, -1); t(spec.kg ? tausend(spec.kg) : 'leer', -w * 0.46, -h * 0.29, h * 0.17, w * 0.45, -1); if (spec.note) t(spec.note, w * 0.46, -h * 0.29, h * 0.11, w * 0.45, 1); f('strich', 0, -h * 0.43, w * 0.92, h * 0.05);
    if (spec.cat === 'dgr') { const g = dgG(w); spec.dg.slice(0, 2).forEach((c, i) => { const a = (w / 2 + g / 2 + 0.05 + i * (g + 0.02)) * (i % 2 ? 1 : 1); D.farbe(0xffffff); f('dg' + c, a, h * 0.08, g, g); }); if (spec.un) { const a = w / 2 + g / 2 + 0.05; D.farbe(0x15191c); f('weiss', a, -h * 0.5 + 0.045, g * 0.9, 0.115); D.farbe(0xffffff); f('weiss', a, -h * 0.5 + 0.045, g * 0.9 - 0.014, 0.101); D.farbe(0x15191c); t(spec.un, a, -h * 0.5 + 0.045, 0.092, g * 0.8, 0); } }
  }

  /* ---------- Container ---------- */
  function container(spec, K, rnd, inhalt) {
    const kalt = spec.kalt, L = spec.len, X = L / 2, P0 = K.P, P = innen(P0, 0.009, 0.0), I = innen(P0, kalt ? 0.065 : 0.028, 0.05), fw = kalt ? 0.06 : 0.05, R = innen(P0, fw, fw), n = P.length, x0 = -X + 0.009, x1 = X - 0.009, haut = kalt ? 0xf1f3f4 : 0xc2c9ce, nr = kalt ? 12 : 5, C = {};
    const wand = (a, b, xa, xb, d, nrr, um) => { const dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy); if (l < 0.01) return; const N = [0, -dz / l, dy / l], U = um ? [-1, 0, 0] : [1, 0, 0], V = um ? [0, dy / l, dz / l] : [0, dy / l, dz / l], n2 = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]; const f = (n2[1] * N[1] + n2[2] * N[2]) * (um ? -1 : 1) < 0; S.tafel((xa + xb) / 2, (a[1] + b[1]) / 2 + N[1] * d, (a[0] + b[0]) / 2 + N[2] * d, f ? [-U[0], 0, 0] : U, V, (xb - xa) / 2, l / 2, nrr, rnd()); };
    // Boden
    S.farbe(0x9aa2a8).stoff('metal', 0.6).kasten(L - 0.006, 0.012, K.b1 - K.b0 - 0.004, 0, 0.007, (K.b0 + K.b1) / 2, 11, 0.4);
    // Haut: jede Kante außer der untersten wird eine Wand
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; if (b[1] < 0.02 && a[1] < 0.02) continue; S.farbe(haut, 0.96 + rnd() * 0.06).stoff(kalt ? 'clean' : 'metal', 0.2); if (!kalt) { S.m0 = 0.46; S.m1 = 0.6; } wand(a, b, x0, x1, 0, nr); S.farbe(kalt ? 0xdfe4e7 : 0xaeb6bc).stoff('clean', 0.2, 0.10); wand(I[i], I[(i + 1) % n], x0 + 0.02, kalt ? x1 : x1 - 0.03, 0, kalt ? 12 : 5, true); }
    S.farbe(haut).stoff(kalt ? 'clean' : 'metal', 0.16); if (!kalt) { S.m0 = 0.46; S.m1 = 0.6; } S.schild(P, x0, -1, nr, rnd()); S.farbe(kalt ? 0xdfe4e7 : 0xaeb6bc).stoff('clean', 0.2, 0.10).schild(I, x0 + 0.03, 1, kalt ? 12 : 5, rnd()); S.farbe(0x9aa2a8).stoff('metal', 0.6, 0.04).tafel(0, 0.05, (I[0][0] + I[1][0]) / 2, SEITE[4].U, SEITE[4].V, X - 0.03, (I[1][0] - I[0][0]) / 2, 11, 0.2);
    // Rahmen vorne und hinten, Kantenprofile: oben und unten in Kennfarbe
    const rahmen = (x, s, A0, A1) => { for (let i = 0; i < n; i++) { const a = A0[i], b = A0[(i + 1) % n], c = A1[(i + 1) % n], d = A1[i], oben = a[1] > K.hMax - 0.06 && b[1] > K.hMax - 0.06, unten = a[1] < 0.03 && b[1] < 0.03; if (oben || unten) S.kenn(1).stoff('paint', 0.35); else S.farbe(kalt ? 0x7f8a92 : 0xd0d6da).stoff(kalt ? 'clean' : 'metal', 0.5); S.schild([a, b, c, d], x, s, 0, 0); } };
    rahmen(X - 0.001, 1, P0, R); rahmen(-X + 0.001, -1, P0, innen(P0, 0.045, 0.045));
    for (let i = 0; i < n; i++) { const p = P0[i]; [(i + 1) % n, (i + n - 1) % n].forEach((j, k) => { const q = P0[j], l = Math.hypot(q[0] - p[0], q[1] - p[1]), b = Math.min(0.055, l / 2), e = [p[0] + (q[0] - p[0]) * b / l, p[1] + (q[1] - p[1]) * b / l]; if (q[1] < 0.02 && p[1] < 0.02) return; const oben = p[1] > K.hMax - 0.03, unten = p[1] < 0.03; if (oben || unten) S.kenn(1).stoff('paint', 0.35); else S.farbe(kalt ? 0x7f8a92 : 0xd0d6da).stoff(kalt ? 'clean' : 'metal', 0.5); if (oben) { const g = Math.min(0.09, l / 2) / l; e[0] = p[0] + (q[0] - p[0]) * g; e[1] = p[1] + (q[1] - p[1]) * g; } if (k) wand(e, p, -X, X, -0.001, 0); else wand(p, e, -X, X, -0.001, 0); }); }
    // Dach: breites Band in Kennfarbe, damit man es auch von oben erkennt
    const dach = P.filter(q => q[1] > K.hMax - 0.03), dz0 = Math.min(...dach.map(q => q[0])), dz1 = Math.max(...dach.map(q => q[0])), dm = (dz0 + dz1) / 2; S.kenn(1).stoff('paint', 0.4).tafel(0, K.hMax - 0.005, dm, SEITE[4].U, SEITE[4].V, X - 0.02, 0.11, 0, 0).tafel(0, K.hMax - 0.0045, dm, SEITE[4].U, SEITE[4].V, 0.11, (dz1 - dz0) / 2 - 0.02, 0, 0);
    C.R = R; C.P = P; C.I = I; C.x1 = X - 0.004; return C;
  }
  // Seitenwände für Etikett und Bauchband: senkrechte Kanten mit ihrer Höhe
  function steil(K, s) { let b = null; K.P.forEach((p, i) => { const q = K.P[(i + 1) % K.P.length]; if (Math.abs(q[0] - p[0]) < 0.02 && (s > 0 ? p[0] > (K.z0 + K.z1) / 2 : p[0] < (K.z0 + K.z1) / 2)) { const a = [Math.min(p[1], q[1]), Math.max(p[1], q[1]), p[0]]; if (!b || a[1] - a[0] > b[1] - b[0]) b = a; } }); return b; }

  function baueContainer(spec, K, U, rnd) {
    const C = container(spec, K, rnd), kalt = spec.kalt, X = spec.len / 2, tief = 0.02; let tuer = null;
    // Bauchband in Kennfarbe auf beiden Seiten und hinten
    [1, -1].forEach(s => { const w = steil(K, s); if (!w) return; const y = kalt ? w[0] + 0.05 + 0.09 : w[0] + 0.12, z = w[2] - s * 0.006; S.kenn(1).stoff('paint', 0.4).tafel(0, y, z, SEITE[s > 0 ? 2 : 3].U, SEITE[2].V, X - 0.02, 0.075, 0, 0); });
    if (!kalt) {
      // Rippen auf den Seiten und hinten
      S.farbe(0xd0d6da).stoff('metal', 0.5); [1, -1].forEach(s => { const w = steil(K, s); if (!w) return; [-0.33, 0.33].forEach(k => S.kasten(0.05, w[1] - w[0] - 0.12, 0.008, k * spec.len, (w[0] + w[1]) / 2, w[2] - s * 0.005, 0, 0, s > 0 ? 32 : 16)); });
      // Plane: rollt sich von oben ab
      const R = C.R, y0 = Math.min(...R.map(q => q[1])), y1 = Math.max(...R.map(q => q[1])), N = 9, br = y => { let a = -9, b = 9; R.forEach((p, i) => { const q = R[(i + 1) % R.length]; if (Math.abs(q[1] - p[1]) < 1e-6) return; const l = Math.min(p[1], q[1]), h = Math.max(p[1], q[1]); if (y < l - 1e-6 || y > h + 1e-6) return; const z = p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]); if (q[1] > p[1]) b = Math.min(b, z); else a = Math.max(a, z); }); return [a, b]; }, hz = (K.z1 - K.z0) / 2, zm = (K.z0 + K.z1) / 2, xv = X - 0.013, r = 0.055; let vor = null;
      const kn = R.map(q => q[1]).filter(y => y > y0 + 0.1 && y < y1 - 0.1), Y = []; for (let k = 0; k <= N; k++) Y.push(y1 - (y1 - y0) * k / N); kn.forEach(y => { if (!Y.some(v => Math.abs(v - y) < 0.02)) Y.push(y); }); Y.sort((a, b) => b - a); S.farbe(0xffffff).stoff('fabric', 0.3);
      Y.forEach((y, k) => { const w = k * 0.95, ro = r * (1 - k / Y.length * 0.35), q = br(y), ye = y1 - r + Math.cos(w) * ro, xe = xv - 0.05 + Math.sin(w) * ro - r * 0.2; S.kenn(0.92); S.look(8, 0.4, 0, (y1 - y0) / 2, hz); S.bew(4, 0, 0, xe - xv, k ? ye - y : 0, 0, 0); const a = S.ecke(xv, y, q[0] + 0.001, 1, 0, 0, -(q[0] - zm), y - (y0 + y1) / 2), b = S.ecke(xv, y, q[1] - 0.001, 1, 0, 0, -(q[1] - zm), y - (y0 + y1) / 2); if (vor) { S.drei(b, a, vor[0]); S.drei(b, vor[0], vor[1]); S.drei(a, b, vor[0]); S.drei(b, vor[1], vor[0]); } vor = [a, b]; }); S.fest(); tuer = {art:'plane', y0, y1, x:xv, zm};
    } else tuer = kuehlfront(spec, K, C, rnd);
    return {C, tuer};
  }
  // Türöffnung vom Kühlcontainer von t0 bis t1. li: das Aggregat sitzt auf der Seite +z, dort ist auch der Überhang
  function kuehltuer(spec, K) {
    const lkw = K.b1 - K.b0 > 2.2, ag = lkw ? 0.62 : 0.40, li = K.z1 - K.b1 > K.b0 - K.z0 + 0.02; let [t0, t1] = lkw ? (li ? [K.b0 + 0.32, K.b1 - ag] : [K.b0 + ag, K.b1 - 0.32]) : (li ? [K.b0 + 0.06, K.b1 - 0.14] : [K.b0 + 0.14, K.b1 - 0.06]);
    if (spec.uld === 'RLP') { if (li) t1 = t0 + 1.35; else t0 = t1 - 1.35; const v = li ? 0.35 : -0.35; t0 += v; t1 += v; } return {t0, t1, li};
  }
  const AUF = 2.9; // so weit gehen die Türen auf, in rad
  // Stirnseite vom Kühlcontainer: Aggregat an einer Seite, ein oder zwei Türen
  function kuehlfront(spec, K, C, rnd) {
    const X = spec.len / 2, x = X - 0.036, R = C.R, zA = Math.min(...R.map(q => q[0])), zB = Math.max(...R.map(q => q[0])), y0 = 0.07, y1 = K.hMax - 0.10, {t0, t1, li} = kuehltuer(spec, K), s = li ? 1 : -1, nT = spec.uld === 'RAP' ? 2 : 1;
    S.farbe(0xf1f3f4).stoff('clean', 0.2); S.schild(schneide(R, 0, t0, 1), x, 1, 12, rnd()); S.schild(schneide(R, 0, t1, -1), x, 1, 12, rnd()); const M = schneide(schneide(R, 0, t0, -1), 0, t1, 1); S.schild(schneide(M, 1, y0, 1), x, 1, 0, 0); S.schild(schneide(M, 1, y1, -1), x, 1, 0, 0);
    // Laibung
    S.farbe(0xc9d0d4).stoff('clean', 0.2, 0.05); S.tafel(x - 0.05, (y0 + y1) / 2, t0, [-1, 0, 0], [0, 1, 0], 0.05, (y1 - y0) / 2, 0, 0); S.tafel(x - 0.05, (y0 + y1) / 2, t1, [1, 0, 0], [0, 1, 0], 0.05, (y1 - y0) / 2, 0, 0); const d = {t0, t1, y0, y1, x, li, s};
    // Türblätter, Drehung am Scharnier
    const fl = nT === 2 ? [[t0, (t0 + t1) / 2, t0, -1], [(t0 + t1) / 2, t1, t1, 1]] : [[t0, t1, li ? t0 : t1, li ? -1 : 1]]; d.fl = fl; fl.forEach(([a, b, hg, dir]) => { const w = b - a - 0.008, h = y1 - y0 - 0.008, zm = (a + b) / 2, ym = (y0 + y1) / 2, T = () => S.bew(5, 0, 0, x + 0.002, hg, dir * -AUF, 0); T().farbe(0xf4f6f7).stoff('clean', 0.2).kasten(0.045, h, w, x - 0.018, ym, zm, 12, 0.3); S.farbe(0x59646d).stoff('rubber', 0.1).kasten(0.006, h + 0.004, 0.02, x + 0.006, ym, a + 0.012, 0, 0, 2).kasten(0.006, h + 0.004, 0.02, x + 0.006, ym, b - 0.012, 0, 0, 2); const zv = hg === a ? b - 0.10 : a + 0.10; S.farbe(0xb9c1c6).stoff('metal').kasten(0.022, h * 0.86, 0.022, x + 0.018, ym, zv, 0, 0); S.farbe(0x20262b).stoff('plastic').kasten(0.03, 0.045, 0.20, x + 0.030, ym, zv + (hg === a ? -0.09 : 0.09), 0, 0); [-0.36, 0, 0.36].forEach(k => S.farbe(0x8a949b).stoff('metal').kasten(0.02, 0.09, 0.07, x + 0.012, ym + k * h, hg + (hg === a ? 0.04 : -0.04), 0, 0, 2)); S.fest(); });
    // Aggregat
    const unten = (li ? K.z1 - K.b1 : K.b0 - K.z0) > 0.1 ? 0.66 : 0.12, frei = K.fach(unten, y1, 0.07) || [zA, zB], g0 = li ? t1 + 0.05 : frei[0], g1 = li ? frei[1] : t0 - 0.05, gb = g1 - g0, gm = (g0 + g1) / 2; if (gb > 0.18) { const ho = y1 - unten; S.farbe(0x39434b).stoff('plastic', 0.2).tafel(x + 0.004, unten + ho * 0.27, gm, SEITE[0].U, SEITE[0].V, gb / 2 - 0.02, ho * 0.25, 6, 0); S.farbe(0x20262b).stoff('gloss').kasten(0.02, ho * 0.30, gb - 0.05, x + 0.008, unten + ho * 0.82, gm, 0, 0, 2); d.ag = {z:gm, b:gb, y:unten, h:ho}; } return d;
  }

  /* ---------- Zeitplan für den Aufbau im Film ----------
     Ohne Film kommt ein Stück nach dem anderen. Im Film sind mehrere zugleich unterwegs, dafür fliegt jedes ruhig.
     Gerechnet wird in Sekunden, am Ende sind alle Zeiten Anteile der Bauzeit. u.s ist der Start vom Flug, u.zeit [absetzen, liegt] für ein Stück von Hand.
     Ein Stück von Hand kommt, sobald alles darunter liegt und die Person wieder da ist. Solange fliegt in ihrer Nähe nichts.
     Beim Container geht alles durch die offene Seite. Dort legen beide zur gleichen Zeit ab, dazwischen fliegt der Rest hinein */
  const ueber = (a, b, r) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + r && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + r, drauf = (a, b) => a.y - a.h / 2 > b.y + b.h / 2 - 0.03 && ueber(a, b, -0.02);
  // Gehzeit zwischen Rollwagen und Ablage, wie in hand.js: 0.42 s zum Drehen, dann leer 1.35 m/s und mit Stück 1.2 m/s. Gibt [zurück zum Wagen, hin mit Stück]
  const gehzeit = (h, con, HD, K, len) => { const v = HD[con ? 'con' : 'pal'][h.wer], s = h.wer ? -1 : 1, dx = con ? v.x - Math.max(h.x + h.w / 2 + 0.42, len / 2 + 0.34) : v.x + s * 0.72 - h.x, dz = con ? v.z - s * 0.68 - h.z : v.z - Math.max(h.z + h.d / 2 + 0.42, K.b1 + 0.32), D = Math.hypot(dx, dz); return [Math.max(0.9, 0.42 + D / 1.35), Math.max(0.9, 0.42 + D / 1.2)]; };
  function zeitplan(U, von, con, HD, K, len) {
    const hand = von[0].concat(von[1]), F = U.filter(u => !hand.includes(u)), m = F.length, b = 0.8, d = (con ? 7.4 : 8.5) * Math.max(clamp(6 / m, 0.09, 0.14), Math.min(0.22, 0.93 / m)), vh = con ? 0.95 : 0.6, nh = con ? 0.9 : 0.35, dt = m > 1 ? clamp((7.6 - d) / (m - 1), 0.07, hand.length ? 0.45 : 1.7) : 0, geh = hand.map(h => gehzeit(h, con, HD, K, len)), los = von.map(L => L.length ? (con ? 1.6 : 1.9) + geh[L[0].hand][1] : 0), nr = [0, 0]; hand.forEach(h => { h.zeit = null; }); F.forEach(u => { u.s = null; });
    const hinter = (o, h) => con && o.x < h.x && Math.abs(h.y - o.y) < (h.h + o.h) / 2 - 0.03 && Math.abs(h.z - o.z) < (h.d + o.d) / 2 - 0.02, nahe = (u, h) => con || Math.abs(u.x - h.x) < (u.w + h.w) / 2 + 0.32 && u.z + u.d / 2 > h.z + h.d / 2 - 0.35;
    const vor = hand.map(h => U.filter(o => o !== h && (drauf(h, o) || hinter(o, h)))), um = hand.map(h => F.filter(u => nahe(u, h))), unter = F.map(u => U.filter(o => o !== u && drauf(u, o))), nah = F.map(u => hand.filter(h => nahe(u, h)));
    const da = h => vor[h.hand].every(o => o.hand == null ? o.s != null : o.zeit), plane = R => { let e = 0; R.forEach(h => { e = Math.max(e, los[h.wer]); vor[h.hand].forEach(o => { e = Math.max(e, o.hand == null ? o.s + d + 0.05 : o.zeit[1] + 0.25); }); um[h.hand].forEach(u => { if (u.s != null) e = Math.max(e, u.s + d + (con ? 0.95 : 0.3)); }); }); R.forEach((h, i) => { h.zeit = [e + i * 0.25, e + i * 0.25 + b]; const w = h.wer, z = von[w][++nr[w]]; if (z) los[w] = h.zeit[1] + 0.62 + geh[h.hand][0] + geh[z.hand][1]; }); };
    const frei = (i, t) => unter[i].every(o => o.hand == null ? o.s != null && o.s + 0.32 * d <= t : o.zeit && o.zeit[1] <= t + 0.62 * d) && nah[i].every(h => !h.zeit || t + d < h.zeit[0] - vh || t + 0.5 * d > h.zeit[1] + nh);
    const rest = F.map((u, i) => i); let t = 0;
    for (;;) {
      const N = [0, 1].map(w => von[w][nr[w]]).filter(Boolean), B = N.filter(da); if (!rest.length && !N.length) break; if (t > 60) return null;
      if (con) { if (B.length && B.length === N.length) { plane(B); continue; } } else if (B.length) { B.forEach(h => plane([h])); continue; }
      const k = rest.findIndex(i => frei(i, t)); if (k < 0) { if (B.length && !hand.some(h => h.zeit && h.zeit[1] + nh > t)) plane(B); t += 0.05; continue; } F[rest[k]].s = t; rest.splice(k, 1); t += dt;
    }
    let T = 0; F.forEach(u => { T = Math.max(T, u.s + d); }); hand.forEach(h => { T = Math.max(T, h.zeit[1]); }); T += 0.6; F.forEach(u => { u.s /= T; }); hand.forEach(h => { h.zeit = h.zeit.map(v => v / T); }); return {d:d / T, T};
  }
  /* ---------- Stücke von Hand ----------
     Erik (wer 0) und Fatma (wer 1) legen vorne selbst Stücke auf: an der Palette drei und zwei, weil Fatma danach nach hinten zum Netz geht, in kleine Container je zwei, in große je drei. Große Stücke werden dort geteilt, damit ein Mensch sie tragen kann.
     An der Palette arbeiten sie links und rechts an der Kante +z, am Container an den zwei Hälften der offenen Seite +x.
     a läuft an dieser Kante entlang, b zeigt in die Tiefe. Eigene Stücke vom Nutzer bleiben ganz, dort wird nur ausgewählt */
  const HANDART = {karton:1, beutel:1, styro:1, postkiste:1, sack:1}, HOCH = 1.6;
  function handteile(U, q, K, len) {
    const con = q.con, eigen = !!(q.pieces && q.pieces.length), rnd = kit.rng((q.key || q.code) + '|hand|' + q.cat), von = [[], []], [ca, sa, cb, sb] = con ? ['z', 'd', 'x', 'w'] : ['x', 'w', 'z', 'd'], [vorn, tief, hi, lo] = con ? [1, 2, 16, 32] : [16, 32, 1, 2];
    const a0 = u => u[ca] - u[sa] / 2, a1 = u => u[ca] + u[sa] / 2, b0 = u => u[cb] - u[sb] / 2, b1 = u => u[cb] + u[sb] / 2, kante = con ? len / 2 : K.b1; let auf = [-len / 2, len / 2]; if (con) { if (q.kalt) { const t = kuehltuer(q, K); auf = [t.t0, t.t1]; } else auf = K.fach(0.06, 1.4, 0.05) || [K.b0, K.b1]; }
    const m = (auf[0] + auf[1]) / 2, ta = con ? (auf[1] - auf[0]) / 4 : clamp(0.3 * len, 0.45, 0.95), seite = w => (w ? 1 : -1) * (con ? -1 : 1), viel = !con ? [3, 2] : K.b1 - K.b0 < 2.2 ? [2, 2] : [3, 3], oben = Math.max(0, ...U.map(u => u.la || 0));
    if (eigen) { // nur Stücke, die klein genug sind und frei vorne liegen
      const L = U.filter(u => HANDART[u.art] && u[sa] > 0.2 && u[sa] < 0.96 && u[sb] < 0.8 && u.h > 0.12 && u.h < 0.62 && u.y < HOCH && a0(u) > auf[0] - 0.02 && a1(u) < auf[1] + 0.02 && kante - b1(u) < 0.45 && !U.some(o => o !== u && o[cb] > u[cb] && Math.abs(o[ca] - u[ca]) < (o[sa] + u[sa]) / 2 - 0.02 && Math.abs(o.y - u.y) < (o.h + u.h) / 2 - 0.02));
      [0, 1].forEach(w => { const s = seite(w), Z = L.filter(u => s * (u[ca] - m) > (con ? 0.02 : 0.12)).sort((x, y) => x.y - x.h / 2 - y.y + y.h / 2 || Math.abs(x[ca] - m - s * ta) - Math.abs(y[ca] - m - s * ta)); for (const u of Z) { if (von[w].length >= viel[w]) break; if (von[w].some(o => drauf(o, u)) || von[w].reduce((h, o) => h + o.h, u.h) > 1.6) continue; von[w].push(u); } });
      return {U, von};
    }
    const davor = P => U.some(o => o !== P && o[cb] > P[cb] + 0.05 && Math.abs(o[ca] - P[ca]) < (o[sa] + P[sa]) / 2 - 0.02 && Math.abs(o.y - P.y) < (o.h + P.h) / 2 - 0.02);
    const geht = P => P.y < HOCH && kante - b1(P) < 0.42 && (HANDART[P.art] || P.dg && P.h < 0.64 && (P.art === 'kiste' || P.art === 'kanister') || P.art === 'tierbox' && (con || P.la > 0 || !oben)) && !davor(P);
    const Q = new Map(), i0 = P => Math.max(a0(P), auf[0] + 0.012), i1 = P => Math.min(a1(P), auf[1] - 0.012); // i0 bis i1: der Teil vom Stück, der durch die Öffnung passt. Q: Stück, das geteilt wird, k Spalten, W sagt, welche Spalte wer nimmt
    const zahl = (P, n) => { if (Q.has(P)) return Q.get(P).k; const b = i1(P) - i0(P), k = Math.max(1, Math.round(b / (P.art === 'tierbox' ? 0.5 : con ? 0.62 : 0.55))); return n > k && b / n > 0.36 ? n : k; };
    const spalten = (P, ziel, n) => { const k = zahl(P, n), c = (i1(P) - i0(P)) / k, o = []; if (c > 0.3) for (let i = 0; i < k; i++) if (!(Q.has(P) && Q.get(P).W[i])) o.push([i, Math.abs(i0(P) + (i + 0.5) * c - ziel)]); return o.sort((x, y) => x[1] - y[1]).map(e => e[0]); };
    const KA = [0, 1].map(w => { let best = null; for (const f of con ? [1, 0.8] : [1, 0.7, 0.4, 0.15]) { const ziel = m + seite(w) * ta * f, L = U.filter(P => geht(P) && i0(P) < ziel && i1(P) > ziel && spalten(P, ziel, 1).length).sort((x, y) => x.y - y.y); if (!best || L.length > best.L.length) best = {L, ziel}; if (L.length >= viel[w]) break; } return best; });
    const gem = P => KA.every(k => k.L.some(o => o.la === P.la)) ? 1 : 0; // im Container möglichst beide in derselben Lage, und lieber oben als unten
    KA.map((k, w) => con ? k.L.slice().sort((x, y) => gem(x) - gem(y) || x.y - y.y).slice(-viel[w]).sort((x, y) => x.y - y.y) : k.L.slice(0, viel[w])).forEach((L, w) => {
      const s = seite(w), n = L.length; L.forEach((P, i) => { const wie = n >= viel[w] ? 1 : n === 2 ? (i ? 2 : 1) : 2, k = zahl(P, wie), S = spalten(P, KA[w].ziel, wie).slice(0, wie); if (!S.length) return; const g = Q.get(P) || {k, W:{}}; Q.set(P, g); S.forEach(k => { g.W[k] = w + 1; }); });
    });
    const o = [], teil = (P, a, b, c, d, z) => { const u = Object.assign({}, P, z); u[ca] = (a + b) / 2; u[sa] = b - a; u[cb] = (c + d) / 2; u[sb] = d - c; return u; };
    U.forEach(P => {
      const g = Q.get(P); if (!g) { o.push(P); return; } const A0 = a0(P), A1 = a1(P), J0 = i0(P), c = (i1(P) - J0) / g.k, T0 = b0(P), T1 = b1(P), D = T1 - T0, tier = P.art === 'tierbox', dv = D > 0.72 ? Math.min(0.56, D - 0.25) : D, art = P.dg && !HANDART[P.art] ? 'karton' : P.art, rest = art !== P.art ? {art, tl:1, f:BRAUN[Math.floor(rnd() * 6)]} : {};
      const Z = [[A0, J0, 0]]; for (let i = 0; i < g.k; i++) Z.push([J0 + i * c, J0 + (i + 1) * c, g.W[i] || 0]); Z.push([i1(P), A1, 0]); // Abschnitte entlang der Kante, Nachbarn ohne Person werden ein Stück
      const G = Z.reduce((l, e) => { const v = l[l.length - 1]; if (v && !v[2] && !e[2]) v[1] = e[1]; else l.push(e); return l; }, []).filter(e => e[1] - e[0] > (e[2] ? 0.1 : 0.14));
      G.forEach(([x0, x1, w], i) => {
        const rand = (i ? 0 : P.au & lo) | (i < G.length - 1 ? 0 : P.au & hi) | P.au & ~(lo | hi); if (!w) { if (!tier) o.push(teil(P, x0, x1, T0, T1, Object.assign({au:rand, tl:x1 - x0 < 0.6 ? 1 : P.tl}, rest))); return; } let u; const au = 51 | P.au & 4;
        if (tier) { const gs = Math.min(x1 - x0 - 0.05, 0.5), h = Math.min(P.h, 0.44), y0 = U.reduce((v, e) => e !== P && drauf(P, e) ? Math.max(v, e.y + e.h / 2) : v, 0) || P.y - P.h / 2, t = Math.min(D, 0.58), xm = (x0 + x1) / 2; u = teil(P, xm - gs / 2, xm + gs / 2, T1 - t, T1, {h, y:y0 + h / 2 + 0.003, au, f:rnd(), holz:false, brett:null, front:con ? 0 : 2}); }
        else { u = teil(P, x0, x1, T1 - dv, T1, Object.assign({}, rest, {au, tl:1}, art === 'karton' && !P.bunt ? {f:BRAUN[Math.floor(rnd() * 6)]} : {})); if (D - dv > 0.05) o.push(teil(P, x0, x1, T0, T1 - dv, Object.assign({au:rand & ~vorn, tl:1}, rest))); }
        o.push(u); von[w - 1].push(u);
      });
    });
    // Von unten nach oben. In einer Lage kommt das Stück zuerst, das weiter weg vom Wagen liegt
    von.forEach((L, w) => { const s = seite(w); L.sort((x, y) => Math.abs(x.y - y.y) > 0.1 ? x.y - y.y : s * (x[ca] - y[ca])); L.splice(viel[w]); }); return {U:o, von};
  }

  /* ---------- build ---------- */
  MOD.build = function (spec) {
    const q = Object.assign({cat:'gen', uld:'PMC', len:3.18, kg:0, note:'', un:'', pieces:null, bodenY:-0.55, stapelSeite:'-x', stapelAbstand:null}, spec || {}); q.cat = ART[q.cat] ? q.cat : 'gen'; q.code = q.code || q.uld; q.dg = (Array.isArray(q.dg) ? q.dg : q.dg ? [q.dg] : []).map(String).filter(k => KLASSEN.includes(k)); if (!q.dg.length) q.dg = q.cat === 'dgr' ? ['9'] : ['3']; q.color = q.color || ART[q.cat].farbe; q.bodenY = +q.bodenY; if (!/^[+-][xz]$/.test(q.stapelSeite)) q.stapelSeite = '-x';
    const con = /^(AKE|AKH|RKN|RAP|RLP)/.test(q.uld), pal = !con; q.kalt = /^(RKN|RAP|RLP)/.test(q.uld); if (!q.poly || q.poly.length < 3) { const b = {PMC:3.175, PAG:3.175, PAJ:3.175, RAP:3.175, RLP:3.175}[q.uld] || 1.562; q.poly = [[-b / 2, 0], [b / 2, 0], [b / 2, 1.6], [-b / 2, 1.6]]; }
    const K = kontur(q.poly), rnd = kit.rng((q.key || q.code) + '|' + q.uld + '|' + q.cat), len = q.len; atlas(); S.leer(); D.leer(); dgListe = q.dg;
    // 1. Packen
    const m = pal ? 0.034 : q.kalt ? 0.09 : 0.05, R = {pal, con, m, x0:-len / 2 + (pal ? 0.05 : 0.06), x1:len / 2 - (pal ? 0.05 : q.kalt ? 0.11 : 0.10), y0:pal ? 0.036 : 0.055, top:K.hMax - m - (q.kalt ? 0.06 : con ? 0.016 : 0)}; let U = q.leer ? [] : q.pieces && q.pieces.length ? eigene(q.pieces, q.cat, rnd) : PACK[q.cat](K, R, rnd, q);
    if (q.kalt && !(q.pieces && q.pieces.length)) U = U.filter(u => K.fach(u.y - u.h / 2, u.y + u.h / 2, m));
    q.con = con; let haende = null; if (q.film && q.hand && q.cat !== 'uld' && U.length) { haende = handteile(U, q, K, len); U = haende.U; }
    const ei = q.pieces && q.pieces.length, ax = q.stapelSeite[1], sg = q.stapelSeite[0] === '+' ? 1 : -1, au = ax === 'x' ? 'z' : 'x', weit = pal ? (a, b) => sg * (a[ax] - b[ax]) || a[au] - b[au] : (a, b) => a.x - b.x || a.z - b.z; // was weit weg vom Stapel liegt, kommt zuerst
    U.sort((a, b) => ei ? (a.y - a.h / 2) - (b.y - b.h / 2) || weit(a, b) : a.la - b.la || (a.art === 'kiste' && a.la === 0 ? -1 : 0) - (b.art === 'kiste' && b.la === 0 ? -1 : 0) || weit(a, b));
    // Weg in den Container: so weit vor der offenen Seite kommt ein Stück herunter
    q.tuer = q.kalt ? 0.55 : 0.42; const n = U.length; let fd = 0, von = [], bauzeit = 0, tueren = null;
    if (q.film && n) { const V = haende ? haende.von : [[], []]; for (;;) { let k = 0; V.forEach((l, w) => l.forEach(u => { u.wer = w; u.hand = k++; })); const Z = zeitplan(U, V, con, q.hand, K, len); if (Z) { fd = Z.d; bauzeit = Z.T; von = V[0].concat(V[1]); break; } if (!k) break; const u = V[V[1].length < V[0].length ? 0 : 1].pop(); delete u.hand; delete u.zeit; } }
    if (!fd) { fd = 1 / Math.max(1, n); U.forEach((u, i) => { u.s = i / n; }); } else U.sort((a, b) => (a.hand != null) - (b.hand != null) || a.s - b.s || a.hand - b.hand); // von Hand ganz hinten
    const nf = n - von.length, F = U.slice(0, nf), W = warte(F, q, K), Zs = (K.z1 - K.b1 >= K.b0 - K.z0 ? -1 : 1) * (K.z1 - K.z0 + 0.14), ob = W.boden + W.h; F.forEach((u, i) => { const dr = pal && u.dreh; u.off = [u.von[0] - (dr ? u.z : u.x), u.von[1] - u.y, u.von[2] + (dr ? u.x : -u.z), pal ? u.dreh || 0 : len / 2 + q.tuer + u.w / 2 - u.x]; const r = rnd(); u.H = Math.max(pal ? 0.32 + r * 0.12 : 0.05, u.off[1] + 0.12); });
    // Flughöhe: so hoch, dass das Stück über alles kommt, was auf seinem Weg noch oder schon liegt
    F.forEach((u, i) => { const v = u.von, a0 = Math.min(v[0], u.x) - u.w / 2, a1 = Math.max(v[0], u.x) + u.w / 2, b0 = Math.min(v[2], u.z) - u.d / 2, b1 = Math.max(v[2], u.z) + u.d / 2; let t = -9; for (let j = 0; j < n; j++) { const o = U[j], da = j < i || j >= nf; if (j === i || (da && !pal) || (j >= nf && o.zeit[1] > u.s + 0.6 * fd)) continue; const x = da ? o.x : o.von[0], y = da ? o.y : o.von[1], z = da ? o.z : o.von[2]; if (!pal || u.dreh || (x + o.w / 2 > a0 + 0.02 && x - o.w / 2 < a1 - 0.02 && z + o.d / 2 > b0 + 0.02 && z - o.d / 2 < b1 - 0.02)) t = Math.max(t, y + o.h / 2); } u.H = Math.max(u.H, t + 0.06 + u.h / 2 - u.y); });
    let vol = 0, hoch = con ? K.hMax : 0.036; U.forEach(u => { vol += u.w * u.h * u.d; if (pal) hoch = Math.max(hoch, u.y + u.h / 2); }); let fl = 0; K.P.forEach((p, i) => { const e = K.P[(i + 1) % K.P.length]; fl += (p[0] * e[1] - e[0] * p[1]) / 2; });
    const lauf = (T, u) => u.hand != null ? T.bew(1, -1 - u.hand, 0, u.x, u.y, u.z, 0) : T.bew(1, u.s, u.H, u.off[0], u.off[1], u.off[2], u.off[3]);
    const malen = () => U.forEach(u => { lauf(S, u); lauf(D, u); const v0 = S.k, ru = u.id == null ? rnd : kit.rng('mal' + u.id); if (S.v > 30000 && MAL[u.art] !== MAL.karton) { u.tl = 1; MAL.karton(u, ru, {au:0}); } else MAL[u.art](u, ru, {au:u.au}); if (q.zaehl) q.zaehl[u.art] = (q.zaehl[u.art] || 0) + (S.k - v0) / 3; });
    // 2. Malen. Reihenfolge der Dreiecke: Grundform, Ladung, Kleinteile, Wartepalette
    const G = {}, s2 = SEITE[2], s3 = SEITE[3];
    if (pal) {
      alu(len, K.b1 - K.b0, 0, 0, (K.b0 + K.b1) / 2, 1, rnd()); const leer = q.cat === 'uld' && !q.pieces, Hu = n ? huelle(U, !(q.pieces && q.pieces.length), len, K) : null; let Q = [], N = {pu:len / Math.round(len / 0.27), pz:(K.b1 - K.b0) / Math.round((K.b1 - K.b0) / 0.27)};
      if (Hu) { const f = Hu.alle.filter(p => p[1] > Hu.y1 - 0.02), a = f[0][0], b = f[f.length - 1][0], nq = len > 2.8 ? [-0.36, -0.12, 0.12, 0.36] : [-0.31, 0, 0.31]; Q = gurte(Hu, leer ? [-0.28 * len, 0.28 * len] : nq.map(k => k * len), leer || b - a < 0.5 ? [] : [a + (b - a) * 0.25, a + (b - a) * 0.75], leer ? 0.13 : 0); if (!leer) leisten(Hu, 0.10); if (q.cat === 'per' && !leer) thermo(Hu, 0.036 + (Hu.y1 - 0.036) * 0.52); }
      // Etikett: so groß, dass es unter die niedrigere Seitenkante passt
      const rand = Hu ? Math.min(Hu.alle[0][1], Hu.alle[Hu.alle.length - 1][1]) : 1, eb = Math.max(0.3, Math.min(0.98, len * 0.36, (rand - 0.30) / 0.72));
      G.a = S.k; malen(); G.b = S.k; S.fest(); if (Hu && !leer) { if (q.cat !== 'avi' && q.cat !== 'per') folie(Hu); N = netz(Hu, q); }
      oesen(len, K, N); if (Hu && !leer) ratschen(Q.filter(e => Math.abs(e[0]) > (eb + dgZ(q, eb)) / 2 + 0.08), 0.62); G.c = S.k;
      if (Hu) { const ab = leer ? null : Hu.alle, w = eb, yy = Math.min(1.05, Math.max(0.28 + w * 0.36, Math.min(rand * 0.55, rand - w * 0.36 - 0.02))); D.bew(9, 0, 0, 0, 0, 0, 0); const vz = -dgZ(q, w) / 2;
        if (leer) { D.fest(); lauf(D, U[n - 1]); etikett(q, 0, Hu.y1 + 0.004, K.b1 - 0.42 - (K.b1 + K.b0) / 2 + (K.b0 + K.b1) / 2, SEITE[4], 0.7); } else { const h = w * 0.36, ok = i => ab[i][1] > yy + h - 0.02; if (ok(ab.length - 1) || !Hu.gleich) etikett(q, vz, yy, ab[ab.length - 1][0] + 0.028, s2, w); if (ok(0) || !Hu.gleich) etikett(q, -vz, yy, ab[0][0] - 0.028, s3, w); } }
    } else {
      const B = baueContainer(q, K, U, rnd), T = B.tuer; if (T.fl) tueren = T.fl.map(([a, b, hg, dir]) => ({x:T.x + 0.002, z:hg, s:dir, b:b - a, y:(T.y0 + T.y1) / 2, auf:AUF})); G.a = S.k; G.c = S.k; [1, -1].forEach(s => { const w = steil(K, s); if (!w) return; const hh = w[1] - w[0], b = passt(q, Math.min(0.62, (hh - 0.34) / 0.72, len * 0.5), len * 0.94); if (b > 0.25) etikett(q, -s * dgZ(q, b) / 2, w[1] - 0.10 - b * 0.36, w[2] + s * -0.004, s > 0 ? s2 : s3, b); });
      D.fest(); if (T.art === 'plane') { D.bew(9, 0, 0, 0, 0, 0, 0); const b = passt(q, Math.min(0.6, (T.y1 - T.y0) * 0.55), (K.b1 - K.b0) * 0.9); etikett(q, T.x + 0.004, T.y0 + (T.y1 - T.y0) * 0.56, T.zm + dgZ(q, b) / 2, SEITE[0], b); } else if (T.ag) kuehlanzeige(q, T);
      D.fest(); G.b0 = S.k; malen(); G.b = S.k; S.fest();
    }
    G.d0 = S.k; if (nf) warteHolz(W, 0.6 * fd, rnd); G.d = S.k;

    // 3. Meshes
    const uH = vier8(), uni = {uK:{value:1}, uS:{value:1}, uN:{value:1}, uW:{value:new THREE.Vector4(1.00001 / fd, 0.012, Zs, pal ? 0 : q.stapelSeite === '-x' ? 1 : 2)}, uH:{value:uH}, uF:{value:new THREE.Color()}, uI:{value:new THREE.Color()}}, gf = S.geometrie(), gn = D.geometrie(), wurzel = new THREE.Group(); wurzel.name = 'uld ' + q.code; const fest = new THREE.Mesh(gf, stoffFest(uni)); fest.castShadow = fest.receiveShadow = true; fest.customDepthMaterial = stoffTiefe(uni); fest.name = 'fest'; const fein = new THREE.Mesh(gn, stoffFein(uni)); fein.receiveShadow = true; fein.name = 'fein'; wurzel.add(fest); if (D.k) wurzel.add(fein);
    let kb = 1, ks = 1, det = 'voll'; const zu = () => kb >= 1 && ks >= 1;
    // Stücke von Hand: für jeden auf seinem Wagen gestapelt, das erste oben. Lage im Raum der ULD
    const rand = (s, a, b) => U.reduce((m, o) => o.y - o.h / 2 < 1.75 && (a == null || Math.abs(o.x - a) < o.w / 2 + b) ? Math.max(m, s * o.z + o.d / 2) : m, s > 0 ? K.b1 : -K.b0); // was in Augenhöhe am weitesten vorsteht
    const hand = von.map(u => ({nach:{x:u.x, y:u.y, z:u.z}, w:u.w, h:u.h, d:u.d, art:u.art, zeit:u.zeit, wer:u.wer, vorn:con ? len / 2 : rand(1, u.x, 0.32)})); if (hand.length) [0, 1].forEach(w => { const W = q.hand[con ? 'con' : 'pal'][w]; let y = q.hand.y; hand.filter(h => h.wer === w).reverse().forEach(h => { h.von = {x:W.x, y:y + h.h / 2, z:W.z, ry:W.ry}; y += h.h + 0.004; }); });
    const legen = (j, x, y, z, ry) => { const n = hand[j].nach; uH[j].set(x - n.x, y - n.y, z - n.z, ry); }, liegt = () => hand.forEach((h, j) => { const o = kb >= 1 ? h.nach : h.von; legen(j, o.x, o.y, o.z, kb >= 1 ? 0 : o.ry); });
    const stelle = () => { uni.uK.value = kb; uni.uS.value = kb >= 1 ? ks : 0; let c = kb < 1 ? G.d : pal ? (det === 'voll' ? G.c : G.b) : zu() ? G.a : G.b; gf.setDrawRange(0, c); fest.frustumCulled = fein.frustumCulled = kb >= 1; fein.visible = det === 'voll'; };
    const C = {root:wurzel, n, hoch, hand, bauzeit, tueren, vorn:con ? K.z1 : rand(1), hinten:con ? -K.z0 : rand(-1), voll:Math.min(1, vol / (fl * len)), spec:q, get detail() { return det; }, stapel:{x:W.x, z:W.z, h:W.h, b:W.b, t:W.t, lx:W.lx, lz:W.lz, boden:W.boden, seite:W.seite, abstand:W.abstand},
      setColor(h) { uni.uF.value.set(h); const c = uni.uF.value; uni.uI.value.set(0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 0.33 ? 0x15191c : 0xffffff); return C; },
      setBuild(k) { kb = clamp(+k || 0, 0, 1); if (hand.length) liegt(); stelle(); return C; },
      setHand(j, x, y, z, ry) { if (hand[j] && kb < 1) legen(j, x, y, z, ry || 0); return C; }, // nach setBuild
      zahl(k) { return k >= 1 ? n : U.reduce((s, u) => s + (k >= (u.hand != null ? u.zeit[1] : u.s + 0.9 * fd) ? 1 : 0), 0); }, // so viele Stücke liegen schon
      setSecure(k) { ks = clamp(+k || 0, 0, 1); stelle(); return C; }, setDetail(d, n) { det = d === 'einfach' ? 'einfach' : 'voll'; uni.uN.value = n == null ? 1 : n; stelle(); return C; },
      dispose() { gf.dispose(); gn.dispose(); fest.material.dispose(); fein.material.dispose(); fest.customDepthMaterial.dispose(); }, dreiecke:{grund:(G.a || 0) / 3, stuecke:((G.b || 0) - (G.a || 0)) / 3, fest:G.d0 / 3, fein:D.k / 3, stapel:(G.d - G.d0) / 3}};
    C.uW = uni.uW.value; C.setColor(q.color); stelle(); return C;
  };
  function kuehlanzeige(q, T) { const s = SEITE[0], g = T.ag, x = T.x + 0.0185, y = g.y + g.h * 0.82, z = g.z; D.fest().stoff('clean', 0); const d = Math.min(g.b - 0.08, g.h * 0.36); D.farbe(0xffffff).bild('luefter', T.x + 0.006, g.y + g.h * 0.27, z, s.U, s.V, d, d); D.farbe(0x0d1512).bild('weiss', x, y + g.h * 0.05, z, s.U, s.V, g.b - 0.09, g.h * 0.15); D.farbe(0x4dff9a).stoff('lamp', 0, 1.0).text(/15/.test(q.note) ? '20,0 °C' : '5,0 °C', x + 0.0005, y + g.h * 0.05, z, s.U, s.V, g.h * 0.105, g.b - 0.12, 0); D.stoff('clean', 0).farbe(0xcfd6da).text('+2 °C bis +8 °C'.slice(0, /15/.test(q.note) ? 0 : 15), x, y - g.h * 0.055, z, s.U, s.V, g.h * 0.045, g.b - 0.09, 0); [0x2bb673, 0xffcc00, 0xe23b3b].forEach((f, i) => D.farbe(f).bild('weiss', x, y - g.h * 0.11, z + (i - 1) * 0.06, s.U, s.V, 0.03, 0.02)); }

  /* ---------- leere Paletten als Stapel ---------- */
  MOD.stapelLeer = function (spec) { spec = spec || {}; const b = spec.wid || 2.24; return MOD.build(Object.assign({key:'leer', uld:'PAG', cat:'uld', len:3.18, poly:[[-b / 2, 0], [b / 2, 0], [b / 2, 1.6], [-b / 2, 1.6]], code:'PAG', note:'leer'}, spec, {cat:'uld', pieces:null})); };
  /* ---------- Lose Fracht im Bulk ---------- */
  // Jede Sorte ist eine InstancedMesh. m: Größe w,h,d in m, z: Anzahl, dreh: darf quer liegen
  const LOS = {
    koffer:{m:[0.68, 0.27, 0.46], bau(u, rnd) { koffer(u, rnd, 0xffffff); }, f:[0x27476e, 0x8f1f28, 0x2e3337, 0x4f7a6a, 0xb8bcc0, 0x6b4c7d]},
    karton:{m:[0.58, 0.38, 0.40], bau(u, rnd) { u.f = 0xc79a66; u.tl = 1; MAL.karton(u, rnd, {au:63}); }, f:[0xffffff, 0xf0e6da, 0xe6d8c6, 0xfff6ea]},
    paket:{m:[0.44, 0.30, 0.34], bau(u, rnd) { u.f = 0xf2f0ea; u.tl = 1; u.bunt = 1; MAL.karton(u, rnd, {au:63}); }, f:[0xffffff, 0xd9b48a, 0xf6cf4a, 0xffffff]},
    kiste:{m:[0.72, 0.46, 0.50], bau(u, rnd) { MAL.kiste(u, rnd); }, f:[0xffffff, 0xeee2d2]},
    beutel:{m:[0.60, 0.26, 0.44], bau(u, rnd) { S.vorlage(sackT(1, 0), 0, 0, 0, {sx:0.57, sy:0.245, sz:0.415, farbe:0xf4c21a, sd:0.3}); D.farbe(0xffffff).stoff('clean', 0).bild('versand', 0.02, 0.119, 0.02, SEITE[4].U, SEITE[4].V, 0.22, 0.147); }, f:[0xffffff, 0xf4ead8]},
    boxgross:{m:[0.86, 0.62, 0.58], bau(u, rnd) { u.f = 0.3; u.front = 0; u.frei = 1; klein(u, 0.052); MAL.tierbox(u, rnd); }, f:[0xffffff, 0xe4ecf2]},
    boxklein:{m:[0.60, 0.42, 0.42], bau(u, rnd) { u.f = 0.05; u.front = 0; u.frei = 1; klein(u, 0.052); MAL.tierbox(u, rnd); }, f:[0xffffff, 0xf0e2d2]},
    boxholz:{m:[0.72, 0.50, 0.52], bau(u, rnd) { u.f = 0; u.holz = true; u.front = 2; klein(u, 0.052); MAL.tierbox(u, rnd); }, f:[0xffffff]},
    styro:{m:[0.60, 0.40, 0.44], bau(u, rnd) { u.f = 0xeef1f2; MAL.styro(u, rnd); per2(u); }, f:[0xffffff, 0xe6eef2]},
    fass:{m:[0.38, 0.58, 0.38], steht:1, bau(u, rnd) { u.f = 0x1f5fae; u.frei = 1; u.dg = 1; MAL.fass(u, rnd); }, f:[0xffffff]},
    kanister:{m:[0.36, 0.42, 0.28], steht:1, bau(u, rnd) { u.f = 0x2c6fc0; S.vorlage(kanT(1), 0, -u.h / 2, 0, {sx:u.w - 0.006, sy:u.h - 0.004, sz:u.d - 0.006, farbe:u.f, sd:0.4}); D.farbe(0xffffff).stoff('clean', 0); SEITE.slice(0, 4).forEach((s, j) => D.bild('dg' + klasse(rnd), s.n[0] * u.w / 2, -0.03, s.n[2] * u.d / 2, s.U, s.V, 0.18, 0.18)); }, f:[0xffffff]},
    dgkarton:{m:[0.54, 0.38, 0.42], bau(u, rnd) { u.f = 0xc79a66; u.tl = 1; u.dg = 1; MAL.karton(u, rnd, {au:63}); }, f:[0xffffff, 0xf0e6da]},
    sack:{m:[0.74, 0.30, 0.48], bau(u, rnd) { S.vorlage(sackT(2, 0), 0, 0, 0, {sx:0.69, sy:0.28, sz:0.445, farbe:0xffffff, sd:0.7}); }, f:[0x8d959c, 0x7a5aa6, 0x8d959c, 0x9aa2a8]},
    postkiste:{m:[0.60, 0.34, 0.40], bau(u, rnd) { u.f = 0xf2b90f; MAL.postkiste(u, rnd); }, f:[0xffffff]}
  };
  const klein = (u, g) => { u.w -= g; u.d -= g; u.h -= 0.016; u.y -= 0.008; }, per2 = u => D.farbe(0xffffff).stoff('clean', 0).bild('oben', 0, u.h / 2 + 0.001, 0, SEITE[4].U, SEITE[4].V, 0.12, 0.12);
  const LOSART = {gen:[['karton', 5], ['koffer', 4], ['kiste', 2]], xps:[['paket', 5], ['karton', 3], ['beutel', 4]], avi:[['boxgross', 3], ['boxholz', 2], ['boxklein', 4]], per:[['styro', 7], ['karton', 3]], dgr:[['dgkarton', 5], ['kanister', 3], ['fass', 3]], mal:[['sack', 7], ['postkiste', 4]], uld:[['karton', 5], ['koffer', 5]]};
  // Hartschalenkoffer, liegt flach: Schale mit Rillen, Reißverschluss, Griff und Rollen
  function koffer(u, rnd, f) {
    const w = u.w - 0.05, h = u.h, d = u.d - 0.01, b = 0.035, q = kit.form.box(w, h - 0.004, d, b), T = {nv:q.p.length / 3, p:q.p, n:q.n, u:q.uv, c:new Float32Array(q.p.length).fill(1), m:new Float32Array(q.p.length / 3 * 4), s:new Float32Array(q.p.length / 3 * 4), i:q.i}; for (let k = 0; k < T.nv; k++) T.m.set([0.42, 0, 0.25, 0], k * 4); S.vorlage(T, -0.015, 0, 0, {});
    S.farbe(f, 0.82).stoff('plastic', 0.2); for (let k = -3; k <= 3; k++) S.kasten(w - 0.12, h + 0.0, 0.018, -0.015, 0, k * 0.055, 0, 0); S.farbe(0x15191c).stoff('rubber', 0.1).kasten(w + 0.004, 0.012, d + 0.004, -0.015, 0, 0, 0, 0, 12);
    S.farbe(0x20262b).stoff('plastic').kasten(0.022, 0.03, 0.17, u.w / 2 - 0.013, 0, 0, 0, 0); [-1, 1].forEach(s => { S.kasten(0.03, 0.03, 0.02, u.w / 2 - 0.028, 0, s * 0.075, 0, 0); [-1, 1].forEach(t => S.kasten(0.045, 0.045, 0.035, -u.w / 2 + 0.024, t * h * 0.28, s * (d / 2 - 0.05), 0, 0)); }); D.farbe(0xffffff).stoff('clean', 0).bild('versand', 0.08, h / 2 + 0.004, d * 0.36, SEITE[4].U, SEITE[4].V, 0.10, 0.067);
  }
  const losG = {};
  function losGeo(name, dg) { const key = name + (LOS[name].bau && /dg|fass|kan/.test(name) ? dg.join() : ''); if (losG[key]) return losG[key]; const L = LOS[name], m = L.m; dgListe = dg; atlas(); S.leer(); D.leer(); L.bau({x:0, y:0, z:0, w:m[0], h:m[1], d:m[2], au:63, la:0, cat:''}, kit.rng('los' + name)); return losG[key] = S.dazu(D).geometrie(); }
  MOD.bulk = function (spec) {
    const q = Object.assign({cat:'gen', key:'bulk', len:3.0, wid:1.4, hoch:1.1}, spec || {}); if (!LOSART[q.cat]) q.cat = 'gen'; let dg = (Array.isArray(q.dg) ? q.dg : q.dg ? [q.dg] : []).map(String).filter(k => KLASSEN.includes(k)); if (!dg.length) dg = ['3'];
    const rnd = kit.rng(q.key + '|bulk|' + q.cat), g = 0.04, art = LOSART[q.cat], nx = Math.max(1, Math.floor(q.len / g + 1e-6)), nz = Math.max(1, Math.floor(q.wid / g + 1e-6)); let heim = null;
    // Packen: große Stücke zuerst, jedes auf den tiefsten freien Platz, von links nach rechts. So bleibt der Gang an der Bulk Tür frei. Passen keine 8, werden alle Stücke kleiner
    for (let f = 1; f > 0.25; f *= 0.92) {
      const H = new Float32Array(nx * nz), L = []; heim = []; art.forEach(([a, z], s) => { for (let k = 0; k < z; k++) L.push({a, s, v:LOS[a].m[0] * LOS[a].m[1] * LOS[a].m[2] + rnd() * 1e-3}); }); L.sort((a, b) => b.v - a.v);
      for (const l of L) {
        const m = LOS[l.a].m.map(v => v * f); let b = null;
        for (let r = 0; r < 2; r++) { const w = r ? m[2] : m[0], d = r ? m[0] : m[2], a = Math.ceil((w + 0.012) / g), c = Math.ceil((d + 0.012) / g); for (let x = 0; x <= nx - a; x++) for (let z = 0; z <= nz - c; z++) { let t = 0, u = 0; for (let i = x; i < x + a; i++) for (let j = z; j < z + c; j++) { const h = H[i * nz + j]; u += h; if (h > t) t = h; } if (t + m[1] > q.hoch - 0.005) continue; const e = t * 1.0 + (t - u / (a * c)) * 3 + (x * 0.002 + z * 0.001) + r * 0.01; if (t - u / (a * c) > t * 0.35 + 0.002) continue; if (!b || e < b.e) b = {e, x, z, a, c, t, r}; } }
        if (!b) continue; for (let i = b.x; i < b.x + b.a; i++) for (let j = b.z; j < b.z + b.c; j++) H[i * nz + j] = b.t + m[1] + 0.004;
        heim.push({x:(b.x + b.a / 2) * g - q.len / 2, y:b.t + m[1] / 2, z:q.wid / 2 - (b.z + b.c / 2) * g, ry:b.r ? PI / 2 : 0, w:m[0], h:m[1], d:m[2], art:l.a, s:l.s});
      }
      if (heim.length >= 8) { heim = heim.slice(0, 12); heim.f = f; break; } heim.f = f;
    }
    heim.sort((a, b) => a.y - a.h / 2 - b.y + b.h / 2 || a.x - b.x); const n = heim.length, wurzel = new THREE.Group(), IM = [], c = new THREE.Color(); wurzel.name = 'bulk ' + q.cat;
    art.forEach(([a], s) => { const L = heim.filter(h => h.s === s); if (!L.length) return; const im = new THREE.InstancedMesh(losGeo(a, dg), stoffLos(), L.length), F = LOS[a].f; im.name = a; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; L.forEach((h, k) => { h.im = im; h.k = k; im.setColorAt(k, c.set(F[k % F.length])); }); IM.push(im); wurzel.add(im); });
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), Z = new THREE.Vector3(heim.f, heim.f, heim.f);
    const B = {root:wurzel, n, heim:heim.map(h => ({x:h.x, y:h.y, z:h.z, ry:h.ry, w:h.w, h:h.h, d:h.d, art:h.art})), set(i, x, y, z, ry, rz) { const h = heim[i]; if (!h) return B; M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry || 0, rz || 0)), Z); h.im.setMatrixAt(h.k, M); h.im.instanceMatrix.needsUpdate = true; return B; },
      heimwaerts() { heim.forEach((h, i) => B.set(i, h.x, h.y, h.z, h.ry, 0)); return B; }, dreiecke:heim.reduce((s, h) => s + h.im.geometry.index.count / 3, 0)}; return B.heimwaerts();
  };
  MOD.kontur = kontur; MOD.bahn = BEW; // Shader Code der Bewegung, nur für den Test
})(typeof window !== 'undefined' ? window : this);
