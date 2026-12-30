/* A300F.labels: Namen und Plätze als scharfe Schilder über dem 3D Bild.
   Die Schilder weichen einander aus. Was keinen Platz hat, wird zum Punkt oder verschwindet weich. */
(function (root) {
  'use strict';
  const A = root.A300F = root.A300F || {}; if (typeof THREE === 'undefined') { A.labels = null; return; }
  const F1 = '"Barlow Condensed","Arial Narrow",Arial,sans-serif', F2 = '"IBM Plex Mono",Consolas,monospace';
  function create(stage) {
    const cv = document.createElement('canvas'); cv.className = 'labels'; cv.setAttribute('aria-hidden', 'true'); Object.assign(cv.style, {position:'absolute', inset:'0', width:'100%', height:'100%', pointerEvents:'none', zIndex:1}); stage.insertBefore(cv, stage.firstChild ? stage.firstChild.nextSibling : null);
    const x = cv.getContext('2d'), list = [], cache = new Map(), v = new THREE.Vector3(); let W = 0, H = 0, D = 1, taken = [], gezeigt = [];
    // Schild einmal zeichnen und merken
    function bild(l1, l2, col, art, hell) {
      const key = [l1, l2, col, art, hell, D].join('|'); let c = cache.get(key); if (c) return c; if (cache.size > 500) cache.clear();
      const s1 = art === 'platz' ? 14 : art === 'tafel' ? 14 : 15, s2 = 10.5, k = document.createElement('canvas'), g = k.getContext('2d'), dot = art === 'person' ? 13 : 0, px = 7; g.font = '700 ' + s1 + 'px ' + F1; const w1 = g.measureText(l1).width; g.font = '600 ' + s2 + 'px ' + F2; const w2 = l2 ? g.measureText(l2).width : 0;
      const w = Math.ceil(Math.max(w1, w2) + dot + px * 2), h = l2 ? 33 : 21; k.width = w * D; k.height = h * D; g.scale(D, D); g.fillStyle = art === 'tafel' ? col : hell ? 'rgba(10,18,26,.94)' : 'rgba(10,18,26,.80)'; rr(g, 0, 0, w, h, 5); g.fill();
      if (art === 'platz' && col) { g.save(); rr(g, 0, 0, w, h, 5); g.clip(); g.fillStyle = col; g.fillRect(0, h - 3, w, 3); g.restore(); } if (hell) { g.strokeStyle = '#ffd43b'; g.lineWidth = 1.6; rr(g, 0.8, 0.8, w - 1.6, h - 1.6, 4.5); g.stroke(); }
      g.textBaseline = 'middle'; g.textAlign = art === 'person' ? 'left' : 'center'; const tx = art === 'person' ? px + dot : w / 2; if (dot) { g.fillStyle = col; g.beginPath(); g.arc(px + 4, 11, 4, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.stroke(); }
      g.font = '700 ' + s1 + 'px ' + F1; g.fillStyle = '#fff'; g.fillText(l1, tx, 11.5); if (l2) { g.font = '600 ' + s2 + 'px ' + F2; g.fillStyle = art === 'platz' && col ? hellFarbe(col) : '#b9c7d3'; g.fillText(l2, tx, 23.5); }
      c = {k, w, h}; cache.set(key, c); return c;
    }
    const hellFarbe = c => { const n = parseInt(c.slice(1), 16), f = q => Math.min(255, Math.round((n >> q & 255) * 0.6 + 110)); return 'rgb(' + f(16) + ',' + f(8) + ',' + f(0) + ')'; };
    function rr(g, a, b, w, h, r) { g.beginPath(); g.moveTo(a + r, b); g.arcTo(a + w, b, a + w, b + h, r); g.arcTo(a + w, b + h, a, b + h, r); g.arcTo(a, b + h, a, b, r); g.arcTo(a, b, a + w, b, r); g.closePath(); }
    const frei = (a, b, w, h) => { for (let i = 0; i < taken.length; i += 4) if (a < taken[i] + taken[i + 2] && a + w > taken[i] && b < taken[i + 1] + taken[i + 3] && b + h > taken[i + 1]) return false; return true; };
    const API = {
      canvas:cv, list,
      // q: {art:'person'|'platz'|'tafel', get(v) setzt Ort und gibt true wenn sichtbar, text(px) gibt {a, b, col} , rang, wahl() }
      add(q) { q.al = 0; q.ver = 0; list.push(q); return q; },
      remove(f) { for (let i = list.length - 1; i >= 0; i--) if (f(list[i])) list.splice(i, 1); },
      size(w, h) { W = w; H = h; D = Math.min(3, root.devicePixelRatio || 1); cv.width = Math.round(w * D); cv.height = Math.round(h * D); },
      // sperr: [[x,y,w,h]] Flächen der Bedienung, dort keine Schilder
      draw(cam, an, sperr) {
        x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); gezeigt = []; if (!an || !W) return true; x.setTransform(D, 0, 0, D, 0, 0); taken = []; (sperr || []).forEach(q => taken.push(q[0], q[1], q[2], q[3]));
        const f = H / (2 * Math.tan(cam.fov * Math.PI / 360)), sicht = []; cam.updateMatrixWorld();
        for (const q of list) { q.soll = 0; if (!q.get(v)) { q.al = 0; continue; } const d = v.distanceTo(cam.position); v.project(cam); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { q.al = 0; continue; } q.sx = (v.x + 1) * W / 2; q.sy = (1 - v.y) * H / 2; q.pm = f / d; q.d = d; q.sel = !!(q.wahl && q.wahl()); sicht.push(q); }
        sicht.sort((a, b) => (b.sel - a.sel) || (a.rang - b.rang) || (a.d - b.d));
        for (const q of sicht) {
          const t = q.text(q.pm); q.punkt = null; if (!t) continue; const b = bild(t.a, t.b || '', t.col || '', q.art, q.sel), ox = q.sx - b.w / 2, oy = q.sy - b.h - 4, da = c => { const p = lage(c, b); return [Math.max(3, Math.min(W - b.w - 3, ox + p[0])), Math.max(3, Math.min(H - b.h - 3, oy + p[1]))]; }; let ok = -1; // immer ganz im Bild
          const n = q.art === 'platz' ? 1 : q.art === 'tafel' ? 3 : 5; for (let i = 0; i < n; i++) { const c = (i === 0 ? q.ver : i - 1 < q.ver ? i - 1 : i); if (c >= n) continue; const p = da(c); if (frei(p[0], p[1], b.w, b.h)) { ok = c; break; } }
          q.b = b; if (ok >= 0) { q.ver = ok; [q.px, q.py] = da(ok); q.soll = 1; taken.push(q.px - 1, q.py - 1, b.w + 2, b.h + 2); } else if (q.sel) { [q.px, q.py] = da(0); for (const s of sperr || []) if (q.px < s[0] + s[2] && q.px + b.w > s[0] && q.py < s[1] + s[3] && q.py + b.h > s[1] && s[1] + s[3] + 5 + b.h < H - 3) q.py = s[1] + s[3] + 5; q.soll = 1; taken.push(q.px - 1, q.py - 1, b.w + 2, b.h + 2); } else q.punkt = t.col;
        }
        let ruhig = true;
        for (let i = sicht.length - 1; i >= 0; i--) { const q = sicht[i]; q.al += (q.soll - q.al) * 0.22; if (Math.abs(q.soll - q.al) < 0.02) q.al = q.soll; else ruhig = false;
          if (q.al > 0 && q.b) { x.globalAlpha = Math.min(1, q.al * 1.05);
            if (Math.abs(q.py + q.b.h + 4 - q.sy) > 5 || Math.abs(q.px + q.b.w / 2 - q.sx) > 5) { x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1; x.beginPath(); x.moveTo(q.sx, q.sy); x.lineTo(q.px + q.b.w / 2, q.py + q.b.h); x.stroke(); }
            x.drawImage(q.b.k, Math.round(q.px * D) / D, Math.round(q.py * D) / D, q.b.w, q.b.h); }
          if (!q.soll && q.art === 'person' && q.punkt) { x.globalAlpha = 0.9 * (1 - q.al); x.fillStyle = 'rgba(10,18,26,.8)'; x.beginPath(); x.arc(q.sx, q.sy - 5, 4.6, 0, 7); x.fill(); x.fillStyle = q.punkt; x.beginPath(); x.arc(q.sx, q.sy - 5, 3.2, 0, 7); x.fill(); } }
        x.globalAlpha = 1; gezeigt = sicht; return ruhig;
      },
      // Schild unter dem Finger. px, py in Pixel der Bühne
      treffer(px, py) { let t = null; for (const q of gezeigt) if (q.al > 0.5 && q.b && px >= q.px - 3 && px <= q.px + q.b.w + 3 && py >= q.py - 3 && py <= q.py + q.b.h + 3) { t = q; break; } return t; },
      leeren() { cache.clear(); }
    };
    const lage = (c, b) => c === 0 ? [0, 0] : c === 1 ? [0, -b.h - 3] : c === 2 ? [b.w * 0.55, -b.h * 0.6] : c === 3 ? [-b.w * 0.55, -b.h * 0.6] : [0, -2 * b.h - 6];
    return API;
  }
  A.labels = {create};
})(typeof window !== 'undefined' ? window : this);
