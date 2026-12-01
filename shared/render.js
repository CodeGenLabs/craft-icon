// craft-icon renderer — chạy được cả trên trình duyệt lẫn Node (không phụ thuộc DOM).
// Spec JSON + Phong cách (project style) + Slot -> SVG + CSS có animation.
// Kỹ thuật craft: SVG inline, token màu, vân giấy feTurbulence,
// bóng lệch cứng, chia layer với transform-origin riêng, hover từ phần tử cha (a/button).
import { SLOTS, MOTION, RENDERS, DEFAULT_STYLE, mergeStyle, slotMode } from './system.js';

export { SLOTS, MOTION, RENDERS, DEFAULT_STYLE, mergeStyle, slotMode };
export const VIEWBOX = '0 0 120 90';

// ---------- màu ----------
const PAPER = '#fffaf0';
const INK = '#1d1c27';
const LINE_INK = '#23212c';

export const PALETTES = {
  info: { face: '#d7e7f8', mid: '#b4d0ef', deep: '#3b6ea8', label: 'Xanh dương' },
  goal: { face: '#e5ddf6', mid: '#c8b7ef', deep: '#6a4fb0', label: 'Tím' },
  peach: { face: '#fbe1ce', mid: '#f6c29c', deep: '#c26a2d', label: 'Cam đào' },
  ref: { face: '#f2e6c6', mid: '#e5cf90', deep: '#977224', label: 'Vàng đất' },
  ok: { face: '#d6efdd', mid: '#a8dab6', deep: '#2f8a4f', label: 'Xanh lá' },
  soc: { face: '#f8dae7', mid: '#efb0ca', deep: '#b3416e', label: 'Hồng' },
  heat: { face: '#fadbd5', mid: '#f1afa4', deep: '#bf4538', label: 'Đỏ san hô' },
  ivory: { face: '#f4efe4', mid: '#e2d8c2', deep: '#7a6a4a', label: 'Ngà' },
  ink: { face: '#e6e6ea', mid: '#c9c9d3', deep: '#3d3d52', label: 'Mực' },
};

export const ACCENTS = {
  yellow: '#f2c14e', red: '#d4553f', blue: '#5b8fd6', green: '#4caf6e',
  pink: '#e47aa5', orange: '#ef8f47', purple: '#8c6bd6', teal: '#3fb2a8',
};

export const TOKENS = {
  craft: { p: 'giấy (mặt sáng của vật thể)', m: 'màu giữa (thân/độ dày khối)', d: 'màu đậm', k: 'mực (nét/chữ)', k2: 'mực nhạt (dòng chữ giả)', a1: 'accent 1', a2: 'accent 2', face: 'màu nền thẻ (đục lỗ)', white: 'trắng', none: 'không tô' },
  line: { k: 'currentColor — nét chính (mặc định)', k2: 'currentColor nhạt 55%', m: 'currentColor 16% — tô mảng nhẹ', p: 'màu nền nơi đặt icon — trong suốt trừ khi trang đặt --ci-surface; tránh thiết kế phải che nét, hãy để các nét không chồng nhau', d: 'màu thương hiệu', a1: 'accent 1 (chấm nhấn)', a2: 'accent 2', none: 'không tô' },
};

function hexToRgb(h) {
  let s = String(h).replace('#', '');
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  const n = parseInt(s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}
/** trộn a với b, k = tỉ lệ của a (0..1) */
export function mix(a, b, k) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A.map((v, i) => v * k + B[i] * (1 - k)));
}
const rgba = (hex, a) => `rgba(${hexToRgb(hex).join(',')},${a})`;

/** Bảng màu cụ thể cho một spec đã qua effective() */
export function resolveColors(spec, { dark = false, resolved = false } = {}) {
  const base = typeof spec.palette === 'object' && spec.palette
    ? { ...PALETTES.info, ...spec.palette }
    : PALETTES[spec.palette] || PALETTES.info;
  const acc = (v, def) => (v ? ACCENTS[v] || v : def);
  const a1 = acc(spec.accent1, ACCENTS.yellow), a2 = acc(spec.accent2, ACCENTS.red);
  if (spec.mode === 'line') {
    const ink = dark ? '#f1eee8' : LINE_INK;
    return resolved
      ? { k: ink, k2: rgba(ink, 0.55), m: rgba(ink, 0.16), p: dark ? '#1b1a21' : '#ffffff', d: base.deep, a1, a2, face: base.face, white: '#ffffff', s: base.deep }
      : { k: 'currentColor', k2: 'color-mix(in srgb,currentColor 55%,transparent)', m: 'color-mix(in srgb,currentColor 16%,transparent)', p: 'var(--ci-surface,transparent)', d: base.deep, a1, a2, face: base.face, white: '#ffffff', s: base.deep };
  }
  const c = {
    face: base.face, p: base.paper || PAPER, m: base.mid, d: base.deep,
    k: base.ink || mix(base.deep, INK, 0.62), k2: mix(base.deep, base.paper || PAPER, 0.34),
    a1, a2, s: base.deep, white: '#ffffff',
  };
  if (dark) { c.p = mix(PAPER, base.face, 0.8); c.k = mix('#f5f3ee', base.face, 0.78); }
  return c;
}

// ---------- animation presets ----------
// hover/press dạng transition: tx/ty (px trong khung 120, tự co theo khung), r (độ), s (scale). fixed = không nhân biên độ.
export const ANIM = {
  hover: {
    none: { label: 'Không' },
    'lift-tilt': { label: 'Nhấc + nghiêng phải', ty: -3, r: 4 },
    'lift-tilt-left': { label: 'Nhấc + nghiêng trái', ty: -1.5, r: -3 },
    lift: { label: 'Nhấc lên', ty: -4 },
    grow: { label: 'Phóng to', s: 1.08 },
    shrink: { label: 'Thu nhỏ', s: 0.92 },
    'tilt-right': { label: 'Nghiêng phải', r: 7 },
    'tilt-left': { label: 'Nghiêng trái', r: -7 },
    'slide-right': { label: 'Trượt phải', tx: 4 },
    'slide-left': { label: 'Trượt trái', tx: -4 },
    'slide-up': { label: 'Trượt lên', ty: -7 },
    'nudge-down': { label: 'Nhích xuống', ty: 4 },
    'rotate-90': { label: 'Xoay 90°', r: 90, fixed: true },
    'rotate-180': { label: 'Xoay 180°', r: 180, fixed: true },
    'star-spin': { label: 'Xoay 45° + to', r: 45, s: 1.15, fixed: true },
    wiggle: { label: 'Lắc lư', k: 'wiggle', dur: 0.6 },
    jelly: { label: 'Thạch rung', k: 'jelly', dur: 0.7 },
    ring: { label: 'Rung chuông', k: 'ring', dur: 0.9 },
    bounce: { label: 'Nảy', k: 'bounce', dur: 0.6 },
    spin: { label: 'Xoay 1 vòng', k: 'spin', dur: 0.8 },
    pop: { label: 'Bật', k: 'pop', dur: 0.45 },
    'fly-out': { label: 'Bay ra rồi về', k: 'flyout', dur: 0.9 },
  },
  press: {
    none: { label: 'Không' },
    shrink: { label: 'Nhấn xuống (thu nhỏ)', s: 0.86 },
    down: { label: 'Nhấn lõm', ty: 3, s: 0.96 },
    'tilt-right': { label: 'Nghiêng phải', r: 10 },
    'slide-right': { label: 'Đẩy phải', tx: 5 },
    'rotate-90': { label: 'Xoay 90°', r: 90, fixed: true },
  },
  loop: {
    none: { label: 'Không' },
    float: { label: 'Bồng bềnh', k: 'float', dur: 3.2 },
    bob: { label: 'Nhún', k: 'bob', dur: 1.6 },
    sway: { label: 'Đung đưa', k: 'sway', dur: 3.6 },
    pulse: { label: 'Đập nhẹ', k: 'pulse', dur: 2 },
    heartbeat: { label: 'Nhịp tim', k: 'heartbeat', dur: 1.4 },
    blink: { label: 'Nhấp nháy', k: 'blink', dur: 1.2 },
    twinkle: { label: 'Lấp lánh', k: 'twinkle', dur: 2.4 },
    'spin-slow': { label: 'Xoay chậm', k: 'spin', dur: 8, ease: 'linear' },
    spin: { label: 'Xoay (đang tải)', k: 'spin', dur: 1, ease: 'linear' },
    wiggle: { label: 'Lắc lư', k: 'wiggle', dur: 1.8 },
    'drift-x': { label: 'Trôi ngang', k: 'driftx', dur: 3 },
    'drift-y': { label: 'Trôi dọc', k: 'drifty', dur: 1.2 },
    shake: { label: 'Rung lắc', k: 'shake', dur: 0.5 },
    roll: { label: 'Lăn qua lại', k: 'roll', dur: 0.8 },
  },
  enter: {
    none: { label: 'Không' },
    pop: { label: 'Bật ra', k: 'in-pop', dur: 0.5 },
    rise: { label: 'Trồi lên', k: 'in-rise', dur: 0.5 },
    drop: { label: 'Rơi xuống', k: 'in-drop', dur: 0.55 },
    fade: { label: 'Hiện dần', k: 'in-fade', dur: 0.5 },
    stamp: { label: 'Đóng dấu', k: 'in-stamp', dur: 0.4 },
    'swing-in': { label: 'Lắc vào', k: 'in-swing', dur: 0.7 },
    shake: { label: 'Rung lắc (lỗi)', k: 'shake', dur: 0.5 },
    'fly-away': { label: 'Bay đi', k: 'out-fly', dur: 0.6 },
  },
};

