#!/usr/bin/env node
// MCP server (stdio) — cho AI (Claude Code, Claude Desktop, Cursor…) tạo/sửa/xuất icon trực tiếp.
// Hệ thống: Phong cách (project) × Slot × Concept. Quy tắc lấy từ shared/system.js (nguồn duy nhất).
// Icon ghi vào data/; web studio đang chạy sẽ tự cập nhật (SSE).
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { listIcons, getIcon, saveIcon, deleteIcon, listProjects, getProject, saveProject, styleOf } from '../shared/store.js';
import { guide, instructionsText, slotRulesText, styleText, toSVG, toHTML, toReact, toVue, toWebComponent, validate, SLOTS, MOTION, RENDERS, PALETTES, slug } from '../shared/render.js';
import { toPNG, sheetPNG, statesPNG, pngAvailable } from '../shared/png.js';

const STUDIO = `http://localhost:${process.env.PORT || 5178}`;
const server = new McpServer({ name: 'craft-icon', version: '0.3.0' }, { instructions: instructionsText() });

const text = (t) => ({ type: 'text', text: t });
const img = (png) => (png ? [{ type: 'image', data: png.toString('base64'), mimeType: 'image/png' }] : []);
const err = (t) => ({ isError: true, content: [text(t)] });
const strip = ({ createdAt, updatedAt, ...rest }) => rest;
const slotEnum = z.enum(Object.keys(SLOTS));
const specSchema = z.record(z.any()).describe('craft-icon spec (name, palette, layers[...]) — xem get_brief / get_icon_guide');

/** Ảnh so sánh: icon cùng slot trong project + cùng concept ở các slot khác */
async function compareImages(icon) {
  const style = styleOf(icon);
  const out = [...img(await statesPNG(icon, style))];
  if (icon.project && icon.slot) {
    const sib = listIcons({ project: icon.project, slot: icon.slot }).filter((i) => i.id !== icon.id).slice(0, 5);
    if (sib.length) out.push(...img(await sheetPNG([{ spec: icon, style, label: `★ ${icon.name}`, highlight: true }, ...sib.map((s) => ({ spec: s, style }))], { title: `So sánh cùng slot "${icon.slot}" — hàng dưới là cỡ hiển thị thật` })));
  }
  if (icon.project && icon.concept) {
    const fam = listIcons({ project: icon.project, concept: icon.concept }).filter((i) => i.id !== icon.id);
    if (fam.length) {
      const order = Object.keys(SLOTS);
      const all = [icon, ...fam].sort((a, b) => order.indexOf(b.slot) - order.indexOf(a.slot));
      out.push(...img(await sheetPNG(all.map((s) => ({ spec: s, style, label: s.slot, highlight: s.id === icon.id })), { title: `Concept "${icon.concept}" trên các slot — phải cùng hình ảnh` })));
    }
  }
  return out;
}

function resultText(icon, warnings, verb) {
  return `${verb} "${icon.name}" (id: ${icon.id}${icon.project ? `, project: ${icon.project}, slot: ${icon.slot}, concept: ${icon.concept}` : ''}). Xem & hover thử: ${STUDIO}/#${icon.id}
${warnings.length ? `Cảnh báo (hãy sửa bằng update_icon):\n- ${warnings.join('\n- ')}` : 'Không có cảnh báo. Hãy nhìn ảnh so sánh: độ dày nét, mật độ chi tiết, kích thước vật thể có đồng đều với bộ không?'}`;
}

// ---------- projects ----------
server.registerTool('list_projects', {
  title: 'Danh sách phong cách (project)',
  description: 'Liệt kê các project (mỗi website một phong cách) và số icon theo slot.',
  inputSchema: {},
}, async () => {
  const ps = listProjects();
  if (!ps.length) return { content: [text('Chưa có project. Dùng create_project.')] };
  return {
    content: [text(ps.map((p) => {
      const icons = listIcons({ project: p.id });
      const bySlot = Object.keys(SLOTS).map((s) => `${s}:${icons.filter((i) => i.slot === s).length}`).join(' ');
      return `- ${p.id}: ${p.name} — render ${p.style.render}, motion ${p.style.motion}, ${icons.length} icon (${bySlot})${p.description ? `\n  ${p.description}` : ''}`;
    }).join('\n'))],
  };
});

