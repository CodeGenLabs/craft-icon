import {
  render, toSVG, toHTML, toReact, toVue, toWebComponent, validate, normalize, effective, isStateful, STATES,
  PALETTES, ACCENTS, ANIM, SLOTS, MOTION, RENDERS, resolveColors, slug, mergeStyle,
} from '/shared/render.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PREVIEW_ID = 'studio-preview';
const SLOT_KEYS = Object.keys(SLOTS);

const state = {
  projects: [],
  project: null,   // project hiện tại
  icons: [],       // icon của project hiện tại
  spec: null,
  savedId: null,
  dirty: false,
  dark: false,
  hold: false,
  busy: false,
  fmt: 'svg',
  slotFilter: '',
  openLayers: new Set(),
};
const style = () => state.project?.style || null;

// ---------- helpers ----------
const api = async (url, opts = {}) => {
  const r = await fetch(url, { headers: { 'content-type': 'application/json' }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
  return r.json();
};
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2000);
}
const el = (tag, attrs = {}, html = '') => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  if (html) e.innerHTML = html;
  return e;
};
const text = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const styleSlot = (id) => document.getElementById(id) || document.head.appendChild(el('style', { id }));
const opt = (o, v) => Object.entries(o).map(([k, x]) => `<option value="${k}"${k === v ? ' selected' : ''}>${text(typeof x === 'string' ? x : x.label)}</option>`).join('');
const bgOf = (spec) => { const e = effective(spec, style()); return e.mode === 'line' ? 'var(--panel)' : resolveColors(e).face; };

/** Render icon của project hiện tại; thêm class trạng thái nếu cần */
function rsvg(spec, { size, states = [] } = {}) {
  const r = render(spec, { style: style(), dark: state.dark, size });
  let svg = r.svg;
  if (states.length) svg = svg.replace(`class="${r.cls}"`, `class="${r.cls} ${states.join(' ')}"`);
  return { ...r, svg };
}

// ---------- template icon mới theo slot ----------
function blankSpec(slot = 'card', name = 'Icon mới', concept) {
  const base = { name, concept: slug(concept || name), slot, project: state.project?.id };
  if (slot === 'toolbar' || slot === 'button') {
    return {
      ...base,
      layers: [
        { id: 'body', origin: '50% 50%', anim: { hover: slot === 'toolbar' ? 'grow' : 'none', press: 'shrink' }, shapes: [{ t: 'rect', x: 4, y: 5, w: 16, h: 14, rx: 2.5 }] },
        { id: 'mark', origin: '50% 50%', anim: slot === 'button' ? { hover: 'slide-right', loop: 'spin', loopOn: 'busy' } : {}, shapes: [{ t: 'path', d: 'M9 12h6M12 9v6' }] },
      ],
    };
  }
  if (slot === 'action') {
    return {
      ...base, backdrop: { circle: { cx: 26, cy: 27, r: 18 }, star: false },
      layers: [
        { id: 'box', origin: '50% 100%', anim: { hover: 'lift', press: 'shrink' }, shapes: [{ t: 'rect', x: 10, y: 16, w: 28, h: 22, rx: 4, fill: 'm' }, { t: 'rect', x: 10, y: 14, w: 28, h: 22, rx: 4, fill: 'p' }],
          states: { loading: { pose: { s: 0.9 }, loop: 'pulse' }, done: { pose: { s: 0.5 }, show: false } } },
        { id: 'dots', showIn: ['loading'], shapes: [{ t: 'circle', cx: 18, cy: 25, r: 2, fill: 'd' }, { t: 'circle', cx: 24, cy: 25, r: 2, fill: 'd' }, { t: 'circle', cx: 30, cy: 25, r: 2, fill: 'd' }],
          states: { loading: { loop: 'blink' } } },
        { id: 'check', origin: '50% 50%', showIn: ['done'], shapes: [{ t: 'circle', cx: 24, cy: 25, r: 11, fill: 'd' }, { t: 'path', d: 'M18.5 25.5l4 4 7.5-8', stroke: 'p', sw: 3.2 }],
          states: { done: { enter: 'pop', draw: true, delay: 0.2 } } },
      ],
    };
  }
  if (slot === 'menu') {
    return {
      ...base, backdrop: { circle: { cx: 26, cy: 27, r: 18 }, star: false },
      layers: [
        { id: 'main', origin: '50% 100%', anim: { hover: 'lift-tilt', press: 'shrink', enter: 'rise' }, shapes: [{ t: 'rect', x: 10, y: 15, w: 28, h: 22, rx: 4, fill: 'm' }, { t: 'rect', x: 10, y: 12, w: 28, h: 22, rx: 4, fill: 'p' }, { t: 'rect', x: 15, y: 18, w: 14, h: 4, rx: 1.5, fill: 'd' }, { t: 'rect', x: 15, y: 25, w: 18, h: 3, rx: 1.5, fill: 'k2' }] },
        { id: 'badge', origin: '50% 50%', anim: { hover: 'star-spin', loop: 'heartbeat', loopOn: 'hover', enter: 'pop', enterDelay: 0.2 }, shapes: [{ t: 'circle', cx: 36, cy: 13, r: 4.5, fill: 'a2' }] },
      ],
    };
  }
  return {
    ...base, backdrop: { circle: true, star: true },
    layers: [
      { id: 'main', origin: '50% 100%', anim: { hover: 'lift-tilt', enter: 'rise' }, shapes: [{ t: 'rect', x: 30, y: 33, w: 56, h: 44, rx: 6, fill: 'm' }, { t: 'rect', x: 30, y: 30, w: 56, h: 44, rx: 6, fill: 'p' }, { t: 'rect', x: 38, y: 40, w: 26, h: 6, rx: 2, fill: 'd' }, { t: 'rect', x: 38, y: 52, w: 38, h: 3.5, rx: 1.5, fill: 'k2' }, { t: 'rect', x: 38, y: 60, w: 28, h: 3.5, rx: 1.5, fill: 'k2' }] },
      { id: 'badge', origin: '50% 50%', anim: { hover: 'star-spin', enter: 'pop', enterDelay: 0.2 }, shapes: [{ t: 'circle', cx: 84, cy: 32, r: 8, fill: 'a2' }, { t: 'path', d: 'M80 32l3 3 5-6', stroke: 'p', sw: 2.4, draw: true, drawDelay: 0.5 }] },
    ],
  };
}

