// Vanewell: four answers build a kite. Sail panels = portfolio weights, string = years,
// wind = tolerated loss, tail bows = monthly savings.
(() => {
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const money = n => Math.round(n).toLocaleString('en-US');

  /* ---------- Portfolio model (illustrative) ---------- */
  const ASSETS = [
    { name: 'Global shares', short: 'Shares', color: '#EC1561', ink: '#fff', drop: 38, grow: .07, calm: 4, bold: 82 },
    { name: 'Property', short: 'Property', color: '#FFD21A', ink: '#14191B', drop: 22, grow: .055, calm: 4, bold: 12 },
    { name: 'Sukuk', short: 'Sukuk', color: '#4527D6', ink: '#fff', drop: 6, grow: .04, calm: 47, bold: 6 },
    { name: 'Cash', short: 'Cash', color: '#FBFBF7', ink: '#14191B', drop: 0, grow: .025, calm: 45, bold: 0 }
  ];
  const START = 10000;
  const capFor = years => Math.min(34, 6 + (years - 1) * 1.9);   // short strings are held to calmer mixes
  function mixFor(loss) {
    const fall = k => ASSETS.reduce((s, a) => s + a[k] * a.drop / 100, 0);
    const t = clamp((loss - fall('calm')) / (fall('bold') - fall('calm')));
    const raw = ASSETS.map(a => lerp(a.calm, a.bold, t)), out = raw.map(Math.floor);
    let left = 100 - out.reduce((a, b) => a + b, 0);
    raw.map((r, i) => [r - out[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(p => out[p[1]]++);
    return out;
  }
  const S = { aim: 'home', years: 12, loss: 18, add: 1500, step: 0, launched: false };
  let M;
  function model() {
    const cap = capFor(S.years), loss = Math.min(S.loss, cap), mix = mixFor(loss);
    const fall = ASSETS.reduce((s, a, i) => s + mix[i] * a.drop / 100, 0);
    const r = ASSETS.reduce((s, a, i) => s + mix[i] * a.grow / 100, 0);
    const worth = rate => { let v = START; const m = Math.pow(1 + rate, 1 / 12) - 1; for (let i = 0; i < S.years * 12; i++) v = v * (1 + m) + S.add; return v; };
    return { cap, mix, fall: Math.round(fall), held: S.loss > cap + .5, paid: START + S.add * 12 * S.years,
      mid: worth(r), poor: worth(r - 1.28 * (fall / 100 / 2.2) / Math.sqrt(S.years)) };
  }

  /* ---------- Form ---------- */
  const steps = [...document.querySelectorAll('.step')], tabs = [...$('rig').children];
  const AIMS = { home: 'A home', retire: 'Retirement', child: 'A child', grow: 'To grow' };
  const NEXT = ['Next, the string', 'Next, the wind', 'Next, the tail', 'See it rigged', 'Launch it'];
  const yr = n => n + (n === 1 ? ' year' : ' years');
  function render() {
    M = model();
    $('o-years').textContent = yr(S.years);
    $('o-loss').textContent = 'SAR ' + money(START * (1 - S.loss / 100));
    $('o-add').textContent = 'SAR ' + money(S.add);
    $('years').setAttribute('aria-valuetext', yr(S.years));
    $('loss').setAttribute('aria-valuetext', `Down ${S.loss}% to SAR ${money(START * (1 - S.loss / 100))}`);
    $('add').setAttribute('aria-valuetext', `SAR ${money(S.add)} a month`);
    $('n-years').textContent = `With ${yr(S.years)} to go, up to ${mixFor(M.cap)[0]}% can sit in shares.`;
    $('n-loss').textContent = M.held
      ? `You could take ${S.loss}%. With only ${yr(S.years)} of string, we hold the sail to ${M.fall}%.`
      : `That’s a ${S.loss}% drop. It puts ${M.mix[0]}% of the sail in shares.`;
    $('n-add').textContent = S.add ? `Over ${yr(S.years)} you’d add SAR ${money(S.add * 12 * S.years)}.` : 'It will still fly. It will just fidget.';
    [...$('mix').children].forEach((li, i) => li.lastChild.textContent = M.mix[i] + '%');
    $('sums').innerHTML = [['You put in', M.paid], ['A typical run', M.mid], ['A poor run', M.poor]]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${money(Math.round(v / 1000) * 1000)}</dd></div>`).join('');
    $('h-end').textContent = S.launched ? 'It’s up.' : 'Ready to fly.';
    $('d-end').textContent = S.launched ? 'This is the mix we’d set up. Next comes an ID check, about two minutes on your phone.'
      : `Each colour covers its share of your money. Below, what it could be worth in SAR after ${yr(S.years)}.`;
    [AIMS[S.aim], yr(S.years), M.held ? `Held to ${M.fall}%` : `Down ${S.loss}%`, S.add ? money(S.add) + ' / mo' : 'None'].forEach((t, i) => tabs[i].lastChild.textContent = t);
    tabs.forEach((b, i) => i === S.step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
    $('next').textContent = S.launched ? 'Fly it again' : NEXT[S.step];
    $('back').hidden = S.step === 0;
    $('back').textContent = S.launched ? 'Change my answers' : 'Back';
    if (still) pose();
  }
  function go(n, focus = true) {
    S.step = clamp(n, 0, 4); S.launched = false;
    steps.forEach((s, i) => s.classList.toggle('on', i === S.step));
    render();
    if (focus) steps[S.step].focus({ preventScroll: true });
    if (focus && innerWidth <= 860) scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
  }
  const launch = () => { S.launched = true; loop = 0; render(); };
  $('next').onclick = () => S.launched ? launch() : S.step < 4 ? go(S.step + 1) : launch();
  $('back').onclick = () => go(S.launched ? 0 : S.step - 1);
  tabs.forEach((b, i) => b.onclick = () => go(i));
  $('form').onsubmit = e => { e.preventDefault(); $('next').click(); };
  $('form').oninput = e => {
    if (e.target.name === 'aim') S.aim = e.target.value; else S[e.target.id] = +e.target.value;
    render();
  };

  /* ---------- Kite shapes: half-width of the sail from nose (0) to foot (1) ---------- */
  const ROWS = 60, COLS = 24, TALL = 1.9, NOSE = .45 * TALL;
  const SHAPES = {
    home: [[0, 0], [.35, .78], [1, .78]],
    retire: [[0, 0], [.75, 1.3], [.8, .38], [1, 0]],
    child: [[0, 0], [.3, 1], [1, 0]],
    grow: [[0, 0], [.25, .8], [.75, .8], [1, 0]]
  };
  const profile = pts => Float32Array.from({ length: ROWS + 1 }, (_, r) => {
    const v = r / ROWS; let i = 1; while (i < pts.length - 1 && v > pts[i][0] + 1e-6) i++;
    const [a, x] = pts[i - 1], [b, y] = pts[i]; return lerp(x, y, clamp((v - a) / (b - a)));
  });
  for (const k in SHAPES) SHAPES[k] = profile(SHAPES[k]);

  /* ---------- Sail cloth, drawn flat and then mapped on to the mesh ---------- */
  const U = 520, TW = 2.7, SLOPE = .6, cloth = document.createElement('canvas'), c = cloth.getContext('2d');
  cloth.width = Math.round(U * TW); cloth.height = Math.round(U * TALL);
  const hwAt = y => { const f = clamp(y / TALL) * ROWS, i = Math.min(ROWS - 1, f | 0); return lerp(cur.hw[i], cur.hw[i + 1], f - i); };
  function seams() {          // chevron cuts that give each panel exactly its weight in area
    const B = 400, h = new Float64Array(B), lo = -.9, hi = TALL; let sum = 0;
    for (let r = 0; r < 90; r++) { const y = (r + .5) / 90 * TALL, w = hwAt(y);
      for (let i = 0; i < 40; i++) { const x = (i + .5) / 40 * w, b = ((y - SLOPE * x - lo) / (hi - lo) * B) | 0; h[clamp(b, 0, B - 1)] += w; sum += w; } }
    const cuts = []; let acc = 0, goal = 0, b = 0, start = 0; while (!h[start]) start++;
    cuts.push(lo + start / B * (hi - lo));
    for (const m of cur.mix) { goal += m / 100 * sum; while (b < B && acc + h[b] < goal - 1e-6) acc += h[b++]; cuts.push(b >= B ? hi : lo + (b + (h[b] ? (goal - acc) / h[b] : 0)) / B * (hi - lo)); }
    cuts[4] = hi; return cuts;
  }
  function sew(px) {
    const cuts = seams();
    c.setTransform(U, 0, 0, U, cloth.width / 2, 0); c.lineJoin = 'round';
    ASSETS.forEach((a, i) => { c.fillStyle = a.color; c.beginPath(); const y = i ? cuts[i] : -2;
      c.moveTo(0, y); c.lineTo(3, y + 3 * SLOPE); c.lineTo(3, 4); c.lineTo(-3, 4); c.lineTo(-3, y + 3 * SLOPE); c.fill(); });
    // ripstop weave
    c.lineWidth = .0032;
    for (const col of ['rgba(255,255,255,.22)', 'rgba(20,25,27,.13)']) { c.strokeStyle = col; c.beginPath(); const o = col[5] === '2' ? 0 : .004;
      for (let x = -1.36; x < 1.36; x += .036) { c.moveTo(x + o, 0); c.lineTo(x + o, TALL); }
      for (let y = 0; y < TALL; y += .036) { c.moveTo(-1.4, y + o); c.lineTo(1.4, y + o); } c.stroke(); }
    // seams with double stitching
    for (let i = 1; i < 4; i++) { if (cur.mix[i] < .4 && i === 3) continue; const y = cuts[i];
      const v = d => { c.beginPath(); c.moveTo(-1.5, y + d + 1.5 * SLOPE); c.lineTo(0, y + d); c.lineTo(1.5, y + d + 1.5 * SLOPE); c.stroke(); };
      c.strokeStyle = 'rgba(20,25,27,.2)'; c.lineWidth = .03; v(0);
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = .005; c.setLineDash([.018, .012]); v(-.012); v(.012); c.setLineDash([]); }
    // lettering, slanted with each panel
    c.textAlign = 'center'; c.textBaseline = 'middle';
    // (each word takes the largest slanted box that fits its panel)
    const DX = .03, xs = []; for (let x = .05; x < 1.3; x += DX) { let t = 0, f = ROWS; while (t < ROWS && cur.hw[t] < x + .05) t++; while (f > t && cur.hw[f] < x + .05) f--; if (f <= t) break; xs.push([t / ROWS * TALL + .04, f / ROWS * TALL - .05]); }
    c.font = '900 100px "Sofia Sans Extra Condensed"';
    ASSETS.forEach((a, i) => { if (cur.mix[i] < 2) return; c.fillStyle = a.ink;
      for (const side of [-1, 1]) { const txt = side < 0 ? Math.round(cur.mix[i]) + '%' : a.short, wide = c.measureText(txt).width / 100; let best = { fs: 0 };
        for (const m of [SLOPE, SLOPE * .5, 0]) for (let fs = .42; fs > best.fs + .004 && fs > .05; fs *= .93) { const n = Math.ceil(fs * wide / DX) + 1; let hit = null;
          for (let k = 0; k + n <= xs.length; k++) { let lo = -9, hi = 9;
            for (let j = k; j < k + n; j++) { const x = .05 + j * DX; lo = Math.max(lo, Math.max(cuts[i] + SLOPE * x, xs[j][0]) - m * x); hi = Math.min(hi, Math.min(cuts[i + 1] + SLOPE * x, xs[j][1]) - m * x); }
            const slack = hi - lo - fs * .84; if (slack > 0 && (!hit || slack > hit.slack)) { const x = .05 + (k + (n - 1) / 2) * DX; hit = { fs, m, x, y: (lo + hi) / 2 + m * x, slack }; } }
          if (hit) { best = hit; break; } }
        if (best.fs * px < 10.5) continue;
        c.save(); c.transform(1, side * best.m, 0, 1, side * best.x, best.y + best.fs * .04); c.scale(best.fs / 100, best.fs / 100); c.fillText(txt, 0, 0); c.restore(); }
    });
    // edge tape, spars and nose patch
    const edge = () => { c.beginPath(); for (let r = 0; r <= ROWS; r++) c.lineTo(cur.hw[r], r / ROWS * TALL); for (let r = ROWS; r >= 0; r--) c.lineTo(-cur.hw[r], r / ROWS * TALL); c.closePath(); };
    c.strokeStyle = '#14191B'; c.lineWidth = .062; edge(); c.stroke();
    c.lineWidth = .026; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, TALL); c.stroke();
    let w = 0; cur.hw.forEach((h, r) => { if (h > cur.hw[w] + 1e-4) w = r; });
    c.strokeStyle = 'rgba(20,25,27,.5)'; c.lineWidth = .02; c.beginPath(); c.moveTo(-cur.hw[w], w / ROWS * TALL); c.quadraticCurveTo(0, w / ROWS * TALL - .05, cur.hw[w], w / ROWS * TALL); c.stroke();
    c.fillStyle = '#14191B'; c.fillRect(-.3, 0, .6, .17);
  }

  /* ---------- WebGL: overcast sky, then the sail ---------- */
  const stage = $('stage'), air = $('air'), ctx = $('line').getContext('2d');
  const gl = air.getContext('webgl2', { antialias: true, alpha: false });
  let sky, sail, tex, fbo, skyTex, hwBuf, dirty = true;
  const ZED = (x, v, u, w, ph) => { const a = Math.abs(u); return -.2 * x * x - .15 * Math.sin(Math.PI * a) * Math.sin(Math.PI * clamp(v, .04, .96)) + (.012 + .05 * w) * a * a * Math.sin(9 * v - ph + (x > 0 ? 1.3 : 0)); };
  function initGL() {
    const prog = (vs, fs) => { const p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(o); gl.attachShader(p, o); });
      gl.bindAttribLocation(p, 0, 'g'); gl.bindAttribLocation(p, 1, 'h'); gl.linkProgram(p);
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
    const quad = 'out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(q*2.-1.,0,1);}';
    sky = prog(quad, `in vec2 q;out vec4 o;uniform vec2 r;uniform float t,w;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
      void main(){float y=q.y;vec2 p=vec2(q.x*r.x/r.y,y);float d=1./(1.25-y*.9);vec2 c=vec2(p.x*(.9+.9*d)-t,d*1.5+y*.5);
      float a=fb(c+.9*fb(c*1.3+3.)),b=fb(c+vec2(.14,.20)+.9*fb(c*1.3+3.14));
      vec3 top=mix(vec3(.68,.74,.77),vec3(.49,.555,.59),w),low=mix(vec3(.91,.915,.885),vec3(.77,.79,.775),w);
      vec3 k=mix(low,top,smoothstep(0.,1.,y));float m=smoothstep(.3,.8,a);
      k+=(m-.45)*mix(.09,.15,w)*smoothstep(.02,.4,y);k+=(a-b)*mix(.3,.62,w)*smoothstep(.05,.5,y);
      k+=.05*exp(-dot(p-vec2(r.x/r.y*.7,.55),p-vec2(r.x/r.y*.7,.55))*3.);o=vec4(k,1);}`);
    sky.blit = prog(quad, `in vec2 q;out vec4 o;uniform sampler2D s;void main(){o=texture(s,q);o.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;}`);
    sail = prog(`in vec2 g;in float h;out vec2 uv;out vec3 N;uniform mat3 R;uniform vec2 pos,view;uniform float S,w,ph;
      float z(float x,float v){float u=h>1e-4?clamp(x/h,-1.,1.):0.,a=abs(u);return -.2*x*x-.15*sin(3.14159*a)*sin(3.14159*clamp(v,.04,.96))+(.012+.05*w)*a*a*sin(9.*v-ph+(x>0.?1.3:0.));}
      void main(){float x=g.x*h,v=g.y,e=.02,s=g.x>0.?-1.:1.;float k=z(x,v);
      N=R*normalize(vec3(-(z(x+e*s,v)-k)/(e*s),(z(x,v+e)-k)/(e*${TALL.toFixed(2)}),1.));
      vec3 P=R*vec3(x,${NOSE.toFixed(4)}-v*${TALL.toFixed(2)},k);float f=S/(1.-P.z*.16);vec2 c=pos+vec2(P.x,-P.y)*f;
      uv=vec2(x/${TW.toFixed(2)}+.5,v);gl_Position=vec4(c/view*vec2(2,-2)+vec2(-1,1),0,1);}`,
      `in vec2 uv;in vec3 N;out vec4 o;uniform sampler2D s;uniform float w;void main(){vec3 n=normalize(N),L=normalize(vec3(-.55,.62,.56));
      float d=max(dot(n,L),0.);vec3 k=texture(s,uv).rgb;float through=pow(max(dot(n,normalize(vec3(.6,.5,.62))),0.),6.);
      k=k*(.56+.62*d)+k*through*.16+pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),26.)*.10;o=vec4(k,1);}`);
    const grid = [], ix = []; for (let r = 0; r <= ROWS; r++) for (let i = 0; i <= COLS; i++) { grid.push(i / COLS * 2 - 1, r / ROWS); if (r < ROWS && i < COLS) { const a = r * (COLS + 1) + i, b = a + COLS + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
    sail.n = ix.length; sail.vao = gl.createVertexArray(); gl.bindVertexArray(sail.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    hwBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, hwBuf); gl.bufferData(gl.ARRAY_BUFFER, (ROWS + 1) * (COLS + 1) * 4, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const af = gl.getExtension('EXT_texture_filter_anisotropic'); if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    skyTex = gl.createTexture(); fbo = gl.createFramebuffer();
  }

  /* ---------- Flight ---------- */
  let W = 1, H = 1, dpr = 1, phone = false, groundY = 0, loop = -1, grabbed = null, T = 0;
  const cur = { hw: SHAPES.home.slice(), mix: mixFor(18), years: 12, wind: .4, bows: 3, drift: 4.2, ph: 0 };
  const K = { x: 0, y: 0, vx: 0, vy: 0, roll: .2, yaw: -.3, pitch: -.3, S: 100, R: null };
  const N = 34, tail = Array.from({ length: N }, () => ({ x: 0, y: 0, px: 0, py: 0 }));
  let blades = [], streaks = [], reel = { x: 0, y: 0, r: 40 };
  const home = () => { const e = Math.pow((cur.years - 1) / 34, .75), b = Math.min(H * .262, W * .225);
    K.S = b * lerp(1, .6, e);
    return phone ? { x: W * lerp(.58, .72, e), y: H * lerp(.5, .33, e) } : { x: W * lerp(.68, .8, e), y: H * lerp(.45, .25, e) }; };
  function at(x, v, z) {       // sail point to screen
    const y = NOSE - v * TALL, m = K.R, X = m[0] * x + m[3] * y + m[6] * z, Y = m[1] * x + m[4] * y + m[7] * z, Z = m[2] * x + m[5] * y + m[8] * z, f = K.S / (1 - Z * .16);
    return { x: K.x + X * f, y: K.y - Y * f };
  }
  function rotate() {
    const cz = Math.cos(-K.roll), sz = Math.sin(-K.roll), cx = Math.cos(K.pitch), sx = Math.sin(K.pitch), cy = Math.cos(K.yaw), sy = Math.sin(K.yaw);
    K.R = [cz * cy - sz * sx * sy, sz * cy + cz * sx * sy, -cx * sy, -sz * cx, cz * cx, sx, cz * sy + sz * sx * cy, sz * sy - cz * sx * cy, cx * cy];
  }
  const toward = (k, goal, r) => { const d = goal - cur[k]; cur[k] = Math.abs(d) < 1e-3 ? goal : cur[k] + d * r; return d; };
  function step(dt) {
    const r = 1 - Math.exp(-dt * 5); let moved = 0;
    const shape = SHAPES[S.aim]; for (let i = 0; i <= ROWS; i++) { const d = shape[i] - cur.hw[i]; moved = Math.max(moved, Math.abs(d)); cur.hw[i] += Math.abs(d) < 1e-3 ? d : d * r; }
    M.mix.forEach((m, i) => { const d = m - cur.mix[i]; moved = Math.max(moved, Math.abs(d)); cur.mix[i] += Math.abs(d) < .02 ? d : d * r; });
    if (moved > 0) dirty = true;
    toward('years', S.years, r); toward('wind', (S.loss - 6) / 28, r * .6); toward('bows', S.add / 500, r);
    const w = cur.wind, q = still ? 0 : 1; T += dt * (.55 + w * 1.5) * q; cur.drift += dt * (.012 + .07 * w) * q; cur.ph += dt * (4 + 13 * w) * q;

    const h = home(), fidget = 1 - .55 * Math.min(1, cur.bows / 8), A = K.S * (.05 + .34 * w) * fidget * q;
    let tx = h.x + (Math.sin(T * .9) + .5 * Math.sin(T * 2.1 + 1)) * A, ty = h.y + Math.sin(T * 1.8 + .6) * A * .42, spin = 0;
    if (loop >= 0) { loop += dt / 2.6; const a = loop * loop * (3 - 2 * loop) * Math.PI * 2, rad = Math.min(K.S * .9, h.y * .42);
      tx = h.x + Math.sin(a) * rad; ty = h.y - (1 - Math.cos(a)) * rad * .5 + Math.sin(Math.PI * loop) * rad * .3; spin = a; if (loop >= 1) { loop = -1; K.roll -= Math.PI * 2; spin = 0; } }
    if (grabbed) { tx = grabbed.x; ty = grabbed.y; }
    const k = grabbed || loop >= 0 ? 60 : 16, damp = grabbed || loop >= 0 ? 12 : 4.6;
    K.vx += ((tx - K.x) * k - K.vx * damp) * dt; K.vy += ((ty - K.y) * k - K.vy * damp) * dt; K.x += K.vx * dt; K.y += K.vy * dt;
    const g = 1 - Math.exp(-dt * 7), vx = clamp(K.vx / K.S, -3, 3);
    K.roll += (.17 + vx * .22 + Math.sin(T * 3.1) * .1 * w * fidget * q + spin - K.roll) * (loop >= 0 ? 1 - Math.exp(-dt * 14) : g);
    K.yaw += (-.34 + vx * .2 + Math.sin(T * 1.3) * .12 * w * q - K.yaw) * g; K.pitch += (-.3 - w * .14 + clamp(K.vy / K.S, -2, 2) * .12 - K.pitch) * g;
    rotate();

    // tail: verlet rope pulled down by weight and along by wind, resting on the ground
    const len = K.S * (.16 + cur.bows * .125) / (N - 1), a0 = at(0, 1, 0), gust = .75 + .25 * Math.sin(T * 4);
    for (let i = 1; i < N; i++) { const p = tail[i], ix = p.px, iy = p.py; p.px = p.x; p.py = p.y; const s = i / N;
      p.x += (p.x - ix) * .965 + (K.S * (1 + 9 * w) * gust + Math.sin(cur.ph * .55 - s * 9) * K.S * 7 * w * q) * dt * dt;
      p.y += (p.y - iy) * .965 + (K.S * 7.5 + Math.cos(cur.ph * .55 - s * 9) * K.S * 4 * w * q) * dt * dt;
      if (p.y > groundY + 4) { p.y = groundY + 4; p.px = lerp(p.px, p.x, .5); } }
    tail[0].x = a0.x; tail[0].y = a0.y;
    for (let n = 0; n < 14; n++) for (let i = 1; i < N; i++) { const a = tail[i - 1], b = tail[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4, e = (d - len) / d; if (i === 1) { b.x -= dx * e; b.y -= dy * e; } else { b.x -= dx * e * .5; b.y -= dy * e * .5; a.x += dx * e * .5; a.y += dy * e * .5; } }
  }

  /* ---------- Draw ---------- */
  function drawGL() {
    if (!gl) return;
    gl.disable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, skyTex.w, skyTex.h); gl.useProgram(sky.p);
    gl.uniform2f(sky.u.r, W, H); gl.uniform1f(sky.u.t, cur.drift); gl.uniform1f(sky.u.w, cur.wind); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, air.width, air.height); gl.useProgram(sky.blit.p); gl.bindTexture(gl.TEXTURE_2D, skyTex); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (dirty) { sew(K.S); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cloth); gl.generateMipmap(gl.TEXTURE_2D);
      const a = new Float32Array((ROWS + 1) * (COLS + 1)); for (let i = 0; i < a.length; i++) a[i] = cur.hw[(i / (COLS + 1)) | 0]; gl.bindBuffer(gl.ARRAY_BUFFER, hwBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); dirty = false; }
    gl.useProgram(sail.p); gl.uniformMatrix3fv(sail.u.R, false, K.R); gl.uniform2f(sail.u.pos, K.x, K.y); gl.uniform2f(sail.u.view, W, H);
    gl.uniform1f(sail.u.S, K.S); gl.uniform1f(sail.u.w, cur.wind); gl.uniform1f(sail.u.ph, cur.ph); gl.bindVertexArray(sail.vao); gl.drawElements(gl.TRIANGLES, sail.n, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
  }
  const RIBBON = ['#EC1561', '#FBFBF7', '#FFD21A', '#4527D6'];
  function drawLine(dt) {
    const w = cur.wind; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.lineCap = ctx.lineJoin = 'round';
    // distant dunes
    [[.055, '#9FABAD', 210, 0], [.03, '#77858A', 150, 2]].forEach(([h, col, f, o]) => { ctx.fillStyle = col; ctx.globalAlpha = .75; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, groundY - H * h * (.5 + .32 * Math.sin(x / f + o) + .18 * Math.sin(x / f * 2.3 + o * 2))); ctx.lineTo(W, H); ctx.fill(); }); ctx.globalAlpha = 1;
    // wind made visible
    ctx.lineWidth = 1.4; ctx.strokeStyle = '#fff';
    for (const s of streaks) { if (!still) { s.x += dt * s.v * (60 + 620 * w); if (s.x - s.l > W) { s.x = (phone ? 0 : W * .34) - Math.random() * 200; s.y = (.06 + Math.random() * .74) * groundY; } }
      const L = s.l * (.35 + w), a = clamp((w - s.k * .7) * 2.2 + .12) * .5; ctx.globalAlpha = a * clamp((s.x - L - (phone ? -250 : W * .38)) / 160); ctx.beginPath();
      for (let i = 0; i <= 12; i++) { const x = s.x - L + L * i / 12; ctx.lineTo(x, s.y + Math.sin(x / 130 + s.k * 9) * 9 * (1 + w)); } ctx.stroke(); } ctx.globalAlpha = 1;

    // string, bridle and year tags
    const B = at(0, .62, .5), dx = B.x - reel.x, dy = B.y - reel.y, D = Math.hypot(dx, dy), sag = D * (.17 - .12 * w), hum = Math.sin(cur.ph * 1.7) * w * 2;
    const C = { x: reel.x + dx * .55 + hum, y: reel.y + dy * .5 + sag + hum }, P = t => ({ x: (1 - t) ** 2 * reel.x + 2 * t * (1 - t) * C.x + t * t * B.x, y: (1 - t) ** 2 * reel.y + 2 * t * (1 - t) * C.y + t * t * B.y });
    const up = at(0, .1, 0), dn = at(0, .84, 0); ctx.strokeStyle = '#14191B'; ctx.lineWidth = phone ? 1.2 : 1.7;
    ctx.beginPath(); ctx.moveTo(reel.x, reel.y); ctx.quadraticCurveTo(C.x, C.y, B.x, B.y); ctx.moveTo(up.x, up.y); ctx.lineTo(B.x, B.y); ctx.lineTo(dn.x, dn.y); ctx.stroke();
    ctx.fillStyle = '#14191B'; ctx.beginPath(); ctx.arc(B.x, B.y, phone ? 2 : 3.2, 0, 7); ctx.fill();
    let edge = 1; while (edge > .3 && Math.hypot(P(edge).x - K.x, P(edge).y - K.y) < K.S * 1.12) edge -= .02;
    ctx.font = '700 14px "Sofia Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let y = phone ? 10 : 5; y < cur.years; y += phone ? 10 : 5) { const p = P(y / cur.years * edge), fade = clamp((cur.years - y) * 1.2), s = 13 * (phone ? .85 : 1); ctx.save(); ctx.globalAlpha = fade; ctx.translate(p.x, p.y); ctx.rotate(.14 + w * .5 + Math.sin(T * 3 + y) * .1 * (still ? 0 : 1));
      ctx.fillStyle = '#FBFBF7'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * .7, s * .55); ctx.lineTo(s * .7, s * 2.1); ctx.lineTo(-s * .7, s * 2.1); ctx.lineTo(-s * .7, s * .55); ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = '#14191B'; ctx.fillText(y, 0, s * 1.35); ctx.restore(); }

    // tail and bows
    ctx.lineWidth = phone ? 1.4 : 2.2; ctx.beginPath(); ctx.moveTo(tail[0].x, tail[0].y); for (let i = 1; i < N - 1; i++) ctx.quadraticCurveTo(tail[i].x, tail[i].y, (tail[i].x + tail[i + 1].x) / 2, (tail[i].y + tail[i + 1].y) / 2); ctx.stroke();
    const total = .16 + cur.bows * .125;
    for (let n = 0; n < Math.ceil(cur.bows); n++) { const f = clamp((.13 + (n + .6) * .125) / total) * (N - 1), i = Math.min(N - 2, f | 0), a = tail[i], b = tail[i + 1], x = lerp(a.x, b.x, f - i), y = lerp(a.y, b.y, f - i), s = K.S * .1 * clamp(cur.bows - n);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2); const flip = .8 + .2 * Math.sin(cur.ph * .8 + n * 1.9); ctx.fillStyle = RIBBON[n % 4];
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d * s * flip, -s * .58); ctx.lineTo(d * s * flip * .82, 0); ctx.lineTo(d * s * flip, s * .5); ctx.closePath(); ctx.fill(); ctx.lineWidth = 1; ctx.stroke(); }
      ctx.fillStyle = '#14191B'; ctx.beginPath(); ctx.arc(0, 0, s * .17, 0, 7); ctx.fill(); ctx.restore(); }

    // reel: the less string left, the thinner the coil
    const R = reel.r, left = R * lerp(.84, .42, cur.years / 35); ctx.save(); ctx.fillStyle = '#14191B'; ctx.fillRect(reel.x - R * .09, reel.y, R * .18, H); ctx.translate(reel.x, reel.y); ctx.rotate(cur.years * 1.1);
    ctx.fillStyle = '#FFD21A'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.lineWidth = phone ? 1.5 : 2.4; ctx.stroke();
    ctx.fillStyle = '#FBFBF7'; ctx.beginPath(); ctx.arc(0, 0, left, 0, 7); ctx.fill(); ctx.lineWidth = .9; for (let q = R * .34; q <= left; q += R * .07) { ctx.beginPath(); ctx.arc(0, 0, q, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#14191B'; ctx.beginPath(); ctx.arc(0, 0, R * .28, 0, 7); ctx.fill(); ctx.fillStyle = '#EC1561'; ctx.beginPath(); ctx.arc(R * .68, 0, R * .15, 0, 7); ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore();

    // ground and grass
    ctx.fillStyle = '#1E2628'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, groundY + (phone ? 1.5 : 5) * Math.sin(x / 170)); ctx.lineTo(W, H); ctx.fill();
    for (const back of [0, 1]) { ctx.fillStyle = back ? '#1E2628' : '#3B4A47'; ctx.beginPath();
      for (const b of blades) { if (b.b !== back) continue; const bend = (.12 + w * .85 + (still ? 0 : Math.sin(T * 2.4 - b.x / 120 + b.s) * (.07 + .16 * w)) + b.s * .07), tx = b.x + Math.sin(bend) * b.h, ty = b.y - Math.cos(bend) * b.h, mx = b.x + b.h * .08, my = b.y - b.h * .55;
        ctx.moveTo(b.x - b.t, b.y); ctx.quadraticCurveTo(mx - b.t, my, tx, ty); ctx.quadraticCurveTo(mx + b.t, my, b.x + b.t, b.y); } ctx.fill(); }
  }

  /* ---------- Size, loop, input ---------- */
  function pose() { if (!K.R) return; for (let i = 0; i < 240; i++) step(1 / 60); if (air.ok) drawGL(); drawLine(0); }
  function size() {
    const b = stage.getBoundingClientRect(); if (!b.width) return; W = b.width; H = b.height; phone = innerWidth <= 860; dpr = Math.min(2, devicePixelRatio || 1);
    for (const el of [air, $('line')]) { el.width = Math.round(W * dpr); el.height = Math.round(H * dpr); }
    groundY = H - (phone ? 16 : clamp(H * .09, 60, 104));
    const r = phone ? 17 : clamp(H * .042, 28, 46); reel = { x: W * (phone ? .13 : .455), y: groundY - r * (phone ? 1.1 : 1.25), r };
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    blades = Array.from({ length: Math.round(W / (phone ? 3.4 : 4.6)) }, () => { const tall = rnd() ** 2; return { x: rnd() * W, y: groundY + 7, h: (phone ? 8 : 16) + tall * (phone ? 16 : 44), t: phone ? .9 : 1.5, s: rnd() * 6, b: rnd() > .45 ? 1 : 0 }; });
    streaks = Array.from({ length: phone ? 9 : 22 }, () => ({ x: W * (.36 + rnd() * .7), y: (.06 + rnd() * .74) * groundY, l: (phone ? 90 : 190) + rnd() * 240, v: .7 + rnd() * .8, k: rnd() }));
    if (air.ok) { skyTex.w = Math.max(2, Math.round(W / 3)); skyTex.h = Math.max(2, Math.round(H / 3)); gl.bindTexture(gl.TEXTURE_2D, skyTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, skyTex.w, skyTex.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, skyTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    const h = home(); K.x = h.x; K.y = h.y; K.vx = K.vy = 0; rotate(); const a = at(0, 1, 0); tail.forEach((p, i) => { p.x = p.px = a.x + i; p.y = p.py = a.y + i * 3; });
    dirty = true; pose();
  }
  render();
  try { if (gl) { initGL(); air.ok = true; document.documentElement.classList.add('gl'); } } catch (e) { console.warn('Sail needs WebGL 2:', e); }
  if (!air.ok) { $('line').style.display = 'none'; return; }
  air.addEventListener('webglcontextlost', () => { air.ok = false; document.documentElement.classList.remove('gl'); air.style.display = $('line').style.display = 'none'; });
  size();
  new ResizeObserver(() => { const b = stage.getBoundingClientRect(); if (b.width !== W || b.height !== H) size(); }).observe(stage);
  document.fonts.load('900 100px "Sofia Sans Extra Condensed"').then(() => { dirty = true; if (still) pose(); }, () => {});
  if (still) return;

  const local = e => { const b = stage.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const near = p => Math.hypot(p.x - K.x, p.y - K.y) < K.S * 1.15;
  stage.addEventListener('pointermove', e => { const p = local(e); if (grabbed) { grabbed.x = clamp(p.x, K.S * .5, W - 20); grabbed.y = clamp(p.y, 20, groundY - 20); } else stage.classList.toggle('can-grab', near(p)); });
  stage.addEventListener('pointerdown', e => { const p = local(e); if (!near(p)) return; grabbed = p; stage.setPointerCapture(e.pointerId); stage.classList.add('grabbing'); });
  for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, () => { grabbed = null; stage.classList.remove('grabbing'); });

  let last = 0, owed = 0;
  (function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; owed += dt; let n = 0;
    while (owed >= 1 / 60 && n++ < 3) { step(1 / 60); owed -= 1 / 60; }
    if (air.ok) { drawGL(); drawLine(dt); requestAnimationFrame(frame); }
  })(0);
})();