const styleSchema = z.object({
  render: z.enum(Object.keys(RENDERS)).optional().describe('Kiểu render mặc định cho menu/card/hero'),
  renderBySlot: z.record(z.enum(Object.keys(RENDERS))).optional().describe('Ghi đè theo slot, mặc định {toolbar:"line", button:"line"}'),
  palette: z.string().optional().describe(`Palette mặc định: ${Object.keys(PALETTES).join(', ')}`),
  palettes: z.array(z.string()).nullable().optional().describe('Giới hạn palette được dùng (null = tất cả)'),
  accent1: z.string().optional(), accent2: z.string().optional(),
  stroke: z.object({ width: z.number() }).optional(),
  texture: z.enum(['paper', 'none']).optional(),
  shadow: z.enum(['offset', 'none']).optional(),
  motion: z.enum(Object.keys(MOTION)).optional().describe(Object.entries(MOTION).map(([k, v]) => `${k}: ${v.desc}`).join('; ')),
  notes: z.string().optional().describe('Mô tả phong cách bằng lời: cảm giác, đối tượng người dùng, đặc điểm hình khối'),
}).partial();

server.registerTool('create_project', {
  title: 'Tạo phong cách cho website',
  description: 'Tạo project = phong cách icon của 1 website. Nếu có website tham chiếu, hãy phân tích màu, bo góc, độ dày nét, cảm giác (vui/điềm tĩnh/tối giản) rồi điền style + notes.',
  inputSchema: { name: z.string(), description: z.string().optional(), style: styleSchema.optional() },
}, async ({ name, description, style }) => {
  const p = saveProject({ name, description, style });
  return { content: [text(`Đã tạo project "${p.name}" (id: ${p.id}).\n\n${styleText(p.style)}`)] };
});

server.registerTool('update_project_style', {
  title: 'Sửa phong cách project',
  description: 'Cập nhật một phần style của project. Mọi icon của project tự đổi theo (render, motion, texture…).',
  inputSchema: { id: z.string(), style: styleSchema, description: z.string().optional() },
}, async ({ id, style, description }) => {
  if (!getProject(id)) return err(`Không có project "${id}"`);
  const p = saveProject({ id, style, description }, { overwrite: true });
  return { content: [text(`Đã cập nhật.\n\n${styleText(p.style)}`)] };
});

// ---------- brief ----------
server.registerTool('get_brief', {
  title: 'Đề bài thiết kế (gọi trước khi vẽ)',
  description: 'Trả về quy tắc phong cách project + quy tắc slot, icon mẫu cùng slot (spec + ảnh), các phiên bản sẵn có của concept ở slot khác. Luôn gọi trước create_icon.',
  inputSchema: { project: z.string(), slot: slotEnum, concept: z.string().optional() },
}, async ({ project, slot, concept }) => {
  const p = getProject(project);
  if (!p) return err(`Không có project "${project}". Dùng list_projects hoặc create_project.`);
  const style = p.style;
  const same = listIcons({ project, slot });
  const fam = concept ? listIcons({ project, concept }) : [];
  const concepts = [...new Set(listIcons({ project }).map((i) => i.concept).filter(Boolean))];
  const refs = same.slice(0, 2).map((i) => `\`\`\`json\n${JSON.stringify(strip(i))}\n\`\`\``).join('\n');
  const famTxt = fam.length ? `\n## Concept "${slug(concept)}" đã có ở: ${fam.map((i) => i.slot).join(', ')}\nGiữ cùng hình ảnh, rút gọn/thêm chi tiết theo slot.\n${fam.map((i) => `\`\`\`json\n${JSON.stringify(strip(i))}\n\`\`\``).join('\n')}` : '';
  const content = [text(`# Đề bài: project "${p.name}" · slot "${slot}"${concept ? ` · concept "${slug(concept)}"` : ''}

${styleText(style)}

${slotRulesText(slot, style)}

## Concept đã có trong project
${concepts.join(', ') || '(chưa có)'}

