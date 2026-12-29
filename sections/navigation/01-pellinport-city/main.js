/* Pellinport: a mega menu printed on a sheet with a Miura fold.
   A Miura sheet has a single degree of freedom, so one number (the fold angle) places every panel.
   The view is orthographic, which makes each panel an exact affine copy of the flat artwork. */
(() => {
  const $ = s => document.querySelector(s);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const stage = $('#stage'), cv = $('#map'), g = cv.getContext('2d'), grip = $('#grip'), under = $('#under');
  const linksEl = $('#links'), card = $('#card'), say = $('#say'), q = $('#q');
  const C = { ink: '#10243f', paper: '#f8faf4', water: '#2348d6', route: '#e63312', sun: '#ffd23f', park: '#7fd08d' };
  const TINT = [['#ffb59d', '#ff9f82'], ['#ffd95e', '#fbc938'], ['#b8c7ff', '#9fb2fb'], ['#c3ccd6', '#adb9c6'], ['#f9b0d6', '#f397c6'], ['#93e0cd', '#76d3bd']];

  // minutes online, fee, what to have ready
  const INFO = {
    tenancy: [8, 'Free', 'Signed lease'], utilities: [5, 'Free', 'Meter readings'], 'property-tax': [4, 'Your bill', 'Property number'],
    bins: [2, 'Free', 'Your street name'], 'building-permit': [25, '$120', 'Drawings of the work'],
    birth: [10, 'Free', 'Hospital note'], childcare: [15, 'Free', 'Proof of income'], schools: [12, 'Free', 'Birth certificate'], marriage: [14, '$40', 'Both ID cards'],
    address: [3, 'Free', 'ID card'], id: [6, '$15', 'Recent photo'], passport: [11, '$75', 'ID card and photo'], copies: [4, '$5 a page', 'Document number'],
    parking: [5, '$30 a year', 'Car registration'], licence: [7, '$25', 'Eye test result'], pothole: [2, 'Free', 'A photo, if safe'], tram: [4, '$45 a month', 'Recent photo'],
    company: [18, '$90', 'ID of each owner'], trading: [16, '$60', 'Shop address'], 'business-tax': [6, 'Your bill', 'Company number'], hire: [9, 'Free', 'Employment contract'],
    clinic: [2, 'Free', 'Your address'], vaccines: [3, 'Free', 'ID card'], care: [14, 'Free to ask', 'Doctor’s letter'], disability: [20, 'Free', 'Medical report']
  };
  const TRIPS = {
    home: { name: 'Moving home', stops: ['tenancy', 'utilities', 'address', 'schools', 'parking'] },
    baby: { name: 'Having a baby', stops: ['clinic', 'birth', 'childcare', 'vaccines'] },
    shop: { name: 'Opening a shop', stops: ['company', 'trading', 'hire', 'business-tax'] },
    care: { name: 'Caring for a parent', stops: ['care', 'disability', 'address', 'tram'] }
  };
  const districts = [...linksEl.querySelectorAll('section')].map((s, i) => ({
    i, h: s.querySelector('h2'), name: s.querySelector('h2').textContent,
    items: [...s.querySelectorAll('a')].map(a => ({ a, id: a.hash.slice(1), text: a.textContent, keys: (a.textContent + ' ' + a.dataset.k).toLowerCase() }))
  }));
  const items = districts.flatMap(d => d.items.map(it => (it.d = d, it)));
  const byId = Object.fromEntries(items.map(it => [it.id, it]));
  const WIDE = 1200; // below this the sheet is a tall one (same number as in the style sheet)
  const NUM = ['zero', 'one', 'two', 'three', 'four', 'five'];

  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  const segDist = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u); };
  // Catmull-Rom through points; extra components (such as width) are carried along
  const smooth = (p, n = 14) => {
    const o = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
      for (let k = 0; k < n; k++) { const t = k / n; o.push(b.map((_, m) => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3))); }
    }
    return o.push(p[p.length - 1]), o;
  };

  let M;             // the map: size, geometry, artwork
  let dpr = 1, t = 0; // t: 0 folded, 1 flat
  let trip = null, tripP = 0, found = null, openItem = null, dirty = true;

  /* ---------- layout ---------- */
  function wideLayout(W, H) {
    const k = W / 1752, y = v => v * H / 880;
    const nodes = {}, edges = [];
    const N = (id, x, yy) => (nodes[id] = [x * k, y(yy)], id);
    const put = (di, x, top, wob) => districts[di].items.map((it, n) => N(it.id, x + wob[n], top + n * 48));
    const line = (...ids) => ids.slice(1).forEach((b, n) => edges.push([ids[n], b]));
    const h = put(0, 372, 156, [0, -9, -12, -7, 4]), f = put(1, 868, 156, [0, -9, -10, -2]), r = put(2, 1352, 156, [0, 8, 9, 2]);
    const s = put(3, 112, 566, [0, -8, -8, 0]), b = put(4, 612, 612, [0, 8, 10, 4]), c = put(5, 1172, 612, [0, -8, -9, -2]);
    line(N('n0', 392, 46), ...h, N('m1', 400, 420), N('m2', 440, 474));
    line(N('n1', 892, 46), ...f, N('b1', 880, 360), N('m3', 838, 508));
    line(N('n2', 1330, 46), ...r, N('b2', 1326, 366), N('m4', 1240, 520), ...c, N('q3', 1190, 836));
    line(N('w0', 26, 440), N('m0', 152, 478), 'm2', N('m25', 600, 512), 'm3', 'm4', N('e0', 1480, 612), N('e1', 1726, 690));
    line('m0', ...s, N('q1', 150, 776), N('q15', 360, 832), N('q2', 640, 838), 'q3', N('q4', 1440, 812), 'e0');
    line('m25', ...b, 'q2');
    line('n0', N('n05', 640, 52), 'n1', 'n2', N('n3', 1726, 60));
    line('n0', N('n4', 190, 30));
    return {
      W, H, k, cols: 7, rows: 3, nodes, edges, fs: Math.max(14.5, 20 * k), hs: Math.max(28, 46 * k), hx: 26 * k, hy: y(54),
      river: smooth([[680, -30, 40], [664, 150, 42], [690, 320, 46], [800, 424, 52], [1010, 446, 58], [1240, 436, 66], [1470, 474, 84], [1640, 540, 120], [1800, 580, 170]].map(p => [p[0] * k, y(p[1]), p[2] * k])),
      parks: [[1010, 700, 78, 86], [560, 390, 78, 30], [1656, 336, 54, 66], [470, 716, 62, 60]].map(p => [p[0] * k, y(p[1]), p[2] * k, y(p[3])]),
      rail: smooth([[1520, 890], [1530, 760], [1600, 690]].map(p => [p[0] * k, y(p[1])]))
    };
  }
  function tallLayout(W) {
    const two = W >= 620, nodes = {}, edges = [], N = (id, x, y) => (nodes[id] = [x, y], id);
    const sheetRows = two ? 5 : 7, rows = two ? 3 : 6, gap = 26, cw = two ? W / 2 : W;
    const line = (...ids) => ids.slice(1).forEach((b, n) => edges.push([ids[n], b]));
    // the first district starts just below the cover panel, whose height depends on the whole sheet
    const rest = items.length * 44 / (two ? 2 : 1) + (two ? 22 : 0) + rows * (58 + gap) + 122, top = (rest / sheetRows + 66) / (1 - 1 / sheetRows);
    let y0 = top, H = top; const chains = [[], []];
    const order = [0, 1, 2, 3, 4, 5], river = [];
    for (let r = 0; r < rows; r++) {
      let hh = 0;
      for (let c = 0; c < (two ? 2 : 1); c++) {
        const d = districts[order[two ? r * 2 + c : r]], x = c * cw + (two ? 74 : 54 + (r % 2 ? 26 : 0));
        chains[c].push(N('t' + r + c, x + (r % 2 ? -10 : 12), y0), ...d.items.map((it, n) => N(it.id, x + Math.sin(n * 1.3 + r) * 6, y0 + 58 + n * 44)));
        hh = Math.max(hh, 58 + d.items.length * 44);
      }
      y0 += hh + gap + ((two ? r === 0 : r === 2) ? 100 : 0);
      if (two ? r === 0 : r === 2) river.push([-40, y0 - 74, 46], [W * .3, y0 - 96, 44], [W * .65, y0 - 62, 48], [W + 60, y0 - 88, 74]);
    }
    H = y0 + 22;
    chains[0].unshift(N('s0', two ? 200 : 206, two ? 40 : -12)); chains[0].push(N('z0', 90, H - 36));
    line(...chains[0]);
    if (two) { chains[1].unshift(N('s1', cw + 120, 40)); chains[1].push(N('z1', cw + 96, H - 36)); line(...chains[1]); line('s0', 's1'); for (let r = 0; r < 3; r++) line('t' + r + 0, 't' + r + 1); line('z0', 'z1'); }
    else line('z0', N('z1', W - 20, H - 60));
    return {
      W, H, k: .82, cols: two ? 4 : 2, rows: sheetRows, nodes, edges, fs: 16.5, hs: 30, hx: 22, hy: 34, river: smooth(river),
      parks: two ? [[W - 70, 130, 50, 60]] : [[W - 58, 170, 40, 44]], rail: null, tall: true
    };
  }

  /* ---------- artwork ---------- */
  function build() {
    const w = stage.clientWidth, wide = innerWidth >= WIDE;
    dpr = Math.min(devicePixelRatio || 1, 2);
    stage.style.height = '';
    M = wide ? wideLayout(w, stage.clientHeight) : tallLayout(w);
    const { W, H, k, nodes, cols, rows } = M, R = rng(41);
    // fold geometry
    const al = (wide ? 84 : 88.2) * Math.PI / 180, S0 = W / cols, b = S0 / Math.sin(al), a = H / rows;
    Object.assign(M, { al, b, a, S0, V0: b * Math.cos(al), pad: wide ? Math.min(90, parseFloat(getComputedStyle(stage).marginLeft)) : parseFloat(getComputedStyle(stage).marginLeft) });

    const art = M.art = canvas(W * dpr, H * dpr), c = art.getContext('2d'); c.scale(dpr, dpr);
    c.fillStyle = C.paper; c.fillRect(0, 0, W, H);
    const mg = M.mg = wide ? 24 : 12;
    const cover = M.cover = [[0, 0], [S0, 0], [S0, a - M.V0 / 2], [0, a + M.V0 / 2]];

    // keep streets clear wherever words are printed
    const clear = [[0, 0, S0 + 6, a + M.V0 / 2 + 6]];
    c.font = `600 ${M.fs}px "Radio Canada"`;
    items.forEach(it => { const [x, y] = nodes[it.id]; it.x = x; it.y = y; it.w = c.measureText(it.text).width; clear.push([x - 13, y - M.fs * 1.3, x + 26 * Math.max(k, .8) + it.w + 10, y + M.fs * 1.3]); });
    c.font = `700 ${M.hs}px Parkinsans`;
    districts.forEach(d => { d.x = d.items[0].x + M.hx * .85; d.y = d.items[0].y - M.hy + M.hs * .18; clear.push([d.x - 6, d.y - M.hs * .7, d.x + c.measureText(d.name).width + 10, d.y + M.hs * .55]); });
    const segs = M.edges.map(e => [nodes[e[0]], nodes[e[1]]]);
    const rw = M.rw = Math.max(9, 13 * k);
    const inClear = (x, y) => clear.some(r => x > r[0] && x < r[2] && y > r[1] && y < r[3]);
    const free = (x, y) => x > mg + 4 && y > mg + 4 && x < W - mg - 4 && y < H - mg - 4 && !inClear(x, y)
      && !segs.some(s => segDist(x, y, s[0], s[1]) < rw / 2 + 5 * k)
      && !M.river.some(p => Math.hypot(x - p[0], y - p[1]) < p[2] / 2 + 12 * k)
      && !M.parks.some(p => ((x - p[0]) / (p[2] + 8 * k)) ** 2 + ((y - p[1]) / (p[3] + 8 * k)) ** 2 < 1)
      && !(M.rail && M.rail.some(p => Math.hypot(x - p[0], y - p[1]) < 14 * k));
    const near = (x, y) => { let m = 1e9, o = 0; for (const it of items) { const q = (x - it.x - 70 * k) ** 2 + ((y - it.y) * 1.25) ** 2; if (q < m) m = q, o = it.d.i; } return o; };

    // a building belongs to a district only if no water lies between them
    const dry = (x, y, d) => { const it = d.items.reduce((p, n) => Math.hypot(p.x - x, p.y - y) < Math.hypot(n.x - x, n.y - y) ? p : n); for (let i = 1; i < 14; i++) { const u = i / 14, px = lerp(x, it.x, u), py = lerp(y, it.y, u); if (M.river.some(p => Math.hypot(px - p[0], py - p[1]) < p[2] / 2)) return false; } return true; };
    c.save(); c.beginPath(); c.rect(mg, mg, W - 2 * mg, H - 2 * mg); c.clip();
    // parks
    M.parks.forEach((p, n) => {
      c.fillStyle = C.park; c.beginPath();
      for (let i = 0; i <= 40; i++) { const an = i / 40 * 6.2832, m = 1 + .07 * Math.sin(an * 3 + n) + .04 * Math.sin(an * 5); c.lineTo(p[0] + Math.cos(an) * p[2] * m, p[1] + Math.sin(an) * p[3] * m); } c.fill();
      c.strokeStyle = C.paper; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(p[0] - p[2], p[1] + p[3] * .3); c.quadraticCurveTo(p[0], p[1] - p[3] * .5, p[0] + p[2], p[1] + p[3] * .2); c.stroke();
      for (let i = 0; i < p[2] * p[3] / (120 * k); i++) { const an = R() * 6.2832, m = Math.sqrt(R()) * .84, x = p[0] + Math.cos(an) * p[2] * m, y = p[1] + Math.sin(an) * p[3] * m, r = (3 + R() * 3.4) * k; c.fillStyle = '#2c8a4c'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    });
    // buildings: one rotated grid per district, each block split into houses
    const ROT = [.09, -.12, .16, -.2, .13, -.07];
    districts.forEach(d => {
      const ca = Math.cos(ROT[d.i]), sa = Math.sin(ROT[d.i]), cx = d.items[1].x, cy = d.items[1].y, span = Math.max(W, 900 * k) * .62;
      const bw = 66 * k, bh = 46 * k, st = 8 * k;
      const at = (u, v) => [cx + u * ca - v * sa, cy + u * sa + v * ca];
      const house = (u, v, w2, h2, dep) => {
        if (dep && (w2 > 17 * k || h2 > 17 * k)) { const f = .36 + R() * .28; if (w2 > h2) { house(u, v, w2 * f, h2, dep - 1); house(u + w2 * f, v, w2 * (1 - f), h2, dep - 1); } else { house(u, v, w2, h2 * f, dep - 1); house(u, v + h2 * f, w2, h2 * (1 - f), dep - 1); } return; }
        if (R() < .07) return;
        const g2 = .9 * k, p = [at(u + g2, v + g2), at(u + w2 - g2, v + g2), at(u + w2 - g2, v + h2 - g2), at(u + g2, v + h2 - g2)], m = at(u + w2 / 2, v + h2 / 2);
        if (near(m[0], m[1]) !== d.i || !p.every(z => free(z[0], z[1])) || !free(m[0], m[1]) || !dry(m[0], m[1], d)) return;
        c.fillStyle = TINT[d.i][R() < .3 ? 1 : 0]; c.beginPath(); p.forEach(z => c.lineTo(z[0], z[1])); c.fill();
      };
      for (let u = -span; u < span; u += bw + st) for (let v = -span; v < span; v += bh + st) { const m = at(u, v); if (m[0] < -80 || m[1] < -80 || m[0] > W + 80 || m[1] > H + 80) continue; house(u, v, bw, bh, 4); }
    });
    // river
    const bank = off => M.river.map((p, i, r) => { const a2 = r[i - 1] || p, b2 = r[i + 1] || p, dx = b2[0] - a2[0], dy = b2[1] - a2[1], l = Math.hypot(dx, dy) || 1; return [p[0] - dy / l * p[2] * off, p[1] + dx / l * p[2] * off]; });
    const poly = pts => { c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); };
    c.fillStyle = C.water; poly([...bank(-.5), ...bank(.5).reverse()]); c.fill();
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1.6 * k; c.setLineDash([26 * k, 34 * k]);
    [-.27, .3].forEach((o, i) => { c.lineDashOffset = i * 31; poly(bank(o)); c.stroke(); }); c.setLineDash([]);
    // railway
    if (M.rail) { c.strokeStyle = C.ink; c.lineWidth = 2 * k; poly(M.rail); c.stroke(); c.lineWidth = 9 * k; c.lineCap = 'butt'; c.setLineDash([2 * k, 9 * k]); poly(M.rail); c.stroke(); c.setLineDash([]); c.lineCap = 'round'; }
    // main roads, with casing; over water they read as bridges
    const roads = () => { c.beginPath(); segs.forEach(s => { c.moveTo(...s[0]); c.lineTo(...s[1]); }); };
    c.strokeStyle = '#8e9bab'; c.lineWidth = rw + 2.4; roads(); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = rw; roads(); c.stroke();
    c.restore();
    // names on water
    c.fillStyle = '#fff'; c.font = `italic 500 ${19 * Math.max(k, .8)}px "Radio Canada"`; c.textAlign = 'center'; c.textBaseline = 'middle';
    { const r = M.river, word = 'River Pell'; let i = Math.floor(r.length * (M.tall ? .42 : .55)), acc = 0; for (const ch of word) { const cwid = c.measureText(ch).width + 2.5 * k; acc += cwid / 2; while (i < r.length - 2 && acc > Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1])) acc -= Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]), i++; const an = Math.atan2(r[i + 1][1] - r[i][1], r[i + 1][0] - r[i][0]); c.save(); c.translate(r[i][0] + Math.cos(an) * acc, r[i][1] + Math.sin(an) * acc); c.rotate(an); c.fillText(ch, 0, 1); c.restore(); acc += cwid / 2; } }
    // grid letters in the margin match the folds
    c.fillStyle = C.ink; c.strokeStyle = C.ink; c.lineWidth = 1.5; 
    if (wide) {
      c.strokeRect(mg, mg, W - 2 * mg, H - 2 * mg); c.font = `600 13px "Radio Canada"`;
      for (let i = 0; i < cols; i++) { if (i) c.fillText('ABCDEFG'[i], (i + .5) * S0, mg / 2 + 1); c.fillText('ABCDEFG'[i], (i + .5) * S0, H - mg / 2 + 1); }
      for (let j = 0; j < rows; j++) { if (j) c.fillText(j + 1, mg / 2, (j + .5) * a); c.fillText(j + 1, W - mg / 2, (j + .5) * a); }
    }
    drawCover(c, cover, S0, a);
    M.sheet = canvas(W * dpr, H * dpr); M.back = drawBack(S0, a);

    // canvas is larger than the sheet, so shadows and turning panels are not cut off
    M.cw = W + M.pad * 2; M.ox = M.pad; M.oy = wide ? 80 : 20; M.ch = H + M.oy + (wide ? 58 : 60);
    cv.width = M.cw * dpr; cv.height = M.ch * dpr; cv.style.cssText = `width:${M.cw}px;height:${M.ch}px;left:${-M.ox}px;top:${-M.oy}px`;
    M.sh = canvas(M.cw / 10, M.ch / 10);

    // where the folded pack rests
    M.zs = wide ? Math.min(1.75, H * .8 / a) : Math.min(1.45, W * .8 / S0);
    M.zy = wide ? (H - a * M.zs) * .42 : 14;
    const reach = () => { const F = pose(0), xs = []; for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) xs.push(F(i, j)[0]); return [Math.min(...xs), Math.max(...xs)]; };
    M.zx = 0; let [l0, r0] = reach();
    if (r0 - l0 > W * .96) { M.zs *= W * .96 / (r0 - l0); [l0, r0] = reach(); }
    M.zx = wide ? 6 - l0 : (W - r0 - l0) / 2; M.packR = r0 + M.zx;
    M.closedH = wide ? H : a * M.zs + 330;
    under.style.cssText = wide ? `left:${M.packR + W * .05}px;right:0;top:${M.zy}px` : `left:0;right:0;top:${a * M.zs + 100}px`;

    // real links over the printed ones
    items.forEach(it => { const px = 15, gap = labelGap(); Object.assign(it.a.style, { left: it.x - px + 'px', top: it.y - 22 * Math.min(1, M.tall ? 1 : 48 * H / 880 / 44) + 'px', height: Math.min(44, M.tall ? 44 : 48 * H / 880) + 'px', lineHeight: Math.min(44, M.tall ? 44 : 48 * H / 880) + 'px', paddingLeft: px + gap + 'px', paddingRight: '8px', fontSize: M.fs + 'px' }); it.a.style.setProperty('--dot', px + 'px'); });
    districts.forEach(d => Object.assign(d.h.style, { left: d.x + 'px', top: d.y - M.hs * .6 + 'px', font: `700 ${M.hs}px/1.2 Parkinsans` }));

    // path of the pulled corner, used to turn a drag back into a fold
    M.path = []; for (let i = 0; i <= 80; i++) M.path.push(corner(i / 80));
    if (trip) planTrip();
    dirty = true; place(); draw(); if (openItem) showCard(openItem);
  }
  const labelGap = () => Math.max(15, 24 * M.k);

  function drawCover(c, p, w, h) {
    c.save(); c.beginPath(); p.forEach(z => c.lineTo(...z)); c.clip(); c.fillStyle = C.water; c.fillRect(0, 0, w + 2, h * 1.2);
    // a small folded skyline of the six districts
    const u = w / 250, base = h * .985; const hs = [.17, .27, .2, .34, .24, .3];
    hs.forEach((v, i) => { const bw = w / 6, x = i * bw, top = base - h * v * 1.25; c.fillStyle = TINT[i][0]; c.fillRect(x, top, bw + .5, h); c.fillStyle = TINT[i][1]; c.fillRect(x + bw / 2, top, bw / 2 + .5, h); c.fillStyle = C.water; for (let r = 0; r < 9; r++) for (let q2 = 0; q2 < 2; q2++) if ((i * 7 + r * 5 + q2 * 3) % 4) c.fillRect(x + bw * (.2 + q2 * .38), top + (10 + r * 14) * u, bw * .2, 6 * u); });
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = `800 ${39 * u}px Parkinsans`; c.fillText('Pellinport', 19 * u, 57 * u, w - 34 * u);
    c.font = `600 ${17.5 * u}px "Radio Canada"`; c.fillText('Map of city services', 20 * u, 84 * u);
    c.restore();
  }
  function drawBack(w, h) {
    const c0 = canvas(w * dpr, h * 1.2 * dpr), c = c0.getContext('2d'); c.scale(dpr, dpr);
    c.fillStyle = C.sun; c.fillRect(0, 0, w, h * 1.2); c.strokeStyle = '#f4bd1c'; c.lineWidth = w * .035;
    for (let i = -10; i < 24; i++) { c.beginPath(); for (let x = -1; x <= 7; x++) c.lineTo(x * w / 6, i * w * .12 + (x % 2 ? w * .06 : 0)); c.stroke(); }
    return c0;
  }

  /* everything that changes while the sheet lies open is printed again here */
  function compose() {
    const c = M.sheet.getContext('2d'), k = M.k; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(M.art, 0, 0); c.scale(dpr, dpr);
    const focus = trip ? new Set(TRIPS[trip].stops.map(s => byId[s])) : found;
    if (focus) { c.fillStyle = 'rgba(248,250,244,.5)'; c.beginPath(); c.rect(M.mg, M.mg, M.W - 2 * M.mg, M.H - 2 * M.mg); c.fill(); c.save(); c.beginPath(); M.cover.forEach(p => c.lineTo(...p)); c.clip(); c.drawImage(M.art, 0, 0, M.art.width / dpr, M.art.height / dpr); c.restore(); }
    c.lineCap = c.lineJoin = 'round';
    if (trip) {
      const L = M.trip.len * tripP; let left = L; c.beginPath(); c.moveTo(...M.trip.pts[0]);
      for (let i = 1; i < M.trip.pts.length && left > 0; i++) { const a = M.trip.pts[i - 1], b = M.trip.pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), f = Math.min(1, left / d); c.lineTo(lerp(a[0], b[0], f), lerp(a[1], b[1], f)); left -= d; }
      c.strokeStyle = '#fff'; c.lineWidth = M.rw + 4; c.stroke(); c.strokeStyle = C.route; c.lineWidth = M.rw * .72; c.stroke();
    }
    c.textAlign = 'left'; c.textBaseline = 'middle'; c.strokeStyle = C.paper;
    districts.forEach(d => { const on = !focus || d.items.some(i => focus.has(i)); c.globalAlpha = on ? 1 : .4; c.font = `700 ${M.hs}px Parkinsans`; c.lineWidth = 6; c.strokeText(d.name, d.x, d.y); c.fillStyle = C.ink; c.fillText(d.name, d.x, d.y); });
    c.globalAlpha = 1;
    items.forEach(it => {
      const n = trip ? TRIPS[trip].stops.indexOf(it.id) : -1, on = !focus || focus.has(it), hit = n >= 0 && tripP >= M.trip.at[n] - .001;
      if (n >= 0 && hit) { const r = Math.max(12, 15 * k); c.fillStyle = '#fff'; c.beginPath(); c.arc(it.x, it.y, r + 3, 0, 7); c.fill(); c.fillStyle = C.route; c.beginPath(); c.arc(it.x, it.y, r, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = `700 ${r * 1.25}px Parkinsans`; c.textAlign = 'center'; c.fillText(n + 1, it.x, it.y + r * .06); c.textAlign = 'left'; }
      else { const r = Math.max(6, 8 * k); c.fillStyle = !on ? '#8593a6' : found ? C.route : C.ink; c.beginPath(); c.arc(it.x, it.y, r, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(it.x, it.y, r * .42, 0, 7); c.fill(); }
      c.font = `600 ${M.fs}px "Radio Canada"`; c.lineWidth = 5; c.strokeStyle = C.paper; const x = it.x + labelGap(); c.strokeText(it.text, x, it.y); c.fillStyle = on ? C.ink : '#66758b'; c.fillText(it.text, x, it.y);
    });
    c.globalAlpha = 1; dirty = false;
  }

  /* ---------- fold ---------- */
  const ease = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
  // The columns and rows of a Miura sheet are tied together: tan(column angle) = cos(row angle) x tan(skew).
  // t is spread over both, so neither seems to wait for the other. Returns [cos(row angle), how open the columns are].
  function angles(tt) {
    const { al } = M, Q = Math.PI / 2, tn = Math.tan(al); if (tt >= 1) return [1, 1];
    let lo = .0015, hi = 1; for (let i = 0; i < 26; i++) { const c = (lo + hi) / 2; (Math.atan(c * tn) / al + 1 - Math.acos(c) / Q) / 2 < tt ? lo = c : hi = c; }
    return [lo, Math.atan(lo * tn) / al];
  }
  function pose(tt) {
    const { a, b, al } = M, tn = Math.tan(al), [ct, wide] = angles(tt), th = Math.acos(ct), q0 = Math.sqrt(1 + ct * ct * tn * tn);
    const Hh = a * Math.sin(th) * Math.sin(al), S = b * ct * tn / q0, L = a * Math.sqrt(1 - (Math.sin(th) * Math.sin(al)) ** 2), V = b / q0;
    const P = (i, j) => [i * S, j * L + (i % 2 ? -V / 2 : V / 2), j % 2 ? Hh : 0];
    const sub = (p, r) => [p[0] - r[0], p[1] - r[1], p[2] - r[2]], dot = (p, r) => p[0] * r[0] + p[1] * r[1] + p[2] * r[2];
    const cross = (p, r) => [p[1] * r[2] - p[2] * r[1], p[2] * r[0] - p[0] * r[2], p[0] * r[1] - p[1] * r[0]], unit = p => { const l = Math.hypot(...p); return p.map(v => v / l); };
    // hold the cover panel still and face up; everything else moves around it
    const o = P(0, 0), ey = unit(sub(P(0, 1), o)), ez = unit(cross(sub(P(1, 0), o), ey)), ex = cross(ey, ez);
    const tilt = Math.sin(Math.PI * clamp(tt, 0, 1)), rx = .42 * tilt, ry = -.2 * tilt, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
    const e = wide, sc = lerp(M.zs, 1, e), tx = lerp(M.zx, 0, e), ty = lerp(M.zy, 0, e);
    return (i, j) => {
      const d = sub(P(i, j), o); let x = dot(d, ex), y = dot(d, ey) + M.V0 / 2, z = dot(d, ez);
      [y, z] = [y * cx - z * sx, y * sx + z * cx]; [x, z] = [x * cy + z * sy, -x * sy + z * cy];
      return [x * sc + tx, y * sc + ty, z * sc];
    };
  }
  const mat = (i, j) => [i * M.S0, j * M.a + (i % 2 ? -M.V0 / 2 : M.V0 / 2)];
  function corner(tt) { const F = pose(tt), { cols: i, rows: j } = M, c = F(i, j), up = F(i, j - 1); const l = Math.hypot(c[0] - up[0], c[1] - up[1]) || 1; const trim = (i % 2 ? -M.V0 / 2 : M.V0 / 2) * (l / M.a); return [c[0] - (c[0] - up[0]) / l * trim, c[1] - (c[1] - up[1]) / l * trim]; }

  function draw() {
    if (!M) return; if (dirty) compose();
    const F = pose(t), { cols, rows, a, H, W } = M, panels = [];
    let zmin = 1e9;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const m = [mat(i, j), mat(i + 1, j), mat(i, j + 1)], s = [F(i, j), F(i + 1, j), F(i, j + 1)];
      const ux = m[1][0] - m[0][0], uy = m[1][1] - m[0][1], vy = m[2][1] - m[0][1];           // m2 - m0 is vertical
      const A = [0, 1, 2].map(n => { const dv = (s[2][n] - s[0][n]) / vy, du = (s[1][n] - s[0][n] - dv * uy) / ux; return [du, dv, s[0][n] - du * m[0][0] - dv * m[0][1]]; });
      const pol = [m[0], m[1], mat(i + 1, j + 1), m[2]].map((p, n) => [p[0], j === 0 && n < 2 ? 0 : j === rows - 1 && n > 1 ? H : p[1]]);
      const pts = pol.map(p => A.map(r => r[0] * p[0] + r[1] * p[1] + r[2])); pts.forEach(p => zmin = Math.min(zmin, p[2]));
      let nx = A[1][0] * A[2][1] - A[2][0] * A[1][1], ny = A[2][0] * A[0][1] - A[0][0] * A[2][1], nz = A[0][0] * A[1][1] - A[1][0] * A[0][1];
      const l = Math.hypot(nx, ny, nz), front = nz > 0, sg = front ? 1 / l : -1 / l; nx *= sg; ny *= sg; nz *= sg;
      panels.push({ i, j, A, pol, pts, front, z: pts.reduce((q2, p) => q2 + p[2], 0) / 4, lit: (-.42 * nx - .5 * ny + .76 * nz) / .76, nz });
    }
    panels.sort((p, r) => p.z - r.z);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    // one soft shadow, drawn tiny and scaled up
    const s = M.sh.getContext('2d'); s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, M.sh.width, M.sh.height); s.scale(.1, .1); s.translate(M.ox, M.oy); s.fillStyle = '#0b3f27';
    panels.forEach(p => { s.beginPath(); p.pts.forEach(q2 => { const h = (q2[2] - zmin) * .2 + 7; s.lineTo(q2[0] + h * .8, q2[1] + h); }); s.closePath(); s.fill(); });
    g.imageSmoothingQuality = 'high'; g.globalAlpha = .46; g.drawImage(M.sh, 0, 0, M.sh.width * 10 * dpr, M.sh.height * 10 * dpr); g.globalAlpha = 1;
    const bend = 1 - t;
    for (const p of panels) {
      const [X, Y] = p.A; g.setTransform(X[0] * dpr, Y[0] * dpr, X[1] * dpr, Y[1] * dpr, (X[2] + M.ox) * dpr, (Y[2] + M.oy) * dpr);
      if (Math.abs(X[0] * Y[1] - X[1] * Y[0]) < .004) continue;
      const cx = (p.pol[0][0] + p.pol[2][0]) / 2, cy = (p.pol[0][1] + p.pol[2][1]) / 2; g.save(); g.beginPath();
      p.pol.forEach(q2 => g.lineTo(q2[0] + Math.sign(q2[0] - cx) * .45, q2[1] + Math.sign(q2[1] - cy) * .45)); g.closePath(); g.clip();
      const x0 = p.i * M.S0, y0 = p.pol[0][1] - 30;
      if (p.front) g.drawImage(M.sheet, 0, 0, W, H); else g.drawImage(M.back, x0 - 1, p.j * a - a * .1, M.S0 + 2, a * 1.2);
      const dk = clamp((1 - p.lit) * .45, -.3, .6); g.fillStyle = dk > 0 ? `rgba(16,36,63,${dk})` : `rgba(255,255,255,${-dk})`; g.fillRect(x0 - 2, y0, M.S0 + 4, a * 1.4);
      // the crease memory that a real sheet keeps
      const up = (p.i + p.j) % 2, gr = g.createLinearGradient(x0, 0, x0 + M.S0, 0), v = .055 + bend * .08; gr.addColorStop(0, `rgba(16,36,63,${up ? v : 0})`); gr.addColorStop(.35, 'rgba(16,36,63,0)'); gr.addColorStop(.7, 'rgba(16,36,63,0)'); gr.addColorStop(1, `rgba(16,36,63,${up ? 0 : v})`); g.fillStyle = gr; g.fillRect(x0 - 2, y0, M.S0 + 4, a * 1.4);
      g.strokeStyle = 'rgba(16,36,63,.16)'; g.lineWidth = 1; g.beginPath(); p.pol.forEach(q2 => g.lineTo(...q2)); g.closePath(); g.stroke();
      g.restore();
    }
  }

  function place() {
    const p = corner(t), w = grip.offsetWidth, m = M.tall ? 4 : 10;
    const x = clamp(lerp(M.packR - w - 12, p[0] - w + lerp(30, -m, t), Math.min(1, t * 7)), 0, M.W - w + 10), y = p[1] - 26 - t * (M.tall ? 18 : 24);
    grip.style.transform = `translate(${x}px,${y}px)`;
    if (M.tall) stage.style.height = lerp(M.closedH, M.H, t) + 'px';
    under.style.visibility = t > .97 ? 'hidden' : 'visible';
  }
  let raf = 0, want = 0;
  const setT = v => { t = v; place(); draw(); };
  function state() {
    const open = t === 1; stage.classList.toggle('open', open); stage.classList.toggle('closed', t === 0);
    grip.setAttribute('aria-expanded', want === 1); grip.lastElementChild.textContent = want ? 'Fold away' : 'Pull to open';
    place();
  }
  function go(to, then) {
    cancelAnimationFrame(raf); want = to; if (!to) hideCard();
    if (t === to) { state(); then && then(); return; }
    stage.classList.remove('open', 'closed');
    if (still.matches) { setT(to); state(); then && then(); return; }
    const from = t, dur = 500 + 1500 * Math.abs(to - from); let t0;
    const step = n => { t0 ??= n; const u = Math.min(1, (n - t0) / dur); setT(u === 1 ? to : lerp(from, to, ease(u))); if (u < 1) raf = requestAnimationFrame(step); else { state(); tell(); then && then(); } };
    state(); raf = requestAnimationFrame(step);
  }

  // drag the corner
  let drag = null;
  grip.addEventListener('pointerdown', e => { if (e.button) return; cancelAnimationFrame(raf); const p = corner(t), r = stage.getBoundingClientRect(); drag = { dx: p[0] - (e.clientX - r.left), dy: p[1] - (e.clientY - r.top), x: e.clientX, y: e.clientY, from: t, moved: false }; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener('pointermove', e => {
    if (!drag) return; if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    if (!drag.moved) { drag.moved = true; hideCard(); stage.classList.remove('open', 'closed'); }
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left + drag.dx, y = e.clientY - r.top + drag.dy; let best = 1e12, bi = 0;
    M.path.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < best) best = d, bi = i; });
    let f = bi; const sd = i => { const p = M.path[i]; return p ? Math.hypot(p[0] - x, p[1] - y) : 1e9; }, l = sd(bi - 1), n = sd(bi + 1), c0 = Math.sqrt(best); if (n < l) f += clamp(c0 / (c0 + n || 1), 0, .5); else if (l < 1e8) f -= clamp(c0 / (c0 + l || 1), 0, .5);
    setT(clamp(lerp(t, f / 80, .6), 0, 1));
  });
  let swallow = false;
  const up = () => { if (!drag) return; const d = drag; drag = null; if (d.moved) { swallow = true; setTimeout(() => swallow = false, 60); go(d.from > .5 ? (t < .86 ? 0 : 1) : (t > .14 ? 1 : 0)); } };
  grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  grip.addEventListener('click', () => { if (!swallow) go(want ? 0 : 1); });
  cv.addEventListener('click', e => { if (t === 0) { const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (x > M.zx && x < M.zx + M.S0 * M.zs && y > M.zy && y < M.zy + M.a * M.zs * 1.2) go(1); } });

  /* ---------- trips ---------- */
  function shortest(a, b) {
    const D = { [a]: 0 }, prev = {}, seen = new Set(), adj = {};
    M.edges.forEach(([p, r]) => { const w = Math.hypot(M.nodes[p][0] - M.nodes[r][0], M.nodes[p][1] - M.nodes[r][1]); (adj[p] ??= []).push([r, w]); (adj[r] ??= []).push([p, w]); });
    for (;;) { let u = null; for (const n in D) if (!seen.has(n) && (u === null || D[n] < D[u])) u = n; if (u === null || u === b) break; seen.add(u); for (const [v, w] of adj[u]) if (!(v in D) || D[u] + w < D[v]) D[v] = D[u] + w, prev[v] = u; }
    const o = [b]; while (o[0] !== a) o.unshift(prev[o[0]]); return o;
  }
  function planTrip() {
    const st = TRIPS[trip].stops, ids = [st[0]], cut = [0]; for (let i = 1; i < st.length; i++) { ids.push(...shortest(st[i - 1], st[i]).slice(1)); cut.push(ids.length - 1); }
    const pts = ids.map(i => M.nodes[i]), cum = [0]; pts.slice(1).forEach((p, i) => cum.push(cum[i] + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])));
    const len = cum[cum.length - 1]; M.trip = { pts, len, at: cut.map(i => cum[i] / len) };
  }
  let traf = 0;
  function setTrip(id) {
    cancelAnimationFrame(traf); trip = id; tripP = 0; found = null; hideCard(); dirty = true;
    document.querySelectorAll('#events button').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === id));
    if (!id) { draw(); tell(); return; }
    q.value = ''; planTrip(); draw(); tell();
    go(1, () => {
      if (trip !== id) return;
      const end = () => { tripP = 1; dirty = true; draw(); showCard(byId[TRIPS[id].stops[0]]); if (M.tall) reveal(); };
      if (still.matches) return end();
      let t0; const dur = 1000 + M.trip.len * .7; const step = n => { if (trip !== id) return; t0 ??= n; const u = Math.min(1, (n - t0) / dur); tripP = u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2; dirty = true; draw(); if (u < 1) traf = requestAnimationFrame(step); else end(); };
      traf = requestAnimationFrame(step);
    });
  }
  $('#events').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTrip(b.dataset.r === trip ? null : b.dataset.r); });

  /* ---------- search ---------- */
  const ref = it => 'ABCDEFG'[Math.floor(it.x / M.S0)] + (Math.floor(it.y / M.a) + 1);
  function search() {
    const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean); cancelAnimationFrame(traf);
    if (trip) { trip = null; document.querySelectorAll('#events button').forEach(b => b.setAttribute('aria-pressed', false)); }
    hideCard(); found = words.length ? new Set(items.filter(it => words.every(w => it.keys.split(' ').some(x => x.startsWith(w))))) : null;
    if (found && !found.size) found = null;
    dirty = true; draw(); if (words.length && want !== 1) go(1); tell();
  }
  q.addEventListener('input', search);
  q.addEventListener('keydown', e => { if (e.key === 'Enter' && found) { const it = [...found][0]; go(1, () => { showCard(it); it.a.focus({ preventScroll: !M.tall }); }); } });

  function tell() {
    if (trip) { const T = TRIPS[trip], m = T.stops.reduce((s, i) => s + INFO[i][0], 0); say.textContent = `${T.name} takes ${NUM[T.stops.length]} stops and about ${m} minutes online.`; }
    else if (q.value.trim()) { const f = found && [...found]; say.textContent = !f ? `Nothing matches “${q.value.trim()}”. Try bins, school or parking.` : f.length === 1 ? `${f[0].text} is in ${f[0].d.name}${M.tall ? '' : ', square ' + ref(f[0])}.` : `${f.length} services match “${q.value.trim()}”.`; }
    else say.textContent = want ? `${items.length} services in six districts. Pick one, or say what is happening in your life.` : '';
  }

  /* ---------- service card ---------- */
  const reveal = () => card.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' });
  function hideCard() { if (openItem) openItem.a.setAttribute('aria-expanded', false); openItem = null; card.hidden = true; }
  function showCard(it, focus) {
    hideCard(); openItem = it; it.a.setAttribute('aria-expanded', true);
    const [m, fee, need] = INFO[it.id], st = trip ? TRIPS[trip].stops : [], n = st.indexOf(it.id), next = n >= 0 && st[n + 1];
    card.innerHTML = `<button class="x" type="button" aria-label="Close">×</button>${n >= 0 ? `<p class="stop">Stop ${n + 1} of ${st.length}</p>` : ''}<h3>${it.text}</h3><dl><dt>Takes</dt><dd>${m} minutes</dd><dt>Costs</dt><dd>${fee}</dd><dt>Have ready</dt><dd>${need}</dd></dl><div class="go"><button type="button" class="start">Start</button>${next ? '<button type="button" class="second next">Next stop</button>' : ''}</div>`;
    card.hidden = false; const w = card.offsetWidth, h = card.offsetHeight;
    // try each side and keep the one that hides least, above all no other stop on the trip
    const end = it.x + labelGap() + it.w, spots = M.tall ? [[it.x, it.y + 26], [it.x, it.y - h - 26]] : [[end + 22, it.y - 40], [it.x - w - 28, it.y - 40], [end + 22, it.y - h + 40], [it.x + 24, it.y + 30], [it.x + 24, it.y - h - 30], [end + 120, it.y - 40]];
    let x = 0, y = 0, low = 1e9;
    spots.forEach(([a, b], o) => {
      a = clamp(a, 8, M.W - w - 8); b = clamp(b, 8, M.H - h - 8); let cost = o * .3;
      items.forEach(q2 => { if (a < q2.x + labelGap() + q2.w + 4 && a + w > q2.x - 16 && b < q2.y + 16 && b + h > q2.y - 16) cost += q2 === it ? 60 : st.includes(q2.id) ? 20 : 1; });
      if (cost < low) low = cost, x = a, y = b;
    });
    card.style.left = x + 'px'; card.style.top = y + 'px';
    card.querySelector('.x').onclick = () => { const a = it.a; hideCard(); a.focus({ preventScroll: true }); };
    card.querySelector('.start').onclick = e => { e.currentTarget.textContent = 'Demo only'; say.textContent = `This is a design sample, so ${it.text.toLowerCase().replace(/\bid\b/, 'ID')} stops here. Nothing is sent.`; };
    const nb = card.querySelector('.next'); if (nb) nb.onclick = () => { showCard(byId[next], true); if (M.tall) reveal(); };
    if (focus) card.querySelector('.next, .start').focus({ preventScroll: true });
  }
  linksEl.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); const it = items.find(i => i.a === a); openItem === it ? hideCard() : showCard(it, e.detail === 0); });
  items.forEach(it => it.a.setAttribute('aria-expanded', false));
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (openItem) { const a = openItem.a; hideCard(); a.focus({ preventScroll: true }); } else if (want) { go(0); grip.focus({ preventScroll: true }); } });
  $('.brand').addEventListener('click', e => { e.preventDefault(); q.value = ''; setTrip(null); });

  /* ---------- start ---------- */
  let rt, lw = 0, lh = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (innerWidth === lw && (innerWidth < WIDE || innerHeight === lh)) return; lw = innerWidth; lh = innerHeight; build(); }, 120); });
  const fonts = Promise.all(['700 40px Parkinsans', '800 40px Parkinsans', '600 20px "Radio Canada"', 'italic 500 20px "Radio Canada"'].map(f => document.fonts.load(f))).catch(() => {});
  Promise.race([fonts, new Promise(r => setTimeout(r, 2500))]).then(() => {
    lw = innerWidth; lh = innerHeight; build(); state();
    if (still.matches) go(1); else setTimeout(() => { if (t === 0 && !drag && !want) go(1); }, 900);
    tell();
    window.__map = { set: v => { cancelAnimationFrame(raf); stage.classList.remove('open', 'closed'); setT(v); }, get t() { return t; } };
  });
})();