// ---------- project ----------
async function loadProjects(selectId) {
  state.projects = await api('/api/projects');
  const sel = $('#proj');
  sel.innerHTML = state.projects.map((p) => `<option value="${p.id}">${text(p.name)}</option>`).join('');
  const want = selectId || localStorageGet('ci-project') || state.projects[0]?.id;
  state.project = state.projects.find((p) => p.id === want) || state.projects[0] || null;
  if (state.project) sel.value = state.project.id;
  renderStylePane();
}
function localStorageGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function localStorageSet(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } }

// ---------- thư viện ----------
async function loadLibrary() {
  state.icons = state.project ? await api(`/api/icons?project=${encodeURIComponent(state.project.id)}`) : await api('/api/icons');
  renderLibrary();
}

function renderSlotFilter() {
  const counts = Object.fromEntries(SLOT_KEYS.map((k) => [k, state.icons.filter((i) => i.slot === k).length]));
  $('#slot-filter').innerHTML = [['', `Tất cả ${state.icons.length}`], ...SLOT_KEYS.map((k) => [k, `${SLOTS[k].label} ${counts[k]}`])]
    .map(([k, l]) => `<button class="chip${state.slotFilter === k ? ' is-on' : ''}" data-slot="${k}">${text(l)}</button>`).join('');
  $$('#slot-filter .chip').forEach((b) => b.onclick = () => { state.slotFilter = b.dataset.slot; renderLibrary(); });
}

function renderLibrary() {
  renderSlotFilter();
  const raw = $('#lib-search').value.trim();
  const q = raw ? slug(raw) : '';
  const list = $('#lib-list');
  const css = [];
  list.innerHTML = '';
  const shown = state.icons.filter((i) => (!state.slotFilter || i.slot === state.slotFilter) && (!q || i.id.includes(q) || slug(i.name).includes(q) || (i.concept || '').includes(q)));
  for (const icon of shown) {
    const r = rsvg(icon);
    css.push(r.css);
    const b = el('button', { class: `lib-item${icon.id === state.savedId ? ' is-on' : ''}${r.spec.mode === 'line' ? ' is-line' : ''}`, title: `${icon.name} · ${icon.slot || '-'}`, style: `--card-bg:${bgOf(icon)}` });
    b.innerHTML = `<div class="th">${r.svg}</div><span class="nm"></span><span class="sl">${text(icon.slot || '')}</span>`;
    b.querySelector('.nm').textContent = icon.name;
    b.onclick = () => openIcon(icon.id);
    list.append(b);
  }
  styleSlot('lib-css').textContent = css.join('\n');
  $('#lib-count').textContent = `${state.icons.length} icon`;
}

async function openIcon(id, { force = false } = {}) {
  if (!force && state.dirty && !confirm('Icon hiện tại chưa lưu. Bỏ thay đổi?')) return;
  let icon = state.icons.find((i) => i.id === id);
  if (!icon) {
    icon = await api(`/api/icons/${encodeURIComponent(id)}`).catch(() => null);
    if (icon?.project && icon.project !== state.project?.id) { await switchProject(icon.project, { keep: true }); }
  }
  if (!icon) return toast(`Không tìm thấy icon ${id}`);
  const { createdAt, updatedAt, ...spec } = icon;
  state.spec = spec;
  state.savedId = icon.id;
  state.openLayers = new Set();
  setDirty(false);
  history.replaceState(null, '', `#${icon.id}`);
  refreshAll();
}

async function switchProject(id, { keep = false } = {}) {
  state.project = state.projects.find((p) => p.id === id) || state.project;
  $('#proj').value = state.project?.id || '';
  localStorageSet('ci-project', state.project?.id || '');
  renderStylePane();
  await loadLibrary();
  if (!keep) {
    if (state.icons[0]) await openIcon(state.icons[0].id, { force: true });
    else { state.spec = blankSpec('card'); state.savedId = null; setDirty(true); refreshAll(); }
  }
}

function setDirty(v) {
  state.dirty = v;
  $('#dirty').hidden = !v;
}

// ---------- preview theo ngữ cảnh slot ----------
const previewSpec = () => ({ ...state.spec, id: PREVIEW_ID });
const siblings = () => state.icons.filter((i) => i.slot === state.spec.slot && i.id !== state.savedId);

