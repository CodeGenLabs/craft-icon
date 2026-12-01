---
name: craft-icon
description: Tạo bộ icon SVG có animation đồng bộ phong cách cho website — icon toolbar, button, menu, thẻ tính năng (card), hero/empty state, icon hành động 3 trạng thái (init → loading → done) — qua MCP craft-icon. Dùng khi người dùng muốn tạo/sửa/xuất icon động, icon menu/button/toolbar, bộ icon cho một website, hoặc nhắc tới craft-icon studio.
---

# craft-icon

Quy tắc thiết kế nằm ở **một chỗ duy nhất**: MCP server `craft-icon` (gửi kèm `instructions` khi kết nối, và trả về qua `get_brief`). Skill này chỉ chỉ đường — không lặp lại quy tắc.

## Mô hình

`Icon = Phong cách (project / website) × Slot (toolbar | button | menu | action | card | hero) × Concept (ý nghĩa)`

- **Phong cách** khoá: kiểu render (craft / flat / line), bảng màu, độ dày nét, vân giấy, bóng, tính cách chuyển động.
- **Slot** khoá: khung, ngân sách chi tiết, animation được phép (toolbar nhẹ, button có press + busy, menu loop khi hover, card có nhịp xuất hiện).
- **Concept**: cùng một ý ở mọi slot phải dùng cùng hình ảnh, chỉ khác mức chi tiết.

## Quy trình

1. `list_projects` — chọn project của website. Website mới → `create_project` (phân tích màu, bo góc, nét, cảm giác của site để điền `style` + `notes`).
2. `get_brief(project, slot, concept)` — **luôn gọi trước khi vẽ**.
3. `create_icon(project, slot, concept, spec)` → đọc cảnh báo, **nhìn ảnh preview + ảnh so sánh** (cùng slot, cùng concept) → `update_icon` tới khi hết cảnh báo và đồng đều với bộ.
4. Concept nhiều slot: card → menu → button → toolbar (lớn tới nhỏ, rút gọn dần).
   Icon hành động (gửi, thêm vào giỏ, thanh toán…): slot `action`, layer có `states` {init, loading, done, error} — xem `get_icon_guide`; kiểm tra dải ảnh trạng thái trả về.
5. Xuất: `export_bundle(project)` → `<craft-icon name="concept" variant="toolbar">`; hoặc `get_icon(id, format: svg|html|react|vue)`.

Prompt có sẵn trong MCP: `new-icon`, `new-concept`.

Không có MCP: chạy `npm start` trong thư mục craft-icon và ghi file `data/icons/<concept>-<slot>.json` (có `project`, `slot`, `concept`); định dạng xem hàm `guide()` trong `shared/render.js`.