const EASE_SOFT = 'cubic-bezier(.45,0,.25,1)';

// keyframes tham số hoá: u = đơn vị dịch chuyển theo khung, a = biên độ theo motion
const KEYFRAMES = {
  wiggle: (u, a) => `0%,100%{transform:rotate(0)}25%{transform:rotate(${-6 * a}deg)}75%{transform:rotate(${6 * a}deg)}`,
  jelly: (u, a) => `0%,100%{transform:scale(1,1)}30%{transform:scale(${1 + 0.12 * a},${1 - 0.12 * a})}50%{transform:scale(${1 - 0.08 * a},${1 + 0.08 * a})}70%{transform:scale(${1 + 0.04 * a},${1 - 0.04 * a})}`,
  ring: (u, a) => `0%,100%{transform:rotate(0)}15%{transform:rotate(${14 * a}deg)}30%{transform:rotate(${-12 * a}deg)}45%{transform:rotate(${8 * a}deg)}60%{transform:rotate(${-5 * a}deg)}75%{transform:rotate(${2 * a}deg)}`,
  bounce: (u, a) => `0%,100%{transform:translateY(0)}40%{transform:translateY(${f(-6 * u * a)}px)}70%{transform:translateY(${f(1 * u * a)}px)}`,
  spin: () => 'from{transform:rotate(0)}to{transform:rotate(360deg)}',
  pop: (u, a) => `0%,100%{transform:scale(1)}50%{transform:scale(${1 + 0.18 * a})}`,
  flyout: (u) => `0%{transform:translate(0,0);opacity:1}45%{transform:translate(${f(14 * u)}px,${f(-14 * u)}px);opacity:0}46%{transform:translate(${f(-14 * u)}px,${f(14 * u)}px);opacity:0}100%{transform:translate(0,0);opacity:1}`,
  float: (u, a) => `0%,100%{transform:translateY(0)}50%{transform:translateY(${f(-3 * u * a)}px)}`,
  bob: (u, a) => `0%,100%{transform:translateY(0) scale(1,1)}50%{transform:translateY(${f(-2 * u * a)}px) scale(${1 + 0.02 * a},${1 - 0.02 * a})}`,
  sway: (u, a) => `0%,100%{transform:rotate(${-3 * a}deg)}50%{transform:rotate(${3 * a}deg)}`,
  pulse: (u, a) => `0%,100%{transform:scale(1)}50%{transform:scale(${1 + 0.06 * a})}`,
  heartbeat: (u, a) => `0%,40%,100%{transform:scale(1)}15%{transform:scale(${1 + 0.14 * a})}28%{transform:scale(${1 + 0.05 * a})}`,
  blink: () => '0%,100%{opacity:1}50%{opacity:.25}',
  twinkle: (u, a) => `0%,100%{transform:rotate(0) scale(1);opacity:1}50%{transform:rotate(${30 * a}deg) scale(.8);opacity:.7}`,
  driftx: (u, a) => `0%,100%{transform:translateX(0)}50%{transform:translateX(${f(3 * u * a)}px)}`,
  drifty: (u, a) => `0%,100%{transform:translateY(0)}50%{transform:translateY(${f(3 * u * a)}px)}`,
  'in-pop': () => '0%{transform:scale(0);opacity:0}70%{transform:scale(1.12);opacity:1}100%{transform:scale(1)}',
  'in-rise': (u) => `0%{transform:translateY(${f(12 * u)}px);opacity:0}100%{transform:translateY(0);opacity:1}`,
  'in-drop': (u) => `0%{transform:translateY(${f(-14 * u)}px);opacity:0}70%{transform:translateY(${f(2 * u)}px);opacity:1}100%{transform:translateY(0)}`,
  'in-fade': () => 'from{opacity:0}to{opacity:1}',
  'in-stamp': () => '0%{transform:scale(1.6);opacity:0}60%{transform:scale(.94);opacity:1}100%{transform:scale(1)}',
  'in-swing': () => '0%{transform:rotate(-25deg);opacity:0}60%{transform:rotate(8deg);opacity:1}100%{transform:rotate(0)}',
  shake: (u) => `0%,100%{transform:translateX(0)}20%,60%{transform:translateX(${f(-2.5 * u)}px)}40%,80%{transform:translateX(${f(2.5 * u)}px)}`,
  roll: (u, a) => `0%,100%{transform:translateX(0) rotate(0)}25%{transform:translateX(${f(1.5 * u * a)}px) rotate(${2 * a}deg)}75%{transform:translateX(${f(-1.5 * u * a)}px) rotate(${-2 * a}deg)}`,
  'out-fly': (u) => `0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(${f(18 * u)}px,${f(-18 * u)}px) scale(.4);opacity:0}`,
  draw: () => 'to{stroke-dashoffset:0}',
};

// ---------- tiện ích ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f = (v) => +Number(v).toFixed(3);
const num = (v) => (typeof v === 'number' ? f(v) : v);
export const slug = (s) => String(s || 'icon').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'icon';
const cssId = (s) => String(s).replace(/[^a-zA-Z0-9_-]/g, '_');
const vbOf = (vb) => String(vb).split(/[\s,]+/).map(Number);

function paint(v, colors, resolved) {
  if (v === undefined || v === null) return undefined;
  if (v === 'none' || v === 'transparent') return 'none';
  if (Object.prototype.hasOwnProperty.call(colors, v)) return resolved ? colors[v] : `var(--ci-${v})`;
  if (ACCENTS[v]) return ACCENTS[v];
  return v;
}

/** Ngôi sao 4 cánh (sparkle) */
export function sparklePath(cx, cy, r) {
  const i = r * 0.22;
  return `M${f(cx)} ${f(cy - r)}L${f(cx + i)} ${f(cy - i)}L${f(cx + r)} ${f(cy)}L${f(cx + i)} ${f(cy + i)}L${f(cx)} ${f(cy + r)}L${f(cx - i)} ${f(cy + i)}L${f(cx - r)} ${f(cy)}L${f(cx - i)} ${f(cy - i)}Z`;
}

