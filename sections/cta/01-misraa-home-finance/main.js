(() => {
  const $ = id => document.getElementById(id);
  const scene = $('scene'), gate = $('gate'), down = $('down'), price = $('price');
  let canvas = $('gl');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nf = new Intl.NumberFormat('ar-SA-u-nu-arab', { maximumFractionDigits: 0 }), ar = n => nf.format(Math.round(n));
  const RAD = Math.PI / 180, RATE = .049;

  /* ---------- numbers ---------- */
  // 10% leaves the gate ajar, 60% pushes it almost flat against the wall
  const angleOf = d => Math.acos(1 - gapOf(d)), gapOf = d => .07 + .83 * (d - 10) / 50, downOf = g => 10 + 50 * (g - .07) / .83;
  let figure = '';
  function calc() {
    const p = +price.value, d = +down.value, n = 12 * +document.querySelector('[name=term]:checked').value, r = RATE / 12;
    const loan = p * (1 - d / 100), pay = loan * r / (1 - (1 + r) ** -n);
    figure = ar(pay);
    $('o-down').textContent = ar(d) + '٪'; $('o-price').textContent = ar(p) + ' ريال'; $('o-pay').textContent = figure;
    $('o-more').textContent = `تدفع الآن ${ar(p * d / 100)} ريال، ونموّل ${ar(loan)} ريال.`;
    down.setAttribute('aria-valuetext', `${ar(d)} بالمئة، القسط ${figure} ريال في الشهر`); price.setAttribute('aria-valuetext', ar(p) + ' ريال');
    $('recap').innerHTML = `بيت بقيمة <b>${ar(p)}</b> ريال، دفعته الأولى <b>${ar(d)}٪</b>، وقسطه نحو <b>${figure}</b> ريال في الشهر لمدة <b>${ar(n / 12)}</b> سنة.`;
    if (!scene.classList.contains('open')) target = angleOf(d);
    inlay(); wake();
  }

  /* ---------- state ---------- */
  let target = 0, ang = 0, vel = 0, flood = 0, floodTo = 0, dirty = true, slow = false, running = false;
  const floorTxt = document.createElement('canvas'); floorTxt.width = 1024; floorTxt.height = 560;
  let floorDirty = true;
  function inlay() { // the instalment, set into the paving in front of the gate
    const c = floorTxt.getContext('2d'); c.clearRect(0, 0, 1024, 560); c.fillStyle = '#fff'; c.textAlign = 'center'; c.direction = 'rtl';
    c.font = '400 330px Rakkas, serif'; const w = c.measureText(figure).width, k = Math.min(1.35, 960 / w);
    c.save(); c.translate(512, 318); c.scale(k, 1.12); c.fillText(figure, 0, 0); c.restore();
    c.font = '400 120px Rakkas, serif'; c.fillText('ريال في الشهر', 512, 500); floorDirty = true;
  }

  /* ---------- WebGL ---------- */
  const art = MisraaArt.gate(), yard = MisraaArt.yard();
  const gl = /nogl/.test(location.search) ? null : canvas.getContext('webgl2', { antialias: false, alpha: true, preserveDrawingBuffer: false });
  const FS = `#version 300 es
  precision highp float; out vec4 o;
  uniform vec2 R, C; uniform float S, A, T0, F, Z, K; uniform sampler2D tCol, tHgt, tYard, tTxt;
  const float W=1.4, H=3.1, T=.38, CY=2.3; const vec3 L=vec3(.11,1.35,-1.);
  const vec3 SUN=vec3(2.5,1.75,.78);
  vec3 lin(vec3 c){return pow(c,vec3(2.2));}
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
  float tri(vec2 p,float w,float h){ // >0 inside, apex up, base on y=0
    return min(p.y,(w*(1.-p.y/h)-abs(p.x))*.9);}
  // stepped group of wedge vents above the lintel
  float vents(vec2 p){p.y-=H+.42;float d=-1.;
    for(int r=0;r<2;r++){float n=r==0?4.:3.,y=p.y-float(r)*.2,x=p.x/.24+n*.5;float i=clamp(floor(x),0.,n-1.);d=max(d,tri(vec2((x-i-.5)*.24,y),.085,.145));}
    return d;}
  float leaf(float u,float sgn,vec3 p,float s){
    float c=cos(A),sn=sin(A),uh=sgn*W-L.x*T,ut=sgn*(W-W*c)-L.x*(T+W*sn);
    float k=clamp((u-uh)/(ut-uh+1e-4*-sgn),0.,1.),z=-T-W*sn*k;
    float hi=p.y+L.y*(p.z-z);
    uh+=sgn*.12;float a=min(uh,ut),b=max(uh,ut);
    return smoothstep(a-s-.02,a+s-.02,u)*(1.-smoothstep(b-s,b+s,u))*(1.-smoothstep(H-s,H+s,hi))*step(z,p.z-.02);}
  float lit(vec3 p){
    float u=p.x+L.x*p.z,s=.012+.016*max(p.z,0.);float l=1.;
    if(p.z>-T){float x1=u+L.x*T,y1=p.y+L.y*(p.z+T);
      l=smoothstep(W+s,W-s,abs(x1))*smoothstep(H+s,H-s,y1);
      if(p.z>0.)l*=smoothstep(W+s,W-s,abs(u));}
    l*=(1.-leaf(u,-1.,p,s))*(1.-leaf(u,1.,p,s));
    if(p.z>0.){vec2 v=vec2(u,p.y+L.y*p.z);l=max(l,.85*smoothstep(-.012,.03,vents(v)));}
    return l;}
  // carved gypsum: height of the band that frames the gate
  float band(vec2 p,out float d,out float al){
    vec2 q=vec2(abs(p.x)-W,p.y-H);d=max(q.x,q.y);al=q.y>q.x?p.x:p.y;float h=0.;
    if(d>0.&&d<.3){h=1.;
      if(q.x>0.&&q.y>0.){vec2 m=abs(q-.15);float r=m.x+m.y;h=r<.13&&r>.055?0.:1.;if(max(m.x,m.y)>.135)h=.6;}
      else{float a=(fract(al/.2)-.5)*.2;
        if(d>.05&&d<.25){float t=tri(vec2(a,d-.06),.085,.145);float a2=(fract(al/.2+.5)-.5)*.2;float t2=tri(vec2(a2,.24-d),.05,.085);h=max(t,t2)>0.?0.:1.;}
        if(d<.022||d>.278)h=.6;}}
    return h;}
  float bounce(vec3 p){float g=1.-cos(A);vec3 d=p-vec3(0,.1,.9);return (.05+g)*(1.+.9*F)/(1.+.75*dot(d,d));}

  vec3 wall(vec3 p){
    vec2 q=p.xy;float n=fbm(q*2.3),m=fbm(q*9.+3.),d,al,d2,a2;
    vec3 c=lin(vec3(.498,.627,.918))*(.80+.30*n+.14*m);
    float e=.008,hb=band(q,d,al),hs=band(q+vec2(-e,e)*1.3,d2,a2);
    float tr=fbm(q*3.+.02)-fbm(q*3.+vec2(-.03,.05)+.02);c*=1.+tr*1.5;
    float base=.34;
    float dt=tri(vec2((fract(q.x/.2)-.5)*.2,q.y-base),.085,.13);
    if(d>.3){ c=mix(c,lin(vec3(.94,.95,1.)),smoothstep(-.004,.004,dt));
      if(q.y<base)c=lin(vec3(.18,.24,.62))*(.8+.35*n+.2*m);
      if(abs(q.y-base)<.018)c=lin(vec3(.94,.95,1.)); }
    c*=1.-.42*exp(-max(d-.3,0.)*16.)*step(.3,d);
    if(d>0.&&d<.3){vec3 w=lin(vec3(.95,.955,1.))*(.9+.16*n);c=mix(lin(vec3(.30,.40,.78)),w,smoothstep(.1,.5,hb));c*=1.+.38*(hb-hs);}
    float v=vents(q),vs=vents(q+vec2(.012,-.016));
    if(v>-.03&&v<0.)c=lin(vec3(.95,.955,1.))*(.9+.2*(v-vs)*30.);
    if(v>0.)return mix(lin(vec3(.85,.55,.2)),vec3(1.5,1.28,.72),smoothstep(0.,.03,v+.012*step(vs,v)));
    float b=bounce(p);
    c*=vec3(.94,.96,1.)*mix(.72,1.04,smoothstep(0.,2.6,q.y))+vec3(1.25,.82,.34)*b*.75;
    c*=mix(.55,1.,smoothstep(0.,.22,q.y));
    return c;}

  vec3 paving(vec3 p){
    vec2 q=p.xz;float row=floor(q.y/.62);vec2 g=vec2(q.x/.93+.5*mod(row,2.)+.1*h21(vec2(row,3.)),q.y/.62);vec2 id=floor(g),f=fract(g);
    vec2 ed=min(f,1.-f)*vec2(.93,.62);float j=smoothstep(.004,.016,min(ed.x,ed.y));
    float r=h21(id+11.),n=fbm(q*5.+r*20.),m=fbm(q*24.);
    vec3 a=mix(vec3(.60,.52,.46),vec3(.76,.69,.60),r)*(.72+.35*n+.28*m);a*=mix(.35,1.,j);if(p.z<0.)a=vec3(.86,.83,.80)*(.84+.2*n)*mix(.5,1.,smoothstep(0.,.02,min(-p.z,p.z+T)));
    float s=lit(p);vec2 tq=vec2(q.x/2.5+.5,(q.y-.2)/1.42);float tx=0.;
    if(tq.x>0.&&tq.x<1.&&tq.y>0.&&tq.y<1.)tx=texture(tTxt,tq).a;
    vec3 amb=vec3(.060,.066,.20)*mix(.55,1.,smoothstep(0.,.9,p.z));
    vec3 c=a*(amb*1.35+vec3(.30,.17,.07)*bounce(p)*.55);
    c+=a*SUN*s*(.55+.16*F);
    vec3 ink=mix(vec3(.40,.43,.80)*.62,lin(vec3(.09,.06,.33)),smoothstep(.1,.6,s));
    return mix(c,ink*(.85+.3*m),tx*.96);}

  vec3 yardFloor(vec3 p){
    vec2 q=p.xz;vec2 g=q/.55;vec2 f=fract(g);float chk=step(f.x+f.y,1.);vec3 a=mix(vec3(.93,.72,.50),vec3(.98,.86,.66),chk)*(.9+.2*fbm(q*4.));
    a*=.75+.25*smoothstep(.0,.03,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));
    float ax=abs(q.x-.2);if(ax<.34&&p.z<-2.){a=vec3(.97,.95,.86);if(ax<.26)a=mix(vec3(.05,.50,.58),vec3(.55,.92,.90),.35+.65*ns(vec2(q.x*6.,q.y*5.+T0*.7)));}
    return a*mix(mix(vec3(.085,.08,.17),vec3(.34,.33,.42),smoothstep(-T,-2.6,p.z)),vec3(1.25,1.1,.82),lit(p));}

  bool box(vec3 ro,vec3 rd,float sg,inout float t,out vec2 uv,out int face){
    float c=cos(A),s=sin(A);vec2 h=vec2(sg*W,-T),e=vec2(-sg*c,-s),n=vec2(-sg*s,c);
    vec3 o=vec3(dot(ro.xz-h,e),ro.y,dot(ro.xz-h,n)),d=vec3(dot(rd.xz,e),rd.y,dot(rd.xz,n));
    vec3 lo=vec3(0.,.015,-.075),hi=vec3(W-.006,H-.01,0.);vec3 a=(lo-o)/d,b=(hi-o)/d,mn=min(a,b),mx=max(a,b);
    float t0=max(mn.x,max(mn.y,mn.z)),t1=min(mx.x,min(mx.y,mx.z));if(t0>t1||t0<0.||t0>t)return false;
    t=t0;vec3 q=o+d*t0;face=t0==mn.z?(d.z<0.?0:1):t0==mn.x?2:3;uv=vec2(sg<0.?q.x/(2.*W):1.-q.x/(2.*W),1.-q.y/H);return true;}

  vec3 shade(vec2 fc){
    vec3 ro=vec3(0.,CY,Z),rd=vec3((fc.x-C.x)/S,(fc.y-C.y)/S,-1.);vec3 col;
    float t0=ro.z;vec3 p=ro+rd*t0;float end;
    if(p.y<0.){end=-ro.y/rd.y;p=ro+rd*end;col=paving(p);}
    else if(abs(p.x)>W||p.y>H){end=t0;col=wall(p);}
    else{
      float t=1e3;int f=0,g;vec2 uv,u2;bool hit=box(ro,rd,-1.,t,uv,f);if(box(ro,rd,1.,t,u2,g)){hit=true;uv=u2;f=g;}
      float sd=(sign(rd.x)*W-ro.x)/rd.x,tp=(H-ro.y)/rd.y,fl=-ro.y/rd.y;int k=0;
      if(!hit||t>1e2){t=(ro.z+9.)/1.;k=4;}else k=5;
      if(sd>t0&&ro.z-sd>-T&&sd<t){t=sd;k=1;} if(tp>t0&&ro.z-tp>-T&&tp<t){t=tp;k=2;} if(fl>0.&&fl<t){t=fl;k=3;}
      p=ro+rd*t;end=t;float b=bounce(p);
      if(k==4){vec2 q=vec2(p.x/16.+.5,1.-p.y/8.);col=lin(texture(tYard,q).rgb)*1.12+vec3(.10,.07,.02);}
      else if(k==3){col=p.z>-T?paving(p):yardFloor(p);}
      else if(k==1||k==2){col=lin(vec3(.93,.94,1.))*(.9+.2*fbm(p.zy*6.))*(mix(vec3(.50,.53,.66),vec3(.9,.92,1.),smoothstep(-T,0.,p.z))+vec3(1.6,1.1,.5)*b*1.1);}
      else if(f==0){
        vec3 a=lin(texture(tCol,uv).rgb);vec2 e=vec2(.0016,-.0016);
        float h0=texture(tHgt,uv).r,em=h0-texture(tHgt,uv+e).r,lo=textureLod(tHgt,uv+vec2(0.,-.008),3.).r-h0;
        float open=1.-cos(A);
        vec3 li=vec3(.86,.88,1.)*mix(.62,1.,smoothstep(0.,1.8,p.y))*(1.-.35*open)+vec3(1.9,1.15,.42)*b*1.15;
        col=a*li*(1.+em*1.7)*(1.-clamp(lo,0.,.5)*.9);
        col+=vec3(.5,.55,.8)*pow(max(h0-.8,0.)*5.,2.)*.05;
        col*=mix(.45,1.,smoothstep(0.,.16,(H-p.y)))*mix(.5,1.,smoothstep(0.,.05,min(uv.x,1.-uv.x)*2.*W));
      }
      else if(f==2)col=lin(vec3(.72,.42,.22))*vec3(2.6,1.9,1.)*(.7+.5*ns(vec2(p.y*3.,p.y*40.)));
      else col=lin(vec3(.45,.24,.13))*1.4;
    }
    // sunlit dust
    float n0=fract(52.9829189*fract(dot(fc,vec2(.06711056,.00583715)))),acc=0.;
    float a0=max(0.,ro.z-3.1),a1=min(end,ro.z+T);
    if(a1>a0){for(int i=0;i<14;i++){float t=mix(a0,a1,(float(i)+n0)/14.);vec3 q=ro+rd*t;if(q.y>0.)acc+=lit(q)*(.55+.9*ns(q.xy*3.+vec2(T0*.11,q.z*2.-T0*.07)));}
      acc*=(a1-a0)/14.;}
    col+=vec3(1.,.74,.34)*acc*(.055+.05*F);
    return col;}
  void main(){
    vec2 fc=vec2(gl_FragCoord.x,gl_FragCoord.y);
    vec3 c=shade(fc+vec2(-.25,.13)); if(K>.5)c=.5*(c+shade(fc+vec2(.25,-.13)));
    c=mix(c,1.-.32*exp(-(c-.68)*3.1),step(.68,c));
    c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(h21(fc*.37)-.5)/170.;
    o=vec4(c,1.);}`;
  let U = null, prog;
  if (gl) init();
  if (gl && !U) { const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; } // a canvas keeps its first context, so the flat drawing needs a new one
  function init() {
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
    try {
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}')); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    } catch (e) { console.warn('Gate scene unavailable, using the flat drawing.', e.message); return; }
    gl.useProgram(prog); U = {}; for (const n of ['R', 'C', 'S', 'A', 'T0', 'F', 'Z', 'K', 'tCol', 'tHgt', 'tYard', 'tTxt']) U[n] = gl.getUniformLocation(prog, n);
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    [['tCol', art.col], ['tHgt', art.hgt], ['tYard', yard], ['tTxt', floorTxt]].forEach(([n, src], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); gl.uniform1i(U[n], i);
    });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); U = null; running = false; });
    canvas.addEventListener('webglcontextrestored', () => { init(); dirty = true; wake(); });
  }

  let box;
  const measure = () => { const g = gate.getBoundingClientRect(), c = canvas.getBoundingClientRect(); box = { x: g.left - c.left, y: g.top - c.top, w: g.width, h: g.height, W: c.width, H: c.height }; dirty = true; wake(); };
  function draw(time, moving) {
    const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (box.W * box.H))) * (slow && moving ? .5 : 1), w = Math.round(box.W * k), h = Math.round(box.H * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (!U && gl && gl.isContextLost()) return;
    if (!U) return flat(canvas.getContext('2d'), k);
    gl.viewport(0, 0, w, h);
    if (floorDirty) { gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, floorTxt); gl.generateMipmap(gl.TEXTURE_2D); floorDirty = false; }
    gl.uniform2f(U.R, w, h); gl.uniform2f(U.C, (box.x + box.w / 2) * k, h - (box.y + box.h * .8 / 3.1) * k);
    gl.uniform1f(U.S, box.h * k * 7.5 / 3.1); gl.uniform1f(U.A, Math.max(.001, ang)); gl.uniform1f(U.T0, time / 1000 % 1000); gl.uniform1f(U.F, flood); gl.uniform1f(U.Z, 7.5 - .45 * flood); gl.uniform1f(U.K, slow && moving ? 0 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function flat(c, k) { // no WebGL: the same paintings, folded flat
    if (!c) return; const { x, y, w, h } = box, half = w / 2 * Math.cos(ang);
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, box.W, box.H); c.fillStyle = '#F2F3FF'; c.fillRect(x - w * .07, y - w * .07, w * 1.14, h + w * .07);
    c.drawImage(yard, 624, 384, 800, 640, x, y, w, h); c.drawImage(art.col, 0, 0, 700, 1550, x, y, half, h); c.drawImage(art.col, 700, 0, 700, 1550, x + w - half, y, half, h);
    c.fillStyle = '#FFE08A'; c.beginPath(); c.moveTo(x + half, y + h); c.lineTo(x + w - half, y + h); c.lineTo(x + w - half + 20, box.H); c.lineTo(x + half - 20, box.H); c.fill();
  }

  /* ---------- loop: runs while something moves, then drifts the dust gently ---------- */
  let last = 0, visible = true, cost = 0, frames = 0, shown = 0;
  function wake() { if (!running && visible && box) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (calm) { ang = target; vel = 0; flood = floodTo; }
    else for (let i = 0; i < 4; i++) { vel += ((target - ang) * 62 - vel * 11.5) * dt / 4; ang += vel * dt / 4; }
    if (ang < 0) { ang = 0; vel *= -.3; }
    flood += (floodTo - flood) * (calm ? 1 : 1 - Math.exp(-dt * 2.4));
    const moving = Math.abs(target - ang) > .0006 || Math.abs(vel) > .002 || Math.abs(floodTo - flood) > .004;
    if (moving || dirty || floorDirty || (U && now - shown > 32)) {
      const a = performance.now(); draw(calm ? 0 : now, moving); shown = now; dirty = false;
      if (U && frames < 12) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); cost += performance.now() - a; if (++frames === 12) slow = cost / 12 > 30; else if (frames === 3 && cost > 300) slow = true; }
    }
    if (visible && (moving || (!calm && U && !slow))) requestAnimationFrame(tick);
    else { running = false; if (slow && U) draw(now, false); }
  }
  new IntersectionObserver(e => { visible = e[0].isIntersecting; wake(); }).observe(canvas);
  new ResizeObserver(measure).observe(scene); addEventListener('resize', measure);

  /* ---------- pushing the gate ---------- */
  let drag = null;
  const used = () => scene.classList.add('used');
  const setDown = d => { down.value = Math.round(Math.max(10, Math.min(60, d))); calc(); };
  gate.addEventListener('pointerdown', e => { if (scene.classList.contains('open') || e.button) return; const g = gate.getBoundingClientRect(), x = e.clientX - g.left - g.width / 2; drag = { s: x < 0 ? -1 : 1, x: e.clientX, g: gapOf(+down.value), w: g.width / 2, moved: false }; gate.setPointerCapture(e.pointerId); gate.classList.add('held'); });
  gate.addEventListener('pointermove', e => { if (!drag) return; const dx = (e.clientX - drag.x) * drag.s; if (Math.abs(dx) > 4) drag.moved = true; if (drag.moved) { used(); setDown(downOf(drag.g + dx / drag.w)); } });
  gate.addEventListener('pointerup', () => { if (!drag) return; if (!drag.moved) { used(); setDown(+down.value >= 60 ? 10 : +down.value + 10); } drag = null; gate.classList.remove('held'); });
  gate.addEventListener('pointercancel', () => { drag = null; gate.classList.remove('held'); });
  down.addEventListener('input', () => { used(); calc(); }); price.addEventListener('input', calc); $('set').addEventListener('change', calc); $('set').addEventListener('submit', e => e.preventDefault());

  /* ---------- knocking ---------- */
  const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
  let busy = false;
  $('knock').addEventListener('click', async () => {
    if (busy) return; busy = true; used(); scene.classList.add('open');
    target = 0; wake(); await wait(620);
    for (const n of [0, 1, 2]) { vel += .62; wake(); await wait(n === 1 ? 330 : 240); }
    await wait(260); target = 88 * RAD; floodTo = 1; wake(); await wait(520);
    scene.classList.add('wide'); $('welcome').focus({ preventScroll: true }); $('live').textContent = 'الباب مفتوح، حيّاك. اكتب رقم جوالك.'; busy = false;
    if (matchMedia('(max-width: 900px)').matches) scene.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  });
  $('back').addEventListener('click', () => { if (busy) return; scene.classList.remove('open', 'wide'); floodTo = 0; $('err').textContent = ''; $('err').className = 'err'; calc(); $('knock').focus({ preventScroll: true }); });
  $('ask').addEventListener('submit', e => {
    e.preventDefault(); const v = $('tel').value.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[\s()+-]/g, '').replace(/^(00)?966/, '0').replace(/^00/, '0');
    const ok = /^05\d{8}$/.test(v), m = $('err'); m.className = 'err' + (ok ? ' ok' : ''); $('tel').setAttribute('aria-invalid', !ok);
    m.textContent = ok ? 'وصلنا رقمك. في النسخة الحقيقية يتصل بك المستشار اليوم.' : 'اكتب رقم جوال سعودي من عشرة أرقام يبدأ بـ ٠٥.'; if (!ok) $('tel').focus();
  });

  calc(); ang = calm ? target : 0; measure();
  if (document.fonts) document.fonts.load('400 100px Rakkas', '٠١٢ريال').then(() => { inlay(); measure(); });
})();