function renderStage() {
  const spec = previewSpec();
  const states = [state.hold && 'is-hover', state.busy && 'is-busy'].filter(Boolean);
  const r = rsvg(spec, { states });
  styleSlot('preview-css').textContent = r.css;
  const slot = spec.slot || 'card';
  const mode = r.spec.mode;
  const colors = resolveColors(r.spec);
  const ctx = $('#ctx');
  ctx.className = `ctx ctx-${slot}`;
  ctx.style.setProperty('--face', colors.face);
  ctx.style.setProperty('--deep', colors.d);
  $('#slot-badge').textContent = `${SLOTS[slot]?.label || slot} · ${RENDERS[mode]?.label.split(' —')[0] || mode} · ${MOTION[style()?.motion || 'playful']?.label}`;
  $('#busy-wrap').hidden = slot !== 'button';
  const sib = siblings().slice(0, 5).map((i) => rsvg(i));
  styleSlot('sib-css').textContent = sib.map((x) => x.css).join('\n');
  const name = text(state.spec.name);
  const strip = (svg) => svg.replace(/^(<svg[^>]*?) width="[^"]*" height="[^"]*"/, '$1');

  if (slot === 'toolbar') {
    ctx.innerHTML = `
      <div class="zoom">${strip(r.svg)}<div class="grid24"></div></div>
      <div class="mock">
        <div class="toolbar" role="toolbar" aria-label="Toolbar mẫu">
          <button class="tb is-cur" title="${name}">${r.svg}</button>
          ${sib.map((x) => `<button class="tb" title="${text(x.spec.name)}">${x.svg}</button>`).join('')}
          <span class="tb-sep"></span><span class="tb-txt">Rê chuột / bấm giữ nút</span>
        </div>
        <div class="toolbar dark-bar">
          <button class="tb is-cur">${r.svg}</button>${sib.map((x) => `<button class="tb">${x.svg}</button>`).join('')}
        </div>
      </div>`;
  } else if (slot === 'button') {
    const busyAttr = state.busy ? ' aria-busy="true"' : '';
    ctx.innerHTML = `
      <div class="zoom">${strip(r.svg)}<div class="grid24"></div></div>
      <div class="mock btns">
        <button class="ub ub-pri"${busyAttr}>${r.svg}<span>${name}</span></button>
        <button class="ub ub-sec"${busyAttr}>${r.svg}<span>${name}</span></button>
        <button class="ub ub-ghost"${busyAttr}><span>${name}</span>${r.svg}</button>
        <button class="ub ub-icon" title="${name}"${busyAttr}>${r.svg}</button>
        <button class="ub ub-danger"${busyAttr}>${r.svg}<span>${name}</span></button>
        <p class="hint">Rê chuột, bấm giữ, hoặc bật “Đang tải” để xem loop busy.</p>
      </div>`;
  } else if (slot === 'action') {
    const bg = mode === 'line' ? 'var(--panel)' : colors.face;
    ctx.innerHTML = `
      <div class="zoom act-zoom" style="background:${bg}">${strip(r.svg)}</div>
      <div class="mock btns">
        <button class="ub ub-pri" data-run>${strip(r.svg).replace('<svg ', '<svg width="24" ')}<span>${name}</span></button>
        <button class="ub ub-sec" data-run>${strip(r.svg).replace('<svg ', '<svg width="24" ')}<span>${name}</span></button>
        <button class="ub ub-icon" data-run title="${name}">${strip(r.svg).replace('<svg ', '<svg width="28" ')}</button>
        <a href="#" onclick="return false" class="act-tile ci-hover" data-run style="background:${bg}">${strip(r.svg).replace('<svg ', '<svg width="56" ')}<span>${name}</span></a>
        <p class="hint">Bấm nút để chạy chu trình init → loading → done, hoặc chọn trạng thái ở thanh trên.</p>
      </div>`;
    $$('[data-run]', ctx).forEach((b) => b.addEventListener('click', runCycle));
  } else if (slot === 'menu') {
    ctx.innerHTML = `
      <nav class="side-menu" aria-label="Menu mẫu">
        <a href="#" onclick="return false" class="is-on"><span class="ico">${r.svg}</span><span>${name}</span></a>
        ${sib.map((x) => `<a href="#" onclick="return false"><span class="ico">${x.svg}</span><span>${text(x.spec.name)}</span></a>`).join('')}
      </nav>
      <div class="fcard fcard-sm ci-hover"><span class="fart">${r.svg}</span><b>${name}</b></div>`;
  } else {
    ctx.innerHTML = `
      <a class="fcard ci-hover" href="#" onclick="return false">
        <span class="chip">${text(SLOTS[slot]?.label || '')}</span>
        <b>${name}</b>
        <small>Di chuột vào thẻ để xem animation hover</small>
        <span class="fart">${r.svg}</span>
      </a>`;
  }
  const sizes = $('#sizes');
  sizes.innerHTML = (SLOTS[slot]?.sizes || [96, 48, 32]).map((s) => `<figure class="ci-hover"><div class="box" style="background:${mode === 'line' ? 'var(--panel)' : colors.face}">${strip(r.svg).replace('<svg ', `<svg width="${s}" `)}</div><figcaption>${s}px</figcaption></figure>`).join('');
  const stateful = isStateful(state.spec);
  $('#state-bar').hidden = !stateful;
  if (!stateful) state.iconState = 'init';
  applyIconState();
  renderRows();
}

// ---------- trạng thái của icon action ----------
/** Đổi data-state trên các SVG preview đang hiển thị (không vẽ lại → giữ transition) */
function applyIconState() {
  const st = state.iconState || 'init';
  $$(`svg.ci-${PREVIEW_ID}`).forEach((svg) => { if (st === 'init') svg.removeAttribute('data-state'); else svg.setAttribute('data-state', st); });
  $$('#state-bar [data-state]').forEach((b) => b.classList.toggle('is-on', b.dataset.state === st));
}
function setIconState(st) {
  clearTimeout(state.cycleT);
  state.iconState = st;
  applyIconState();
}
const sleep = (ms) => new Promise((r) => { state.cycleT = setTimeout(r, ms); });
async function runCycle() {
  if (state.cycling) return;
  state.cycling = true;
  try {
    setIconState('loading'); await sleep(1700);
    if (state.iconState !== 'loading') return;
    state.iconState = 'done'; applyIconState(); await sleep(1900);
    if (state.iconState !== 'done') return;
    state.iconState = 'init'; applyIconState();
  } finally { state.cycling = false; }
}