## Icon mẫu cùng slot (bắt chước mật độ chi tiết, độ dày, bố cục)
${refs || '(chưa có icon nào ở slot này — bạn đang đặt chuẩn cho cả bộ, hãy làm thật gọn gàng)'}
${famTxt}

Gọi create_icon với project="${project}", slot="${slot}", concept="${concept ? slug(concept) : '<concept>'}". Định dạng đầy đủ: get_icon_guide.`)];
  if (same.length) content.push(...img(await sheetPNG(same.slice(0, 6).map((s) => ({ spec: s, style })), { title: `Các icon slot "${slot}" hiện có` })));
  if (fam.length) content.push(...img(await sheetPNG(fam.map((s) => ({ spec: s, style, label: s.slot })), { title: `Concept "${slug(concept)}" hiện có` })));
  return { content };
});

server.registerTool('get_icon_guide', {
  title: 'Định dạng spec đầy đủ',
  description: 'Định dạng spec JSON: shape, token màu, toàn bộ animation, quy tắc mọi slot và kiểu render.',
  inputSchema: {},
}, async () => ({ content: [text(guide())] }));

// ---------- icons ----------
server.registerTool('create_icon', {
  title: 'Tạo icon',
  description: 'Tạo và lưu icon. Truyền project + slot + concept để icon ăn theo phong cách và được kiểm tra theo slot. Trả về cảnh báo, ảnh preview và ảnh so sánh với bộ — hãy xem và sửa bằng update_icon.',
  inputSchema: { project: z.string().optional(), slot: slotEnum.optional(), concept: z.string().optional(), spec: specSchema },
}, async ({ project, slot, concept, spec }) => {
  if (project && !getProject(project)) return err(`Không có project "${project}"`);
  const full = { ...spec, ...(project && { project }), ...(slot && { slot }), ...(concept && { concept }) };
  delete full.id;
  const { icon, warnings } = saveIcon(full);
  const style = styleOf(icon);
  return { content: [text(resultText(icon, warnings, 'Đã lưu')), ...img(await toPNG(icon, 420, { style })), ...(await compareImages(icon))] };
});

server.registerTool('update_icon', {
  title: 'Sửa icon',
  description: 'Ghi đè spec của icon theo id (truyền spec đầy đủ; project/slot/concept giữ nguyên nếu không truyền). Trả về preview + so sánh mới.',
  inputSchema: { id: z.string(), spec: specSchema },
}, async ({ id, spec }) => {
  const prev = getIcon(id);
  if (!prev) return err(`Không có icon id "${id}"`);
  const { icon, warnings } = saveIcon({ project: prev.project, slot: prev.slot, concept: prev.concept, ...spec, id }, { overwrite: true });
  return { content: [text(resultText(icon, warnings, 'Đã cập nhật')), ...img(await toPNG(icon, 420, { style: styleOf(icon) })), ...(await compareImages(icon))] };
});

server.registerTool('validate_icon', {
  title: 'Kiểm tra spec (không lưu)',
  description: 'Kiểm tra spec theo phong cách + slot mà không lưu; trả về cảnh báo và ảnh preview.',
  inputSchema: { project: z.string().optional(), slot: slotEnum.optional(), spec: specSchema },
}, async ({ project, slot, spec }) => {
  const full = { ...spec, ...(project && { project }), ...(slot && { slot }) };
  const style = project ? getProject(project)?.style : null;
  const w = validate(full, { style });
  return { content: [text(w.length ? `Cảnh báo:\n- ${w.join('\n- ')}` : 'Spec hợp lệ.'), ...img(await toPNG(full, 420, { style })), ...img(await statesPNG(full, style))] };
});

server.registerTool('list_icons', {
  title: 'Danh sách icon',
  description: 'Liệt kê icon, lọc theo project / slot / concept.',
  inputSchema: { project: z.string().optional(), slot: slotEnum.optional(), concept: z.string().optional() },
}, async (f) => {
  const icons = listIcons(f);
  return { content: [text(icons.length ? icons.map((i) => `- ${i.id}: ${i.name} [${i.project || '-'} · ${i.slot || '-'} · ${i.concept || '-'}]`).join('\n') : 'Không có icon nào.')] };
});

server.registerTool('get_icon', {
  title: 'Lấy icon / xuất mã',
  description: 'Lấy icon theo id: spec (JSON), svg (SVG độc lập có animation), html, react, vue, png.',
  inputSchema: { id: z.string(), format: z.enum(['spec', 'svg', 'html', 'react', 'vue', 'png']).default('spec') },
}, async ({ id, format }) => {
  const icon = getIcon(id);
  if (!icon) return err(`Không có icon id "${id}"`);
  const style = styleOf(icon);
  if (format === 'png') return { content: img(await toPNG(icon, 480, { style })) };
  const out = { spec: () => JSON.stringify(strip(icon), null, 2), svg: () => toSVG(icon, { style }), html: () => toHTML(icon, { style }), react: () => toReact(icon, { style }), vue: () => toVue(icon, { style }) }[format]();
  return { content: [text(out)] };
});

server.registerTool('export_bundle', {
  title: 'Xuất bundle web component',
  description: 'File JS định nghĩa <craft-icon name="concept" variant="toolbar|button|menu|card|hero"> cho các icon của project (bỏ variant thì tự chọn theo size).',
  inputSchema: { project: z.string().optional() },
}, async ({ project }) => ({ content: [text(toWebComponent(listIcons({ project }), styleOf))] }));

server.registerTool('delete_icon', {
  title: 'Xoá icon',
  description: 'Xoá vĩnh viễn một icon theo id.',
  inputSchema: { id: z.string() },
  annotations: { destructiveHint: true },
}, async ({ id }) => ({ content: [text(deleteIcon(id) ? `Đã xoá ${id}` : `Không có icon id "${id}"`)] }));

// ---------- prompts ----------
server.registerPrompt('new-icon', {
  title: 'Tạo 1 icon',
  description: 'Tạo một icon cho project ở một slot',
  argsSchema: { project: z.string(), slot: z.string().describe(Object.keys(SLOTS).join(' | ')), description: z.string().describe('Icon thể hiện gì, chuyển động thế nào') },
}, ({ project, slot, description }) => ({
  messages: [{ role: 'user', content: { type: 'text', text: `Tạo icon cho project "${project}", slot "${slot}": ${description}.