function shapeToSvg(sh, ctx) {
  const { colors, resolved, cls, line, sw: defSw, motion } = ctx;
  const t = sh.t || sh.type;
  const strokeOnly = line || t === 'line' || t === 'polyline' || sh.draw || (t === 'path' && sh.stroke !== undefined && sh.stroke !== 'none' && sh.fill === undefined);
  const fillTok = sh.fill !== undefined ? sh.fill : t === 'text' ? 'k' : strokeOnly ? 'none' : 'p';
  const strokeTok = sh.stroke !== undefined ? sh.stroke : (line && t !== 'text') || (!line && strokeOnly) ? 'k' : undefined;
  const style = [];
  const fill = paint(fillTok, colors, resolved);
  if (fill !== undefined) style.push(`fill:${fill}`);
  const stroke = paint(strokeTok, colors, resolved);
  if (stroke && stroke !== 'none') {
    style.push(`stroke:${stroke}`, `stroke-width:${sh.sw ?? defSw}`, `stroke-linecap:${sh.cap || 'round'}`, `stroke-linejoin:${sh.join || 'round'}`);
    if (sh.dash && !sh.draw) style.push(`stroke-dasharray:${sh.dash}`);
  }
  if (sh.op !== undefined) style.push(`opacity:${sh.op}`);
  const classes = [];
  const extra = [];
  if (sh.draw && !ctx.static) {
    classes.push(`${cls}-draw`);
    extra.push('pathLength="1"');
    style.push('stroke-dasharray:1', 'stroke-dashoffset:1', `animation:${cls}-draw ${f((sh.drawDur ?? 0.7) * motion.dur)}s ${EASE_SOFT} ${sh.drawDelay ?? 0}s forwards`);
  }
  if (ctx.sd && !ctx.static && !sh.draw && stroke && stroke !== 'none') {
    classes.push(`${cls}-sd`);
    extra.push('pathLength="1"');
    style.push('stroke-dasharray:1', 'stroke-dashoffset:1');
  }
  if (sh.cls) classes.push(...String(sh.cls).split(/\s+/));
  const common = `${classes.length ? ` class="${esc(classes.join(' '))}"` : ''} style="${esc(style.join(';'))}"${sh.transform ? ` transform="${esc(sh.transform)}"` : ''}${extra.length ? ' ' + extra.join(' ') : ''}`;
  switch (t) {
    case 'rect': return `<rect x="${num(sh.x ?? 0)}" y="${num(sh.y ?? 0)}" width="${num(sh.w ?? sh.width ?? 10)}" height="${num(sh.h ?? sh.height ?? 10)}"${sh.rx ? ` rx="${num(sh.rx)}"` : ''}${common}/>`;
    case 'circle': return `<circle cx="${num(sh.cx ?? 0)}" cy="${num(sh.cy ?? 0)}" r="${num(sh.r ?? 5)}"${common}/>`;
    case 'ellipse': return `<ellipse cx="${num(sh.cx ?? 0)}" cy="${num(sh.cy ?? 0)}" rx="${num(sh.rx ?? 5)}" ry="${num(sh.ry ?? 3)}"${common}/>`;
    case 'line': return `<line x1="${num(sh.x1 ?? 0)}" y1="${num(sh.y1 ?? 0)}" x2="${num(sh.x2 ?? 10)}" y2="${num(sh.y2 ?? 0)}"${common}/>`;
    case 'polygon': return `<polygon points="${esc(sh.points || '')}"${common}/>`;
    case 'polyline': return `<polyline points="${esc(sh.points || '')}"${common}/>`;
    case 'path': return `<path d="${esc(sh.d || '')}"${common}/>`;
    case 'star': case 'sparkle': return `<path d="${sparklePath(sh.cx ?? 0, sh.cy ?? 0, sh.r ?? 8)}"${common}/>`;
    case 'text': {
      const ts = [`font-size:${sh.size ?? 10}px`, `font-weight:${sh.weight ?? 800}`, `text-anchor:${sh.anchor || 'middle'}`, "font-family:ui-rounded,'Nunito','Segoe UI',system-ui,sans-serif"];
      return `<text x="${num(sh.x ?? 0)}" y="${num(sh.y ?? 0)}"${common.replace('style="', `style="${ts.join(';')};`)}>${esc(sh.text ?? '')}</text>`;
    }
    case 'g': case 'group':
      return `<g${sh.transform ? ` transform="${esc(sh.transform)}"` : ''}${sh.op !== undefined ? ` opacity="${sh.op}"` : ''}>${(sh.shapes || []).map((s) => shapeToSvg(s, ctx)).join('')}</g>`;
    default: return `<!-- shape không hỗ trợ: ${esc(t)} -->`;
  }
}

/** Chuẩn hoá spec: điền mặc định */
export function normalize(spec) {
  const s = JSON.parse(JSON.stringify(spec || {}));
  s.name = s.name || 'Icon mới';
  s.id = s.id || slug(s.concept && s.slot ? `${s.concept}-${s.slot}` : s.name);
  if (s.concept) s.concept = slug(s.concept);
  s.layers = Array.isArray(s.layers) ? s.layers : [];
  s.layers.forEach((l, i) => { l.id = cssId(l.id || `l${i + 1}`); l.anim = l.anim || {}; });
  return s;
}

/**
 * Áp phong cách + slot lên spec -> spec hiệu lực (có mode, motion, sw…).
 * Nếu có style (icon thuộc project): texture/shadow/motion/render bị KHOÁ theo phong cách — AI không tự đổi được.
 */
export function effective(spec, style) {
  const s = normalize(spec);
  const slot = SLOTS[s.slot];
  const st = style ? mergeStyle(style) : null;
  s.mode = st ? slotMode(st, s.slot) : spec.mode || (slot?.mode === 'line' ? 'line' : 'craft');
  if (!RENDERS[s.mode]) s.mode = 'craft';
  s.viewBox = spec.viewBox || slot?.viewBox || VIEWBOX;
  s.palette = spec.palette || st?.palette || 'info';
  s.accent1 = spec.accent1 || st?.accent1 || 'yellow';
  s.accent2 = spec.accent2 || st?.accent2 || 'red';
  if (st) {
    s.grain = s.mode === 'craft' && st.texture !== 'none';
    s.shadow = s.mode === 'craft' && st.shadow !== 'none';
  } else {
    s.grain = s.mode === 'craft' && spec.grain !== false;
    s.shadow = s.mode === 'craft' && spec.shadow !== false;
  }
  if (s.mode === 'line' || slot?.backdrop === false) delete s.backdrop;
  s.motion = MOTION[st?.motion || spec.motion] || MOTION.playful;
  s.speed = slot?.speed ?? 1;
  s.sw = st?.stroke?.width ?? 2;
  return s;
}

function backdropLayers(s) {
  const b = s.backdrop;
  if (!b) return [];
  const [, , vw, vh] = vbOf(s.viewBox);
  const out = [];
  if (b.circle !== false) {
    const c = typeof b.circle === 'object' ? b.circle : {};
    const r = c.r ?? vh * 0.47;
    out.push({ id: 'bd-sun', origin: '50% 50%', shapes: [{ t: 'circle', cx: c.cx ?? vw - r - 2, cy: c.cy ?? vh - r - 2, r, fill: c.fill || 'm', op: c.op ?? 0.62 }], anim: { hover: c.hover || 'grow', loop: c.loop } });
  }
  if (b.star !== false) {
    const st = typeof b.star === 'object' ? b.star : {};
    out.push({ id: 'bd-star', origin: '50% 50%', shapes: [{ t: 'star', cx: st.cx ?? vw * 0.36, cy: st.cy ?? vh * 0.14, r: st.r ?? 6.5, fill: st.fill || 'a1' }], anim: { hover: st.hover || 'star-spin', loop: st.loop ?? 'twinkle' } });
  }
  return out;
}

function tfString(p, u, a) {
  const amp = p.fixed ? 1 : a;
  const parts = [];
  if (p.tx || p.ty) parts.push(`translate(${f((p.tx || 0) * u * amp)}px,${f((p.ty || 0) * u * amp)}px)`);
  if (p.r) parts.push(`rotate(${f(p.r * amp)}deg)`);
  if (p.s || p.sx !== undefined || p.sy !== undefined) {
    const k = p.s ? 1 + (p.s - 1) * amp : 1;
    parts.push(`scale(${f(k * (p.sx ?? 1))},${f(k * (p.sy ?? 1))})`);
  }
  return parts.join(' ') || 'none';
}

