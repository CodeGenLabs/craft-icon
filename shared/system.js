// Hệ thống thiết kế: Phong cách (project/website) × Slot (vị trí dùng) × Concept (ý nghĩa).
// File này là NGUỒN DUY NHẤT cho quy tắc — renderer, lint, MCP instructions và studio đều đọc từ đây.

/** Slot = vị trí icon xuất hiện trong UI. Mỗi slot có "ngân sách chi tiết" và animation được phép. */
export const SLOTS = {
  toolbar: {
    label: 'Toolbar', viewBox: '0 0 24 24', sizes: [16, 20], display: 20, mode: 'line', speed: 0.45,
    maxShapes: 5, maxLayers: 2, minStrokePx: 1.25, text: false, backdrop: false, loop: 'none', enter: false, press: true,
    hover: ['none', 'lift', 'grow', 'shrink', 'tilt-right', 'tilt-left', 'slide-right', 'slide-left', 'slide-up', 'nudge-down', 'rotate-90', 'rotate-180', 'wiggle', 'ring', 'bounce', 'spin', 'pop'],
    rules: [
      'Một ý duy nhất, hình học đơn giản, nét đều (dùng stroke, không tô khối).',
      'Không nền, không trang trí, không chữ. Tối đa ~5 hình.',
      'Hover rất nhẹ và nhanh (nhích, xoay nhỏ). Không loop, không animation xuất hiện.',
      'Chừa lề ~2 đơn vị trong khung 24.',
    ],
  },
  button: {
    label: 'Button', viewBox: '0 0 24 24', sizes: [16, 20, 24], display: 20, mode: 'line', speed: 0.55,
    maxShapes: 6, maxLayers: 3, minStrokePx: 1.25, text: false, backdrop: false, loop: 'busy', enter: false, press: true,
    rules: [
      'Màu theo chữ của nút (token k = currentColor). Có thể dùng a1/d cho 1 chấm nhấn nhỏ.',
      'Tách PHẦN CHUYỂN ĐỘNG thành layer riêng: nắp thùng rác, mũi tên, máy bay giấy, kim đồng hồ…',
      'Hover gợi ý hành động (mũi tên nhích theo hướng, nắp nhấc lên); press: thu nhỏ/nhấn xuống.',
      'Loop chỉ khi nút đang tải: anim.loopOn = "busy" (nút có aria-busy="true").',
    ],
  },
  menu: {
    label: 'Menu', viewBox: '0 0 48 48', sizes: [24, 32, 40], display: 32, mode: 'style', speed: 0.8,
    maxShapes: 10, maxLayers: 3, minStrokePx: 1.25, text: false, backdrop: 'optional', loop: 'hover', enter: true, press: true,
    rules: [
      '1 vật chính khối to (+ tối đa 1 vật phụ nhỏ như huy hiệu). Bỏ hết chi tiết thừa.',
      'Không chữ. Chi tiết nhỏ nhất phải còn thấy ở 24px.',
      'Có thể có vòng tròn nền nhỏ. Loop chỉ chạy khi hover (loopOn "hover").',
    ],
  },
  action: {
    label: 'Action (3 trạng thái)', viewBox: '0 0 48 48', sizes: [24, 32, 48], display: 32, mode: 'style', speed: 0.8,
    maxShapes: 22, maxLayers: 8, minStrokePx: 1.25, text: false, backdrop: 'optional', loop: 'state', enter: true, press: true, stateful: true,
    hover: ['none', 'lift', 'grow', 'tilt-right', 'tilt-left', 'slide-right', 'slide-up', 'nudge-down', 'wiggle', 'bounce', 'pop', 'lift-tilt', 'lift-tilt-left'],
    rules: [
      'Icon kể một hành động qua 3 trạng thái: init (sẵn sàng) → loading (đang làm) → done (xong). Tuỳ chọn: error.',
      'Mỗi PHẦN thay đổi giữa các trạng thái = 1 layer, khai báo "states": {init, loading, done} với show / pose / enter / loop / draw.',
      'init: vật thể ở tư thế "mời bấm" (phong bì mở, giỏ trống). loading: biến đổi vật thể + 1 chuyển động lặp nhẹ. done: vật thể rời đi/thu nhỏ, dấu ✓ vẽ ra.',
      'Dùng "showIn" để layer chỉ hiện ở một số trạng thái (vd: dấu ✓ showIn ["done"]). Loop chỉ đặt trong states.loading.loop.',
    ],
  },
  card: {
    label: 'Card', viewBox: '0 0 120 90', sizes: [96, 128, 160], display: 128, mode: 'style', speed: 1,
    maxShapes: 30, maxLayers: 5, minStrokePx: 0.8, text: true, backdrop: true, loop: 'any', enter: true, press: false,
    rules: [
      'Minh hoạ nhỏ: 2–3 đồ vật chồng lên nhau, có chiều sâu.',
      'Hai layer chính nghiêng ngược chiều khi hover; xuất hiện có nhịp (enterDelay lệch nhau).',
      'Tối đa 1 chi tiết loop nhỏ. Có thể dùng chữ ngắn (1–4 ký tự).',
    ],
  },
  hero: {
    label: 'Hero / Empty state', viewBox: '0 0 200 140', sizes: [200, 280], display: 240, mode: 'style', speed: 1.15,
    maxShapes: 60, maxLayers: 8, minStrokePx: 0.8, text: true, backdrop: true, loop: 'any', enter: true, press: false,
    rules: [
      'Một cảnh nhỏ kể chuyện (vd: hộp thư trống với lá thư bay ra).',
      'Được phép nhiều loop nhẹ, lệch pha nhau.',
    ],
  },
};