1) Gọi get_brief(project, slot, concept). 2) create_icon. 3) Xem ảnh preview + so sánh, sửa bằng update_icon cho tới khi hết cảnh báo và đồng đều với bộ (tối đa 3 vòng). 4) Báo lại id và mô tả ngắn animation.` } }],
}));

server.registerPrompt('new-concept', {
  title: 'Tạo 1 concept cho mọi slot',
  description: 'Tạo cùng một ý (vd: hoá đơn) ở nhiều slot với hình ảnh thống nhất',
  argsSchema: { project: z.string(), concept: z.string(), description: z.string(), slots: z.string().optional().describe('vd: "card,menu,button,toolbar" (mặc định 4 slot này)') },
}, ({ project, concept, description, slots }) => ({
  messages: [{ role: 'user', content: { type: 'text', text: `Tạo concept "${concept}" (${description}) cho project "${project}" ở các slot: ${slots || 'card, menu, button, toolbar'}.
Làm theo thứ tự từ slot lớn đến nhỏ. Với mỗi slot: get_brief(project, slot, concept) → create_icon → xem ảnh so sánh concept → sửa.
Giữ CÙNG hình ảnh chính ở mọi slot; slot nhỏ hơn thì bỏ chi tiết phụ, nét đơn giản hơn. Animation hợp với từng slot (toolbar nhẹ, button gợi ý hành động + busy, menu loop khi hover, card có nhịp xuất hiện).` } }],
}));

server.registerResource('icon-guide', 'craft-icon://guide', { title: 'Định dạng spec', mimeType: 'text/markdown' },
  async (uri) => ({ contents: [{ uri: uri.href, text: guide() }] }));

await server.connect(new StdioServerTransport());
console.error(`craft-icon MCP 0.3 — ${listProjects().length} project, PNG preview: ${pngAvailable() ? 'có' : 'không'}`);
