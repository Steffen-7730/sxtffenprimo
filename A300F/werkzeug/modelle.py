"""Macht aus Katalog Modellen (JSON mit Punkten, Farben, Dreiecken) die kleine Datei js/modelle.js.
Aufruf: python3 -I modelle.py m1.json ../js/modelle.js
Die Modelle stammen aus dem freien Katalog von Higgsfield 3D Jutsu. Kleinteile und Räder fallen weg, Farben werden zusammengefasst,
alles wird auf echte Größe gebracht. Vorne ist +x, der Boden liegt bei y = 0."""
import base64, collections, json, struct, sys
quelle = json.load(open(sys.argv[1]))
srgb = lambda v: round(255 * (12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055))
def teile(m):
    P, C, I = m['p'], m['c'], m['i']; key = {}; idx = []
    for i in range(len(P) // 3): idx.append(key.setdefault((round(P[3*i], 3), round(P[3*i+1], 3), round(P[3*i+2], 3)), len(key)))
    par = list(range(len(key)))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    inv = list(key); T = []
    for j in range(0, len(I), 3):
        t = (idx[I[j]], idx[I[j+1]], idx[I[j+2]])
        if len(set(t)) < 3: continue
        c = [sum(C[3*I[j+k]+a] for k in range(3)) / 3 for a in range(3)]; T.append((t, tuple(c))); par[f(t[0])] = f(t[1]); par[f(t[1])] = f(t[2])
    comp = collections.defaultdict(list)
    for t in T: comp[f(t[0][0])].append(t)
    R = []
    for ts in comp.values():
        vs = [inv[v] for t in ts for v in t[0]]; lo = [min(v[a] for v in vs) for a in range(3)]; hi = [max(v[a] for v in vs) for a in range(3)]
        R.append({'lo':lo, 'hi':hi, 't':ts, 's':[hi[a] - lo[a] for a in range(3)], 'm':[(hi[a] + lo[a]) / 2 for a in range(3)], 'c':ts[0][1]})
    return inv, R
rad = lambda q: abs(q['s'][1] - q['s'][2]) < 0.12 * max(q['s'][1], q['s'][2]) and q['s'][1] > 0.09 and q['s'][0] < 0.35 and q['m'][1] < -0.4 and abs(q['m'][0]) > 0.4
dunkel = lambda q: max(q['c']) < 0.035
# weg: welches Teil fällt weg. s: Maßstab. dreh: Vorderseite von +z nach +x
PLAN = {
    'lkw':('box_truck_01', 1.92, True, lambda q: rad(q)),
    'transporter':('delivery_van_01', 1.55, True, lambda q: rad(q) or max(q['s']) < 0.13 or (max(q['s']) < 0.42 and dunkel(q)) or (len(q['t']) > 40 and max(q['s']) < 0.3) or (dunkel(q) and q['m'][1] < -0.55)),
    'halle':('dock_warehouse_unit', 2.3, True, lambda q: q['c'][0] > 0.5 and q['c'][1] < 0.2 or (0.15 < q['c'][0] < 0.25 and q['c'][2] < 0.06)),
    'buero':('midrise_office_01', 1.25, True, lambda q: False),
    'baum':('tree_oak_01', 2.6, False, lambda q: q['c'][0] > 0.6 and q['c'][2] > 0.4),
}
def farbe(name, c):
    r, g, b = [srgb(v) for v in c]
    if name == 'halle' and g > r * 2: return 0x5d7f93, 'paint'                      # türkise Tür wird graublau
    if min(r, g, b) > 170: v = (r + g + b) / 3; r, g, b = [v * 0.55 + w * 0.45 + 6 for w in (r, g, b)]  # Creme wird fast weiß
    st = 14 if name != 'baum' else 22; r, g, b = [min(255, int(round(v / st) * st)) for v in (r, g, b)]; h = r << 16 | g << 8 | b; hell = max(r, g, b)
    if name == 'baum':                                                              # weniger grell, damit es zum Wald dahinter passt
        v = (r + g + b) / 3; r, g, b = [min(255, int(round((w * 0.62 + v * 0.38) * 0.86 / 8) * 8)) for w in (r, g, b)]; return r << 16 | g << 8 | b, 'matte'
    if b > r * 1.25 and hell > 90: return h, 'gloss'
    if hell < 48: return h, 'rubber' if name in ('lkw', 'transporter') else 'clean'
    return h, 'clean' if name in ('halle', 'buero') else 'paint'
aus = {}
for name, (q, s, dreh, weg) in PLAN.items():
    m = quelle[q]; inv, R = teile(m); alle = [a for a in R]; bleibt = [a for a in R if not weg(a)]; raeder = {}
    for a in alle:
        if rad(a) and name in ('lkw', 'transporter'):
            k = (a['m'][0] > 0, a['m'][2] > 0); o = raeder.get(k)
            if not o or a['s'][1] > o['s'][1]: raeder[k] = a
    boden = min(a['lo'][1] for a in alle); P = {}; G = collections.OrderedDict(); wo = lambda v: (v[2], v[1], -v[0]) if dreh else v
    for a in bleibt:
        for t, c in a['t']: G.setdefault(farbe(name, c), []).append([P.setdefault(wo((inv[v][0], inv[v][1] - boden, inv[v][2])), len(P)) for v in t])
    pts = list(P); mx = max(abs(x) for p in pts for x in p); L = sorted(G.items(), key=lambda e: -len(e[1]))
    aus[name] = {'k':round(mx * s / 32767, 9), 'v':base64.b64encode(b''.join(struct.pack('<3h', *[round(x / mx * 32767) for x in p]) for p in pts)).decode(), 'i':base64.b64encode(b''.join(struct.pack('<3H', *t) for _, ts in L for t in ts)).decode(),
        'g':[[h, k, len(ts)] for (h, k), ts in L], 'm':[round(max(p[a] for p in pts) * s, 2) for a in range(3)], 'r':[[round(x * s, 3) for x in wo((a['m'][0], a['m'][1] - boden, a['m'][2]))] + [round(a['s'][1] / 2 * s, 3), round(a['s'][0] * s, 3)] for a in raeder.values()]}
    print(name, 'Dreiecke', sum(len(t) for t in G.values()), 'von', sum(len(a['t']) for a in alle), 'Punkte', len(P), 'Farben', len(G), 'Größe', aus[name]['m'], 'Räder', len(raeder), 'Zeichen', len(aus[name]['v']) + len(aus[name]['i']))
js = '''/* A300F.modelle: Lkw, Transporter, Hallen, Büro und Bäume für den Hintergrund.
   Quelle: freier Katalog von Higgsfield 3D Jutsu. Verkleinert und umgefärbt mit werkzeug/modelle.py. Diese Datei nicht von Hand ändern. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {}, D = %s;
  const zahl = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); }, fertig = {};
  // Jede Farbe wird eine eigene Rohform mit flachen Flächen
  function lies(name) {
    if (fertig[name]) return fertig[name]; const q = D[name], v = zahl(q.v, Int16Array), I = zahl(q.i, Uint16Array); let o = 0;
    return fertig[name] = q.g.map(([farbe, m, n]) => { const p = [], no = [], uv = [], i = [];
      for (let t = 0; t < n; t++, o += 3) { const P = [0, 1, 2].map(k => [0, 1, 2].map(a => v[I[o + k] * 3 + a] * q.k)), a = P[1].map((x, k) => x - P[0][k]), b = P[2].map((x, k) => x - P[0][k]), N = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...N) || 1, h = N.map(Math.abs), w = h[1] >= h[0] && h[1] >= h[2] ? 1 : h[0] >= h[2] ? 0 : 2;
        P.forEach(e => { i.push(p.length / 3); p.push(...e); no.push(N[0] / l, N[1] / l, N[2] / l); uv.push(w === 0 ? e[2] : e[0], w === 1 ? e[2] : e[1]); }); }
      return {farbe, m, f:{p, n:no, uv, i}}; });
  }
  A.modelle = {
    namen:Object.keys(D), mass:name => D[name].m, raeder:name => D[name].r.map(r => ({x:r[0], y:r[1], z:r[2], r:r[3], w:r[4]})),
    // In einen Batch malen. o: {ry, s, sx, sy, sz, farben:{alt:neu}, dirt, raeder:true für stehende Räder}
    setze(b, name, x, y, z, o) {
      o = o || {}; b.at(x, y, z, {ry:o.ry || 0, sx:(o.s || 1) * (o.sx || 1), sy:(o.s || 1) * (o.sy || 1), sz:(o.s || 1) * (o.sz || 1)}, q => {
        lies(name).forEach(g => q.add(g.f, 0, 0, 0, o.farben && o.farben[g.farbe] != null ? o.farben[g.farbe] : g.farbe, {m:g.m, dirt:o.dirt}));
        if (o.raeder) D[name].r.forEach(r => { q.cyl(r[3], r[4], r[0], r[1], r[2], 0x15181a, {axis:'z', m:'rubber', seg:14}); q.cyl(r[3] * 0.56, 0.02, r[0], r[1], r[2] + Math.sign(r[2]) * r[4] / 2, 0xaeb6bc, {axis:'z', m:'metal', seg:12}); });
      }); return b;
    }
  };
})(typeof window !== 'undefined' ? window : this);
''' % json.dumps(aus, separators=(',', ':'))
open(sys.argv[2], 'w', encoding='utf8').write(js); print('Datei', len(js), 'Zeichen')
