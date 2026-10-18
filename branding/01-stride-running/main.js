/* Stride brand kit — live controls + export. No dependencies. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const app = $('#app');
  const board = $('#board');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const embedded = window.self !== window.top;

  const DEFAULTS = {
    colors: { bg: '#0E120A', ink: '#233809', volt: '#D3FF00', sky: '#7FE3FF', paper: '#FFFFFF' },
    type: { display: 'Inter Tight', body: 'Plus Jakarta Sans', weight: 900, tracking: -0.04 },
    shape: { radius: 24, gap: 12, route: true },
    logo: { text: 'stride', img: null, scale: 1, bg: 'paper' },
    copy: {
      headline: 'RUN WITH PURPOSE',
      sub: 'Track your runs, elevation gain, and progress so every workout moves you forward.',
      tag1: 'Daily runs', tag2: 'Uphill stats', tag3: 'Weekly progress',
      paceTop: 'PACE', paceLine: 'don’t feel it, until it drops', paceBottom: 'IN THE RUN',
      time: '01:42:20', pace: '3:20', dist: '18',
      cDist: '11.43', cTime: '54:42', cKcal: '180',
      actTitle: 'ACTIVITY OVERVIEW', date: 'Today, March 18', steps: 2628, goal: 10000, badge: '48%'
    },
    images: { shoe: null, portrait: null, runner: null, mountain: null }
  };

  const COLOR_META = {
    bg: ['Backdrop', 'Outer canvas'],
    ink: ['Athletic Olive', 'Logo, display, buttons'],
    volt: ['Volt Lime', 'Campaign, meters'],
    sky: ['Ice Sky Cyan', 'Gradients, arcs'],
    paper: ['Ice White', 'Cards, pills']
  };

  const PRESETS = [
    { name: 'Stride Volt', colors: DEFAULTS.colors },
    { name: 'Ember Track', colors: { bg: '#140B07', ink: '#3A1406', volt: '#FF6A2B', sky: '#FFC9A3', paper: '#FFF8F2' } },
    { name: 'Glacier', colors: { bg: '#071019', ink: '#0B2A4A', volt: '#8DFFC9', sky: '#8DB6FF', paper: '#FFFFFF' } },
    { name: 'Berry Sprint', colors: { bg: '#120913', ink: '#3B0C40', volt: '#FF5AA8', sky: '#B9A6FF', paper: '#FFFFFF' } },
    { name: 'Sand Dune', colors: { bg: '#15120B', ink: '#2E2413', volt: '#F4C24A', sky: '#9ED9C4', paper: '#FFFDF6' } },
    { name: 'Night Lap', colors: { bg: '#05060A', ink: '#101426', volt: '#C6FF3D', sky: '#5CC8FF', paper: '#F3F5FA' } }
  ];

  // family → available weights on Google Fonts
  const FONTS = {
    'Inter Tight': [500, 600, 700, 800, 900],
    'Plus Jakarta Sans': [500, 600, 700, 800],
    'Archivo': [500, 600, 700, 800, 900],
    'Outfit': [500, 600, 700, 800, 900],
    'Unbounded': [500, 600, 700, 800, 900],
    'Bricolage Grotesque': [500, 600, 700, 800],
    'Space Grotesk': [500, 600, 700],
    'Manrope': [500, 600, 700, 800]
  };
  const fontURL = f => `https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}:wght@${FONTS[f].join(';')}&display=swap`;

  const IMG_SLOTS = { shoe: 'Shoe / route', portrait: 'Runner portrait', runner: 'Runner card', mountain: 'Mountain backdrop' };

  /* ---------- state ---------- */
  const LS_KEY = 'ems-stride-brandkit-v1';
  const clone = o => JSON.parse(JSON.stringify(o));
  const merge = (base, over) => {
    const out = clone(base);
    for (const k in over || {}) {
      if (!(k in out)) continue;
      out[k] = out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]) ? merge(out[k], over[k]) : over[k];
    }
    return out;
  };
  let state = clone(DEFAULTS);
  try { const saved = localStorage.getItem(LS_KEY); if (saved) state = merge(DEFAULTS, JSON.parse(saved)); } catch (e) {}

  const get = (path, o = state) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const set = (path, v) => { const ks = path.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], state)[last] = v; };

  let saveTimer;
  const save = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(LS_KEY, JSON.stringify(state)); }
      catch (e) {
        // images can exceed quota — keep everything else
        try { localStorage.setItem(LS_KEY, JSON.stringify({ ...state, images: {}, logo: { ...state.logo, img: null } })); } catch (e2) {}
      }
    }, 250);
  };

  /* ---------- colour helpers ---------- */
  const hexOk = h => /^#([0-9a-f]{6})$/i.test(h);
  const normHex = h => { h = String(h).trim(); if (!h.startsWith('#')) h = '#' + h; if (/^#[0-9a-f]{3}$/i.test(h)) h = '#' + [...h.slice(1)].map(c => c + c).join(''); return h.toUpperCase(); };
  const lum = hex => {
    const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4));
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };

  /* ---------- fonts ---------- */
  const ensureFont = (linkId, family) => {
    const link = $('#' + linkId);
    const href = fontURL(family);
    if (link.href !== href) link.href = href;
  };

  /* ---------- render ---------- */
  function apply() {
    const c = state.colors;
    for (const k in c) root.style.setProperty('--' + k, c[k]);
    root.style.setProperty('--f-display', `"${state.type.display}", "Inter Tight", system-ui, sans-serif`);
    root.style.setProperty('--f-body', `"${state.type.body}", "Plus Jakarta Sans", system-ui, sans-serif`);
    const weights = FONTS[state.type.display];
    const w = weights.reduce((best, x) => (Math.abs(x - state.type.weight) < Math.abs(best - state.type.weight) ? x : best), weights[0]);
    root.style.setProperty('--w-display', w);
    root.style.setProperty('--tracking', state.type.tracking + 'em');
    root.style.setProperty('--radius', state.shape.radius + 'px');
    root.style.setProperty('--gap', state.shape.gap + 'px');
    root.style.setProperty('--logo-scale', state.logo.scale);
    const bgKey = state.logo.bg;
    root.style.setProperty('--brand-bg', `var(--${bgKey})`);
    // logo colour: olive on light grounds, white/volt on dark ones
    const ground = c[bgKey];
    const fg = ratio(c.ink, ground) >= 3 ? 'ink' : ratio(c.paper, ground) >= ratio(c.volt, ground) ? 'paper' : 'volt';
    root.style.setProperty('--brand-fg', `var(--${fg})`);
    ensureFont('font-display', state.type.display);
    ensureFont('font-body', state.type.body);

    board.classList.toggle('no-route', !state.shape.route);

    // text bindings (skip the element being edited inline)
    $$('[data-text]').forEach(el => {
      if (el === document.activeElement) return;
      const v = get(el.dataset.text);
      if (v != null && el.textContent !== String(v)) el.textContent = v;
    });
    $$('[data-bind-hex]').forEach(el => { el.textContent = c[el.dataset.bindHex]; });

    // logo
    $$('[data-logo]').forEach(slot => {
      const img = $('.logo-img', slot);
      slot.classList.toggle('has-logo', !!state.logo.img);
      if (state.logo.img) { if (img.src !== state.logo.img) img.src = state.logo.img; img.hidden = false; }
      else { img.removeAttribute('src'); img.hidden = true; }
    });

    // imagery
    $$('[data-img]').forEach(el => {
      const src = state.images[el.dataset.img];
      const img = $('.art-photo', el);
      el.classList.toggle('has-photo', !!src);
      if (src) { if (img.src !== src) img.src = src; img.hidden = false; }
      else { img.removeAttribute('src'); img.hidden = true; }
    });

    // gauge
    const steps = Math.max(0, +state.copy.steps || 0);
    const goal = Math.max(1, +state.copy.goal || 1);
    const pct = Math.min(100, (steps / goal) * 100);
    $('#gaugeFill').style.strokeDasharray = `${pct.toFixed(2)} 100`;
    $('#stepsVal').textContent = steps.toLocaleString('en-US').replace(/,/g, '');
    $('#goalVal').textContent = goal >= 1000 ? +(goal / 1000).toFixed(1) + 'k' : goal;

    syncControls();
    renderContrast();
    save();
  }

  /* ---------- panel: build ---------- */
  function buildPanel() {
    // presets
    $('#presets').innerHTML = PRESETS.map((p, i) => `
      <button type="button" class="preset" data-preset="${i}">
        <span class="sw">${['bg', 'ink', 'volt', 'sky', 'paper'].map(k => `<i style="background:${p.colors[k]}"></i>`).join('')}</span>${p.name}
      </button>`).join('');
    $('#presets').addEventListener('click', e => {
      const b = e.target.closest('[data-preset]'); if (!b) return;
      state.colors = clone(PRESETS[b.dataset.preset].colors); apply();
    });

    // colour rows
    $('#colors').innerHTML = Object.keys(COLOR_META).map(k => `
      <div class="color-row">
        <input type="color" id="c-${k}" data-color="${k}" aria-label="${COLOR_META[k][0]} colour">
        <span>${COLOR_META[k][0]}<small>${COLOR_META[k][1]}</small></span>
        <input type="text" data-color-hex="${k}" maxlength="7" spellcheck="false" aria-label="${COLOR_META[k][0]} hex">
      </div>`).join('');
    $$('[data-color]').forEach(inp => inp.addEventListener('input', () => { state.colors[inp.dataset.color] = inp.value.toUpperCase(); apply(); }));
    $$('[data-color-hex]').forEach(inp => inp.addEventListener('change', () => {
      const v = normHex(inp.value);
      if (hexOk(v)) { state.colors[inp.dataset.colorHex] = v; apply(); } else { inp.value = state.colors[inp.dataset.colorHex]; toast('Use a 6-digit hex, e.g. #D3FF00'); }
    }));

    // fonts
    const opts = Object.keys(FONTS).map(f => `<option>${f}</option>`).join('');
    $('#selDisplay').innerHTML = opts; $('#selBody').innerHTML = opts;

    // generic models
    $$('[data-model]').forEach(inp => {
      const evt = inp.type === 'checkbox' || inp.tagName === 'SELECT' ? 'change' : 'input';
      inp.addEventListener(evt, () => {
        let v = inp.type === 'checkbox' ? inp.checked : inp.value;
        if ('num' in inp.dataset) v = +v;
        set(inp.dataset.model, v); apply();
      });
    });

    // image slots
    $('#imgSlots').innerHTML = Object.entries(IMG_SLOTS).map(([k, label]) => `
      <div class="slot" data-slot="${k}">
        <span>${label}</span>
        <div class="thumb">Code art</div>
        <div class="acts">
          <label class="btn file"><input type="file" accept="image/*" data-img-file="${k}" aria-label="Upload ${label}">Upload</label>
          <button class="btn ghost" type="button" data-img-clear="${k}" aria-label="Reset ${label}">Reset</button>
        </div>
      </div>`).join('');
    $$('[data-img-file]').forEach(inp => inp.addEventListener('change', async () => {
      const f = inp.files[0]; if (!f) return;
      state.images[inp.dataset.imgFile] = await readImage(f, 1800, 'image/jpeg'); inp.value = ''; apply();
    }));
    $$('[data-img-clear]').forEach(b => b.addEventListener('click', () => { state.images[b.dataset.imgClear] = null; apply(); }));
    $$('.slot').forEach(slot => {
      slot.addEventListener('dragover', e => { e.preventDefault(); slot.classList.add('drag'); });
      slot.addEventListener('dragleave', () => slot.classList.remove('drag'));
      slot.addEventListener('drop', async e => {
        e.preventDefault(); slot.classList.remove('drag');
        const f = e.dataTransfer.files[0]; if (!f || !f.type.startsWith('image/')) return;
        state.images[slot.dataset.slot] = await readImage(f, 1800, 'image/jpeg'); apply();
      });
    });

    // logo upload
    $('#logoFile').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      state.logo.img = f.type === 'image/svg+xml' ? await readAsDataURL(f) : await readImage(f, 1000, 'image/png');
      e.target.value = ''; apply(); toast('Logo applied across the board');
    });
    $('#logoClear').addEventListener('click', () => { state.logo.img = null; apply(); });

    // inline editing
    $('#inlineEdit').addEventListener('change', e => {
      const on = e.target.checked;
      board.classList.toggle('editing', on);
      $$('[data-text]', board).forEach(el => { if (on) el.setAttribute('contenteditable', 'plaintext-only'); else el.removeAttribute('contenteditable'); });
    });
    board.addEventListener('input', e => {
      const el = e.target.closest('[data-text]'); if (!el) return;
      set(el.dataset.text, el.textContent);
      // mirror into other copies of the same field without touching the caret
      $$(`[data-text="${el.dataset.text}"]`).forEach(o => { if (o !== el) o.textContent = el.textContent; });
      syncControls(); save();
    });

    // exports
    $$('[data-export]').forEach(b => b.addEventListener('click', () => runExport(b.dataset.export, b)));
    $('#presetFile').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try { state = merge(DEFAULTS, JSON.parse(await f.text())); apply(); toast('Preset loaded'); }
      catch (err) { toast('That file is not a Stride preset'); }
      e.target.value = '';
    });
    $('#resetAll').addEventListener('click', () => { state = clone(DEFAULTS); apply(); toast('Back to Stride defaults'); });

    // open / close
    const setOpen = open => {
      app.classList.toggle('panel-open', open);
      $('#openPanel').setAttribute('aria-expanded', open);
      if (open && innerWidth < 1240) $('#closePanel').focus();
    };
    $('#openPanel').addEventListener('click', () => setOpen(true));
    $('#closePanel').addEventListener('click', () => { setOpen(false); $('#openPanel').focus(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && app.classList.contains('panel-open') && innerWidth < 1240) setOpen(false); });
    setOpen(!embedded && innerWidth >= 1240);
  }

  function syncControls() {
    $$('[data-model]').forEach(inp => {
      if (inp === document.activeElement && inp.type !== 'range') return;
      const v = get(inp.dataset.model);
      if (inp.type === 'checkbox') inp.checked = !!v; else if (String(inp.value) !== String(v)) inp.value = v;
    });
    $$('[data-out]').forEach(o => {
      const k = o.dataset.out, v = get(k);
      o.textContent = k === 'shape.radius' || k === 'shape.gap' ? v + 'px' : k === 'logo.scale' ? Math.round(v * 100) + '%' : k === 'type.tracking' ? (+v).toFixed(3) + 'em' : v;
    });
    for (const k in state.colors) {
      const pick = $(`[data-color="${k}"]`), hex = $(`[data-color-hex="${k}"]`);
      if (pick) pick.value = state.colors[k].toLowerCase();
      if (hex && hex !== document.activeElement) hex.value = state.colors[k];
    }
    $$('[data-preset]').forEach(b => {
      const p = PRESETS[b.dataset.preset].colors;
      b.setAttribute('aria-pressed', Object.keys(p).every(k => p[k].toUpperCase() === state.colors[k].toUpperCase()));
    });
    $$('.slot').forEach(slot => {
      const src = state.images[slot.dataset.slot], t = $('.thumb', slot);
      t.style.backgroundImage = src ? `url("${src}")` : ''; t.textContent = src ? '' : 'Code art';
    });
  }

  function renderContrast() {
    const c = state.colors;
    const pairs = [['Olive on Volt', c.ink, c.volt], ['Olive on White', c.ink, c.paper], ['Olive on Cyan', c.ink, c.sky], ['White on Olive', c.paper, c.ink]];
    $('#contrast').innerHTML = pairs.map(([n, a, b]) => {
      const r = ratio(a, b), cls = r >= 4.5 ? 'ok' : r >= 3 ? 'warn' : 'bad';
      return `<span class="${cls}" title="WCAG contrast ratio">${n} <b>${r.toFixed(1)}:1</b></span>`;
    }).join('');
  }

  /* ---------- swatch band: copy hex ---------- */
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    if (board.classList.contains('editing')) return;
    const hex = state.colors[b.dataset.copy];
    try { await navigator.clipboard.writeText(hex); toast(`${hex} copied`); } catch (e) { toast(hex); }
  }));

  /* ---------- pace toggle ---------- */
  $('#paceToggle').addEventListener('click', e => {
    const t = e.currentTarget, on = t.getAttribute('aria-checked') !== 'true';
    t.setAttribute('aria-checked', on);
  });

  /* ---------- files ---------- */
  const readAsDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  async function readImage(file, max, type) {
    const url = await readAsDataURL(file);
    const img = new Image(); img.src = url; await img.decode();
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * s); cv.height = Math.round(img.naturalHeight * s);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return cv.toDataURL(type, .88);
  }
  function download(name, data, mime) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const slug = () => (state.logo.text || 'brand').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'brand';

  /* ---------- exports ---------- */
  async function runExport(kind, btn) {
    const c = state.colors;
    if (kind === 'css') {
      const css = `/* ${state.logo.text} — brand tokens (EMS brand kit) */
:root {
  --${slug()}-backdrop: ${c.bg};
  --${slug()}-olive: ${c.ink};
  --${slug()}-volt: ${c.volt};
  --${slug()}-sky: ${c.sky};
  --${slug()}-white: ${c.paper};
  --${slug()}-gradient-pace: linear-gradient(180deg, ${c.sky}, ${c.volt});
  --${slug()}-font-display: "${state.type.display}", system-ui, sans-serif;
  --${slug()}-font-body: "${state.type.body}", system-ui, sans-serif;
  --${slug()}-weight-display: ${state.type.weight};
  --${slug()}-tracking-display: ${state.type.tracking}em;
  --${slug()}-radius: ${state.shape.radius}px;
  --${slug()}-gap: ${state.shape.gap}px;
}
`;
      download(`${slug()}-tokens.css`, css, 'text/css'); toast('tokens.css downloaded');
    } else if (kind === 'json') {
      const col = v => ({ $type: 'color', $value: v });
      const tokens = {
        color: { backdrop: col(c.bg), olive: col(c.ink), volt: col(c.volt), sky: col(c.sky), white: col(c.paper) },
        gradient: { pace: { $type: 'gradient', $value: [{ color: c.sky, position: 0 }, { color: c.volt, position: 1 }] } },
        font: {
          display: { $type: 'fontFamily', $value: state.type.display },
          body: { $type: 'fontFamily', $value: state.type.body },
          weightDisplay: { $type: 'fontWeight', $value: state.type.weight },
          trackingDisplay: { $type: 'dimension', $value: state.type.tracking + 'em' }
        },
        radius: { card: { $type: 'dimension', $value: state.shape.radius + 'px' } },
        spacing: { gap: { $type: 'dimension', $value: state.shape.gap + 'px' } }
      };
      download(`${slug()}-tokens.json`, JSON.stringify(tokens, null, 2), 'application/json'); toast('tokens.json downloaded');
    } else if (kind === 'preset') {
      download(`${slug()}-preset.json`, JSON.stringify(state, null, 2), 'application/json'); toast('Preset saved — includes your uploads');
    } else if (kind === 'png1' || kind === 'png2') {
      const label = btn.textContent; btn.disabled = true; btn.textContent = 'Rendering…';
      try {
        const blob = await renderPNG(board, kind === 'png2' ? 2 : 1);
        download(`${slug()}-brand-board.png`, blob); toast('Board exported as PNG');
      } catch (err) { console.error(err); toast('Export failed — try @1x'); }
      btn.disabled = false; btn.textContent = label;
    }
  }

  // Google Fonts → inline @font-face (latin subsets only) so the PNG keeps the brand type.
  async function embeddedFontCSS() {
    let out = '';
    for (const id of ['font-display', 'font-body']) {
      try {
        const css = await (await fetch($('#' + id).href)).text();
        const blocks = css.split(/(?=\/\*\s*[\w-]+\s*\*\/)/).filter(b => /\/\*\s*latin\s*\*\//.test(b));
        for (const b of blocks) {
          const m = b.match(/url\((https:[^)]+)\)/); if (!m) continue;
          const font = await (await fetch(m[1])).blob();
          out += b.replace(m[1], await readAsDataURL(font));
        }
      } catch (e) { /* offline: fall back to system fonts */ }
    }
    return out;
  }

  // DOM → SVG <foreignObject> → canvas. Computed styles are inlined so the snapshot is self-contained.
  function inlineClone(src) {
    if (src.nodeType === 3) return src.cloneNode();
    if (src.nodeType !== 1 || src.hasAttribute('data-no-export') || src.hidden) return null;
    const dst = src.cloneNode(false);
    const cs = getComputedStyle(src);
    if (cs.display === 'none') return null;
    let text = '';
    for (let i = 0; i < cs.length; i++) { const p = cs[i]; text += `${p}:${cs.getPropertyValue(p)};`; }
    dst.setAttribute('style', text + 'animation:none;transition:none;');
    dst.removeAttribute('contenteditable');
    if (src.tagName === 'IMG' && src.currentSrc) dst.setAttribute('src', src.currentSrc);
    for (const ch of src.childNodes) { const k = inlineClone(ch); if (k) dst.appendChild(k); }
    return dst;
  }
  async function renderPNG(node, scale) {
    const editing = board.classList.contains('editing');
    board.classList.remove('editing');
    const r = node.getBoundingClientRect();
    const w = Math.ceil(r.width), h = Math.ceil(r.height);
    const copy = inlineClone(node);
    if (editing) board.classList.add('editing');
    copy.style.margin = '0';
    const fonts = await embeddedFontCSS();
    const wrap = document.createElement('div');
    wrap.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
    const st = document.createElement('style'); st.textContent = fonts; wrap.appendChild(st);
    wrap.appendChild(copy);
    const xhtml = new XMLSerializer().serializeToString(wrap);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${xhtml}</foreignObject></svg>`;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = w * scale; cv.height = h * scale;
    const ctx = cv.getContext('2d');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, w, h);
    return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('toBlob failed'))), 'image/png'));
  }
  window.__strideRenderPNG = s => renderPNG(board, s); // used by the headless check

  /* ---------- toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------- boot ---------- */
  if (embedded) app.classList.add('embedded');
  $$('.board > .tile, .t-camp > .panel').forEach((el, i) => el.style.setProperty('--i', i));
  buildPanel();
  apply();
  if (!reduceMotion) board.classList.add('anim');
})();