function renderRows() {
  const concept = state.spec.concept;
  $('#concept-name').textContent = concept || '—';
  const fam = concept ? state.icons.filter((i) => i.concept === concept) : [];
  const css = [];
  const row = $('#concept-row');
  row.innerHTML = '';
  for (const k of SLOT_KEYS) {
    const icon = k === state.spec.slot ? previewSpec() : fam.find((i) => i.slot === k);
    const cell = el('button', { class: `cslot${k === state.spec.slot ? ' is-on' : ''}${icon ? '' : ' is-empty'} ci-hover` });
    if (icon) {
      const r = k === state.spec.slot ? rsvg(icon) : rsvg(icon);
      if (k !== state.spec.slot) css.push(r.css);
      const d = SLOTS[k].display;
      cell.innerHTML = `<div class="cbox" style="background:${bgOf(icon)}">${r.svg.replace(/^(<svg[^>]*?) width="[^"]*" height="[^"]*"/, '$1').replace('<svg ', `<svg width="${Math.min(d, 96)}" `)}</div><span>${SLOTS[k].label} · ${d}px</span>`;
      if (k !== state.spec.slot) cell.onclick = () => openIcon(icon.id);
    } else {
      cell.innerHTML = `<div class="cbox">+</div><span>${SLOTS[k].label}</span>`;
      cell.title = `Tạo phiên bản ${SLOTS[k].label} cho concept này`;
      cell.onclick = () => newIcon({ slot: k, name: state.spec.name, concept: state.spec.concept });
    }
    row.append(cell);
  }
  styleSlot('fam-css').textContent = css.join('\n');
  const sib = siblings();
  $('#sib-row').innerHTML = sib.length
    ? [previewSpec(), ...sib].map((i) => { const r = rsvg(i); return `<div class="sib ci-hover${i.id === PREVIEW_ID ? ' is-on' : ''}" title="${text(i.name)}" style="background:${bgOf(i)}">${r.svg.replace(/^(<svg[^>]*?) width="[^"]*" height="[^"]*"/, '$1').replace('<svg ', `<svg width="${SLOTS[i.slot]?.display || 64}" `)}</div>`; }).join('')
    : '<p class="hint">Chưa có icon nào khác ở slot này.</p>';
}

// ---------- inspector: thiết kế ----------
function renderDesign() {
  const s = state.spec;
  const eff = effective(s, style());
  $('#f-name').value = s.name;
  $('#f-concept').value = s.concept || '';
  $('#f-slot').innerHTML = opt(Object.fromEntries(SLOT_KEYS.map((k) => [k, `${SLOTS[k].label} (${SLOTS[k].viewBox.split(' ').slice(2).join('×')})`])), s.slot);
  const line = eff.mode === 'line';
  $('#f-palette-wrap').hidden = line;
  $('#f-bd-wrap').hidden = line || SLOTS[s.slot]?.backdrop === false;
  $('#mode-hint').textContent = line
    ? 'Kiểu line: mọi hình là nét (stroke = currentColor, độ dày theo phong cách). Dùng "fill":"m" để tô mảng nhạt, a1/d cho chấm nhấn.'
    : `Kiểu ${eff.mode}: vân giấy/bóng/chuyển động do phong cách project quyết định.`;
  const pal = $('#f-palette');
  pal.innerHTML = '';
  const allowed = style()?.palettes;
  for (const [k, p] of Object.entries(PALETTES)) {
    if (allowed && !allowed.includes(k)) continue;
    const b = el('button', { class: `sw${eff.palette === k ? ' is-on' : ''}`, title: p.label, style: `background:${p.face};--d:${p.deep}`, 'aria-label': p.label });
    b.onclick = () => update((sp) => { sp.palette = k; });
    pal.append(b);
  }
  for (const [key, sel, col] of [['accent1', '#f-a1', '#f-a1c'], ['accent2', '#f-a2', '#f-a2c']]) {
    const v = eff[key];
    $(sel).innerHTML = Object.keys(ACCENTS).map((a) => `<option value="${a}">${a}</option>`).join('') + '<option value="custom">tuỳ chỉnh</option>';
    $(sel).value = ACCENTS[v] ? v : 'custom';
    $(col).value = ACCENTS[v] || v;
  }
  $('#f-circle').checked = !!s.backdrop && s.backdrop.circle !== false;
  $('#f-star').checked = !!s.backdrop && s.backdrop.star !== false;
  renderLint();
  renderLayers();
}

function renderLint() {
  const w = validate(state.spec, { style: style() });
  $('#lint').innerHTML = w.length ? w.map(() => '<li></li>').join('') : '<li class="ok">✓ Đạt quy tắc phong cách và slot</li>';
  if (w.length) $$('#lint li').forEach((li, i) => { li.textContent = w[i]; });
}

const ORIGINS = { '50% 100%': 'đáy giữa', '50% 50%': 'tâm', '50% 0%': 'đỉnh giữa', '0% 100%': 'đáy trái', '100% 100%': 'đáy phải', '0% 50%': 'trái giữa', '100% 50%': 'phải giữa', '0% 0%': 'góc trên trái', '100% 0%': 'góc trên phải' };

