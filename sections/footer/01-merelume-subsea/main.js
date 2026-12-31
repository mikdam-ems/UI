/* Merelume footer.
   1. The name is one hand-plotted line (no font), resampled by arc length.
   2. WebGL draws the sand once into a height/normal texture, then lights it every frame:
      sun and caustics near the beach, only fibre light and the pointer's lamp at depth.
   3. Orange disappears with depth because each colour channel is absorbed at its own rate. */
(() => {
  const $ = id => document.getElementById(id);
  const root = document.documentElement, sea = $('sea'), word = $('word'), canvas = $('bed');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* ---------- Handwriting: bezier triples per letter, y up, baseline 0, joins at (0,22) ---------- */
  const G = {
    m: [203, [10,34,8,104,32,104, 52,104,50,70,50,14, 50,-5,67,-5,67,14, 67,70,66,104,88,104, 108,104,105,70,105,14, 105,-5,122,-5,122,14, 122,70,122,104,144,104, 163,104,157,60,157,28, 157,8,165,0,175,0, 187,0,196,11,203,22]],
    e: [82,  [24,38,62,60,62,84, 62,97,52,105,41,105, 18,105,6,78,6,50, 6,18,22,-1,45,-1, 62,-1,73,10,82,22]],
    r: [98,  [12,42,14,84,18,104, 21,121,37,119,35,103, 33,91,46,91,56,93, 68,95,60,62,58,36, 56,10,63,0,73,0, 84,0,92,11,98,22]],
    l: [78,  [30,50,68,130,68,192, 68,220,58,234,45,234, 24,234,11,190,11,120, 11,30,22,-1,44,-1, 60,-1,70,10,78,22]],
    u: [135, [12,36,16,70,16,92, 16,109,33,109,33,92, 33,70,26,44,26,28, 28,8,40,0,52,0, 74,0,84,50,86,90, 87,109,104,109,103,92, 102,70,96,44,97,26, 98,8,104,0,112,0, 121,0,129,10,135,22]]
  };
  const PORTS = [ // after which letter the port sits, km from Aqaba
    { name: 'Aqaba', km: 0 }, { name: 'Jeddah', km: 1140, at: 0 }, { name: 'Djibouti', km: 2480, at: 2 },
    { name: 'Salalah', km: 3890, at: 4 }, { name: 'Mumbai', km: 6120, at: 5 }, { name: 'Colombo', km: 7850, at: 7 }
  ];
  const KMS = 299792.458 / 1.468; // speed of light in glass fibre

  function trace(letters, lead, tail) {
    const pts = [], joins = [];
    const bez = (x0, y0, c, ox) => {
      for (let i = 0; i < c.length; i += 6) {
        const [a, b, d, e, f, g] = c.slice(i, i + 6);
        for (let k = 1; k <= 40; k++) {
          const t = k / 40, u = 1 - t;
          pts.push([ox + u*u*u*x0 + 3*u*u*t*a + 3*u*t*t*d + t*t*t*f, u*u*u*y0 + 3*u*u*t*b + 3*u*t*t*e + t*t*t*g]);
        }
        x0 = f; y0 = g;
      }
    };
    pts.push([-lead, 8]);
    bez(-lead, 8, [-lead * .62, 34, -lead * .4, -14, -40, 0, -24, 5, -10, 12, 0, 22], 0);
    let x = 0;
    for (const ch of letters) { bez(0, 22, G[ch][1], x); x += G[ch][0]; joins.push(x); }
    bez(0, 22, [14, 40, 30, 46, 56, 34, tail * .45, 0, tail * .6, -12, tail, 14], x);
    return { pts, joins, width: x };
  }
  const resample = (pts, step) => {
    const out = [pts[0]]; let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      let [ax, ay] = pts[i - 1]; const [bx, by] = pts[i];
      let L = Math.hypot(bx - ax, by - ay);
      while (acc + L >= step && L > 0) {
        const t = (step - acc) / L; ax += (bx - ax) * t; ay += (by - ay) * t;
        out.push([ax, ay]); L = Math.hypot(bx - ax, by - ay); acc = 0;
      }
      acc += L;
    }
    return out;
  };
  // Cable has a minimum bend radius, so the pen's sharp corners are relaxed.
  const relax = (p, sigma) => {
    const r = Math.ceil(sigma * 2.5), k = []; let s = 0;
    for (let i = -r; i <= r; i++) { const g = Math.exp(-i * i / (2 * sigma * sigma)); k.push(g); s += g; }
    return p.map((q, i) => {
      if (i < r || i >= p.length - r) return q;
      let x = 0, y = 0; for (let j = -r; j <= r; j++) { x += p[i + j][0] * k[j + r]; y += p[i + j][1] * k[j + r]; }
      return [x / s, y / s];
    });
  };

  /* ---------- Layout: place the line in CSS pixels, one row or two ---------- */
  let W = 0, H = 0, cable = null, band = [0, 0];
  const art = document.querySelector('.still');
  function layout() {
    art.removeAttribute('viewBox');
    W = sea.clientWidth; H = sea.clientHeight;
    const box = word.getBoundingClientRect(), top = box.top - sea.getBoundingClientRect().top;
    band = [document.querySelector('.lead').getBoundingClientRect().bottom - box.top + top, top + box.height];
    if (W <= 1020) band[0] = top;
    const narrow = W < 760, pad = narrow ? 18 : W * .044;
    const rows = narrow ? ['mere', 'lume'] : ['merelume'];
    const strips = [], joins = [];
    let scale = Infinity;
    const ext = narrow ? 60 : 0;
    for (const r of rows) {
      const w = [...r].reduce((a, c) => a + G[c][0], 0);
      scale = Math.min(scale, (W - pad * 2 - (narrow ? 8 : 0)) / (w + (narrow ? 10 : 150)));
    }
    const asc = 236, drop = narrow ? 58 : 96;
    scale = Math.min(scale, (box.height - drop - 24) / (asc * rows.length * (narrow ? .86 : 1)));
    let sLen = 0, letter = 0;
    const rad = clamp(6.4 * scale, 5, 13);
    rows.forEach((r, i) => {
      const w = [...r].reduce((a, c) => a + G[c][0], 0);
      const x0 = narrow ? (W - w * scale) / 2 - 2 : (W - (w - 60) * scale) / 2;
      const base = narrow ? top + (i ? box.height - drop - 8 : 150)
                          : top + box.height - drop - Math.max(0, (box.height - drop - asc * scale) * .42);
      const t = trace(r, x0 / scale + 40, (W - x0) / scale - w + 60);
      const p = relax(resample(t.pts, 1.5), 2.2).map(([x, y]) => [x0 + x * scale, base - y * scale]);
      const q = resample(p, narrow ? 1.5 : 2.2), start = sLen;
      const s = q.map((_, k) => start + k * (narrow ? 1.5 : 2.2));
      sLen = s[s.length - 1] + 40;
      const near = X => { let b = 0, bd = 1e9; const Y = base - 22 * scale; q.forEach(([x, y], k) => { const d = Math.hypot(x - X, y - Y); if (d < bd) { bd = d; b = k; } }); return b; };
      if (!i) { const k = q.findIndex(([x]) => x >= Math.max(narrow ? 6 : pad + 28, x0 - (narrow ? 0 : 74 * scale))); joins.push({ x: q[k][0], y: q[k][1], s: s[k], base }); }
      t.joins.forEach(j => { const k = Math.max(0, near(x0 + j * scale) - Math.round(rad * 2.4 / (narrow ? 1.5 : 2.2))); joins.push({ x: q[k][0], y: q[k][1], s: s[k], base, letter: letter++ }); });
      strips.push({ p: q, s });
    });
    const ports = PORTS.map(P => ({ ...P, ...(P.at === undefined ? joins[0] : joins[P.at + 1]) }));
    cable = { strips, ports, rad, len: sLen };
    ports.forEach((P, i) => {
      const b = buttons[i], half = b.offsetWidth / 2, x = clamp(P.x, half + 6, W - half - 6);
      const y = P.base + rad * 1.5 + (narrow ? 14 : 30);
      b.style.transform = `translate(${x - half}px, ${y - top}px)`;
      b.style.setProperty('--dx', P.x - x + 'px');
      b.style.setProperty('--drop', y - P.y - rad * 1.5 + 'px');
    });
    $('stillPath').setAttribute('d', strips.map(t => 'M' + t.p.map(([x, y]) => x.toFixed(1) + ' ' + (y - top).toFixed(1)).join('L')).join(''));
    $('stillPath').style.strokeWidth = rad * 2;
    sea.style.setProperty('--stick', Math.min(0, innerHeight - H) + 'px');
  }
  const pointAt = s => {
    for (const t of cable.strips) {
      const a = t.s[0], b = t.s[t.s.length - 1];
      if (s <= b) return s < a ? t.p[0] : t.p[Math.min(t.p.length - 1, Math.round((s - a) / (b - a) * (t.p.length - 1)))];
    }
    const l = cable.strips[cable.strips.length - 1].p; return l[l.length - 1];
  };
  const kmToS = km => {
    const P = cable.ports; let i = 1; while (i < P.length - 1 && P[i].km < km) i++;
    const a = P[i - 1], b = P[i]; return a.s + (b.s - a.s) * (km - a.km) / (b.km - a.km);
  };

  /* ---------- Ports and the echo ---------- */
  const buttons = PORTS.map((P, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'port';
    b.innerHTML = `<i></i>${P.name}`; b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', i ? `Send light to ${P.name}` : 'Send light to every port');
    b.addEventListener('click', () => send(i)); word.append(b); return b;
  });
  const rtt = km => 2 * km / KMS * 1000;
  const nf = new Intl.NumberFormat('en');
  let pulse = null;
  const travel = km => 420 + km * .24; // ms on screen, one way
  function send(i) {
    const P = PORTS[i || PORTS.length - 1];
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === (i || PORTS.length - 1))));
    pulse = { km: P.km, name: P.name, t0: performance.now(), d: travel(P.km) };
    if (still.matches || !gl || raf < 0) { answer(pulse); wake(); return; }
    $('said').textContent = `On its way to ${P.name}.`; $('ms').textContent = '0.0 ms';
    wake();
  }
  function answer(p) {
    p.done = true;
    $('ms').textContent = rtt(p.km).toFixed(1) + ' ms';
    const slow = Math.round(2 * p.d / rtt(p.km));
    $('said').textContent = `${p.name} and back, ${nf.format(2 * p.km)} km of glass.` + (still.matches || !gl ? '' : ` Shown ${slow} times slower.`);
  }

  /* ---------- Depth from scroll ---------- */
  let depth = 0, target = 0;
  const MAXD = 2300;
  // Text flips from ink to paper where the calm water crosses the luminance that suits both equally.
  const FLIP = (() => {
    const lum = D => [[.79, 1.72, 5.2, .004, .0004, .2126], [.67, 1.22, 1.55, .15, .0042, .7152], [.465, 1.12, 1.35, .15, .0062, .0722]].reduce((a, [al, g, k, f0, f1, w]) => {
      const c = al * g * 1.03 * Math.exp(-k * (.17 + D * D * 7)) + f0 + (f1 - f0) * (1 - Math.exp(-D * 5.5)); return a + w * c / (1 + c * .22);
    }, 0);
    let a = 0, b = 1; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; lum(m) > .185 ? a = m : b = m; } return a;
  })();
  function readScroll() {
    const max = root.scrollHeight - innerHeight;
    target = max > 4 ? clamp(scrollY / max, 0, 1) : 0;
    wake();
  }
  function showDepth() {
    const m = Math.round(2 + (MAXD - 2) * Math.pow(depth, 2.2));
    $('deep').textContent = nf.format(m) + ' m';
    $('where').textContent = depth < .04 ? 'Scroll to go down' : m < 200 ? 'Sunlight' : m < 1000 ? 'Twilight' : m < 2290 ? 'No sunlight' : 'The cable rests here';
    sea.classList.toggle('deep', depth > FLIP);
  }

  /* ---------- WebGL ---------- */
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  let P = {}, tex, fbo, quad, strip, count = 0, dpr = 1, lamp = { x: -999, y: -999, tx: -999, ty: -999, on: 0, want: 0 };
  let raf = 0, last = 0, slowFrames = 0, maxDpr = 1.5;

  const NOISE = `
    float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }`;
  const VQ = `attribute vec2 a; varying vec2 uv; void main(){ uv=a*.5+.5; gl_Position=vec4(a,0.,1.); }`;
  const SAND = `precision highp float; varying vec2 uv; uniform vec2 R; ${NOISE}
    vec2 stone(vec2 p, float cell, float keep){ // height, mask
      vec2 g=floor(p/cell); vec2 best=vec2(0.);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=g+vec2(x,y); float h=hash(c+3.1);
        if(h<keep) continue; vec2 o=vec2(hash(c+9.7),hash(c+17.3)); float r=cell*(.1+.17*hash(c+5.5));
        vec2 d=p-(c+.2+.6*o)*cell; float a=hash(c+1.9)*6.28; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; d.y*=1.35; d+=(vn(d*.18+c)-.5)*r*.4;
        float k=1.-dot(d,d)/(r*r); if(k>0.) best=max(best,vec2(sqrt(k)*r*.75,1.)); }
      return best; }
    float height(vec2 p, out float m){
      float w=fbm(p*.0034)*150.+fbm(p*.013+4.)*26.; float big=fbm(p*.0021+11.)*46.;
      float quiet=smoothstep(.22,.46,p.y/R.y); float a=(.45+.75*smoothstep(.25,.75,fbm(p*.0043+30.)))*mix(.34,1.,quiet);
      float ph=(p.y*.93+p.x*.36+w)/29.; float s=.5+.5*sin(ph*6.2831853/1.);
      float rip=pow(s,1.7)*7.*a;
      vec2 st=max(stone(p,58.,.9),stone(p+400.,23.,.93)); st*=step(.5,quiet); m=st.y;
      return big+rip+vn(p*.5)*.5+vn(p*1.1)*.22+st.x; }
    void main(){ vec2 p=vec2(uv.x,1.-uv.y)*R; float m,q; float h=height(p,m);
      float hx=height(p+vec2(1.2,0.),q), hy=height(p+vec2(0.,1.2),q);
      vec2 n=vec2(h-hx,h-hy)/1.2; gl_FragColor=vec4(clamp(n*.35+.5,0.,1.), clamp(h/70.,0.,1.), m); }`;
  const LIGHT = `precision highp float; uniform vec2 R; uniform float D,T,Z; uniform vec4 L[10]; uniform vec4 Lamp; uniform vec2 Band; uniform vec4 F[7]; uniform sampler2D sand; ${NOISE}
    float net(vec2 p){ // folded sheets of light
      vec2 q=p*.0105+vec2(vn(p*.006+T*.07),vn(p*.006-T*.06+9.))*1.7; float t=T*.42, v=1.;
      for(int i=0;i<3;i++){ q=mat2(.8,.6,-.6,.8)*q*1.22+1.7; q+=.55*vec2(sin(q.y*1.3+t),cos(q.x*1.2-t*.9));
        v=min(v,abs(sin(q.x+.4*sin(q.y+t)))+.05); }
      return pow(1.-v,4.2)*.92; }
    float fish(vec2 p){ float s=1.; for(int i=0;i<7;i++){ vec2 d=p-F[i].xy; float a=F[i].z,z=F[i].w; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d/z;
        d.y+=.10*sin(d.x*3.4-T*9.+float(i)*2.)*(1.-d.x)*.6;
        float b=length(vec2(d.x*.95,d.y*(3.+1.3*d.x)))-1.; float t=max(abs(d.y)-(-d.x-.78)*.75, max(-d.x-1.5,d.x+.8));
        s=min(s,smoothstep(-.12,.35,min(b,t*1.4))); } return s; }
    vec3 shade(vec3 al, vec3 N, vec2 p, float z, float sh){
      vec3 k=vec3(5.2,1.55,1.35); float o=.17+D*D*7.; vec3 sunT=exp(-k*o);
      vec3 S=normalize(vec3(-.42,-.55,.72)); float df=max(dot(N,S),0.);
      float cz=exp(-D*7.); float up=mix(.62,1.,smoothstep(.18,.5,p.y/R.y));
      float ca=net(p-z*vec2(.5,.7))*cz*up; float shf=mix(1.,fish(p),cz*.42);
      vec3 c=al*sunT*vec3(1.72,1.22,1.12)*(.3+.98*df*sh*shf+ca*1.15*sh*shf);
      c+=al*vec3(.004,.016,.021)*(.35+.65*df);
      if(z==0.){ // calm the water behind the text, most of all halfway down where ink and paper are both close to the sand
        vec3 q=vec3(.79,.67,.465)*(sunT*vec3(1.72,1.22,1.12)*1.03+vec3(.004,.016,.021));
        float b=1.-smoothstep(Band.x-10.,Band.x+90.,p.y)+smoothstep(Band.y-60.,Band.y+10.,p.y);
        c=mix(c,q,clamp(b,0.,1.)*mix(.42,.86,smoothstep(.03,.16,D))*(1.-smoothstep(.45,.65,D))); }
      c+=mix(vec3(.004,.15,.15),vec3(.0004,.0042,.0062),1.-exp(-D*5.5))*(z>0.?.25:1.);
      for(int i=0;i<10;i++){ if(L[i].w<=0.) continue; vec3 v=vec3(L[i].xy-p,L[i].z-z); float r2=dot(v,v); float r=sqrt(r2);
        vec3 tr=exp(-vec3(5.6,2.6,2.7)*r/1000.); float dd=max(dot(N,v/r),0.)*.85+.15; c+=al*tr*vec3(1.,.86,.62)*L[i].w*dd*2600.*Z/(r2+900.*Z); }
      if(Lamp.w>0.){ vec3 v=vec3(Lamp.xy-p,Lamp.z-z); float r2=dot(v,v); float r=sqrt(r2);
        c+=al*exp(-vec3(4.4,2.2,2.2)*r/1000.)*vec3(.95,1.,.92)*Lamp.w*max(dot(N,v/r),0.)*exp(-dot(v.xy,v.xy)/52000.)*smoothstep(.2,.52,p.y/R.y); }
      return c; }
    vec3 snow(vec2 p){ float s=0.; for(int i=0;i<2;i++){ float c=i==0?74.:120.; vec2 q=p+vec2(sin(T*.13+float(i))*18.,-T*(5.+4.*float(i))); vec2 g=floor(q/c),f=q-g*c;
        float h=hash(g+float(i)*31.); vec2 o=(.15+.7*vec2(hash(g+2.),hash(g+5.)))*c; s+=step(.45,h)*smoothstep(1.7+h,.2,length(f-o))*(.4+.6*sin(T*.6+h*40.)*.5+.3);} return vec3(.05,.085,.08)*s*smoothstep(.3,.7,D); }
    vec3 tone(vec3 c){ c=max(c,0.); c=c/(1.+c*.22); return pow(c,vec3(1./2.2)); }`;
  const FG = LIGHT + `varying vec2 uv; void main(){ vec2 p=vec2(uv.x,1.-uv.y)*R; vec4 s=texture2D(sand,uv);
      vec2 g=(s.xy-.5)/.35; vec3 N=normalize(vec3(g*1.05,1.));
      float gr=hash(floor(p*1.3)); vec3 al=mix(vec3(.86,.74,.52),vec3(.72,.60,.41),smoothstep(.3,.75,fbm(p*.006+2.)))*(.9+.18*gr);
      float tn=hash(floor(p/40.)+8.); al=mix(al,mix(vec3(.42,.36,.32),vec3(.93,.88,.80),tn),s.a*.8);
      vec3 c=shade(al,N,p,0.,1.); gl_FragColor=vec4(tone(c+snow(p)),1.); }`;
  const VS = `attribute vec4 a; attribute vec4 b; uniform vec2 R,off; uniform float grow; varying vec2 p,n; varying float s,v,w;
    void main(){ p=a.xy+a.zw*b.y*grow+off; n=a.zw; s=b.x; v=b.y*grow/b.z; w=b.z; vec2 q=p/R*2.-1.; gl_Position=vec4(q.x,-q.y,0.,1.); }`;
  const FS = `precision highp float; uniform float D,halo; varying float v; void main(){ float q=smoothstep(2.4,.35,abs(v)); float a=q*.5*exp(-D*6.);
      gl_FragColor=halo>0.?vec4(vec3(.42,.13,.03)*q*q*halo,0.):vec4(vec3(0.,.03,.035)*a,a); }`;
  const FC = LIGHT + `varying vec2 p,n; varying float s,v,w; uniform float rad; uniform vec4 Pu; uniform float Kn[6];
    void main(){ vec2 uv=vec2(p.x/R.x,1.-p.y/R.y); float a=abs(v);
      float bury=smoothstep(.56,.74,vn(p*.0105+40.))*.62; float kd=1.; for(int i=0;i<6;i++) kd=min(kd,smoothstep(rad*3.,rad*8.,abs(s-Kn[i]))); bury*=kd; float lip=(vn(p*.16)-.5)*.34*step(.01,bury); float edge=1.-bury*(v>0.?1.:.35)+lip*bury;
      float aa=1.3/w; float body=smoothstep(edge+aa,edge-aa,a);
      float x=clamp(v,-.999,.999), z=sqrt(1.-x*x);
      float kn=0.; for(int i=0;i<6;i++){ float d=abs(s-Kn[i]); if(d<rad*3.){ kn=smoothstep(rad*3.,rad*2.7,d); } }
      float ph=s/(rad*.98)+asin(x)*1.25; float lay=.5+.5*cos(ph*3.14159); float groove=pow(lay,6.)*(1.-kn);
      vec2 along=vec2(n.y,-n.x); vec3 N=normalize(vec3(n*x+along*sin(ph*3.14159)*.24*pow(lay,2.)*(1.-kn),z+.08));
      vec3 al=vec3(1.25,.115,.012)*(1.-.62*groove);
      vec3 cap=vec3(.93,.90,.80); al=mix(al,cap,kn);
      float dust=smoothstep(.35,.9,vn(p*.05+3.))*z*.16; al=mix(al,vec3(.80,.69,.48),dust);
      vec3 c=shade(al,N,p,w*z,1.);
      vec3 S=normalize(vec3(-.42,-.55,.72)); float sp=pow(max(dot(reflect(-S,N),vec3(0,0,1)),0.),22.)*exp(-D*8.); c+=sp*vec3(.35,.5,.45)*.3;
      // light inside the glass: a sharp head and a long tail
      float d=(Pu.x-s)*Pu.y; float head=exp(-abs(d)/(rad*2.2)); float trail=d>0.?exp(-d/(rad*17.)):0.;
      float g=(head*2.6+trail*1.05)*Pu.z*(.35+.65*z); c+=vec3(1.,.50,.17)*g*1.5+vec3(1.,.9,.7)*head*Pu.z*z*1.6;
      c+=vec3(1.,.42,.12)*Pu.w*step(s,Pu.x)*(.25+.6*z)*.9*step(Kn[0],s);
      // everyday traffic: a faint standing glow and small packets, visible once the sun is gone
      float dk=smoothstep(.2,.7,D); float ga=rad*15.; float pk=exp(-abs(fract((s-T*62.)/ga)-.5)*ga/(rad*.8))+.7*exp(-abs(fract((s+T*47.)/(ga*1.37))-.5)*ga*1.37/(rad*.7));
      c+=vec3(1.,.20,.02)*dk*(.10+.17*z*z)*(1.-.6*groove)*(1.-kn*.7)+vec3(1.,.48,.14)*pk*dk*.55*z*(1.-kn);
      float skirt=(1.-body)*smoothstep(1.75,.9,a)*.42*(1.-bury*.8);
      vec3 o=tone(c+snow(p)*.5); gl_FragColor=vec4(o*body,body+skirt*(1.-body)); }`;

  function program(v, f) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; return { p, u: n => u[n] ?? (u[n] = gl.getUniformLocation(p, n)), a: n => gl.getAttribLocation(p, n) };
  }
  function initGL() {
    P = { sand: program(VQ, SAND), bed: program(VQ, FG), shadow: program(VS, FS), cable: program(VS, FC) };
    quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
    strip = gl.createBuffer(); tex = gl.createTexture(); fbo = gl.createFramebuffer();
  }
  const drawQuad = pr => {
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); const a = pr.a('a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  function buildStrip() {
    const v = [], K = 2.4, rad = cable.rad, kn = cable.ports.map(p => p.s);
    cable.strips.forEach(({ p, s }, si) => {
      const n = p.length; let first = true;
      if (si) v.push(...v.slice(-8)); // bridge rows with degenerate triangles
      for (let i = 0; i < n; i++) {
        const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], c = p[i];
        let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        const nx = -ty, ny = tx;
        let w = rad; for (const k of kn) { const d = Math.abs(s[i] - k); w = Math.max(w, rad * (1 + .5 * smooth(rad * 4.4, rad * 2.2, d))); }
        // keep the inside edge from crossing the bend centre
        const A = p[Math.max(0, i - 3)], B = p[Math.min(n - 1, i + 3)];
        const cx = A[0] + B[0] - 2 * c[0], cy = A[1] + B[1] - 2 * c[1], ds = 3 * l / 2, curv = (cx * nx + cy * ny) / (ds * ds);
        const lim = sgn => curv * sgn > 1e-4 ? Math.min(w * K, .96 / Math.abs(curv)) : w * K;
        const row = [[c[0], c[1], nx, ny, s[i], -lim(-1), w, 0], [c[0], c[1], nx, ny, s[i], lim(1), w, 0]];
        if (first && si) v.push(...row[0]); first = false;
        v.push(...row[0], ...row[1]);
      }
    });
    count = v.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, strip); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  }
  function sizeGL() {
    dpr = Math.min(devicePixelRatio || 1, maxDpr);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND);
    gl.useProgram(P.sand.p); gl.uniform2f(P.sand.u('R'), W, H); drawQuad(P.sand);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  const lights = new Float32Array(40), fishes = new Float32Array(28), knots = new Float32Array(6);
  function render(now) {
    const T = still.matches ? 12 : now / 1000 + 12, k = cable.ports;
    let head = -1e4, dir = 1, amp = 0, hold = 0;
    lights.fill(0);
    if (pulse) {
      const e = now - pulse.t0, d = pulse.d, dim = .5 + 1.1 * smooth(.1, .5, depth);
      if (still.matches) { head = kmToS(pulse.km); hold = 1; }
      else if (e < d * 2) {
        const out = e < d, f = out ? e / d : 2 - e / d; dir = out ? 1 : -1; head = kmToS(pulse.km * f); amp = 1;
        if (!out && !pulse.back) { pulse.back = 1; $('said').textContent = `Reached ${pulse.name}. On its way back.`; }
        $('ms').textContent = (rtt(pulse.km) * e / (2 * d)).toFixed(1) + ' ms';
      } else {
        if (!pulse.done) answer(pulse);
        amp = Math.exp(-(e - 2 * d) / 420); head = k[0].s; dir = -1; if (amp < .01) { amp = 0; }
      }
      if (amp > 0) for (let i = 0; i < 6; i++) {
        const q = pointAt(clamp(head - dir * i * cable.rad * 6.5, k[0].s, k[5].s));
        lights.set([q[0], q[1], cable.rad * 2 + i * 3, amp * dim * [1.05, .42, .3, .2, .13, .08][i]], i * 4);
      }
      if (hold) for (let i = 0; i < 10; i++) { const q = pointAt(k[0].s + (head - k[0].s) * i / 9); lights.set([q[0], q[1], 34, .4 * dim], i * 4); }
      // the port keeps glowing after the light has turned round
      if (!still.matches && e > d) { const q = k.find(p => p.name === pulse.name); lights.set([q.x, q.y, 30, .55 * dim * (.35 + .65 * Math.exp(-(e - d) / 2600))], 36); }
    }
    for (let i = 0; i < 7; i++) {
      const u = ((T * .021 + .02 * (i % 3)) % 1.25) - .12, row = (i % 4) - 1.5, z = clamp(W / 74, 9, 22) * (.8 + .12 * (i % 3));
      const x = u * W * 1.05 + (i - 3) * z * 3.1, y = H * (.50 + .10 * Math.sin(u * 5 + 1)) + row * z * 2.5 + Math.sin(T * .7 + i) * 6;
      fishes.set([x, y, -Math.atan2(Math.cos(u * 5 + 1) * .5 * H * .10, W * .11) * .8, z], i * 4);
    }
    const common = pr => {
      gl.useProgram(pr.p); gl.uniform2f(pr.u('R'), W, H); gl.uniform1f(pr.u('D'), depth); gl.uniform1f(pr.u('T'), T); gl.uniform2f(pr.u('Band'), band[0], band[1]); gl.uniform1f(pr.u('Z'), Math.pow(cable.rad / 13, 2));
      gl.uniform4fv(pr.u('L[0]'), lights); gl.uniform4fv(pr.u('F[0]'), fishes); gl.uniform4f(pr.u('Lamp'), lamp.x, lamp.y, 150, lamp.on * .62 * smooth(.3, .75, depth)); gl.uniform1i(pr.u('sand'), 0);
    };
    gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, tex);
    common(P.bed); drawQuad(P.bed);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const bind = pr => { gl.bindBuffer(gl.ARRAY_BUFFER, strip); [['a', 0], ['b', 16]].forEach(([n, o]) => { const a = pr.a(n); if (a < 0) return; gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, o); }); };
    const r = cable.rad;
    gl.useProgram(P.shadow.p); gl.uniform2f(P.shadow.u('R'), W, H); gl.uniform1f(P.shadow.u('D'), depth); gl.uniform2f(P.shadow.u('off'), r * .75, r * .95); gl.uniform1f(P.shadow.u('grow'), 1); gl.uniform1f(P.shadow.u('halo'), 0);
    bind(P.shadow); gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
    const halo = smooth(.35, .85, depth) * .5;
    if (halo > 0) { gl.uniform1f(P.shadow.u('halo'), halo); gl.uniform2f(P.shadow.u('off'), 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, count); }
    common(P.cable); k.forEach((p, i) => knots[i] = p.s);
    gl.uniform2f(P.cable.u('off'), 0, 0); gl.uniform1f(P.cable.u('grow'), 1); gl.uniform1f(P.cable.u('rad'), r); gl.uniform1fv(P.cable.u('Kn[0]'), knots);
    gl.uniform4f(P.cable.u('Pu'), head, dir, amp, hold); bind(P.cable); gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
  }

  /* ---------- Loop ---------- */
  function frame(now) {
    raf = 0; const dt = Math.min(100, now - (last || now)); last = now;
    const k = still.matches ? 1 : 1 - Math.exp(-dt / 170);
    depth += (target - depth) * k; if (Math.abs(target - depth) < .0006) depth = target;
    lamp.x += (lamp.tx - lamp.x) * Math.min(1, k * 1.6); lamp.y += (lamp.ty - lamp.y) * Math.min(1, k * 1.6); lamp.on += (lamp.want - lamp.on) * k;
    showDepth();
    if (gl && !still.matches) {
      // Drop resolution on slow machines. Resizing clears the canvas, so it happens before the draw.
      if (dt > 40) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1);
      if (slowFrames > 40 && dpr > .75) { maxDpr = Math.max(.75, dpr * .75); slowFrames = 0; sizeGL(); }
      render(now); wake();
    } else {
      if (gl) render(now);
      if (depth !== target) wake();
    }
  }
  function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
  function relayout() { layout(); if (gl) { buildStrip(); sizeGL(); } readScroll(); }

  if (gl) {
    try { initGL(); root.classList.add('gl'); } catch (e) { console.warn(e); }
  }
  if (!gl) { root.classList.add('flat'); canvas.remove(); document.querySelector('.depth').hidden = true; }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = -1; root.classList.remove('gl'); });
  addEventListener('scroll', readScroll, { passive: true });
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  still.addEventListener('change', wake);
  sea.addEventListener('pointermove', e => {
    const b = sea.getBoundingClientRect(); lamp.tx = e.clientX - b.left; lamp.ty = e.clientY - b.top;
    if (lamp.on < .02) { lamp.x = lamp.tx; lamp.y = lamp.ty; } lamp.want = 1; wake();
  });
  sea.addEventListener('pointerleave', () => { lamp.want = 0; wake(); });
  document.querySelectorAll('.sea a').forEach(a => a.addEventListener('click', e => e.preventDefault())); // demo links

  let size = ''; const ro = new ResizeObserver(() => { const s = sea.clientWidth + 'x' + sea.clientHeight; if (s !== size) { size = s; relayout(); } });
  relayout(); size = sea.clientWidth + 'x' + sea.clientHeight; ro.observe(sea);
  document.fonts?.ready.then(relayout);
  setTimeout(() => { if (!pulse) send(PORTS.length - 1); }, 900);
})();