// ---------- trạng thái (icon action: init -> loading -> done [-> error]) ----------
export const STATES = ['init', 'loading', 'done', 'error'];
export const isStateful = (s) => (s?.layers || []).some((l) => l.states || l.showIn);
function stateCfg(l, st) {
  const c = { ...(l.states?.[st] || {}) };
  if (l.showIn && c.show === undefined) c.show = l.showIn.includes(st);
  return c;
}
function poseOf(p) {
  if (!p) return null;
  if (typeof p === 'string') return ANIM.hover[p] || ANIM.press[p] || null;
  return p;
}
function layerBox(l) {
  let b = null;
  const walk = (arr) => (arr || []).forEach((sh) => {
    if ((sh.t === 'g' || sh.t === 'group') && !sh.transform) return walk(sh.shapes);
    if (sh.transform) return;
    const x = bbox(sh);
    if (!x || !x.every(Number.isFinite)) return;
    b = b ? [Math.min(b[0], x[0]), Math.min(b[1], x[1]), Math.max(b[2], x[2]), Math.max(b[3], x[3])] : x;
  });
  walk(l.shapes);
  return b;
}
/** transform SVG tĩnh tương đương pose CSS (dùng cho ảnh PNG theo trạng thái) */
function staticPose(l, pose, vb) {
  const [vx, vy, vw, vh] = vb;
  const b = layerBox(l) || [vx, vy, vx + vw, vy + vh];
  const [px, py] = String(l.origin || '50% 100%').split(/\s+/).map((v) => parseFloat(v) / 100);
  const ox = b[0] + (b[2] - b[0]) * (Number.isFinite(px) ? px : 0.5), oy = b[1] + (b[3] - b[1]) * (Number.isFinite(py) ? py : 1);
  const k = pose.s ?? 1;
  return `translate(${f(ox + (pose.tx || 0))} ${f(oy + (pose.ty || 0))}) rotate(${f(pose.r || 0)}) scale(${f(k * (pose.sx ?? 1))} ${f(k * (pose.sy ?? 1))}) translate(${f(-ox)} ${f(-oy)})`;
}

/**
 * Render -> { svg, css, id, cls, spec }
 * opts.style: phong cách project · opts.resolved: màu hex inline (PNG) · opts.dark · opts.inlineStyle
 * opts.size: width cho thẻ svg · opts.static: bỏ animation · opts.title
 */
export function render(spec, opts = {}) {
  const s = effective(spec, opts.style);
  const cls = `ci-${cssId(s.id)}`;
  const line = s.mode === 'line';
  const colors = resolveColors(s, { dark: opts.dark, resolved: opts.resolved });
  const [, , vw] = vbOf(s.viewBox);
  const u = Math.max(0.4, Math.min(1, vw / 60)); // đơn vị dịch chuyển theo khung
  const M = s.motion;
  const ctx = { colors, resolved: !!opts.resolved, cls, line, sw: s.sw, motion: M, static: !!opts.static };
  const layers = [...backdropLayers(s), ...s.layers];
  const filterId = `${cls}-grain`;

  const stateful = isStateful(s);
  const curState = opts.state || (stateful && opts.static ? 'init' : null);
  const HOST = ':where(.ci-hover,a,button,[role="button"],label)';
  // icon có trạng thái: hover/press chỉ chạy ở trạng thái init
  const C = stateful ? `.${cls}:where(:not([data-state]),[data-state="init"])` : `.${cls}`;
  const H = (sel) => [`${C}:hover ${sel}`, `${HOST}:hover ${C} ${sel}`, `${C}.is-hover ${sel}`].join(',');
  const P = (sel) => [`${C}:active ${sel}`, `${HOST}:active ${C} ${sel}`, `${C}.is-press ${sel}`].join(',');
  const S = (st, sel) => (st === 'init' ? `.${cls}:not([data-state]) ${sel},.${cls}[data-state="init"] ${sel}` : `.${cls}[data-state="${st}"] ${sel}`);
  const B = (sel) => [`[aria-busy="true"] .${cls} ${sel}`, `.${cls}.is-busy ${sel}`].join(',');
  const css = [];
  const kfUsed = new Set();
  const varDecl = Object.entries(colors).map(([k, v]) => `--ci-${k}:${v}`).join(';');
  const shadow = s.shadow ? `;filter:drop-shadow(1.5px 2.5px 0 ${mix(colors.s, '#ffffff', 0.34)}aa)` : '';
  css.push(line
    ? `.${cls}{${varDecl};display:inline-block;vertical-align:middle;overflow:visible;flex:none}`
    : `.${cls}{${varDecl};display:block;overflow:visible${shadow}}`);
  css.push(`.${cls} .L,.${cls} .Ls,.${cls} .Lp,.${cls} .Le{transform-box:fill-box}`);

  const body = layers.map((l) => {
    const lid = cssId(l.id);
    const a = l.anim || {};
    const base = `.${cls} .L-${lid}`;
    css.push(`${base},${base} .Ls,${base} .Lp,${base} .Le{transform-origin:${l.origin || '50% 100%'}}`);
    if (!opts.static) {
      const trDur = f((a.hoverDur ?? 0.6) * M.dur * s.speed);
      const hv = ANIM.hover[a.hover];
      const pr = ANIM.press[a.press];
      if ((hv && !hv.k && a.hover !== 'none') || (pr && a.press !== 'none')) css.push(`${base}{transition:transform ${trDur}s ${M.ease}}`);
      if (hv && hv.k) {
        kfUsed.add(hv.k);
        css.push(`${H(`.L-${lid}`)}{animation:${cls}-${hv.k} ${f((a.hoverDur ?? hv.dur) * M.dur * s.speed)}s ${EASE_SOFT} both}`);
      } else if (hv && a.hover !== 'none') {
        css.push(`${H(`.L-${lid}`)}{transform:${tfString(hv, u, M.amp)}}`);
      }
      if (pr && a.press !== 'none') {
        css.push(`${P(`.L-${lid}`)}{transform:${tfString(pr, u, M.amp)};transition-duration:${f(0.15 * M.dur)}s}`);
      }
      const lp = ANIM.loop[a.loop];
      if (lp && lp.k) {
        kfUsed.add(lp.k);
        const decl = `animation:${cls}-${lp.k} ${a.loopDur ?? lp.dur}s ${lp.ease || EASE_SOFT} ${a.loopDelay ?? 0}s infinite`;
        if (a.loopOn === 'hover') css.push(`${H(`.L-${lid} .Lp`)}{${decl}}`);
        else if (a.loopOn === 'busy') css.push(`${B(`.L-${lid} .Lp`)}{${decl}}`);
        else css.push(`${base} .Lp{${decl}}`);
      }
      const en = ANIM.enter[a.enter];
      if (en && en.k) {
        kfUsed.add(en.k);
        const decl = `animation:${cls}-${en.k} ${f((a.enterDur ?? en.dur) * M.dur)}s ${M.ease} ${a.enterDelay ?? 0}s both`;
        if (a.enterOn === 'hover') css.push(`${H(`.L-${lid} .Le`)}{${decl}}`);
        else css.push(`${base} .Le{${decl}}`);
      }
    }
    let hasDraw = false;
    if (stateful && !opts.static) {
      for (const st of STATES) {
        const c = stateCfg(l, st);
        if (!Object.keys(c).length) continue;
        const decl = [];
        if (c.show !== undefined) decl.push(`opacity:${c.show ? 1 : 0}`);
        const pz = poseOf(c.pose);
        decl.push(`transform:${pz ? tfString(pz, 1, 1) : 'none'}`);
        const d = f((c.dur ?? 0.45) * M.dur);
        const dl = c.delay ?? 0;
        decl.push(`transition:transform ${d}s ${c.ease === 'soft' ? EASE_SOFT : M.ease} ${dl}s,opacity ${f(Math.min(d, 0.25))}s ease ${dl}s`);
        css.push(`${S(st, `.L-${lid} .Ls`)}{${decl.join(';')}}`);
        const lp = ANIM.loop[c.loop];
        if (lp && lp.k) { kfUsed.add(lp.k); css.push(`${S(st, `.L-${lid} .Lp`)}{animation:${cls}-${lp.k} ${c.loopDur ?? lp.dur}s ${lp.ease || EASE_SOFT} ${c.loopDelay ?? dl}s infinite}`); }
        const en = ANIM.enter[c.enter];
        if (en && en.k) { kfUsed.add(en.k); css.push(`${S(st, `.L-${lid} .Le`)}{animation:${cls}-${en.k} ${f((c.enterDur ?? en.dur) * M.dur)}s ${M.ease} ${c.enterDelay ?? dl}s both}`); }
        if (c.draw) { hasDraw = true; kfUsed.add('draw'); css.push(`${S(st, `.L-${lid} .${cls}-sd`)}{animation:${cls}-draw ${f((c.drawDur ?? 0.5) * M.dur)}s ${EASE_SOFT} ${c.drawDelay ?? dl + 0.1}s forwards}`); }
      }
    }
    let staticAttr = '';
    if (stateful && opts.static) {
      const c = stateCfg(l, curState || 'init');
      if (c.show === false) return '';
      const pz = poseOf(c.pose);
      if (pz) staticAttr = ` transform="${staticPose(l, pz, vbOf(s.viewBox))}"`;
    }
    const inner = (l.shapes || []).map((sh) => shapeToSvg(sh, { ...ctx, sd: hasDraw })).join('');
    const tf = l.transform ? `<g transform="${esc(l.transform)}">${inner}</g>` : inner;
    return `<g class="L L-${lid}"${l.op !== undefined ? ` opacity="${l.op}"` : ''}><g class="Ls"${staticAttr}><g class="Lp"><g class="Le">${tf}</g></g></g></g>`;
  }).join('');

  if (!opts.static) {
    if (body.includes(`${cls}-draw`)) kfUsed.add('draw');
    for (const k of kfUsed) css.push(`@keyframes ${cls}-${k}{${KEYFRAMES[k](u, M.amp)}}`);
    css.push(`@media (prefers-reduced-motion:reduce){.${cls} *{animation:none!important;transition:none!important}.${cls} .${cls}-draw,.${cls}[data-state] .${cls}-sd{stroke-dashoffset:0!important}}`);
  }

  const grainDef = s.grain
    ? `<defs><filter id="${filterId}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.13 0" result="a"/><feFlood flood-color="${colors.k}"/><feComposite in2="a" operator="in" result="c"/><feComposite in="c" in2="SourceGraphic" operator="in" result="g"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="g"/></feMerge></filter></defs>`
    : '';
  const cssText = css.join('\n');
  const size = opts.size ?? (line ? SLOTS[s.slot]?.display || 24 : null);
  const sizeAttr = size ? ` width="${size}" height="${Math.round(size * vbRatio(s.viewBox))}"` : '';
  const styleTag = opts.inlineStyle ? `<style>${cssText}</style>` : '';
  const title = opts.title !== false ? `<title>${esc(s.name)}</title>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" data-ci="${esc(s.id)}" viewBox="${esc(s.viewBox)}"${sizeAttr} ${curState && !opts.static ? ` data-state="${curState}"` : ''}${stateful ? ' data-stateful=""' : ''} role="img" aria-label="${esc(s.name)}">${title}${styleTag}${grainDef}<g${s.grain ? ` filter="url(#${filterId})"` : ''}>${body}</g></svg>`;
  return { id: s.id, cls, svg, css: cssText, spec: s };
}