function renderLayers() {
  const box = $('#layers');
  box.innerHTML = '';
  const slot = SLOTS[state.spec.slot];
  const hoverOpts = slot?.hover ? Object.fromEntries(Object.entries(ANIM.hover).filter(([k]) => slot.hover.includes(k))) : ANIM.hover;
  const loopOn = { always: 'luôn luôn', hover: 'chỉ khi hover', busy: 'khi đang tải (busy)' };
  state.spec.layers.forEach((l, i) => {
    const a = l.anim || {};
    const d = el('details', { class: 'layer' });
    if (state.openLayers.has(i)) d.open = true;
    d.addEventListener('toggle', () => (d.open ? state.openLayers.add(i) : state.openLayers.delete(i)));
    const tag = [a.hover, a.press && `⇣ ${a.press}`, a.loop && `↻ ${a.loop}`, a.enter && `▶ ${a.enter}`].filter((x) => x && !x.endsWith('none')).join(' · ');
    d.innerHTML = `
      <summary><span class="lid"></span><span class="tag">${text(tag)}</span></summary>
      <div class="layer-body">
        <div class="grid">
          <label class="fld"><span>Id</span><input class="input" data-k="id"></label>
          <label class="fld"><span>Tâm xoay</span><select class="input" data-k="origin">${opt(ORIGINS, l.origin || '50% 100%')}</select></label>
          <label class="fld"><span>Hover</span><select class="input" data-a="hover">${opt(hoverOpts, a.hover || 'none')}</select></label>
          ${slot?.press !== false ? `<label class="fld"><span>Khi bấm</span><select class="input" data-a="press">${opt(ANIM.press, a.press || 'none')}</select></label>` : ''}
          ${slot?.enter !== false ? `<label class="fld"><span>Khi xuất hiện</span><select class="input" data-a="enter">${opt(ANIM.enter, a.enter || 'none')}</select></label>` : ''}
          ${slot?.loop !== 'none' ? `<label class="fld"><span>Lặp</span><select class="input" data-a="loop">${opt(ANIM.loop, a.loop || 'none')}</select></label>
          <label class="fld"><span>Lặp khi</span><select class="input" data-a="loopOn">${opt(loopOn, a.loopOn || 'always')}</select></label>` : ''}
          ${slot?.enter !== false ? '<label class="fld"><span>Trễ xuất hiện (s)</span><input class="input" type="number" step="0.05" min="0" data-a="enterDelay" data-num></label>' : ''}
        </div>
        <label class="fld"><span>Transform tĩnh (tuỳ chọn)</span><input class="input" data-k="transform" placeholder="vd: rotate(-6 36 22)"></label>
        <label class="fld"><span>Trạng thái — showIn / states (JSON, cho icon action)</span><textarea class="code code-states" spellcheck="false" data-states placeholder='{"showIn":["done"],"states":{"done":{"enter":"pop","draw":true}}}'></textarea></label>
        <div class="fld"><span>Thêm hình</span><div class="add-shape">
          ${['rect', 'circle', 'path', 'line', 'polyline', 'star', 'text'].map((t) => `<button class="btn btn-sm" data-add="${t}">${t}</button>`).join('')}
        </div></div>
        <label class="fld"><span>Shapes (JSON)</span><textarea class="code" spellcheck="false" data-shapes></textarea></label>
        <div class="layer-tools">
          <button class="btn btn-sm" data-move="-1">↑ Lên</button>
          <button class="btn btn-sm" data-move="1">↓ Xuống</button>
          <button class="btn btn-sm" data-dup>Nhân bản</button>
          <button class="btn btn-sm btn-danger" data-rm>Xoá layer</button>
        </div>
      </div>`;
    $('.lid', d).textContent = l.id;
    $('[data-k=id]', d).value = l.id || '';
    $('[data-k=transform]', d).value = l.transform || '';
    const ed = $('[data-a=enterDelay]', d); if (ed) ed.value = a.enterDelay ?? '';
    const tst = $('[data-states]', d);
    tst.value = l.states || l.showIn ? JSON.stringify({ ...(l.showIn && { showIn: l.showIn }), ...(l.states && { states: l.states }) }, null, 1) : '';
    tst.addEventListener('input', () => {
      const v = tst.value.trim();
      try {
        const o = v ? JSON.parse(v) : {};
        tst.classList.remove('bad');
        update((sp) => {
          const ly = sp.layers[i];
          if (o.showIn) ly.showIn = o.showIn; else delete ly.showIn;
          if (o.states) ly.states = o.states; else delete ly.states;
        }, { keepLayers: true });
      } catch { tst.classList.add('bad'); }
    });
    const ta = $('[data-shapes]', d);
    ta.value = '[\n' + (l.shapes || []).map((s) => '  ' + JSON.stringify(s)).join(',\n') + '\n]';

    $$('[data-k]', d).forEach((inp) => inp.addEventListener('change', () => update((sp) => {
      const v = inp.value.trim();
      if (v) sp.layers[i][inp.dataset.k] = v; else delete sp.layers[i][inp.dataset.k];
    })));
    $$('[data-a]', d).forEach((inp) => inp.addEventListener('change', () => update((sp) => {
      const an = (sp.layers[i].anim ||= {});
      const v = inp.value;
      if (v === '' || v === 'none' || (inp.dataset.a === 'loopOn' && v === 'always')) delete an[inp.dataset.a];
      else an[inp.dataset.a] = inp.hasAttribute('data-num') ? Number(v) : v;
    })));
    ta.addEventListener('input', () => {
      try {
        const shapes = JSON.parse(ta.value);
        if (!Array.isArray(shapes)) throw new Error();
        ta.classList.remove('bad');
        update((sp) => { sp.layers[i].shapes = shapes; }, { keepLayers: true });
      } catch { ta.classList.add('bad'); }
    });
    $$('[data-add]', d).forEach((b) => b.addEventListener('click', () => update((sp) => {
      sp.layers[i].shapes.push(shapeTemplate(b.dataset.add));
      state.openLayers.add(i);
    })));
    $$('[data-move]', d).forEach((b) => b.addEventListener('click', () => update((sp) => {
      const j = i + Number(b.dataset.move);
      if (j < 0 || j >= sp.layers.length) return;
      [sp.layers[i], sp.layers[j]] = [sp.layers[j], sp.layers[i]];
      state.openLayers = new Set([j]);
    })));
    $('[data-dup]', d).addEventListener('click', () => update((sp) => {
      const c = JSON.parse(JSON.stringify(sp.layers[i]));
      c.id = `${c.id}-2`;
      sp.layers.splice(i + 1, 0, c);
    }));
    $('[data-rm]', d).addEventListener('click', () => update((sp) => { sp.layers.splice(i, 1); state.openLayers = new Set(); }));
    box.append(d);
  });
}

