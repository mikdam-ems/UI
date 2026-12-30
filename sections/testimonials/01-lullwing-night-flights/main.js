// Lullwing: one WebGL shader draws the cabin wall, six window shades and the night outside.
// The page lays out the windows; the shader reads their positions, so both always line up.
(() => {
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cabin = $('cabin'), row = $('row'), figs = [...document.querySelectorAll('.said figure')];
  const N = figs.length, FLIGHT = 435; // minutes in the air

  /* ---------- page ---------- */
  const hm = m => (m >= 60 ? Math.floor(m / 60) + ' h ' : '') + (m % 60 ? m % 60 + ' min' : '');
  figs.forEach(f => {
    const naps = f.dataset.sleep.split(',').map(s => s.split('-').map(Number));
    const total = naps.reduce((a, [s, e]) => a + e - s, 0), pc = m => (m / FLIGHT * 100).toFixed(2) + '%';
    const d = document.createElement('div');
    d.className = 'night';
    d.innerHTML = `<div class="strip" aria-hidden="true">${naps.map(([s, e]) => `<i style="left:${pc(s)};width:${pc(e - s)}"></i>`).join('')}<u style="left:${pc(+f.dataset.at)}"></u></div>
      <div class="ends"><span>21:00 Lisbon</span><b>Asleep for ${hm(total).trim()}</b><span>06:15 Riyadh</span></div>`;
    f.querySelector('figcaption').append(d);
  });
  const wins = figs.map((f, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<button class="win" type="button"><span class="pane"></span><span class="tag"><b>${f.dataset.seat}</b>${f.dataset.name}</span></button>`;
    row.append(li);
    return li.firstChild;
  });

  let sel = 2, time = 2, trip = null;
  const goal = [0, .3, 1, 0, .12, 0], open = still ? goal.slice() : goal.map(() => 0), vel = goal.map(() => 0);
  let hover = -1, drag = null;

  function label() {
    wins.forEach((w, i) => {
      w.setAttribute('aria-pressed', i === sel);
      w.setAttribute('aria-label', `Seat ${figs[i].dataset.seat}, ${figs[i].dataset.name}. Shade ${goal[i] > .5 ? 'up' : 'down'}`);
    });
    $('all').textContent = goal.every(g => g > .9) ? 'Lower every shade' : 'Raise every shade';
  }
  function pick(i) {
    if (i !== sel) {
      sel = i;
      figs.forEach((f, k) => f.classList.toggle('on', k === i));
      const s = $('seat');
      s.firstChild.textContent = figs[i].dataset.seat + '?';
      s.classList.remove('turn'); void s.offsetWidth; s.classList.add('turn');
      trip = still ? null : { from: time, to: i, t0: performance.now(), ms: 1100 + 420 * Math.abs(i - time) };
      if (still) time = i;
    }
    label(); wake();
  }
  wins.forEach((w, i) => {
    w.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = i; wake(); } });
    w.addEventListener('pointerleave', () => { hover = -1; wake(); });
    w.addEventListener('pointerdown', e => {
      if (e.button) return;
      if (e.pointerType !== 'mouse' && getComputedStyle(w).touchAction === 'pan-y') return; // small screens: tap only, so the page still scrolls
      drag = { i, y: e.clientY, from: goal[i], h: w.firstChild.offsetHeight, moved: false };
      try { w.setPointerCapture(e.pointerId); } catch (_) {}
    });
    w.addEventListener('pointermove', e => {
      if (!drag || drag.i !== i) return;
      const dy = drag.y - e.clientY;
      if (Math.abs(dy) > 5 && !drag.moved) { drag.moved = true; pick(i); }
      if (drag.moved) { goal[i] = Math.min(1, Math.max(0, drag.from + dy / drag.h)); label(); wake(); }
    });
    const end = () => { if (drag && drag.moved) { w.dataset.skip = 1; hover = -1; } drag = null; };
    w.addEventListener('pointerup', end); w.addEventListener('pointercancel', () => { drag = null; });
    w.addEventListener('click', () => {
      if (w.dataset.skip) { delete w.dataset.skip; return; }
      goal[i] = i === sel && goal[i] > .5 ? 0 : 1;
      hover = -1; pick(i);
    });
    w.addEventListener('keydown', e => {
      const k = { ArrowUp: .25, ArrowDown: -.25 }[e.key], m = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (k) { e.preventDefault(); goal[i] = Math.min(1, Math.max(0, goal[i] + k)); pick(i); }
      if (m) { e.preventDefault(); wins[(i + m + N) % N].focus(); }
    });
  });
  $('all').addEventListener('click', () => {
    const down = goal.every(g => g > .9);
    goal.forEach((_, i) => setTimeout(() => { goal[i] = down ? 0 : 1; label(); wake(); }, still ? 0 : Math.abs(i - sel) * 110));
  });
  label();

  /* ---------- the night, one entry per passenger ---------- */
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  // zen mid hor: sky colours; gnd: land or sea; lit, dim: clouds; lamp: light entering the cabin
  // k: stars, moon, sun, city / m: dunes, cloud cover, daylight in cabin, sunset or sunrise glow
  const SKY = [
    { zen: '#34407f', mid: '#d5688a', hor: '#ffbd6b', gnd: '#4b3a6e', lit: '#ffab86', dim: '#7a4f86', lamp: '#ff9a6a', k: [.1, 0, 0, .3], m: [0, .52, 0, 1] },
    { zen: '#0a1546', mid: '#1f4a8c', hor: '#7cc0c4', gnd: '#12305c', lit: '#6f97c4', dim: '#1c3868', lamp: '#6fa9d8', k: [.8, 0, 0, 0], m: [0, .62, 0, .12] },
    { zen: '#070f33', mid: '#16306c', hor: '#4d74ae', gnd: '#0d1f4a', lit: '#a9c0e6', dim: '#22396f', lamp: '#8fb2f0', k: [.75, 1, 0, 0], m: [0, .4, 0, 0] },
    { zen: '#060a24', mid: '#161d4c', hor: '#7a5a66', gnd: '#0e1026', lit: '#6a4f5e', dim: '#1b1a38', lamp: '#d99a62', k: [.6, 0, 0, 1], m: [0, .3, 0, 0] },
    { zen: '#1d3272', mid: '#6484c4', hor: '#ffc2a2', gnd: '#5a4d70', lit: '#f0bcb8', dim: '#6d6a98', lamp: '#a9b8ea', k: [.3, 0, 0, 0], m: [1, .44, 0, .4] },
    { zen: '#5fa0dd', mid: '#ffc79b', hor: '#ffdf9c', gnd: '#dd8a4c', lit: '#fff6e6', dim: '#e7ab8c', lamp: '#ffdca6', k: [0, 0, 1, 0], m: [1, .36, 1, .7] }
  ].map(s => { const o = {}; for (const k in s) o[k] = typeof s[k] === 'string' ? hex(s[k]) : s[k]; return o; });
  const skyAt = t => {
    const i = Math.min(N - 2, Math.floor(t)), f = t - i, o = {};
    for (const k in SKY[0]) o[k] = SKY[i][k].map((v, j) => v + (SKY[i + 1][k][j] - v) * f);
    return o;
  };

  /* ---------- shader ---------- */
  const FS = `precision highp float;
uniform vec2 R; uniform float D, T, H, W, amb, sel; uniform vec2 par; uniform vec4 quote;
uniform vec3 win[6]; uniform float op[6];
uniform vec3 zen, mid, hor, gnd, lit, dim, lamp; uniform vec4 k, m;

float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ float n=h1(p); return vec2(n,h1(p+n+7.1)); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.7; a*=.5; } return s; }
float box(vec2 p){ vec2 b=vec2(W,H)*.5; float r=W*.44; vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }

// l: position inside one window, height = 1. id: which window.
vec3 outside(vec2 l, float id){
  const float hy=.1;
  float gx=l.x+(id)*.8, v=hy-l.y;                 // gx runs across all six windows
  vec3 c=mix(hor,mid,smoothstep(0.,.2,v)); c=mix(c,zen,smoothstep(.12,.6,v));
  float px=1./H/D;
  // sunset sits by the first window, moonrise by the third, sunrise by the last
  float moonX=2.*.8+.06, sunX=mix(-.05,5.*.8-.02,smoothstep(1.,3.,k.z*4.+m.x*3.));
  vec3 gc=mix(vec3(1.,.42,.2),vec3(1.,.8,.45),k.z);
  float side=exp(-abs(gx-sunX)*.75);
  if(v>0.){
    if(k.x>.01){
      for(int s=0;s<2;s++){ float n=s==0?26.:54.; vec2 g=vec2(gx,l.y)*n+float(s)*31.; vec2 i=floor(g),j=h2(i)*.7+.15; float b=h1(i+9.);
        float rad=mix(.0011,.0042,pow(b,14.)); float d=length((fract(g)-j)/n);
        c+=k.x*smoothstep(.02,.4,v)*smoothstep(.45,1.,b)*(.75+.25*sin(T*2.+b*90.))*smoothstep(rad+px,rad-px,d)*vec3(.95,.97,1.); }
      float mw=fbm(vec2(gx*1.4-l.y*2.2,gx*.8+l.y*3.)*1.6); c+=k.x*k.x*.16*smoothstep(.42,.8,mw)*smoothstep(.05,.4,v)*vec3(.6,.7,1.);
    }
    if(k.y>.01){ vec2 q=vec2(gx-moonX,l.y+.2); float d=length(q), rr=.062;
      c+=k.y*vec3(.5,.62,.95)*(.4*exp(-d*7.)+.32*exp(-d*22.));
      float mar=smoothstep(.4,.7,fbm(q*30.+4.)); vec3 mc=mix(vec3(1.,.97,.89),vec3(.75,.78,.86),mar*.7);
      c=mix(c,mc,k.y*smoothstep(rr+px,rr-px,d)); }
    c+=gc*m.w*side*exp(-v*7.)*.5;
    if(k.z>.01){ float d=length(vec2(gx-sunX,v-.075)); c+=k.z*vec3(1.,.82,.5)*(.2*exp(-d*5.)+.3*exp(-d*18.)); c=mix(min(c,1.),vec3(1.,1.,.95),k.z*smoothstep(.052,.046,d)); }
    // thin bands of high cloud near the horizon
    float ci=fbm(vec2(gx*1.6+T*.004,v*17.)+11.); float cm=smoothstep(.5,.74,ci)*smoothstep(0.,.05,v)*smoothstep(.36,.08,v);
    c=mix(c,mix(lit,hor,.35),cm*(.25+.45*m.w));
  } else {
    float u=-v, z=.16/(u+.006); vec2 w=vec2(l.x*z+id*2.3+T*.05,z);
    float haze=exp(-u*11.);
    vec3 g=gnd;
    // sea
    float wv=fbm(w*vec2(5.,2.4)+vec2(T*.03,T*.05));
    vec3 sea=gnd*(.72+.55*wv)+hor*.2*exp(-u*5.);
    if(k.y>.01||m.w>.3){ // light laid on the water
      float dx=k.y>.4?gx-moonX:gx-sunX; float wd=.045+u*.2; float col=exp(-dx*dx/(wd*wd));
      float gl=ns(vec2(l.x*z*26.+T*.6,z*46.+T*.9))*.6+.4*ns(vec2(l.x*z*60.-T*.8,z*90.));
      float str=max(k.y,m.w*(1.-m.x)*.8);
      sea+=str*col*(smoothstep(.5,.78,gl)*1.1+.2)*mix(gc,vec3(.86,.92,1.),step(.4,k.y))*smoothstep(0.,.02,u);
    }
    g=sea;
    // dunes and ridges, lit from the sun side
    if(m.x>.01){
      // long ridges: a slow lit slope, a hard crest, a short slope in shadow
      vec2 q=w*vec2(1.,1.5)+7.; float wob=fbm(q*.55); float ph=q.x*.8+q.y*1.7+3.2*wob; float f=fract(ph), idr=h1(vec2(floor(ph),3.));
      float cut=.66+.16*ns(q*1.3), sm=.02+z*z*px*9.;
      float slope=mix(.42,1.,smoothstep(0.,cut,f)*(1.-smoothstep(cut,1.,f))), shade=smoothstep(cut-sm,cut+sm,f)*smoothstep(1.02,1.-sm*2.-.12,f);
      float far=smoothstep(2.6,.9,z);
      vec3 hi=mix(gnd*1.08,hor,.22+.22*k.z), lo=gnd*vec3(.52,.42,.6);
      vec3 sand=mix(mix(gnd*.86,hi,slope),lo,shade*mix(.35,.92,far));
      sand+=hor*.28*smoothstep(sm*1.6,0.,abs(f-cut+sm))*far;
      sand*=.95+.09*(ns(vec2(ph*34.,q.x*3.))-.5)*far+.06*wob;
      g=mix(g,sand,m.x);
    }
    // towns: bright dots grouped along roads
    if(k.w>.01){
      float lod=floor(log2(z*3.)), cs=.052*exp2(lod-1.);
      vec2 f=vec2(l.x*z+id*2.3+T*.05,z);
      float dens=smoothstep(.46,.72,fbm(f*1.5+2.)); dens*=dens;
      float rd=min(abs(ns(f*1.9+5.)-.5),abs(ns(f*3.1+19.)-.5)); float road=smoothstep(.055,.0,rd);
      float glow=0.;
      vec3 li=vec3(0.);
      for(int s=0;s<3;s++){ float c2=cs*(s==0?1.:s==1?.62:.4); vec2 gg=f/c2+float(s)*13.7; vec2 i=floor(gg); vec2 j=h2(i)*.8+.1; vec2 dl=(fract(gg)-j)*c2;
        vec2 sc=vec2(dl.x/z,dl.y*.16/(z*z)); float d=length(sc*vec2(1.,1.)); float b=h1(i+3.3);
        float want=clamp(dens*.8+road*(.62+dens)+.015,0.,1.)*mix(.35,1.,k.w);
        float on=step(1.-want,b); float rad=.0010+.0024*pow(h1(i+8.),7.);
        li+=on*(smoothstep(rad+px*1.2,rad-px*.4,d)*1.15+.16*exp(-d*230.))*mix(vec3(1.,.66,.28),vec3(1.,.93,.78),step(.72,h1(i+5.))); }
      g=mix(g,gnd,k.w*.7)+k.w*(li+vec3(1.,.55,.22)*(dens*.3+road*(.1+dens*.3)))*smoothstep(0.,.03,u);
    }
    // cloud deck between us and the ground
    float zc=.085/(u+.004); vec2 cw=vec2(l.x*zc+id*1.7+T*.09,zc);
    float cf=fbm(cw*vec2(1.25,1.9)+20.), cv=smoothstep(1.-m.y-.02,1.-m.y+.26,cf+.06);
    float cs2=fbm(cw*vec2(1.25,1.9)+20.+vec2(.12*clamp((sunX-gx)*2.,-1.,1.),.1));
    vec3 cc=mix(dim,lit,clamp(.5+(cf-cs2)*3.2,0.,1.)); if(k.y>.01) cc+=k.y*.18*exp(-abs(gx-moonX)*1.2);
    g=mix(g,cc,cv*.92*smoothstep(0.,.03,u));
    c=mix(g,mix(hor,hor+gc*m.w*side*.5,.8),haze*.94);
    if(k.z>.01) c+=k.z*vec3(1.,.72,.4)*.2*exp(-length(vec2(gx-sunX,u))*4.);
  }
  return c;
}

void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y*D-gl_FragCoord.y)/D;
  float d=1e5,id=0.,o=0.; vec2 q=vec2(0.); vec3 spill=vec3(0.);
  for(int i=0;i<6;i++){ vec2 a=p-win[i].xy; float b=box(a); 
    spill+=lamp*op[i]*(.34*exp(-max(b,0.)/(H*.16))+.1*exp(-max(b,0.)/(H*.6)));
    if(b<d){ d=b; id=float(i); q=a; o=op[i]; } }
  float aa=.7/D, rim=H*.058, lip=H*.022;
  vec2 gr=normalize(vec2(box(q+vec2(1,0))-box(q-vec2(1,0)),box(q+vec2(0,1))-box(q-vec2(0,1)))+1e-5);

  // moulded wall panel
  vec3 base=mix(vec3(.268,.15,.108),vec3(.955,.742,.604),amb);
  float y=p.y/R.y;
  vec3 wall=base*(1.05-.16*y+.05*sin(3.14159*y));
  wall+=vec3(.95,.5,.22)*.05*(1.-amb)*exp(-dot((p-quote.xy)/quote.zw,(p-quote.xy)/quote.zw));
  wall+=spill*mix(.42,.16,amb);
  wall+=(ns(p*1.9)-.5)*.012*mix(1.,1.6,amb);

  vec3 c=wall;
  // scooped surround
  float t=clamp(d/rim,0.,1.);
  if(d<rim+2.){
    float sl=sin(t*3.14159)*.95+.12*(1.-t);
    vec3 n=normalize(vec3(-gr*sl,1.)); vec3 L=normalize(vec3(-.25,-.8,.62));
    float df=dot(n,L)-L.z;
    vec3 s=base*(1.+df*mix(.5,.42,amb))*mix(.9,1.,t);
    s+=lamp*o*mix(.75,.3,amb)*pow(1.-t,1.7)*(.6+.4*gr.y);
    s+=spill*mix(.42,.16,amb)*.8+(ns(p*1.9)-.5)*.012;
    c=mix(s,wall,smoothstep(rim-aa,rim+1.5,d));
    c+=base*.22*smoothstep(2.2,0.,abs(d-rim))*max(0.,gr.y);
  }
  // rubber-soft inner lip
  if(d<lip){
    float e=clamp(d/lip,-1.,1.); vec3 n=normalize(vec3(gr*e*.9,.7)); float li=.55+.55*dot(n,normalize(vec3(-.2,-.8,.6)));
    vec3 s=mix(vec3(.40,.235,.18),vec3(.86,.6,.47),amb)*(li+.35); s+=lamp*o*.35*smoothstep(.4,-1.,e);
    c=mix(s,c,smoothstep(lip-aa,lip+aa,d));
  }
  float di=d+lip*.6;
  if(di<aa){
    vec3 s; float top=-H*.5, ed=top+(1.-o)*H*1.03-H*.0;   // ed: lower edge of the shade
    float bar=H*.062;
    if(q.y<ed){
      float u=(q.y-top)/H;
      vec3 sh=mix(vec3(.66,.39,.365),vec3(.985,.80,.755),amb);
      s=sh*(1.03-.16*pow(abs(q.x/W*2.),4.));
      s*=1.-.035*smoothstep(.75,1.,cos((q.y-ed)/H*6.283*15.));   // pressed ribs
      s+=lamp*.075*(1.-amb)*(1.-pow(abs(q.x/W*2.),2.));              // daylight through the plastic
      s*=mix(.62,1.,smoothstep(-H*.01,H*.06,-di));
      float b=ed-q.y;
      if(b<bar){ float r=b/bar; s=sh*(1.1-.34*(1.-r)*(1.-r)+.1*smoothstep(.8,1.,r)); 
        float gy=(r-.5)*bar, gw=W*.13; float gd=length(vec2(max(abs(q.x)-gw,0.),gy))-bar*.17; s=mix(sh*(.62+.3*smoothstep(-.2,.25,-gy/bar)),s,smoothstep(-aa,aa,gd));
        s*=mix(.75,1.,smoothstep(0.,H*.06,-di)); }
      else if(b<bar*1.35) s*=.86+.14*(b/bar-1.)/.35;
      s+=lamp*o*.12*smoothstep(H*.12,0.,b);
    } else {
      vec2 l=q/H+par*.05;
      s=min(outside(l,id),1.);
      // second pane, its edge and the small breather hole
      float e2=d+H*.052; s=mix(s,s*.84+lamp*.05,smoothstep(-aa,aa,e2)); s+=.13*(lamp*.6+.3)*smoothstep(1.3,0.,abs(e2))*(.4+.6*max(0.,gr.y));
      float bh=length(q-vec2(0.,H*.375)); s=mix(s,s*.45,smoothstep(H*.0085+aa,H*.0085-aa,bh)*.8); s+=.25*lamp*smoothstep(1.,0.,abs(bh-H*.0105));
      s+=(vec3(1.,.72,.55)*.028)*(1.-amb)*smoothstep(.0,.5,(q.x+q.y*.6)/H+.35)*smoothstep(.28,.27,abs((q.x*1.4+q.y)/H-.1)); 
      s*=mix(.55,1.,smoothstep(0.,H*.045,q.y-ed))*mix(.6,1.,smoothstep(0.,H*.028,-di));
    }
    c=mix(s,c,smoothstep(-aa,aa,di));
  }
  c+=(h1(p*D)-.5)/200.;
  gl_FragColor=vec4(c,1.);
}`;
  const cv = $('wall'), gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  let U = null;
  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
      U = new Proxy({}, { get: (c, n) => n in c ? c[n] : (c[n] = gl.getUniformLocation(pr, n)) });
    }
  }
  if (!U) { cabin.classList.add('flat'); cv.remove(); }

  /* ---------- layout, light, loop ---------- */
  let D = 1, scale = 1, box = null;
  function measure() {
    const c = cabin.getBoundingClientRect(), q = $('said').getBoundingClientRect(), a = wins[0].firstChild.getBoundingClientRect();
    box = { w: c.width, h: c.height, W: a.width, H: a.height, q: [q.left - c.left + q.width * .3, q.top - c.top + q.height * .4, q.width * .45, q.height * 1.1],
      win: wins.flatMap(w => { const r = w.firstChild.getBoundingClientRect(); return [r.left - c.left + r.width / 2, r.top - c.top + r.height / 2, 0]; }) };
    D = Math.min(devicePixelRatio || 1, 2) * scale;
    if (U) { cv.width = Math.round(c.width * D); cv.height = Math.round(c.height * D); gl.viewport(0, 0, cv.width, cv.height); }
    wake();
  }
  const mouse = [0, 0], look = [0, 0];
  if (!still) cabin.addEventListener('pointermove', e => { mouse[0] = e.clientX / innerWidth - .5; mouse[1] = e.clientY / innerHeight - .5; });

  let seen = true, raf = 0, last = 0, slow = 0, start = performance.now();
  function wake() { if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    const gap = now - last, dt = Math.min(.05, gap / 1000); last = now;
    if (trip) {
      const x = Math.min(1, (now - trip.t0) / trip.ms), e = x * x * (3 - 2 * x);
      time = trip.from + (trip.to - trip.from) * e;
      if (x >= 1) trip = null;
    }
    for (let i = 0; i < N; i++) {
      const g = Math.max(goal[i], hover === i && !drag ? .1 : 0);
      if (still) { open[i] = goal[i]; continue; }
      if (drag && drag.i === i && drag.moved) { open[i] += (g - open[i]) * Math.min(1, dt * 30); vel[i] = 0; continue; }
      for (let n = 0, s = Math.max(1, Math.round(gap / 8)); n < Math.min(s, 60); n++) { vel[i] += ((g - open[i]) * 90 - vel[i] * 15) * .008; open[i] += vel[i] * .008; }
      if (open[i] < 0) { open[i] = 0; vel[i] *= -.25; } if (open[i] > 1) { open[i] = 1; vel[i] *= -.25; }
    }
    look[0] += (mouse[0] - look[0]) * dt * 4; look[1] += (mouse[1] - look[1]) * dt * 4;
    const s = skyAt(time);
    // one raised shade is enough to light the cabin once the sun is up
    const up = Math.min(1, Math.max(...open) * 1.25), sun = s.m[2] * up, x = Math.min(1, Math.max(0, (sun - .35) / .4)), amb = x * x * (3 - 2 * x);
    cabin.classList.toggle('day', amb > .5);
    if (U && box) {
      gl.uniform2f(U.R, box.w, box.h); gl.uniform1f(U.D, D); gl.uniform1f(U.T, still ? 20 : 20 + (now - start) / 1000);
      gl.uniform1f(U.H, box.H); gl.uniform1f(U.W, box.W); gl.uniform1f(U.amb, amb);
      gl.uniform2f(U.par, look[0], look[1]); gl.uniform4fv(U.quote, box.q);
      gl.uniform3fv(U['win[0]'], box.win); gl.uniform1fv(U['op[0]'], open);
      for (const k of ['zen', 'mid', 'hor', 'gnd', 'lit', 'dim', 'lamp']) gl.uniform3fv(U[k], s[k]);
      gl.uniform4fv(U.k, s.k); gl.uniform4fv(U.m, s.m);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // weaker GPUs drop to a coarser canvas, never below one pixel per CSS pixel
      slow = slow * .95 + gap * .05;
      if (slow > 26 && D > 1.05) { scale = Math.max(.5, scale * .75); slow = 0; if (devicePixelRatio * scale < 1) scale = 1 / devicePixelRatio; measure(); }
    }
    if (!still && seen) raf = requestAnimationFrame(frame);
  }
  new ResizeObserver(measure).observe(cabin);
  if (document.fonts) document.fonts.ready.then(measure);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; wake(); }).observe(cabin);
  measure();
})();