function vbRatio(vb) {
  const [, , w, h] = vbOf(vb);
  return w && h ? h / w : 0.75;
}

// ---------- xuất mã ----------
export const toSVG = (spec, opts = {}) => render(spec, { inlineStyle: true, ...opts }).svg;

export function toHTML(spec, opts = {}) {
  const r = render(spec, opts);
  return `<!-- ${r.spec.name} — hover lên a/button/label/.ci-hover chứa icon cũng kích hoạt; aria-busy="true" trên nút để chạy loop "busy" -->\n<style>\n${r.css}\n</style>\n${r.svg}`;
}

const pascal = (s) => slug(s).split('-').map((w) => w[0]?.toUpperCase() + w.slice(1)).join('').replace(/^[0-9]/, 'I$&') || 'Icon';
const noSize = (svg) => svg.replace(/^(<svg[^>]*?) width="[^"]*" height="[^"]*"/, '$1');

/** Đặt trạng thái lên <svg> không vẽ lại (giữ transition). Dùng chung cho React/Vue/web component. */
const APPLY_STATE = `function applyState(svg, state) {
  if (!svg) return;
  svg.classList.remove('is-hover', 'is-press', 'is-busy');
  if (!state) { svg.removeAttribute('data-state'); return; }
  if (['init', 'loading', 'done', 'error'].includes(state)) svg.setAttribute('data-state', state);
  else svg.classList.add('is-' + state);
}`;

export function toReact(spec, opts = {}) {
  const r = render(spec, opts);
  const name = pascal(r.spec.concept || r.spec.name) + pascal(r.spec.slot || '') + 'Icon';
  return `// ${r.spec.name} — React component (tự chèn CSS một lần)
// state: 'init' | 'loading' | 'done' | 'error' (icon action) hoặc 'hover' | 'press' | 'busy' (giữ trạng thái tương tác)
import { useEffect, useRef } from 'react';
const css = ${JSON.stringify(r.css)};
const svg = ${JSON.stringify(noSize(r.svg))};
let injected = false;
${APPLY_STATE}
export default function ${name}({ size = ${SLOTS[r.spec.slot]?.display || 120}, state, className = '', ...rest }) {
  const ref = useRef(null);
  if (typeof document !== 'undefined' && !injected) {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); injected = true;
  }
  useEffect(() => { applyState(ref.current?.querySelector('svg'), state); }, [state]);
  return <span ref={ref} className={className} style={{ display: 'inline-flex', width: size, lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: svg }} {...rest} />;
}
`;
}

export function toVue(spec, opts = {}) {
  const r = render(spec, opts);
  return `<!-- ${r.spec.name} — Vue SFC. state: init | loading | done | error | hover | press | busy -->
<template>
  <span ref="el" :style="{ display: 'inline-flex', width: size + 'px', lineHeight: 0 }" v-html="svg" />
</template>

<script setup>
import { ref, watch, onMounted } from 'vue';
const props = defineProps({ size: { type: Number, default: ${SLOTS[r.spec.slot]?.display || 120} }, state: String });
const el = ref(null);
const svg = ${JSON.stringify(noSize(r.svg))};
${APPLY_STATE}
onMounted(() => applyState(el.value?.querySelector('svg'), props.state));
watch(() => props.state, (s) => applyState(el.value?.querySelector('svg'), s));
</script>

<style>
${r.css}
</style>
`;
}

/**
 * Bundle web component <craft-icon name="concept" variant="toolbar|button|menu|card|hero|action" size="20">.
 * Không có variant -> tự chọn theo size. styleOf(spec) trả về phong cách của icon.
 */