function shapeTemplate(t) {
  const [, , w, h] = (effective(state.spec, style()).viewBox).split(/\s+/).map(Number);
  const k = w / 120, cx = w / 2, cy = h / 2;
  const n = (v) => Math.round(v * 10) / 10;
  return {
    rect: { t: 'rect', x: n(cx - 15 * k), y: n(cy - 11 * k), w: n(30 * k), h: n(22 * k), rx: n(Math.max(2, 4 * k)), fill: 'p' },
    circle: { t: 'circle', cx: n(cx), cy: n(cy), r: n(Math.max(3, 10 * k)), fill: 'a1' },
    path: { t: 'path', d: `M${n(cx - 20 * k)} ${n(cy + 10 * k)} Q${n(cx)} ${n(cy - 10 * k)} ${n(cx + 20 * k)} ${n(cy + 10 * k)}`, stroke: 'k', draw: true },
    line: { t: 'line', x1: n(cx - 20 * k), y1: n(cy), x2: n(cx + 20 * k), y2: n(cy), stroke: 'k' },
    polyline: { t: 'polyline', points: `${n(cx - 12 * k)},${n(cy)} ${n(cx - 3 * k)},${n(cy + 9 * k)} ${n(cx + 14 * k)},${n(cy - 9 * k)}`, stroke: 'k' },
    star: { t: 'star', cx: n(cx), cy: n(h * 0.2), r: n(Math.max(3, 7 * k)), fill: 'a1' },
    text: { t: 'text', x: n(cx), y: n(cy), text: 'Aa', size: n(Math.max(6, 12 * k)) },
  }[t];
}

/** Áp dụng thay đổi vào spec rồi vẽ lại */
function update(fn, { keepLayers = false } = {}) {
  fn(state.spec);
  setDirty(true);
  renderStage();
  if (!keepLayers) renderDesign(); else renderLint();
  syncJSON();
  renderExport();
}

// ---------- JSON ----------
function syncJSON() {
  const ta = $('#json');
  if (document.activeElement === ta) return;
  ta.value = JSON.stringify(state.spec, null, 2);
  ta.classList.remove('bad');
}

// ---------- phong cách ----------
function renderStylePane() {
  const p = state.project;
  const has = !!p;
  $$('[data-pane=style] input, [data-pane=style] select, [data-pane=style] textarea, #s-save').forEach((x) => { x.disabled = !has; });
  if (!p) return;
  const st = mergeStyle(p.style);
  $('#s-name').value = p.name;
  $('#s-desc').value = p.description || '';
  const renders = Object.fromEntries(Object.entries(RENDERS).map(([k, v]) => [k, v.label]));
  $('#s-render').innerHTML = opt(renders, st.render);
  $('#s-r-toolbar').innerHTML = opt(renders, st.renderBySlot.toolbar || 'line');
  $('#s-r-button').innerHTML = opt(renders, st.renderBySlot.button || 'line');
  $('#s-motion').innerHTML = opt(Object.fromEntries(Object.entries(MOTION).map(([k, v]) => [k, `${v.label} — ${v.desc}`])), st.motion);
  $('#s-stroke').value = st.stroke.width;
  $('#s-palette').innerHTML = opt(Object.fromEntries(Object.entries(PALETTES).map(([k, v]) => [k, v.label])), st.palette);
  $('#s-texture').checked = st.texture !== 'none';
  $('#s-shadow').checked = st.shadow !== 'none';
  $('#s-notes').value = st.notes || '';
}

function readStyleForm() {
  return {
    render: $('#s-render').value,
    renderBySlot: { toolbar: $('#s-r-toolbar').value, button: $('#s-r-button').value },
    motion: $('#s-motion').value,
    stroke: { width: Number($('#s-stroke').value) || 2 },
    palette: $('#s-palette').value,
    texture: $('#s-texture').checked ? 'paper' : 'none',
    shadow: $('#s-shadow').checked ? 'offset' : 'none',
    notes: $('#s-notes').value,
  };
}

