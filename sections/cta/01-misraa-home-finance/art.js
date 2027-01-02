// Everything painted by hand: the gate's two leaves (colour + relief) and the courtyard behind it.
window.MisraaArt = (() => {
  const C = { wood: '#8A4826', dark: '#4A2110', white: '#F6F0E4', red: '#D8331F', yellow: '#F7B016', green: '#0B7F66', black: '#1B1226', blue: '#2C58D0' };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // Gate: 1400 x 1550 (2.8 m x 3.1 m, 2 mm a pixel). One leaf is painted, then mirrored.
  function gate() {
    const W = 1400, H = 1550, L = W / 2, col = mk(W, H), hgt = mk(W, H), c = col.getContext('2d'), h = hgt.getContext('2d');
    const grey = v => `rgb(${v},${v},${v})`;
    // paint the same path in colour and in height
    const P = (path, fill, v) => { c.fillStyle = fill; c.fill(path); if (v != null) { h.fillStyle = grey(v); h.fill(path); } };
    const poly = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; };
    const rect = (x, y, w, hh) => { const p = new Path2D(); p.rect(x, y, w, hh); return p; };
    const disc = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, 7); return p; };

    // planks
    c.fillStyle = C.wood; c.fillRect(0, 0, L, H); h.fillStyle = grey(110); h.fillRect(0, 0, L, H);
    for (let i = 0; i < 5; i++) {
      const x = i * 140;
      c.fillStyle = `rgba(${rnd() > .5 ? '40,10,0' : '255,170,90'},${.06 + rnd() * .12})`; c.fillRect(x, 0, 140, H);
      for (let k = 0; k < 46; k++) {
        const gx = x + rnd() * 140, a = rnd() * 6;
        c.strokeStyle = `rgba(${rnd() > .35 ? '45,16,6' : '214,140,84'},${.1 + rnd() * .2})`; c.lineWidth = .8 + rnd() * 2.2;
        c.beginPath(); for (let y = 0; y <= H; y += 50) c.lineTo(gx + Math.sin(y / 190 + a) * 4, y); c.stroke();
      }
      P(rect(x - 2, 0, 4, H), '#2A0F06', 40);
    }
    const zig = (x, y, w, hh, n, a, b) => { P(rect(x, y, w, hh), a, 128); const s = w / n; for (let i = 0; i < n; i++) P(poly([[x + i * s, y + hh], [x + (i + .5) * s, y], [x + (i + 1) * s, y + hh]]), b, 104); };
    const dots = (x, y, w, n, r, f) => { for (let i = 0; i < n; i++) P(disc(x + (i + .5) * w / n, y, r), f, 150); };
    const rosette = (x, y, r) => {
      P(disc(x, y, r), C.white, 130); P(disc(x, y, r * .92), C.black, 104); P(disc(x, y, r * .84), C.yellow, 128);
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; P(poly([[x + Math.cos(a) * r * .84, y + Math.sin(a) * r * .84], [x + Math.cos(a + .1963) * r * .6, y + Math.sin(a + .1963) * r * .6], [x + Math.cos(a - .1963) * r * .6, y + Math.sin(a - .1963) * r * .6]]), C.red, 108); }
      P(disc(x, y, r * .6), C.white, 130);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = new Path2D(), ex = x + Math.cos(a) * r * .57, ey = y + Math.sin(a) * r * .57, m = r * .33;
        q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(a + .55) * m, y + Math.sin(a + .55) * m, ex, ey); q.quadraticCurveTo(x + Math.cos(a - .55) * m, y + Math.sin(a - .55) * m, x, y); P(q, i % 2 ? C.green : C.black, 100); }
      P(disc(x, y, r * .1), C.red, 160);
    };
    const x0 = 46, w = L - 92;
    // field 1: tall triangles
    (y => { zig(x0, y, w, 26, 20, C.white, C.black); for (let i = 0; i < 4; i++) { const s = w / 4, X = x0 + i * s, hh = 176, Y = y + 34;
      P(rect(X, Y, s, hh), [C.red, C.yellow][i % 2], 122);
      P(poly([[X, Y + hh], [X + s / 2, Y], [X + s, Y + hh]]), C.black, 100); P(poly([[X + s * .2, Y + hh], [X + s / 2, Y + hh * .4], [X + s * .8, Y + hh]]), C.white, 128); P(poly([[X + s * .34, Y + hh], [X + s / 2, Y + hh * .68], [X + s * .66, Y + hh]]), C.green, 104);
      P(disc(X + 4 + s * .1, Y + 34, 11), C.white, 150); P(disc(X - 4 + s * .9, Y + 34, 11), C.white, 150); } zig(x0, y + 218, w, 26, 20, C.black, C.white); })(112);
    // field 2: rosettes
    (y => { P(rect(x0, y, w, 262), C.green, 116); P(rect(x0 + 10, y + 10, w - 20, 242), C.dark, 104); rosette(x0 + w * .25, y + 131, 112); rosette(x0 + w * .75, y + 131, 112);
      for (const k of [-1, 1]) for (let i = 0; i < 3; i++) P(poly([[x0 + w / 2, y + 131 + k * (30 + i * 32)], [x0 + w / 2 + 24, y + 131 + k * (54 + i * 32)], [x0 + w / 2 - 24, y + 131 + k * (54 + i * 32)]]), [C.white, C.yellow, C.red][i], 134);
      P(disc(x0 + w / 2, y + 131, 13), C.white, 150); })(424);
    // field 3: diamonds
    (y => { const n = 5, s = w / n, hh = 236; P(rect(x0, y, w, hh), C.white, 120);
      for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const X = x0 + (i + .5) * s, Y = y + (r + .5) * hh / 2; [[.5, [C.red, C.blue][(i + r) % 2], 104], [.34, C.white, 128], [.22, C.black, 104], [.09, C.yellow, 140]].forEach(([k, f, v]) => P(poly([[X, Y - k * hh / 2], [X + k * s, Y], [X, Y + k * hh / 2], [X - k * s, Y]]), f, v)); } })(772);
    // field 4: fans
    (y => { const n = 3, s = w / n, hh = 200; P(rect(x0, y, w, hh), C.yellow, 116);
      for (let i = 0; i < n; i++) { const X = x0 + (i + .5) * s, Y = y + hh; [[.5, C.black, 100], [.44, C.white, 128], [.34, C.red, 104], [.22, C.white, 128], [.13, C.black, 104]].forEach(([k, f, v]) => { const p = new Path2D(); p.ellipse(X, Y, k * s, k * s * 1.02 > hh ? hh : k * s, 0, Math.PI, 0); P(p, f, v); });
        P(poly([[X - s / 2, y + 12], [X - s / 2 + 34, y + 12], [X - s / 2, y + 62]]), C.green, 128); P(poly([[X + s / 2, y + 12], [X + s / 2 - 34, y + 12], [X + s / 2, y + 62]]), C.green, 128); P(disc(X, y + 34 - 8, 10), C.red, 140); } })(1086);
    zig(x0, 1362, w, 34, 14, C.red, C.white); dots(x0, 1426, w, 16, 9, C.white); zig(x0, 1456, w, 34, 14, C.white, C.black);

    // wear: specks of bare wood
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${rnd() > .5 ? '96,48,24' : '58,26,12'},${.15 + rnd() * .5})`; c.fillRect(rnd() * L, rnd() * H, .8 + rnd() * 2.4, 1 + rnd() * rnd() * 26); }

    // battens with iron studs
    for (const y of [22, 366, 696, 1018, 1296]) {
      const bh = 58; P(rect(0, y - 4, L, bh + 12), '#2A0F06', 70); P(rect(0, y, L, bh), '#9C5730', 190);
      for (let k = 0; k < 14; k++) { c.strokeStyle = `rgba(50,18,6,${.14 + rnd() * .22})`; c.lineWidth = 1 + rnd() * 1.6; const gy = y + rnd() * bh; c.beginPath(); c.moveTo(0, gy); c.bezierCurveTo(200, gy + 4, 460, gy - 4, L, gy); c.stroke(); }
      for (let i = 0; i < 6; i++) { const X = 62 + i * 115, Y = y + bh / 2, r = 21;
        P(disc(X + 2, Y + 5, r + 2), 'rgba(20,6,2,.6)');
        let g = c.createRadialGradient(X - 6, Y - 9, 1, X, Y, r); g.addColorStop(0, '#C9CBE0'); g.addColorStop(.35, '#55536F'); g.addColorStop(1, '#17142A'); c.fillStyle = g; c.fill(disc(X, Y, r));
        g = h.createRadialGradient(X, Y, 1, X, Y, r); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#ededed'); g.addColorStop(1, grey(190)); h.fillStyle = g; h.fill(disc(X, Y, r)); }
    }
    // ring pull on its iron plate, near the meeting edge
    (() => { const X = L - 74, Y = 905; P(disc(X, Y, 50), '#120E22', 170); P(disc(X, Y, 43), '#35324F', 205);
      for (let i = 0; i < 8; i++) P(disc(X + Math.cos(i * .785) * 33, Y + Math.sin(i * .785) * 33, 5), '#8A88A6', 240);
      for (const [cx, lw, st, sh] of [[c, 20, '#0F0B1E', 0], [c, 15, '#5B587A', 0], [c, 5, '#C4C5DE', -3], [h, 18, '#e8e8e8', 0]]) { cx.lineWidth = lw; cx.strokeStyle = st; cx.beginPath(); cx.arc(X + sh, Y + 62 + sh, 58, 0, 7); cx.stroke(); }
      P(disc(X, Y, 15), '#8D8BAA', 255); })();
    P(rect(L - 14, 0, 14, H), '#5E2C15', 150); P(rect(0, 0, 8, H), '#2A0F06', 70);

    for (const [cx, cv] of [[c, col], [h, hgt]]) { cx.save(); cx.translate(W, 0); cx.scale(-1, 1); cx.drawImage(cv, 0, 0, L, H, 0, 0, L, H); cx.restore(); }
    return { col, hgt };
  }

  // Courtyard backdrop: 16 m x 8 m, 128 px a metre, ground line at the bottom edge.
  function yard() {
    const c0 = mk(2048, 1024), c = c0.getContext('2d'), X = m => 1024 + m * 128, Y = m => 1024 - m * 128;
    let g = c.createLinearGradient(0, 0, 0, 1024); g.addColorStop(0, '#39B7D8'); g.addColorStop(.5, '#8FDDE2'); g.addColorStop(.72, '#FFF3C2'); g.addColorStop(1, '#FFE9A0'); c.fillStyle = g; c.fillRect(0, 0, 2048, 1024);
    const box = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(X(x), Y(y + h), w * 128, h * 128); };
    const tri = (x, y, w, h, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(X(x - w / 2), Y(y)); c.lineTo(X(x), Y(y + h)); c.lineTo(X(x + w / 2), Y(y)); c.fill(); };
    const palm = (x, y, s, tone) => {
      c.lineCap = 'round'; c.strokeStyle = '#8B5A3C'; c.lineWidth = 26 * s; c.beginPath(); c.moveTo(X(x), Y(0)); c.quadraticCurveTo(X(x + .1), Y(y * .5), X(x), Y(y)); c.stroke();
      for (let k = 0; k < y * 8; k++) { c.strokeStyle = 'rgba(70,35,25,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(x) - 9 * s, Y(k / 8)); c.lineTo(X(x) + 17 * s, Y(k / 8 + .05)); c.stroke(); }
      for (let i = 0; i < 17; i++) { const a = -Math.PI * (i + .5) / 17, len = (1.15 + rnd() * .25) * 128 * s, ex = X(x) + Math.cos(a) * len, ey = Y(y) + Math.sin(a) * len * .75 + len * .42 * Math.abs(Math.cos(a)), mx = X(x) + Math.cos(a) * len * .5, my = Y(y) + Math.sin(a) * len * .85;
        c.strokeStyle = tone[i % tone.length]; c.lineWidth = 2.4 * s;
        for (let t = .08; t < 1; t += .035) { const px = (1 - t) ** 2 * X(x) + 2 * t * (1 - t) * mx + t * t * ex, py = (1 - t) ** 2 * Y(y) + 2 * t * (1 - t) * my + t * t * ey, l = 30 * s * Math.sin(Math.PI * Math.min(1, t * .85 + .15)) + 5; c.beginPath(); c.moveTo(px - l * .55 * Math.sign(Math.cos(a)) * -.9, py + l * .8); c.lineTo(px, py); c.lineTo(px + l * .5 * Math.sign(Math.cos(a)), py - l * .5); c.stroke(); }
      }
      for (const k of [-1, 1]) for (let i = 0; i < 26; i++) { c.fillStyle = i % 3 ? '#E2691B' : '#F8A12A'; c.beginPath(); c.arc(X(x) + k * (16 + rnd() * 20) * s, Y(y) + (14 + rnd() * 44) * s, 4.6 * s, 0, 7); c.fill(); }
    };
    const cren = (x, y, w, n, f) => { const s = w / n; for (let i = 0; i < n; i++) { const m = x + (i + .5) * s; box(m - s * .42, y, s * .84, .12, f); box(m - s * .28, y + .12, s * .56, .1, f); box(m - s * .13, y + .22, s * .26, .1, '#fff'); } };
    palm(-2.55, 3.35, 1, ['#1F8A57', '#3DA94F', '#12704F']); palm(4.7, 3.7, 1.1, ['#1F8A57', '#3DA94F', '#12704F']); palm(-5.6, 3.9, 1.1, ['#1F8A57', '#3DA94F']);
    // side wings, then the house
    box(-8, 0, 16, 1.85, '#E58F6C'); cren(-8, 1.85, 16, 32, '#E58F6C');
    for (let x = -7.75; x < 8; x += .5) tri(x, 1.42, .2, .22, '#9E4A3F');
    box(-1.75, 0, 3.9, 2.85, '#F4AE86'); cren(-1.75, 2.85, 3.9, 9, '#F4AE86');
    g = c.createLinearGradient(X(-1.75), 0, X(2.15), 0); g.addColorStop(0, 'rgba(255,240,190,.5)'); g.addColorStop(.5, 'rgba(255,240,190,0)'); g.addColorStop(1, 'rgba(160,50,60,.18)'); c.fillStyle = g; c.fillRect(X(-1.75), Y(2.85), 3.9 * 128, 2.85 * 128);
    for (let i = 0; i < 11; i++) tri(-1.45 + i * .33, 2.52, .2, .2, '#fff');
    box(-1.75, 2.42, 3.9, .045, '#fff');
    // loggia upstairs, door and windows below
    for (let i = 0; i < 4; i++) { const x = -1.3 + i * .78; box(x, 1.55, .5, .62, '#fff'); box(x + .05, 1.55, .4, .57, '#7B2F49'); tri(x + .25, 1.95, .4, .17, '#F4AE86'); c.fillStyle = '#FFD65A'; c.fillRect(X(x + .09), Y(1.95), .32 * 128, .36 * 128); box(x + .235, 1.55, .03, .42, '#7B2F49'); }
    box(-.22, 0, .84, 1.34, '#fff'); box(-.14, 0, .68, 1.26, '#0B7F66'); box(.19, 0, .02, 1.26, '#075443'); for (let k = 0; k < 4; k++) { box(-.14, .2 + k * .3, .68, .04, '#F7B016'); tri(.03, .27 + k * .3, .2, .16, '#F6F0E4'); tri(.37, .27 + k * .3, .2, .16, '#F6F0E4'); }
    for (const x of [-1.25, 1.1]) { box(x, .5, .62, .68, '#fff'); box(x + .06, .5, .5, .62, '#2C58D0'); for (let k = 1; k < 4; k++) box(x + .06 + k * .125 - .012, .5, .024, .62, '#CFE0FF'); box(x + .06, .8, .5, .024, '#CFE0FF'); }
    // bench, pots, bougainvillea
    box(-1.5, 0, 1.05, .2, '#FFE2C4'); box(.9, 0, 1.1, .2, '#FFE2C4');
    for (let i = 0; i < 900; i++) { const t = rnd(), x = 2.25 - Math.sin(t * 2.6) * .55 + (rnd() - .5) * .5, y = .4 + t * 2.2 + (rnd() - .5) * .3; c.fillStyle = ['#E0186C', '#FF4F93', '#B30F5C', '#2D8F4E'][i % 7 > 5 ? 3 : i % 3]; c.beginPath(); c.arc(X(x), Y(y), 3 + rnd() * 6, 0, 7); c.fill(); }
    return c0;
  }
  return { gate, yard };
})();
