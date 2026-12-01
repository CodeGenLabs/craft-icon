// Tạo bộ icon mẫu (thương mại điện tử) cho 3 phong cách. Chạy: node scripts/seed.js [--reset]
//   --reset: xoá toàn bộ project + icon hiện có trước khi tạo.
// Hình học được viết một lần theo "khung" (nét 24, khối 48, minh hoạ 120×90, action 48 / 24),
// phong cách của project quyết định vẻ ngoài (craft / flat / line, chuyển động, vân giấy…).
import fs from 'node:fs';
import path from 'node:path';
import { saveIcon, saveProject, DATA_DIR, PROJECT_DIR } from '../shared/store.js';

if (process.argv.includes('--reset')) {
  for (const d of [DATA_DIR, PROJECT_DIR]) for (const f of fs.readdirSync(d)) if (f.endsWith('.json')) fs.unlinkSync(path.join(d, f));
}

// ---------- helpers ----------
const block = (x, y, w, h, rx = 3, face = 'p', body = 'm', dy = 2) => [
  { t: 'rect', x, y: y + dy, w, h, rx, fill: body },
  { t: 'rect', x, y, w, h, rx, fill: face },
];
function gearPoints(cx, cy, rOut, rIn, teeth) {
  const pts = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    for (const [ang, r] of [[a - step * 0.22, rIn], [a - step * 0.13, rOut], [a + step * 0.13, rOut], [a + step * 0.22, rIn]]) {
      pts.push(`${(cx + Math.cos(ang) * r).toFixed(2)},${(cy + Math.sin(ang) * r).toFixed(2)}`);
    }
  }
  return pts.join(' ');
}
const L = (id, shapes, anim = {}, extra = {}) => ({ id, origin: '50% 50%', anim, shapes, ...extra });
const FLY = { pose: { tx: 10, ty: -12 }, show: false, dur: 0.45 };
const FLY24 = { pose: { tx: 5, ty: -6 }, show: false, dur: 0.45 };
const BOB = { loop: 'float', loopDelay: 0.9, loopDur: 1.2 };