// ---------- export ----------
const FMT = {
  svg: { ext: 'svg', hint: 'SVG độc lập — animation nằm trong <style> bên trong. Chèn inline (không dùng <img>) để có hover.', fn: (s) => toSVG(s, { style: style() }) },
  html: { ext: 'html', hint: 'Dán vào trang. Hover lên a/button/label/.ci-hover chứa icon cũng kích hoạt; aria-busy="true" trên nút để chạy loop busy.', fn: (s) => toHTML(s, { style: style() }) },
  react: { ext: 'jsx', hint: 'Component React: <Icon size={20} state="busy" /> — state: hover | press | busy.', fn: (s) => toReact(s, { style: style() }) },
  vue: { ext: 'vue', hint: 'Vue SFC: <Icon :size="20" state="hover" />', fn: (s) => toVue(s, { style: style() }) },
  bundle: { ext: 'js', hint: 'Một file JS cho cả project: <craft-icon name="concept" variant="toolbar"> — bỏ variant thì tự chọn theo size.', fn: () => toWebComponent(state.icons, () => style()) },
};
const exportSpec = () => ({ ...state.spec, id: state.savedId || slug(`${state.spec.concept || state.spec.name}-${state.spec.slot || ''}`) });
function renderExport() {
  if ($('[data-pane=export]').hidden) return;
  const f = FMT[state.fmt];
  $('#ex-hint').textContent = f.hint;
  $('#ex-code').value = f.fn(exportSpec());
}
function download(name, data, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const a = el('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function exportPNG() {
  const spec = exportSpec();
  const r = render(spec, { style: style(), resolved: true, static: true, inlineStyle: true, title: false });
  const [, , w, h] = r.spec.viewBox.split(/\s+/).map(Number);
  const scale = 1024 / w;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(r.svg.replace(/^(<svg[^>]*?) width="[^"]*" height="[^"]*"/, '$1').replace('<svg ', `<svg width="${w * scale}" height="${h * scale}" `));
  await img.decode();
  const c = el('canvas');
  c.width = w * scale; c.height = h * scale;
  c.getContext('2d').drawImage(img, 0, 0);
  c.toBlob((b) => download(`${spec.id}.png`, b));
}

// ---------- refresh ----------
function refreshAll() {
  renderStage();
  renderDesign();
  syncJSON();
  renderExport();
  renderLibrary();
}

function newIcon({ slot, name, concept } = {}) {
  if (state.dirty && !confirm('Icon hiện tại chưa lưu. Bỏ thay đổi?')) return;
  state.spec = blankSpec(slot, name, concept);
  state.savedId = null;
  state.openLayers = new Set([0]);
  setDirty(true);
  history.replaceState(null, '', '#');
  refreshAll();
}

// ---------- events ----------
function bind() {
  $('#lib-search').addEventListener('input', renderLibrary);
  $('#proj').addEventListener('change', (e) => {
    if (state.dirty && !confirm('Icon hiện tại chưa lưu. Bỏ thay đổi?')) { e.target.value = state.project.id; return; }
    setDirty(false);
    switchProject(e.target.value);
  });

  const slotOpts = opt(Object.fromEntries(SLOT_KEYS.map((k) => [k, `${SLOTS[k].label} — ${SLOTS[k].rules[0]}`])), 'card');
  $('#new-slot').innerHTML = slotOpts;
  $('#btn-new').onclick = () => { $('#form-new').reset(); $('#new-slot').value = state.slotFilter || 'card'; $('#dlg-new').showModal(); };
  $('#dlg-new').addEventListener('close', () => {
    if ($('#dlg-new').returnValue !== 'ok') return;
    const fd = new FormData($('#form-new'));
    newIcon({ slot: fd.get('slot'), name: fd.get('name'), concept: fd.get('concept') || fd.get('name') });
  });
  $('#np-render').innerHTML = opt(Object.fromEntries(Object.entries(RENDERS).map(([k, v]) => [k, v.label])), 'craft');
  $('#np-motion').innerHTML = opt(Object.fromEntries(Object.entries(MOTION).map(([k, v]) => [k, `${v.label} — ${v.desc}`])), 'playful');
  $('#btn-new-proj').onclick = () => { $('#form-proj').reset(); $('#dlg-proj').showModal(); };
  $('#dlg-proj').addEventListener('close', async () => {
    if ($('#dlg-proj').returnValue !== 'ok') return;
    const fd = new FormData($('#form-proj'));
    const p = await api('/api/projects', { method: 'POST', body: { name: fd.get('name'), style: { render: fd.get('render'), motion: fd.get('motion') } } });
    setDirty(false);
    await loadProjects(p.id);
    await switchProject(p.id);
    toast(`Đã tạo project “${p.name}”`);
  });

  $('#btn-dup').onclick = () => {
    state.spec = { ...JSON.parse(JSON.stringify(state.spec)), name: `${state.spec.name} (bản sao)` };
    delete state.spec.id; state.savedId = null; setDirty(true); refreshAll(); toast('Đã tạo bản sao — nhớ Lưu');
  };
  $('#btn-del').onclick = async () => {
    if (!state.savedId) return toast('Icon chưa được lưu');
    if (!confirm(`Xoá vĩnh viễn "${state.spec.name}"? Không thể hoàn tác.`)) return;
    await api(`/api/icons/${encodeURIComponent(state.savedId)}`, { method: 'DELETE' });
    setDirty(false); state.savedId = null; await loadLibrary();
    if (state.icons[0]) openIcon(state.icons[0].id, { force: true }); else newIcon({ slot: 'card' });
    toast('Đã xoá');
  };
  $('#btn-save').onclick = save;
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } });

  $$('[data-bg]').forEach((b) => b.onclick = () => {
    $$('[data-bg]').forEach((x) => x.classList.toggle('is-on', x === b));
    state.dark = b.dataset.bg === 'dark';
    $('#stage-main').classList.toggle('dark', state.dark);
    renderStage();
  });
  $('#hold-hover').onchange = (e) => { state.hold = e.target.checked; renderStage(); };
  $('#hold-busy').onchange = (e) => { state.busy = e.target.checked; renderStage(); };
  $('#btn-replay').onclick = renderStage;
  $('#state-bar').innerHTML = STATES.map((s) => `<button class="seg-b${s === 'init' ? ' is-on' : ''}" data-state="${s}">${s}</button>`).join('') + '<button class="seg-b seg-run" id="btn-cycle">▶ Chạy thử</button>';
  $$('#state-bar [data-state]').forEach((b) => b.onclick = () => setIconState(b.dataset.state));
  $('#btn-cycle').onclick = runCycle;

  $$('.tab').forEach((t) => t.onclick = () => {
    $$('.tab').forEach((x) => x.classList.toggle('is-on', x === t));
    $$('.pane').forEach((p) => { p.hidden = p.dataset.pane !== t.dataset.tab; });
    if (t.dataset.tab === 'export') renderExport();
    if (t.dataset.tab === 'json') syncJSON();
  });

  $('#f-name').addEventListener('input', (e) => update((s) => { s.name = e.target.value; }, { keepLayers: true }));
  $('#f-concept').addEventListener('change', (e) => update((s) => { s.concept = slug(e.target.value); }, { keepLayers: true }));
  $('#f-slot').addEventListener('change', (e) => update((s) => { s.slot = e.target.value; delete s.viewBox; }));
  for (const [key, sel, col] of [['accent1', '#f-a1', '#f-a1c'], ['accent2', '#f-a2', '#f-a2c']]) {
    $(sel).addEventListener('change', (e) => update((s) => { s[key] = e.target.value === 'custom' ? $(col).value : e.target.value; }));
    $(col).addEventListener('input', (e) => update((s) => { s[key] = e.target.value; }, { keepLayers: true }));
  }
  const bd = () => update((s) => {
    const c = $('#f-circle').checked, st = $('#f-star').checked;
    const prev = s.backdrop || {};
    if (!c && !st) { delete s.backdrop; return; }
    s.backdrop = { circle: c ? (prev.circle && prev.circle !== false ? prev.circle : true) : false, star: st ? (prev.star && prev.star !== false ? prev.star : true) : false };
  });
  $('#f-circle').addEventListener('change', bd);
  $('#f-star').addEventListener('change', bd);
  $('#btn-add-layer').onclick = () => update((s) => {
    s.layers.push({ id: `layer${s.layers.length + 1}`, origin: '50% 50%', anim: {}, shapes: [shapeTemplate('circle')] });
    state.openLayers.add(s.layers.length - 1);
  });

  $('#json').addEventListener('input', (e) => {
    try {
      state.spec = JSON.parse(e.target.value);
      e.target.classList.remove('bad');
      setDirty(true);
      renderStage(); renderDesign();
    } catch { e.target.classList.add('bad'); }
  });

  $('#s-save').onclick = async () => {
    const p = await api(`/api/projects/${encodeURIComponent(state.project.id)}`, { method: 'PUT', body: { name: $('#s-name').value, description: $('#s-desc').value, style: readStyleForm() } });
    const i = state.projects.findIndex((x) => x.id === p.id);
    state.projects[i] = p; state.project = p;
    $('#proj').querySelector(`option[value="${p.id}"]`).textContent = p.name;
    renderStage(); renderDesign(); renderLibrary();
    toast('Đã lưu phong cách — cả bộ icon đã đổi theo');
  };
  // xem trước phong cách ngay khi đổi (chưa lưu)
  $$('[data-pane=style] select, [data-pane=style] input[type=checkbox], #s-stroke').forEach((x) => x.addEventListener('change', () => {
    if (!state.project) return;
    state.project = { ...state.project, style: mergeStyle({ ...state.project.style, ...readStyleForm() }) };
    renderStage(); renderDesign(); renderLibrary();
  }));

  $$('#ex-fmt .seg-b').forEach((b) => b.onclick = () => {
    $$('#ex-fmt .seg-b').forEach((x) => x.classList.toggle('is-on', x === b));
    state.fmt = b.dataset.fmt; renderExport();
  });
  $('#ex-copy').onclick = async () => { await navigator.clipboard.writeText($('#ex-code').value); toast('Đã sao chép'); };
  $('#ex-dl').onclick = () => {
    const f = FMT[state.fmt];
    download(state.fmt === 'bundle' ? 'craft-icons.js' : `${exportSpec().id}.${f.ext}`, $('#ex-code').value, 'text/plain');
  };
  $('#ex-png').onclick = () => exportPNG().catch((e) => toast('Lỗi PNG: ' + e.message));

  $('#mcp-cc').textContent = 'claude mcp add craft-icon -- node <thư-mục-craft-icon>/mcp/server.js';
  $('#mcp-json').textContent = JSON.stringify({ mcpServers: { 'craft-icon': { command: 'node', args: ['<thư-mục-craft-icon>/mcp/server.js'] } } }, null, 2);

  window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && id !== state.savedId) openIcon(id); });
  window.addEventListener('beforeunload', (e) => { if (state.dirty) e.preventDefault(); });
}

