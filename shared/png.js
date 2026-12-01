// Xuất PNG tĩnh (preview cho AI qua MCP). Cần @resvg/resvg-js (optional dependency).
import { render, resolveColors, effective, SLOTS, STATES, isStateful } from './render.js';

let Resvg = null;
try { ({ Resvg } = await import('@resvg/resvg-js')); } catch { /* chưa cài */ }

export const pngAvailable = () => !!Resvg;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function bgOf(spec, style) {
  const e = effective(spec, style);
  return e.mode === 'line' ? '#ffffff' : resolveColors(e).face;
}

/** Icon tĩnh dạng SVG lồng được (màu hex inline) */
function nested(spec, style, x, y, w, state) {
  const r = render(spec, { style, resolved: true, static: true, title: false, state });
  const [, , vw, vh] = r.spec.viewBox.split(/[\s,]+/).map(Number);
  const h = (w * vh) / vw;
  return { svg: r.svg.replace(/^(<svg[^>]*?) width="[^"]*" height="[^"]*"/, '$1').replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `), h };
}

function rasterize(svg, width) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: true } }).render().asPng();
}

/** PNG của 1 icon trên nền phù hợp (face cho craft, trắng cho line) */
export async function toPNG(spec, width = 480, { style, state } = {}) {
  if (!Resvg) return null;
  const e = effective(spec, style);
  const [, , vw, vh] = e.viewBox.split(/[\s,]+/).map(Number);
  const pad = vw * 0.08;
  const W = vw + pad * 2, H = vh + pad * 2;
  const n = nested(spec, style, pad, pad, vw, state);
  const grid = e.mode === 'line' && vw <= 48
    ? Array.from({ length: vw + 1 }, (_, i) => `<path d="M${pad + i} ${pad}v${vh}M${pad} ${pad + i}h${vw}" stroke="#0000000d" stroke-width="0.05"/>`).join('')
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${bgOf(spec, style)}"/>${grid}${n.svg}</svg>`;
  return rasterize(svg, width);
}

/**
 * Ảnh ghép so sánh: mỗi ô 1 icon. Hàng trên phóng to, hàng dưới ở CỠ HIỂN THỊ THẬT (x2 retina) để soi độ đọc được.
 * items: [{ spec, style, label, highlight }]
 */
export async function sheetPNG(items, { title = '', cell = 132 } = {}) {
  if (!Resvg || !items.length) return null;
  const cols = Math.min(items.length, 6);
  const rows = Math.ceil(items.length / cols);
  const gap = 12, top = title ? 30 : 8;
  const dispOf = (it) => Math.min(SLOTS[effective(it.spec, it.style).slot]?.display || 48, cell - 12);
  const maxDisp = Math.max(...items.map(dispOf));
  const rowH = cell + maxDisp + 36;
  const W = cols * (cell + gap) + gap, H = top + rows * rowH + gap;
  let body = '';
  items.forEach((it, i) => {
    const cx = gap + (i % cols) * (cell + gap), cy = top + Math.floor(i / cols) * rowH;
    const e = effective(it.spec, it.style);
    const [, , vw, vh] = e.viewBox.split(/[\s,]+/).map(Number);
    const big = Math.min(cell - 20, ((cell - 20) * vw) / vh);
    const n = nested(it.spec, it.style, cx + (cell - big) / 2, cy + 10, big, it.state);
    const disp = dispOf(it); // cỡ hiển thị thật (giới hạn trong ô)
    const small = nested(it.spec, it.style, cx + (cell - disp) / 2, cy + cell + 4, disp, it.state);
    body += `<rect x="${cx}" y="${cy}" width="${cell}" height="${cell}" rx="12" fill="${bgOf(it.spec, it.style)}" ${it.highlight ? 'stroke="#e0533d" stroke-width="3"' : 'stroke="#00000014"'}/>${n.svg}`;
    body += `<rect x="${cx}" y="${cy + cell + 2}" width="${cell}" height="${disp + 4}" rx="6" fill="${bgOf(it.spec, it.style)}" opacity=".55"/>${small.svg}`;
    body += `<text x="${cx + cell / 2}" y="${cy + cell + maxDisp + 26}" font-size="12" font-family="Segoe UI, sans-serif" font-weight="700" text-anchor="middle" fill="#23212c">${esc(it.label || it.spec.name)}</text>`;
  });
  const t = title ? `<text x="${gap}" y="20" font-size="14" font-family="Segoe UI, sans-serif" font-weight="800" fill="#23212c">${esc(title)}</text>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#f6f3ec"/>${t}${body}</svg>`;
  return rasterize(svg, Math.min(1400, W * 1.5));
}

/** Dải ảnh các trạng thái của icon action: init → loading → done (→ error nếu có) */
export async function statesPNG(spec, style) {
  if (!isStateful(spec)) return null;
  const used = STATES.filter((st) => st !== 'error' || spec.layers.some((l) => l.states?.error || l.showIn?.includes('error')));
  return sheetPNG(used.map((st) => ({ spec, style, state: st, label: st })), { title: `Các trạng thái của "${spec.name}" (ảnh tĩnh — chuyển động xem ở studio)` });
}