// ---------- 1) Hình nét 24×24 (toolbar / button; menu của phong cách line) ----------
const LINE = {
  'gio-hang': { name: 'Giỏ hàng', layers: (slot) => [
    L('cart', [
      { t: 'path', d: 'M2.5 3.5h2.2l2.2 10.6a1.6 1.6 0 0 0 1.6 1.3h8a1.6 1.6 0 0 0 1.6-1.2L20 7.5H5.6' },
      { t: 'circle', cx: 9, cy: 19.5, r: 1.4 }, { t: 'circle', cx: 17, cy: 19.5, r: 1.4 },
    ], slot === 'button' ? { hover: 'slide-right', press: 'shrink', loop: 'roll', loopOn: 'busy' } : slot === 'menu' ? { hover: 'slide-right', loop: 'roll', loopOn: 'hover' } : { hover: 'slide-right', press: 'shrink' }, { origin: '50% 100%' }),
  ] },
  'thanh-toan': { name: 'Thanh toán', layers: (slot) => [
    L('card', [
      { t: 'rect', x: 2.5, y: 5.5, w: 19, h: 13, rx: 2 },
      { t: 'line', x1: 2.5, y1: 10, x2: 21.5, y2: 10 },
      { t: 'line', x1: 6, y1: 14.5, x2: 9, y2: 14.5 },
    ], slot === 'button' ? { hover: 'lift', press: 'shrink', loop: 'pulse', loopOn: 'busy' } : { hover: 'tilt-left', press: 'shrink' }, { origin: '50% 100%' }),
  ] },
  'don-hang': { name: 'Đơn hàng', layers: () => [
    L('box', [{ t: 'path', d: 'M4 9.5v9A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-9' }, { t: 'path', d: 'M10 13.5h4' }], { press: 'shrink' }),
    L('lid', [{ t: 'rect', x: 3, y: 5.5, w: 18, h: 4, rx: 1 }], { hover: 'lift' }, { origin: '50% 100%' }),
  ] },
  'cai-dat': { name: 'Cài đặt', layers: (slot) => [
    L('gear', [{ t: 'polygon', points: gearPoints(12, 12, 9, 6.8, 8) }, { t: 'circle', cx: 12, cy: 12, r: 2.8 }],
      slot === 'button' ? { hover: 'rotate-90', loop: 'spin', loopOn: 'busy' } : slot === 'menu' ? { hover: 'rotate-90', loop: 'spin-slow', loopOn: 'hover' } : { hover: 'rotate-90', press: 'shrink' }),
  ] },
  'tai-khoan': { name: 'Tài khoản', layers: () => [
    L('head', [{ t: 'circle', cx: 12, cy: 8, r: 3.6 }], { hover: 'lift' }, { origin: '50% 100%' }),
    L('body', [{ t: 'path', d: 'M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6' }], { press: 'shrink' }),
  ] },
  'tim-kiem': { name: 'Tìm kiếm', layers: () => [
    L('lens', [{ t: 'circle', cx: 10.5, cy: 10.5, r: 6 }, { t: 'line', x1: 15, y1: 15, x2: 20, y2: 20 }], { hover: 'wiggle', press: 'shrink' }, { origin: '100% 100%' }),
  ] },
  'yeu-thich': { name: 'Yêu thích', layers: (slot) => [
    L('heart', [{ t: 'path', d: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z' }],
      slot === 'menu' ? { hover: 'pop', loop: 'heartbeat', loopOn: 'hover' } : { hover: 'pop', press: 'shrink' }),
  ] },
  'thong-bao': { name: 'Thông báo', layers: () => [
    L('bell', [{ t: 'path', d: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z' }, { t: 'path', d: 'M10 21h4' }], { hover: 'ring', press: 'shrink' }, { origin: '50% 0%' }),
  ] },
  xoa: { name: 'Xoá', layers: (slot) => [
    L('can', [{ t: 'path', d: 'M6 8.5l1 11a1.5 1.5 0 0 0 1.5 1.4h7a1.5 1.5 0 0 0 1.5-1.4l1-11' }, { t: 'path', d: 'M10 11.5v6M14 11.5v6' }],
      slot === 'button' ? { press: 'shrink', loop: 'wiggle', loopOn: 'busy' } : { press: 'shrink' }),
    L('lid', [{ t: 'path', d: 'M4 6.5h16M9.5 6.5v-2h5v2' }], { hover: 'tilt-left' }, { origin: '0% 100%' }),
  ] },
  gui: { name: 'Gửi', layers: (slot) => [
    L('plane', [{ t: 'path', d: 'M20.5 3.5L10.5 13.5M20.5 3.5l-6.3 17-3.7-7-7-3.7z' }],
      slot === 'button' ? { hover: 'fly-out', press: 'shrink', loop: 'drift-x', loopOn: 'busy' } : { hover: 'slide-right', press: 'shrink' }),
  ] },
};
const BUTTON_CONCEPTS = ['gio-hang', 'thanh-toan', 'gui', 'xoa', 'cai-dat'];
const MENU_CONCEPTS = ['gio-hang', 'thanh-toan', 'don-hang', 'cai-dat', 'tai-khoan', 'thong-bao'];

// ---------- 2) Khối 48×48 (menu craft/flat) ----------
const MENU_BD = { circle: { cx: 26, cy: 27, r: 18 }, star: false };
const CART48 = [
  { t: 'path', d: 'M5 11h5l3.5 18', stroke: 'k', sw: 2.6 },
  { t: 'path', d: 'M12 18h29l-3.5 14H15z', fill: 'm' }, { t: 'path', d: 'M12 16h29l-3.5 14H15z', fill: 'p' },
  { t: 'path', d: 'M20 20v6M26.5 20v6M33 20v6', stroke: 'k2', sw: 2 },
  { t: 'circle', cx: 18, cy: 37.5, r: 3.2, fill: 'd' }, { t: 'circle', cx: 35, cy: 37.5, r: 3.2, fill: 'd' },
];
const BLOCK = {
  'gio-hang': { name: 'Giỏ hàng', palette: 'peach', layers: [
    L('item', [{ t: 'rect', x: 21, y: 8, w: 11, h: 9, rx: 1.5, fill: 'a1' }, { t: 'rect', x: 25.5, y: 8, w: 2, h: 9, fill: 'd', op: 0.5 }], { hover: 'slide-up', loop: 'bob', loopOn: 'hover', enter: 'drop', enterDelay: 0.25 }, { origin: '50% 100%' }),
    L('cart', CART48, { hover: 'lift-tilt', press: 'shrink', enter: 'rise' }, { origin: '50% 100%' }),
  ] },
  'thanh-toan': { name: 'Thanh toán', palette: 'ok', layers: [
    L('card', [...block(6, 14, 30, 20, 3), { t: 'rect', x: 6, y: 19, w: 30, h: 4.5, fill: 'd' }, { t: 'rect', x: 10, y: 26.5, w: 6, h: 4.5, rx: 1, fill: 'a1' }, { t: 'rect', x: 19, y: 28, w: 11, h: 2, rx: 1, fill: 'k2' }],
      { hover: 'lift-tilt', press: 'shrink', enter: 'rise' }, { origin: '50% 100%' }),
    L('coin', [{ t: 'circle', cx: 36, cy: 34, r: 7, fill: 'a1' }, { t: 'circle', cx: 36, cy: 34, r: 4.2, fill: 'none', stroke: 'd', sw: 1.5 }],
      { hover: 'star-spin', loop: 'pulse', loopOn: 'hover', enter: 'pop', enterDelay: 0.25 }),
  ] },
  'don-hang': { name: 'Đơn hàng', palette: 'ref', layers: [
    L('box', [...block(10, 20, 28, 20, 2), { t: 'rect', x: 21, y: 20, w: 6, h: 20, fill: 'a1', op: 0.85 }, { t: 'rect', x: 30, y: 32, w: 5, h: 4, rx: 1, fill: 'k2' }],
      { hover: 'lift', press: 'shrink', enter: 'rise' }, { origin: '50% 100%' }),
    L('lid', [{ t: 'rect', x: 8, y: 14, w: 32, h: 7, rx: 2, fill: 'd' }, { t: 'rect', x: 21, y: 14, w: 6, h: 7, fill: 'a1' }],
      { hover: 'lift-tilt-left', enter: 'drop', enterDelay: 0.15 }, { origin: '0% 100%' }),
  ] },
  'cai-dat': { name: 'Cài đặt', palette: 'ink', layers: [
    L('gear', [{ t: 'polygon', points: gearPoints(24, 26, 15, 11, 8), fill: 'd' }, { t: 'polygon', points: gearPoints(24, 24, 15, 11, 8), fill: 'a1' }, { t: 'circle', cx: 24, cy: 24, r: 5, fill: 'p' }],
      { hover: 'spin', press: 'shrink', enter: 'pop' }),
  ] },
  'tai-khoan': { name: 'Tài khoản', palette: 'goal', layers: [
    L('person', [
      { t: 'path', d: 'M9 42c0-8.5 6.7-13.5 15-13.5S39 33.5 39 42z', fill: 'm' }, { t: 'path', d: 'M9 40c0-8.5 6.7-13.5 15-13.5S39 31.5 39 40z', fill: 'd' },
      { t: 'circle', cx: 24, cy: 17, r: 7.5, fill: 'p' },
    ], { hover: 'lift-tilt', press: 'shrink', enter: 'rise' }, { origin: '50% 100%' }),
    L('badge', [{ t: 'star', cx: 37, cy: 12, r: 5, fill: 'a1' }], { hover: 'star-spin', loop: 'twinkle', loopOn: 'hover', enter: 'pop', enterDelay: 0.3 }),
  ] },
  'thong-bao': { name: 'Thông báo', palette: 'heat', layers: [
    L('bell', [
      { t: 'circle', cx: 24, cy: 38, r: 4, fill: 'd' },
      { t: 'path', d: 'M24 8c-7 0-11 5-11 12v7l-4 6h30l-4-6v-7c0-7-4-12-11-12z', fill: 'a1' },
      { t: 'rect', x: 8, y: 31, w: 32, h: 4, rx: 2, fill: 'p' },
    ], { hover: 'ring', press: 'shrink', enter: 'swing-in' }, { origin: '50% 0%' }),
    L('badge', [{ t: 'circle', cx: 35, cy: 11, r: 5, fill: 'a2' }], { loop: 'heartbeat', loopOn: 'hover', enter: 'pop', enterDelay: 0.3 }),
  ] },
};

// ---------- 3) Minh hoạ 120×90 (card craft/flat) ----------
const ILLUS = {
  'gio-hang': { name: 'Giỏ hàng', palette: 'peach', backdrop: { circle: true, star: { cx: 18, cy: 16 } }, layers: [
    L('bag', [...block(72, 30, 30, 36, 3, 'p', 'm', 3), { t: 'path', d: 'M80 30v-5a7 7 0 0 1 14 0v5', stroke: 'k', sw: 2.4 }, { t: 'rect', x: 79, y: 42, w: 16, h: 5, rx: 1.5, fill: 'd' }],
      { hover: 'lift-tilt-left', enter: 'drop', enterDelay: 0.1 }, { origin: '50% 100%' }),
    L('items', [{ t: 'rect', x: 33, y: 26, w: 13, h: 13, rx: 2, fill: 'a2' }, { t: 'circle', cx: 56, cy: 31, r: 7.5, fill: 'a1' }],
      { hover: 'slide-up', enter: 'pop', enterDelay: 0.3 }, { origin: '50% 100%' }),
    L('cart', [
      { t: 'path', d: 'M8 26h9l6 34', stroke: 'k', sw: 3.4 },
      { t: 'path', d: 'M20 40h50l-6 26H26z', fill: 'm' }, { t: 'path', d: 'M20 37h50l-6 26H26z', fill: 'p' },
      { t: 'path', d: 'M33 43v14M43 43v14M53 43v14M62 43v12', stroke: 'k2', sw: 2.4 },
      { t: 'rect', x: 25, y: 66, w: 42, h: 4, rx: 2, fill: 'd' },
      { t: 'circle', cx: 33, cy: 77, r: 5.5, fill: 'd' }, { t: 'circle', cx: 59, cy: 77, r: 5.5, fill: 'd' },
      { t: 'circle', cx: 33, cy: 77, r: 2, fill: 'p' }, { t: 'circle', cx: 59, cy: 77, r: 2, fill: 'p' },
    ], { hover: 'lift-tilt', enter: 'rise' }, { origin: '50% 100%' }),
  ] },
  'thanh-toan': { name: 'Thanh toán', palette: 'ok', backdrop: { circle: true, star: { cx: 16, cy: 18 } }, layers: [
    L('terminal', [
      { t: 'rect', x: 66, y: 30, w: 34, h: 52, rx: 6, fill: 'm' }, { t: 'rect', x: 66, y: 27, w: 34, h: 52, rx: 6, fill: 'd' },
      { t: 'rect', x: 71, y: 32, w: 24, h: 15, rx: 2, fill: 'p' },
      { t: 'path', d: 'M77 39.5l3 3 6-6', stroke: 'd', sw: 2.4, draw: true, drawDelay: 0.6 },
      ...[52, 60].flatMap((y) => [72, 80.5, 89].map((x) => ({ t: 'rect', x, y, w: 5, h: 4.5, rx: 1, fill: 'p', op: 0.85 }))),
    ], { hover: 'lift-tilt-left', enter: 'rise', enterDelay: 0.1 }, { origin: '50% 100%' }),
    L('card', [...block(14, 37, 50, 32, 4, 'p', 'm', 3), { t: 'rect', x: 14, y: 44, w: 50, h: 6, fill: 'd' }, { t: 'rect', x: 20, y: 55, w: 9, h: 7, rx: 1.5, fill: 'a1' }, { t: 'rect', x: 33, y: 57, w: 20, h: 3, rx: 1.5, fill: 'k2' }],
      { hover: 'lift-tilt', enter: 'rise' }, { origin: '50% 100%', transform: 'rotate(-10 40 55)' }),
    L('coin', [{ t: 'circle', cx: 56, cy: 20, r: 7.5, fill: 'a1' }, { t: 'circle', cx: 56, cy: 20, r: 4.6, fill: 'none', stroke: 'd', sw: 1.6 }],
      { hover: 'star-spin', loop: 'float', enter: 'pop', enterDelay: 0.35 }),
  ] },
  'don-hang': { name: 'Đơn hàng', palette: 'ref', backdrop: { circle: true, star: { cx: 16, cy: 18 } }, layers: [
    L('big', [
      ...block(22, 45, 56, 38, 3, 'p', 'm', 3),
      { t: 'rect', x: 45, y: 45, w: 10, h: 38, fill: 'a1', op: 0.85 },
      { t: 'rect', x: 18, y: 38, w: 64, h: 9, rx: 2, fill: 'd' }, { t: 'rect', x: 45, y: 38, w: 10, h: 9, fill: 'a1' },
      { t: 'rect', x: 61, y: 68, w: 12, h: 7, rx: 1.5, fill: 'k2' },
    ], { hover: 'lift-tilt', enter: 'rise' }, { origin: '50% 100%' }),
    L('small', [...block(62, 19, 28, 18, 2, 'p', 'm', 3), { t: 'rect', x: 73, y: 19, w: 6, h: 18, fill: 'a2' }],
      { hover: 'lift-tilt-left', enter: 'drop', enterDelay: 0.2 }, { origin: '50% 100%', transform: 'rotate(8 76 30)' }),
    L('tag', [{ t: 'path', d: 'M84 47l6 9', stroke: 'k', sw: 1.6 }, { t: 'polygon', points: '88,56 100,56 104,60.5 100,65 88,65', fill: 'a1' }, { t: 'circle', cx: 92, cy: 60.5, r: 1.5, fill: 'face' }],
      { hover: 'ring', enter: 'swing-in', enterDelay: 0.35 }, { origin: '0% 0%' }),
  ] },
  'cai-dat': { name: 'Cài đặt', palette: 'ink', backdrop: { circle: true, star: { cx: 104, cy: 76 } }, layers: [
    L('panel', [...block(14, 27, 60, 52, 5, 'p', 'm', 3), ...[38, 52, 66].map((y) => ({ t: 'rect', x: 22, y, w: 44, h: 3, rx: 1.5, fill: 'k2' }))],
      { hover: 'lift-tilt', enter: 'rise' }, { origin: '50% 100%' }),
    L('knobs', [{ t: 'circle', cx: 36, cy: 39.5, r: 4.5, fill: 'd' }, { t: 'circle', cx: 54, cy: 53.5, r: 4.5, fill: 'd' }, { t: 'circle', cx: 42, cy: 67.5, r: 4.5, fill: 'a1' }],
      { hover: 'slide-right', enter: 'pop', enterDelay: 0.2 }),
    L('gear', [{ t: 'polygon', points: gearPoints(88, 38.5, 15, 11, 8), fill: 'd' }, { t: 'polygon', points: gearPoints(88, 36, 15, 11, 8), fill: 'a1' }, { t: 'circle', cx: 88, cy: 36, r: 5, fill: 'p' }],
      { hover: 'spin', loop: 'spin-slow', enter: 'pop', enterDelay: 0.3 }),
  ] },
};

// ---------- 4) Action 3 trạng thái — khối 48 (craft/flat) ----------
const ACTION48 = {
  'gui-mail': { name: 'Gửi mail', palette: 'info', accent2: 'red', backdrop: MENU_BD, layers: [
    L('back', [{ t: 'rect', x: 8, y: 20, w: 32, h: 22, rx: 3, fill: 'd' }], {}, { states: { loading: BOB, done: FLY } }),
    L('flap-back', [{ t: 'polygon', points: '8,20.5 24,8 40,20.5', fill: 'm' }], {}, { origin: '50% 100%', states: { loading: { pose: { sy: 0 }, dur: 0.22 }, done: { pose: { sy: 0 } } } }),
    L('letter', [{ t: 'rect', x: 13, y: 7, w: 22, h: 22, rx: 1.5, fill: 'p' }, { t: 'rect', x: 16.5, y: 11, w: 10, h: 3, rx: 1, fill: 'd' }, { t: 'rect', x: 16.5, y: 16.5, w: 15, h: 2, rx: 1, fill: 'k2' }],
      { hover: 'slide-up' }, { origin: '50% 100%', states: { loading: { pose: { ty: 12 }, show: false, dur: 0.3 }, done: { pose: { ty: 12 }, show: false } } }),
    L('pocket', [{ t: 'path', d: 'M8 24L24 34L40 24V41Q40 44 37 44H11Q8 44 8 41Z', fill: 'm' }, { t: 'path', d: 'M8 22L24 32L40 22V39Q40 42 37 42H11Q8 42 8 39Z', fill: 'p' }],
      { press: 'shrink' }, { origin: '50% 100%', states: { loading: BOB, done: FLY } }),
    L('flap-front', [{ t: 'polygon', points: '8,21 24,33 40,21', fill: 'p', stroke: 'k2', sw: 1.2 }], {},
      { origin: '50% 0%', states: { init: { pose: { sy: 0 }, show: false }, loading: { show: true, dur: 0.32, delay: 0.2, ...BOB }, done: FLY } }),
    L('stamp', [{ t: 'rect', x: 29.5, y: 27, w: 7, h: 8.5, rx: 1, fill: 'a2' }, { t: 'rect', x: 31, y: 28.5, w: 4, h: 5.5, fill: 'none', stroke: 'p', sw: 1 }], {},
      { showIn: ['loading', 'done'], states: { loading: { enter: 'stamp', delay: 0.55, ...BOB }, done: FLY } }),
    L('check', [{ t: 'circle', cx: 24, cy: 26, r: 11, fill: 'd' }, { t: 'path', d: 'M18.5 26.5l4 4 7.5-8', stroke: 'p', sw: 3.2 }], {},
      { showIn: ['done'], states: { done: { enter: 'pop', draw: true, delay: 0.3, drawDelay: 0.5 } } }),
  ] },
  'them-gio': { name: 'Thêm vào giỏ', palette: 'peach', accent2: 'green', backdrop: MENU_BD, layers: [
    L('item', [{ t: 'rect', x: 21, y: 4, w: 11, h: 9, rx: 1.5, fill: 'a1' }, { t: 'rect', x: 25.5, y: 4, w: 2, h: 9, fill: 'd', op: 0.5 }], {},
      { origin: '50% 100%', showIn: ['loading', 'done'], states: { loading: { enter: 'drop', pose: { ty: 8 }, dur: 0.5, delay: 0.1 }, done: { pose: { ty: 8 } } } }),
    L('cart', CART48, { hover: 'lift-tilt', press: 'shrink' }, { origin: '50% 100%', states: { loading: { loop: 'roll', loopDelay: 0.45 }, error: { enter: 'shake' } } }),
    L('plus', [{ t: 'circle', cx: 38, cy: 11, r: 6, fill: 'd' }, { t: 'path', d: 'M38 8v6M35 11h6', stroke: 'p', sw: 2.2 }],
      { hover: 'pop' }, { states: { loading: { pose: { s: 0.3 }, show: false, dur: 0.25 }, done: { pose: { s: 0.3 }, show: false }, error: { show: false } } }),
    L('check', [{ t: 'circle', cx: 38, cy: 11, r: 6.5, fill: 'a2' }, { t: 'path', d: 'M35 11.2l2.2 2.2 4-4.4', stroke: 'p', sw: 2.2 }], {},
      { showIn: ['done'], states: { done: { enter: 'pop', draw: true, delay: 0.1, drawDelay: 0.3 } } }),
    L('warn', [{ t: 'circle', cx: 38, cy: 11, r: 6.5, fill: 'red' }, { t: 'path', d: 'M38 8v3.5', stroke: 'p', sw: 2.2 }, { t: 'circle', cx: 38, cy: 14, r: 1.1, fill: 'p' }], {},
      { showIn: ['error'], states: { error: { enter: 'pop' } } }),
  ] },
  'thanh-toan': { name: 'Thanh toán', palette: 'ok', accent2: 'green', backdrop: MENU_BD, layers: [
    L('terminal', [
      { t: 'rect', x: 20, y: 14, w: 22, h: 31, rx: 4, fill: 'm' }, { t: 'rect', x: 20, y: 12, w: 22, h: 31, rx: 4, fill: 'd' },
      { t: 'rect', x: 23.5, y: 15.5, w: 15, h: 9, rx: 1.5, fill: 'p' },
      ...[28, 33.5].flatMap((y) => [24, 29.5, 35].map((x) => ({ t: 'rect', x, y, w: 3.5, h: 3, rx: 0.8, fill: 'p', op: 0.85 }))),
    ], { press: 'shrink' }, { origin: '50% 100%', states: { error: { enter: 'shake' } } }),
    ...[27, 31, 35].map((cx, i) => L(`dot${i + 1}`, [{ t: 'circle', cx, cy: 20, r: 1.3, fill: 'k' }], {}, { showIn: ['loading'], states: { loading: { loop: 'blink', loopDelay: 0.3 + i * 0.18, delay: 0.3 } } })),
    L('ok', [{ t: 'path', d: 'M27.5 20.2l2.5 2.5 5-5', stroke: 'a2', sw: 2.2 }], {}, { showIn: ['done'], states: { done: { draw: true, delay: 0.15 } } }),
    L('card', [...block(4, 21, 22, 15, 2), { t: 'rect', x: 4, y: 24.5, w: 22, h: 3.5, fill: 'd' }, { t: 'rect', x: 7, y: 30, w: 5, h: 3.5, rx: 0.8, fill: 'a1' }],
      { hover: 'slide-right' }, { origin: '50% 100%', transform: 'rotate(-12 15 30)', states: { loading: { pose: { tx: 14, ty: 3 }, dur: 0.4 }, done: { pose: { tx: 14, ty: 3 }, show: false, delay: 0.1 }, error: { enter: 'shake' } } }),
    L('err', [{ t: 'path', d: 'M31 17v3.6', stroke: 'red', sw: 2.2 }, { t: 'circle', cx: 31, cy: 22.6, r: 1.1, fill: 'red' }], {}, { showIn: ['error'], states: { error: { enter: 'pop' } } }),
  ] },
};

// ---------- 5) Action 3 trạng thái — nét 24 (phong cách line) ----------
const BOB24 = { loop: 'float', loopDelay: 0.8, loopDur: 1.2 };
const ACTION24 = {
  'gui-mail': { name: 'Gửi mail', accent2: 'green', layers: [
    L('letter', [{ t: 'path', d: 'M7 11V4.5h10V11' }, { t: 'path', d: 'M9.5 7.5h5' }], { hover: 'slide-up' }, { origin: '50% 100%', states: { loading: { pose: { ty: 6 }, show: false, dur: 0.3 }, done: { pose: { ty: 6 }, show: false } } }),
    L('body', [{ t: 'path', d: 'M3 10v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9' }, { t: 'path', d: 'M3 10l9 6.5 9-6.5' }], { press: 'shrink' }, { states: { loading: BOB24, done: FLY24 } }),
    L('flap', [{ t: 'path', d: 'M3 10l9-6.5 9 6.5M3 10h18' }], {}, { origin: '50% 100%', states: { init: { pose: { sy: 0 }, show: false }, loading: { pose: { sy: -1 }, show: true, dur: 0.35, delay: 0.15, ...BOB24 }, done: { ...FLY24, pose: { sy: -1, tx: 5, ty: -6 } } } }),
    L('stamp', [{ t: 'rect', x: 15, y: 15.2, w: 4, h: 3.6, rx: 0.6, stroke: 'a2', sw: 1.3 }], {}, { showIn: ['loading', 'done'], states: { loading: { enter: 'stamp', delay: 0.5, ...BOB24 }, done: FLY24 } }),
    L('check', [{ t: 'circle', cx: 12, cy: 12, r: 8.5, stroke: 'a2' }, { t: 'path', d: 'M8.5 12.3l2.5 2.5 4.8-5', stroke: 'a2' }], {}, { showIn: ['done'], states: { done: { enter: 'pop', draw: true, delay: 0.3 } } }),
  ] },
  'them-gio': { name: 'Thêm vào giỏ', accent2: 'green', layers: [
    L('item', [{ t: 'rect', x: 10.5, y: 2.5, w: 5, h: 4, rx: 0.8, stroke: 'd' }], {}, { origin: '50% 100%', showIn: ['loading'], states: { loading: { enter: 'drop', pose: { ty: 5.5 }, dur: 0.45, delay: 0.1 }, done: { pose: { ty: 5.5 } } } }),
    L('cart', [{ t: 'path', d: 'M2.5 3.5h2.2l2.2 10.6a1.6 1.6 0 0 0 1.6 1.3h8a1.6 1.6 0 0 0 1.6-1.2L20 7.5H5.6' }, { t: 'circle', cx: 9, cy: 19.5, r: 1.4 }, { t: 'circle', cx: 17, cy: 19.5, r: 1.4 }],
      { hover: 'slide-right', press: 'shrink' }, { origin: '50% 100%', states: { loading: { loop: 'roll', loopDelay: 0.4 }, error: { enter: 'shake' } } }),
    L('plus', [{ t: 'path', d: 'M13 9v4.5M10.8 11.2h4.4' }], {}, { states: { loading: { show: false, pose: { s: 0.4 }, dur: 0.2 }, done: { show: false }, error: { show: false } } }),
    L('check', [{ t: 'path', d: 'M10.3 11.3l2 2 3.4-3.6', stroke: 'a2' }], {}, { showIn: ['done'], states: { done: { draw: true, delay: 0.2 } } }),
  ] },
  'thanh-toan': { name: 'Thanh toán', accent2: 'green', layers: [
    L('card', [{ t: 'rect', x: 2.5, y: 5.5, w: 19, h: 13, rx: 2 }, { t: 'line', x1: 2.5, y1: 10, x2: 21.5, y2: 10 }], { hover: 'lift', press: 'shrink' }, { origin: '50% 100%', states: { error: { enter: 'shake' } } }),
    L('detail', [{ t: 'line', x1: 6, y1: 14.5, x2: 9, y2: 14.5 }], {}, { showIn: ['init', 'error'] }),
    ...[8, 12, 16].map((cx, i) => L(`dot${i + 1}`, [{ t: 'circle', cx, cy: 14.5, r: 1, fill: 'k', stroke: 'none' }], {}, { showIn: ['loading'], states: { loading: { loop: 'blink', loopDelay: i * 0.18 } } })),
    L('check', [{ t: 'path', d: 'M9.5 14.2l1.8 1.8 3.4-3.5', stroke: 'a2' }], {}, { showIn: ['done'], states: { done: { draw: true, delay: 0.1 } } }),
  ] },
};

// ---------- projects ----------
const PROJECTS = [
  {
    id: 'craft-paper', name: 'Craft Paper',
    description: 'Giấy thủ công vui nhộn: vật thể giấy phẳng, vân giấy, bóng lệch cứng, chuyển động nảy. Toolbar/button dạng nét tròn.',
    style: { render: 'craft', motion: 'playful', texture: 'paper', shadow: 'offset', palette: 'peach', accent1: 'yellow', accent2: 'red', stroke: { width: 2 }, notes: 'Thân thiện, đồ vật như cắt giấy dán sổ tay; màu pastel, 1 điểm nhấn vàng.' },
    sets: { menu: 'block', card: 'illus', action: 'a48' },
  },
  {
    id: 'flat-calm', name: 'Flat Calm',
    description: 'Khối phẳng điềm tĩnh cho dashboard/SaaS: không vân, không bóng, chuyển động mượt biên độ nhỏ.',
    style: { render: 'flat', motion: 'calm', texture: 'none', shadow: 'none', palette: 'info', accent1: 'yellow', accent2: 'blue', stroke: { width: 2 }, notes: 'Gọn gàng, chuyên nghiệp; khối màu phẳng, ít trang trí.' },
    sets: { menu: 'block', card: 'illus', action: 'a48' },
  },
  {
    id: 'line-minimal', name: 'Line Minimal',
    description: 'Toàn bộ dạng nét kiểu Lucide, nét 1.75, chuyển động nhanh gọn.',
    style: { render: 'line', motion: 'snappy', texture: 'none', shadow: 'none', palette: 'ink', accent1: 'yellow', accent2: 'green', stroke: { width: 1.75 }, notes: 'Tối giản, nét đều, căn lưới 24; màu theo chữ.' },
    sets: { menu: 'line', action: 'a24' },
  },
];

let count = 0;
const warnAll = [];
function add(spec) {
  const { icon, warnings } = saveIcon(spec);
  count++;
  if (warnings.length) warnAll.push(`${icon.id}: ${warnings.join(' | ')}`);
}

for (const P of PROJECTS) {
  saveProject({ id: P.id, name: P.name, description: P.description, style: P.style }, { overwrite: true });
  const base = { project: P.id };
  for (const [concept, c] of Object.entries(LINE)) add({ ...base, slot: 'toolbar', concept, name: c.name, layers: c.layers('toolbar') });
  for (const concept of BUTTON_CONCEPTS) add({ ...base, slot: 'button', concept, name: LINE[concept].name, layers: LINE[concept].layers('button') });
  for (const concept of MENU_CONCEPTS) {
    if (P.sets.menu === 'block') { const b = BLOCK[concept]; add({ ...base, slot: 'menu', concept, name: b.name, palette: b.palette, backdrop: MENU_BD, layers: b.layers }); }
    else add({ ...base, slot: 'menu', concept, name: LINE[concept].name, viewBox: '0 0 24 24', layers: LINE[concept].layers('menu') });
  }
  if (P.sets.card === 'illus') for (const [concept, c] of Object.entries(ILLUS)) add({ ...base, slot: 'card', concept, ...c });
  const A = P.sets.action === 'a48' ? ACTION48 : ACTION24;
  for (const [concept, c] of Object.entries(A)) add({ ...base, slot: 'action', concept, ...c, ...(P.sets.action === 'a24' ? { viewBox: '0 0 24 24' } : {}) });
}

console.log(`Đã tạo ${PROJECTS.length} project, ${count} icon.`);
if (warnAll.length) console.log('Cảnh báo:\n- ' + warnAll.join('\n- '));