/** "Tính cách chuyển động" của website — nhân vào thời lượng, biên độ và easing của mọi animation. */
export const MOTION = {
  playful: { label: 'Vui nhộn', dur: 1, amp: 1, ease: 'cubic-bezier(.34,1.56,.64,1)', desc: 'nảy, nghiêng rõ, có quán tính' },
  calm: { label: 'Điềm tĩnh', dur: 0.75, amp: 0.5, ease: 'cubic-bezier(.4,0,.2,1)', desc: 'mượt, biên độ nhỏ' },
  snappy: { label: 'Nhanh gọn', dur: 0.5, amp: 0.8, ease: 'cubic-bezier(.2,.9,.3,1.25)', desc: 'nhanh, dứt khoát' },
  minimal: { label: 'Tối giản', dur: 0.55, amp: 0.3, ease: 'cubic-bezier(.25,.1,.25,1)', desc: 'gần như tĩnh, chỉ gợi ý' },
};

/** Kiểu render: quyết định cách tô và hiệu ứng bề mặt */
export const RENDERS = {
  craft: { label: 'Craft — giấy thủ công', desc: 'khối giấy phẳng, mặt p + thân m lệch 3px, vân giấy, bóng lệch cứng' },
  flat: { label: 'Flat — khối phẳng', desc: 'khối màu phẳng như craft nhưng không vân giấy/bóng' },
  line: { label: 'Line — nét (kiểu Lucide)', desc: 'chỉ nét stroke, màu currentColor, đầu nét tròn, không tô' },
};

export const DEFAULT_STYLE = {
  name: 'Phong cách mới',
  render: 'craft',
  renderBySlot: { toolbar: 'line', button: 'line' },
  palette: 'info',
  palettes: null, // null = cho phép mọi palette; hoặc mảng tên palette được dùng
  accent1: 'yellow',
  accent2: 'red',
  stroke: { width: 2 },
  texture: 'paper', // paper | none
  shadow: 'offset', // offset | none
  motion: 'playful',
  notes: '', // mô tả phong cách bằng lời (AI đọc)
};

export function mergeStyle(style) {
  return { ...DEFAULT_STYLE, ...(style || {}), stroke: { ...DEFAULT_STYLE.stroke, ...(style?.stroke || {}) }, renderBySlot: { ...DEFAULT_STYLE.renderBySlot, ...(style?.renderBySlot || {}) } };
}

/** Kiểu render thực tế của 1 slot trong 1 phong cách */
export function slotMode(style, slot) {
  const st = mergeStyle(style);
  if (st.renderBySlot?.[slot]) return st.renderBySlot[slot];
  const s = SLOTS[slot];
  return s && s.mode === 'line' ? 'line' : st.render;
}

/** Chọn slot phù hợp nhất theo cỡ hiển thị (px) */
export function slotForSize(size, available = Object.keys(SLOTS)) {
  let best = available[0], d = Infinity;
  for (const k of available) {
    const s = SLOTS[k];
    if (!s) continue;
    const dd = Math.min(...s.sizes.map((x) => Math.abs(x - size)));
    if (dd < d) { d = dd; best = k; }
  }
  return best;
}