export function toWebComponent(specs, styleOf = () => null) {
  const map = {};
  for (const sp of specs) {
    const r = render(sp, { style: styleOf(sp) });
    const name = r.spec.concept || r.id;
    const slot = r.spec.slot || 'card';
    (map[name] ||= {})[slot] = { svg: noSize(r.svg), css: r.css, label: r.spec.name };
  }
  const sizes = Object.fromEntries(Object.entries(SLOTS).map(([k, v]) => [k, v.sizes]));
  const display = Object.fromEntries(Object.entries(SLOTS).map(([k, v]) => [k, v.display]));
  const first = Object.keys(map)[0] || 'concept';
  return `/* craft-icon bundle — ${specs.length} icon.
   <script src="craft-icons.js"></script>
   <craft-icon name="${first}" variant="toolbar"></craft-icon>   (variant: ${Object.keys(SLOTS).join(' | ')})
   <craft-icon name="${first}" size="20"></craft-icon>            (bỏ variant: tự chọn theo size)
   Hover/press trên a, button, label, [data-ci-hover] chứa icon cũng kích hoạt; aria-busy="true" để chạy loop "busy".
   Icon action (3 trạng thái):
     el.state = 'loading' | 'done' | 'error' | 'init'      hoặc thuộc tính state="loading"
     await el.run(fetch(...))                               loading → done (hoặc error) → tự về init sau reset ms (mặc định 1800)
     <craft-icon name="gui-mail" variant="action" demo>     bấm phần tử cha để chạy thử chu trình */
(() => {
  const ICONS = ${JSON.stringify(map)};
  const SIZES = ${JSON.stringify(sizes)};
  const DISPLAY = ${JSON.stringify(display)};
  const STATES = ['init', 'loading', 'done', 'error'];
  const pick = (variants, want, size) => {
    if (want && variants[want]) return [want, variants[want]];
    const keys = Object.keys(variants);
    if (!size) return [keys[0], variants[keys[0]]];
    let best = keys[0], d = Infinity;
    for (const k of keys) { const dd = Math.min(...(SIZES[k] || [999]).map((x) => Math.abs(x - size))); if (dd < d) { d = dd; best = k; } }
    return [best, variants[best]];
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  class CraftIcon extends HTMLElement {
    static get observedAttributes() { return ['name', 'variant', 'size', 'state']; }
    connectedCallback() {
      this.render();
      const host = this.closest('[data-ci-hover], .ci-hover, a, button, label, [role="button"]') || this;
      const set = (c, on) => () => this._svg?.classList.toggle(c, on);
      this._ev = [['pointerenter', set('is-hover', true)], ['pointerleave', set('is-hover', false)], ['focusin', set('is-hover', true)], ['focusout', set('is-hover', false)],
        ['pointerdown', set('is-press', true)], ['pointerup', set('is-press', false)], ['pointerleave', set('is-press', false)],
        ['click', () => { if (this.hasAttribute('demo') && (!this._state || this._state === 'init')) this.run(Number(this.getAttribute('demo')) || 1600); }]];
      for (const [e, fn] of this._ev) host.addEventListener(e, fn);
      this._host = host;
      this._mo = new MutationObserver(() => {
        this._svg?.classList.toggle('is-busy', host.getAttribute('aria-busy') === 'true');
        const hs = host.getAttribute('data-ci-state'); if (hs) this.state = hs;
      });
      this._mo.observe(host, { attributes: true, attributeFilter: ['aria-busy', 'data-ci-state'] });
    }
    disconnectedCallback() {
      for (const [e, fn] of this._ev || []) this._host.removeEventListener(e, fn);
      this._mo?.disconnect();
    }
    attributeChangedCallback(attr, _, v) {
      if (!this.isConnected) return;
      if (attr === 'state') this.state = v; else this.render();
    }
    get state() { return this._state || 'init'; }
    set state(v) {
      this._state = v;
      if (!this._svg) return;
      if (!v || v === 'init') this._svg.removeAttribute('data-state'); else this._svg.setAttribute('data-state', v);
      if (STATES.includes(v)) this.dispatchEvent(new CustomEvent('statechange', { detail: v, bubbles: true }));
    }
    /** task: Promise | số ms. loading → done | error → init */
    async run(task, { reset = 1800 } = {}) {
      this.state = 'loading';
      try { await (typeof task === 'number' ? wait(task) : task); this.state = 'done'; }
      catch (e) { this.state = 'error'; }
      if (reset) { await wait(reset); this.state = 'init'; }
    }
    render() {
      const variants = ICONS[this.getAttribute('name')];
      const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
      if (!variants) { root.innerHTML = ''; return; }
      const [slot, ic] = pick(variants, this.getAttribute('variant'), Number(this.getAttribute('size')) || 0);
      const size = Number(this.getAttribute('size')) || DISPLAY[slot] || 24;
      root.innerHTML = '<style>:host{display:inline-flex;vertical-align:middle;line-height:0;width:' + size + 'px}svg{width:100%;height:auto}' + ic.css + '</style>' + ic.svg;
      this._svg = root.querySelector('svg');
      const st = this.getAttribute('state') || this._state;
      if (st && STATES.includes(st)) this.state = st; else if (st) this._svg.classList.add('is-' + st);
      if (this._host?.getAttribute?.('aria-busy') === 'true') this._svg.classList.add('is-busy');
    }
  }
  CraftIcon.icons = ICONS;
  if (!customElements.get('craft-icon')) customElements.define('craft-icon', CraftIcon);
})();
`;
}

// ---------- kiểm tra (lint) ----------
function countShapes(arr) {
  return (arr || []).reduce((n, sh) => n + ((sh.t === 'g' || sh.t === 'group') ? countShapes(sh.shapes) : 1), 0);
}
/** Các điểm (đầu mút + điều khiển) của path SVG, hỗ trợ lệnh tuyệt đối & tương đối. Cung tròn A xấp xỉ bằng đầu mút ± bán kính. */
function pathPoints(d) {
  const toks = d.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+\.?)(?:e-?\d+)?/g) || [];
  const pts = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0;
  const num = () => parseFloat(toks[i++]);
  const arity = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7, Z: 0 };
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
    const C = cmd.toUpperCase(), rel = cmd !== C;
    if (C === 'Z') { x = sx; y = sy; continue; }
    const n = arity[C];
    if (n === undefined || i + n > toks.length) break;
    const a = Array.from({ length: n }, num);
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'H') { x = a[0] + (rel ? x : 0); pts.push([x, y]); continue; }
    if (C === 'V') { y = a[0] + (rel ? y : 0); pts.push([x, y]); continue; }
    if (C === 'A') {
      const ex = a[5] + ox, ey = a[6] + oy;
      const r = Math.max(a[0], a[1]);
      const mx = (x + ex) / 2, my = (y + ey) / 2;
      pts.push([ex, ey], [mx, my]);
      // phần phồng của cung không vượt quá bán kính quanh trung điểm
      const half = Math.hypot(ex - x, ey - y) / 2;
      const bulge = Math.max(0, r - Math.sqrt(Math.max(0, r * r - half * half)));
      if (a[3] === 1) pts.push([mx - r, my - r], [mx + r, my + r]); else if (bulge) pts.push([mx - bulge, my - bulge], [mx + bulge, my + bulge]);
      x = ex; y = ey; continue;
    }
    for (let k = 0; k < n; k += 2) pts.push([a[k] + ox, a[k + 1] + oy]);
    x = a[n - 2] + ox; y = a[n - 1] + oy;
    if (C === 'M') { sx = x; sy = y; cmd = rel ? 'l' : 'L'; }
  }
  return pts;
}

function bbox(sh) {
  const t = sh.t || sh.type;
  const sw = (sh.sw ?? 0) / 2;
  switch (t) {
    case 'rect': return [sh.x ?? 0, sh.y ?? 0, (sh.x ?? 0) + (sh.w ?? 10), (sh.y ?? 0) + (sh.h ?? 10)];
    case 'circle': case 'star': case 'sparkle': { const r = (sh.r ?? 5) + sw; return [sh.cx - r, sh.cy - r, sh.cx + r, sh.cy + r]; }
    case 'ellipse': return [sh.cx - sh.rx, sh.cy - sh.ry, sh.cx + sh.rx, sh.cy + sh.ry];
    case 'line': return [Math.min(sh.x1, sh.x2) - sw, Math.min(sh.y1, sh.y2) - sw, Math.max(sh.x1, sh.x2) + sw, Math.max(sh.y1, sh.y2) + sw];
    case 'polygon': case 'polyline': {
      const n = String(sh.points || '').split(/[\s,]+/).filter(Boolean).map(Number);
      const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
      return xs.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : null;
    }
    case 'path': {
      const pts = pathPoints(String(sh.d || ''));
      if (!pts.length) return null;
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      return [Math.min(...xs) - sw, Math.min(...ys) - sw, Math.max(...xs) + sw, Math.max(...ys) + sw];
    }
    default: return null;
  }
}

/**
 * Kiểm tra spec. opts.style: phong cách project (bật lint phong cách). Trả về mảng cảnh báo (rỗng = ổn).
 */
