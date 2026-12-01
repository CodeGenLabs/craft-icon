# craft-icon

Studio tạo **icon SVG có animation** theo nhiều phong cách (giấy thủ công, phẳng, nét), lưu thành thư viện để dùng cho web app và menu. Có **MCP server** để AI tạo icon trực tiếp.

## Chạy

```powershell
npm install
npm start          # http://localhost:5178  (demo menu: /demo.html)
node scripts/seed.js   # (tuỳ chọn) tạo lại bộ icon mẫu
```

## Kỹ thuật kiểu craft

| Thành phần | Cách làm |
|---|---|
| Hình | SVG inline, `viewBox 0 0 120 90`, toàn khối phẳng (`rect`, `path`) |
| Màu | Class token (`p` giấy, `m` giữa, `d` đậm, `k` mực, `a1`/`a2` accent) → CSS variable theo palette, đổi theme sáng/tối không cần sửa SVG |
| Chất giấy | `filter` `feTurbulence` + `feComposite` phủ hạt nhiễu lên hình; `drop-shadow(1.5px 2.5px 0)` tạo bóng cứng |
| Khối nổi | Mỗi mặt = rect màu `m` lệch xuống 3px + rect `p` phía trên |
| Animation | Chia 2 nhóm `.mv`/`.mv2`, `transform-box: fill-box; transform-origin: 50% 100%`, `transition .6s` — hover `a/button` cha thì `.mv` nhấc lên nghiêng +4°, `.mv2` nghiêng −3° |
| Trang trí | Vòng tròn "mặt trời" + ngôi sao 4 cánh (`clip-path`) xoay 45° khi hover |

Studio mở rộng thêm: animation khi xuất hiện (pop/rise/drop/stamp…), vẽ nét (`stroke-dashoffset`), loop (float/bob/blink/heartbeat…), loop chỉ khi hover, `prefers-reduced-motion`.

## Hệ thống thiết kế: Phong cách × Slot × Concept

- **Project (phong cách website)** — `data/projects/<id>.json`: kiểu render (`craft` | `flat` | `line`), render theo slot (mặc định toolbar/button dùng `line`), palette, độ dày nét, vân giấy, bóng, tính cách chuyển động (`playful` | `calm` | `snappy` | `minimal`). Đổi phong cách là cả bộ icon đổi theo.
- **Slot** — `shared/system.js`: `toolbar` (24, nét, ≤5 hình, hover nhẹ), `button` (24, currentColor, press + loop khi `aria-busy`), `menu` (48, ≤10 hình, loop khi hover), `action` (48, 3 trạng thái), `card` (120×90, minh hoạ), `hero` (200×140). Mỗi slot có ngân sách chi tiết và animation được phép — server kiểm tra (lint) và trả cảnh báo.
- **Concept** — cùng một ý ở nhiều slot (vd `hop-thu-card`, `hop-thu-menu`, `hop-thu-button`, `hop-thu-toolbar`), cùng hình ảnh, khác mức chi tiết.

## Icon hành động 3 trạng thái (slot `action`)

`init → loading → done` (tuỳ chọn `error`). Mỗi layer khai báo cách nó thay đổi theo trạng thái:

```jsonc
{ "id": "flap-front", "origin": "50% 0%",
  "states": {
    "init":    { "pose": { "sy": 0 }, "show": false },        // nắp chưa gập
    "loading": { "show": true, "dur": 0.32, "delay": 0.2 },   // gập xuống quanh bản lề
    "done":    { "pose": { "tx": 10, "ty": -12 }, "show": false } } }  // bay đi
{ "id": "check", "showIn": ["done"], "states": { "done": { "enter": "pop", "draw": true } } }
```

- `pose` (tx, ty, r, s, sx, sy — đơn vị khung) chuyển mượt bằng transition; `enter` chạy keyframe khi vào trạng thái; `loop` lặp trong trạng thái; `draw` vẽ lại nét; `showIn` = chỉ hiện ở các trạng thái liệt kê.
- Trang web đổi trạng thái bằng `data-state` trên `<svg>` (không vẽ lại nên giữ transition). Web component: `el.state = 'loading'` hoặc `await el.run(fetch(...))` → loading → done/error → tự về init. React/Vue: prop `state`.
- Lint kiểm tra: loading phải có biến đổi + 1 loop, done phải có dấu hiệu riêng. MCP trả dải ảnh tĩnh init/loading/done để AI tự soát.

## Bộ mẫu

`node scripts/seed.js --reset` tạo 3 phong cách × bộ icon thương mại điện tử (giỏ hàng, thanh toán, đơn hàng, cài đặt, tài khoản, thông báo, tìm kiếm, yêu thích, xoá, gửi) và 3 icon hành động (gửi mail, thêm vào giỏ, thanh toán):

| Project | Render | Chuyển động |
|---|---|---|
| `craft-paper` | craft (giấy, vân, bóng lệch) — toolbar/button dạng nét | playful |
| `flat-calm` | flat — toolbar/button dạng nét | calm |
| `line-minimal` | line ở mọi slot, nét 1.75 | snappy |

Xem: `/demo.html?project=craft-paper` (hoặc `flat-calm`, `line-minimal`).

## Cấu trúc

- `shared/system.js` — slot, tính cách chuyển động, kiểu render, phong cách mặc định (nguồn duy nhất của quy tắc)
- `shared/render.js` — renderer spec + phong cách → SVG + CSS, lint theo slot, hướng dẫn cho AI, xuất SVG/HTML/React/Vue/web component
- `shared/store.js` — lưu `data/projects/*.json` và `data/icons/*.json`
- `shared/png.js` — ảnh preview và ảnh so sánh cho AI
- `server.js` — web server + REST API + SSE (studio tự cập nhật khi file thay đổi)
- `mcp/server.js` — MCP server (stdio)
- `skill/craft-icon/SKILL.md` — skill hướng dẫn AI thiết kế đúng phong cách
- `public/` — giao diện studio, `demo.html` dùng `<craft-icon>`

## MCP

Claude Code tự nhận `.mcp.json` trong thư mục này. Nơi khác:

```powershell
claude mcp add craft-icon -- node D:/git-temp/craft-icon-maker/mcp/server.js
```

Server gửi `instructions` (quy trình + quy tắc) ngay khi kết nối. Tool: `list_projects`, `create_project`, `update_project_style`, `get_brief`, `get_icon_guide`, `create_icon`, `update_icon`, `validate_icon`, `list_icons`, `get_icon`, `export_bundle`, `delete_icon`. Prompt: `new-icon`, `new-concept`. `create_icon`/`update_icon` trả cảnh báo lint + ảnh preview + ảnh so sánh cùng slot / cùng concept để AI tự sửa cho đồng bộ.

## Dùng icon trong web app

```html
<script src="craft-icons.js"></script>   <!-- Xuất → Web component (project) -->
<button><craft-icon name="hop-thu" variant="button"></craft-icon> Hộp thư</button>   <!-- aria-busy="true" để chạy loop -->
<a href="/inbox"><craft-icon name="hop-thu" variant="menu"></craft-icon> Hộp thư</a>
<craft-icon name="hop-thu" size="20"></craft-icon>   <!-- bỏ variant: tự chọn theo size -->
```