function updatePromptExample() {
  const p = state.project?.id || 'my-site';
  $('#mcp-prompt').textContent = `Tạo concept "Hoá đơn" cho project ${p}\nở các slot card, menu, button, toolbar.\n\nHoặc: tạo 6 icon toolbar cho trình soạn thảo:\nđậm, nghiêng, gạch chân, link, ảnh, hoàn tác.`;
}

async function save() {
  const spec = normalize(state.spec);
  delete spec.mode; delete spec.motion;
  try {
    const res = state.savedId
      ? await api(`/api/icons/${encodeURIComponent(state.savedId)}`, { method: 'PUT', body: { ...spec, id: state.savedId } })
      : await api('/api/icons', { method: 'POST', body: { ...spec, id: undefined, project: state.project?.id } });
    state.savedId = res.icon.id;
    const { createdAt, updatedAt, ...s } = res.icon;
    state.spec = s;
    setDirty(false);
    history.replaceState(null, '', `#${res.icon.id}`);
    await loadLibrary();
    refreshAll();
    toast(res.warnings?.length ? `Đã lưu (${res.warnings.length} cảnh báo)` : 'Đã lưu');
  } catch (e) { toast('Lỗi lưu: ' + e.message); }
}

function liveSync() {
  const es = new EventSource('/api/events');
  es.onopen = () => $('#sync').classList.add('on');
  es.onerror = () => $('#sync').classList.remove('on');
  es.addEventListener('change', async () => {
    const curProj = state.project?.id;
    const before = new Set(state.icons.map((i) => i.id + i.updatedAt));
    await loadProjects(curProj);
    // icon mới có thể thuộc project khác
    const all = await api('/api/icons');
    const fresh = all.find((i) => i.updatedAt && !before.has(i.id + i.updatedAt) && Date.now() - Date.parse(i.updatedAt) < 15000);
    if (fresh && fresh.project && fresh.project !== state.project?.id && !state.dirty) await switchProject(fresh.project, { keep: true });
    else await loadLibrary();
    if (!fresh) { renderStage(); return; }
    if (!state.dirty) { await openIcon(fresh.id, { force: true }); toast(fresh.id === state.savedId ? `“${fresh.name}” vừa được cập nhật` : `AI vừa tạo “${fresh.name}”`); }
    else toast(`Có icon mới: “${fresh.name}”`);
  });
}

// ---------- start ----------
bind();
await loadProjects();
await loadLibrary();
updatePromptExample();
const first = location.hash.slice(1) || state.icons[0]?.id;
if (first) await openIcon(first, { force: true });
else newIcon({ slot: 'card' });
liveSync();