export function validate(spec, opts = {}) {
  const w = [];
  if (!spec || typeof spec !== 'object') return ['spec phải là object'];
  if (!spec.name) w.push('thiếu "name"');
  if (spec.slot && !SLOTS[spec.slot]) w.push(`slot "${spec.slot}" không tồn tại — dùng: ${Object.keys(SLOTS).join(', ')}`);
  if (spec.palette && typeof spec.palette === 'string' && !PALETTES[spec.palette]) w.push(`palette "${spec.palette}" không tồn tại — dùng: ${Object.keys(PALETTES).join(', ')}`);
  const st = opts.style ? mergeStyle(opts.style) : null;
  if (st?.palettes && spec.palette && typeof spec.palette === 'string' && !st.palettes.includes(spec.palette)) w.push(`palette "${spec.palette}" không thuộc phong cách này — chỉ dùng: ${st.palettes.join(', ')}`);
  if (!Array.isArray(spec.layers) || !spec.layers.length) { w.push('cần ít nhất 1 layer trong "layers"'); return w; }
  const okShapes = ['rect', 'circle', 'ellipse', 'line', 'polygon', 'polyline', 'path', 'star', 'sparkle', 'text', 'g', 'group'];
  const ids = new Set();
  const slot = SLOTS[spec.slot];
  const eff = effective(spec, opts.style);
  const [vx, vy, vw, vh] = vbOf(eff.viewBox);
  const margin = vw <= 24 ? 1 : vw <= 48 ? 1.5 : 2;
  let shapes = 0, hasText = false, loops = 0, rawHex = 0;
  spec.layers.forEach((l, i) => {
    const name = l.id || `layers[${i}]`;
    if (l.id && ids.has(l.id)) w.push(`layer id "${l.id}" bị trùng`);
    ids.add(l.id);
    if (!Array.isArray(l.shapes) || !l.shapes.length) w.push(`${name}: không có shapes`);
    const a = l.anim || {};
    for (const kind of ['hover', 'press', 'loop', 'enter']) {
      if (a[kind] && !ANIM[kind][a[kind]]) w.push(`${name}: anim.${kind} "${a[kind]}" không tồn tại — dùng: ${Object.keys(ANIM[kind]).join(', ')}`);
    }
    if (a.loop && a.loop !== 'none') loops++;
    if (slot) {
      if (a.loop && a.loop !== 'none') {
        if (slot.loop === 'none') w.push(`${name}: slot ${spec.slot} không dùng loop — bỏ anim.loop`);
        if (slot.loop === 'hover' && a.loopOn !== 'hover') w.push(`${name}: slot ${spec.slot} chỉ loop khi hover — đặt anim.loopOn = "hover"`);
        if (slot.loop === 'busy' && !['busy', 'hover'].includes(a.loopOn)) w.push(`${name}: slot ${spec.slot} chỉ loop khi nút đang tải — đặt anim.loopOn = "busy"`);
      }
      if (a.enter && a.enter !== 'none' && slot.enter === false) w.push(`${name}: slot ${spec.slot} không dùng animation xuất hiện — bỏ anim.enter`);
      if (a.hover && slot.hover && !slot.hover.includes(a.hover)) w.push(`${name}: hover "${a.hover}" quá mạnh cho ${spec.slot} — dùng một trong: ${slot.hover.join(', ')}`);
      if (a.press && slot.press === false) w.push(`${name}: slot ${spec.slot} không cần press`);
      if (a.loop && a.loop !== 'none' && slot.loop === 'state') w.push(`${name}: slot ${spec.slot} chỉ loop trong trạng thái — chuyển sang states.loading.loop`);
    }
    if (l.showIn && (!Array.isArray(l.showIn) || l.showIn.some((x) => !STATES.includes(x)))) w.push(`${name}: showIn phải là mảng trong ${STATES.join(', ')}`);
    for (const [st, c] of Object.entries(l.states || {})) {
      if (!STATES.includes(st)) { w.push(`${name}: trạng thái "${st}" không tồn tại — dùng: ${STATES.join(', ')}`); continue; }
      if (typeof c.pose === 'string' && !poseOf(c.pose)) w.push(`${name}.states.${st}: pose "${c.pose}" không tồn tại — dùng tên hover/press hoặc object {tx,ty,r,s,sx,sy}`);
      if (c.enter && !ANIM.enter[c.enter]) w.push(`${name}.states.${st}: enter "${c.enter}" không tồn tại — dùng: ${Object.keys(ANIM.enter).join(', ')}`);
      if (c.loop && !ANIM.loop[c.loop]) w.push(`${name}.states.${st}: loop "${c.loop}" không tồn tại — dùng: ${Object.keys(ANIM.loop).join(', ')}`);
      if (c.loop && st !== 'loading' && c.loop !== 'none') w.push(`${name}.states.${st}: loop nên chỉ dùng ở loading (trạng thái chờ)`);
    }
    const walk = (arr, path, inTransform) => (arr || []).forEach((sh, j) => {
      const t = sh.t || sh.type;
      const p = `${path}[${j}]`;
      if (!okShapes.includes(t)) w.push(`${p}: loại shape "${t}" không hỗ trợ`);
      if (t === 'g' || t === 'group') return walk(sh.shapes, `${p}.shapes`, inTransform || !!sh.transform);
      shapes++;
      if (t === 'text') hasText = true;
      for (const k of ['fill', 'stroke']) if (typeof sh[k] === 'string' && /^#|^rgb/.test(sh[k])) rawHex++;
      if (slot && eff.mode === 'line') {
        const swv = sh.sw ?? eff.sw;
        const px = (swv * slot.display) / vw;
        if (px < slot.minStrokePx && sh.stroke !== 'none') w.push(`${p}: nét ${swv} chỉ ≈${px.toFixed(2)}px ở cỡ ${slot.display}px — tối thiểu ${slot.minStrokePx}px`);
      }
      if (!inTransform && !sh.transform) {
        const b = bbox(sh);
        if (b && b.every(Number.isFinite) && (b[0] < vx + margin - 0.01 || b[1] < vy + margin - 0.01 || b[2] > vx + vw - margin + 0.01 || b[3] > vy + vh - margin + 0.01)) {
          w.push(`${p}: (${t}) vượt lề an toàn ${margin} của khung ${vw}×${vh} — bóng/nét có thể bị cắt`);
        }
      }
    });
    walk(l.shapes, `${name}.shapes`, !!l.transform);
  });
  if (slot) {
    if (shapes > slot.maxShapes) w.push(`có ${shapes} hình — slot ${spec.slot} chỉ nên ≤ ${slot.maxShapes}; bỏ chi tiết thừa`);
    if (spec.layers.length > slot.maxLayers) w.push(`có ${spec.layers.length} layer — slot ${spec.slot} chỉ nên ≤ ${slot.maxLayers}`);
    if (hasText && !slot.text) w.push(`slot ${spec.slot} không dùng chữ — thay bằng hình`);
    if (spec.backdrop && (slot.backdrop === false || eff.mode === 'line')) w.push(`slot ${spec.slot} không dùng backdrop`);
    if (slot.loop === 'any' && loops > Math.max(2, Math.ceil(spec.layers.length / 2)) && spec.slot !== 'hero') w.push(`có ${loops} layer loop — giữ tối đa 1–2 chi tiết loop để không rối`);
  }
  if (slot?.stateful && !isStateful(spec)) w.push(`slot ${spec.slot} cần icon có trạng thái: thêm "states" hoặc "showIn" cho các layer (init → loading → done)`);
  if (isStateful(spec)) {
    const ls = spec.layers;
    const changes = (st) => ls.some((l) => { const c = stateCfg(l, st), i = stateCfg(l, 'init'); return c.pose || c.loop || c.enter || c.draw || (c.show ?? true) !== (i.show ?? true); });
    if (!changes('loading')) w.push('trạng thái loading chưa có thay đổi nào — cần biến đổi vật thể (pose/show) và 1 chuyển động lặp (states.loading.loop)');
    if (!ls.some((l) => { const c = stateCfg(l, 'loading'); return c.loop && c.loop !== 'none'; })) w.push('loading nên có 1 chuyển động lặp nhẹ để người dùng biết đang xử lý');
    if (!ls.some((l) => stateCfg(l, 'done').show === true && stateCfg(l, 'init').show === false)) w.push('done nên có dấu hiệu riêng chỉ hiện khi xong (vd dấu ✓ với showIn ["done"] và states.done.draw)');
  }
  if (st && rawHex) w.push(`dùng ${rawHex} mã màu tự do (#hex/rgb) — hãy dùng token (p, m, d, k, k2, a1, a2) để icon ăn theo phong cách`);
  return w;
}

// ---------- hướng dẫn (nguồn duy nhất cho MCP instructions, get_icon_guide, brief) ----------
const listAnim = (o) => Object.entries(o).map(([k, v]) => `${k} (${v.label})`).join(', ');

export function slotRulesText(slotKey, style) {
  const s = SLOTS[slotKey];
  if (!s) return '';
  const mode = style ? slotMode(style, slotKey) : s.mode === 'line' ? 'line' : 'craft';
  return `### Slot "${slotKey}" — ${s.label}
- Khung: viewBox "${s.viewBox}", hiển thị ${s.sizes.join('/')}px (kiểm tra ở ${s.display}px). Kiểu render: ${mode} (${RENDERS[mode]?.desc}).
- Ngân sách: ≤ ${s.maxShapes} hình, ≤ ${s.maxLayers} layer, nét ≥ ${s.minStrokePx}px ở cỡ hiển thị${s.text ? '' : ', không chữ'}${s.backdrop === false ? ', không backdrop' : ''}.
- Loop: ${{ none: 'không dùng', hover: 'chỉ khi hover (loopOn "hover")', busy: 'chỉ khi nút đang tải (loopOn "busy")', any: 'được, tiết chế', state: 'chỉ trong trạng thái (states.loading.loop)' }[s.loop]}. Animation xuất hiện: ${s.enter === false ? 'không' : 'có'}. Press: ${s.press ? 'có (anim.press)' : 'không'}.
${s.hover ? `- Hover được phép: ${s.hover.join(', ')}\n` : ''}${s.rules.map((r) => `- ${r}`).join('\n')}`;
}

export function styleText(style) {
  const st = mergeStyle(style);
  return `### Phong cách "${st.name}"
- Render mặc định: ${st.render} (${RENDERS[st.render]?.desc}); theo slot: ${Object.entries(st.renderBySlot).map(([k, v]) => `${k}=${v}`).join(', ') || '—'}.
- Palette mặc định: ${typeof st.palette === 'string' ? st.palette : 'tuỳ chỉnh'}${st.palettes ? `; được dùng: ${st.palettes.join(', ')}` : '; được dùng mọi palette'}. Accent: ${st.accent1}, ${st.accent2}.
- Nét: ${st.stroke.width}. Bề mặt: ${st.texture === 'none' ? 'phẳng' : 'vân giấy'}, bóng: ${st.shadow === 'none' ? 'không' : 'lệch cứng'} (khoá — tự áp, không cần khai báo).
- Chuyển động: ${st.motion} — ${MOTION[st.motion]?.desc} (khoá — tự nhân vào thời lượng/biên độ).${st.notes ? `\n- Ghi chú phong cách: ${st.notes}` : ''}`;
}

export function guide() {
  return `# craft-icon — định dạng spec

Hệ thống: **Phong cách (project) × Slot (vị trí) × Concept (ý nghĩa)**. Icon thuộc 1 project, có "slot" và "concept".
Cùng concept ở các slot khác nhau phải dùng CÙNG hình ảnh (metaphor), chỉ khác mức chi tiết.

\`\`\`jsonc
{
  "name": "Hộp thư",               // tên hiển thị
  "concept": "inbox",              // khoá ý nghĩa (dùng chung giữa các slot)
  "slot": "menu",                  // ${Object.keys(SLOTS).join(' | ')} — quyết định viewBox, kiểu render, ngân sách
  "palette": "info",               // ${Object.keys(PALETTES).join(' | ')} (craft/flat); line dùng currentColor
  "accent1": "yellow", "accent2": "red",   // ${Object.keys(ACCENTS).join(' | ')} hoặc #hex
  "backdrop": {"circle": true, "star": true},  // craft/flat ở card/menu/hero (tuỳ chọn)
  "layers": [                      // vẽ theo thứ tự, layer sau nằm trên. Mỗi PHẦN CHUYỂN ĐỘNG = 1 layer
    {
      "id": "lid", "origin": "0% 100%",      // transform-origin theo bbox của layer
      "transform": "rotate(-6 36 22)",       // transform tĩnh (tuỳ chọn)
      "anim": {
        "hover": "lift-tilt",      // ${listAnim(ANIM.hover)}
        "press": "shrink",         // ${listAnim(ANIM.press)}
        "loop": "float",           // ${listAnim(ANIM.loop)}
        "loopOn": "always",        // always | hover | busy (nút có aria-busy="true")
        "enter": "pop",            // ${listAnim(ANIM.enter)}
        "enterDelay": 0.1, "loopDelay": 0
      },
      "shapes": [
        {"t":"rect","x":4,"y":6,"w":16,"h":12,"rx":2},
        {"t":"circle","cx":12,"cy":12,"r":3},
        {"t":"ellipse","cx":12,"cy":12,"rx":4,"ry":2},
        {"t":"path","d":"M4 8l8 5 8-5","draw":true},
        {"t":"line","x1":4,"y1":4,"x2":20,"y2":4},
        {"t":"polygon","points":"0,0 10,0 5,8"}, {"t":"polyline","points":"4,12 9,17 20,6"},
        {"t":"text","x":36,"y":56,"text":"A","size":11},
        {"t":"star","cx":20,"cy":10,"r":6,"fill":"a1"},
        {"t":"g","transform":"rotate(10 50 50)","shapes":[]}
      ]
    }
  ]
}
\`\`\`

Thuộc tính shape: fill, stroke, sw (độ dày nét), dash, op, cap, join, transform, draw (vẽ nét khi xuất hiện), drawDelay.
Token màu craft/flat: ${Object.entries(TOKENS.craft).map(([k, v]) => `${k}=${v}`).join('; ')}.
Token màu line: ${Object.entries(TOKENS.line).map(([k, v]) => `${k}=${v}`).join('; ')}.
Ở line mặc định mọi hình là nét (stroke k, fill none, sw theo phong cách); thêm "fill":"m" để tô mảng nhạt.

## Icon có trạng thái (slot "action", hoặc bất kỳ slot nào)
Trạng thái: ${STATES.join(' → ')} (error tuỳ chọn). Trang web đặt \`data-state\` trên <svg> (web component: \`el.state = 'loading'\` hoặc \`await el.run(promise)\`).
Mỗi layer khai báo cách nó thay đổi theo trạng thái:
\`\`\`jsonc
{ "id": "flap", "origin": "50% 100%",            // bản lề ở đáy nắp
  "states": {
    "init":    { },                                  // tư thế gốc (như đã vẽ)
    "loading": { "pose": {"sy": -1}, "dur": 0.4 },   // gập nắp: lật dọc quanh bản lề
    "done":    { "pose": {"tx": 10, "ty": -10, "s": 0.5}, "show": false, "delay": 0.1 }  // bay đi & mờ
  } }
{ "id": "stamp", "showIn": ["loading"], "states": { "loading": { "enter": "stamp", "delay": 0.35 } } }
{ "id": "spinner", "showIn": ["loading"], "states": { "loading": { "loop": "spin" } } }
{ "id": "check", "showIn": ["done"], "states": { "done": { "enter": "pop", "draw": true, "delay": 0.3 } } }
\`\`\`
Thuộc tính mỗi trạng thái: show (hiện/ẩn), pose (tên hover/press hoặc {tx,ty,r,s,sx,sy} theo ĐƠN VỊ KHUNG, chuyển mượt), dur, delay,
enter (keyframe khi vào trạng thái: ${Object.keys(ANIM.enter).join(', ')}), loop (lặp trong trạng thái), draw (vẽ lại các nét của layer).
"showIn": ["done"] = chỉ hiện ở các trạng thái liệt kê. Hover/press chỉ chạy ở init.
Kịch bản tốt: init = vật thể "mời bấm" · loading = biến đổi vật thể (gập, thả vào, trượt vào) + 1 chuyển động lặp nhẹ · done = vật thể rời đi/thu nhỏ + ✓ vẽ ra · error = rung lắc + dấu !.

## Kiểu render
- craft: mỗi mặt phẳng = rect fill "m" lệch xuống 3px + rect fill "p" phía trên → khối giấy nổi. Chi tiết = thanh chữ nhật (tiêu đề k/d, dòng k2). Accent ít.
- flat: như craft nhưng không vân/bóng.
- line: như Lucide — khung 24, nét tròn, hình học đơn giản, căn lưới nguyên/nửa đơn vị, lề 2.

## Các slot
${Object.keys(SLOTS).map((k) => slotRulesText(k)).join('\n\n')}
`;
}

/** Hướng dẫn ngắn gửi kèm khi MCP kết nối (instructions) */
export function instructionsText() {
  return `craft-icon tạo icon SVG có animation theo hệ thống Phong cách (project) × Slot × Concept.
Quy trình bắt buộc:
1. list_projects → chọn project (hoặc create_project nếu website mới; có thể phân tích website để điền style).
2. get_brief(project, slot, concept) TRƯỚC khi vẽ: nhận quy tắc phong cách + slot, icon mẫu cùng slot và ảnh so sánh.
3. create_icon(project, slot, concept, spec). Xem ảnh preview + ảnh so sánh với các icon cùng slot; sửa bằng update_icon tới khi hết cảnh báo và đồng đều với bộ.
4. Concept nhiều slot: vẽ slot lớn trước (card → menu → button → toolbar), rút gọn dần, giữ CÙNG hình ảnh.
5. Icon hành động có trạng thái (gửi mail, thêm vào giỏ, thanh toán…): slot "action", mỗi layer có "states" {init, loading, done} — xem get_icon_guide. Ảnh trả về có dải init/loading/done.
Slot: ${Object.entries(SLOTS).map(([k, v]) => `${k} (${v.viewBox.split(' ').slice(2).join('×')}, ${v.rules[0]})`).join('; ')}.
Phong cách (màu, nét, vân giấy, bóng, tính cách chuyển động) do project khoá — chỉ dùng token màu, không tự đặt #hex.`;
}
