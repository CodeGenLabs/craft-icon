// Lưu trữ dạng file JSON — dùng chung cho web server và MCP server.
//   data/projects/<id>.json   phong cách của 1 website
//   data/icons/<id>.json      icon (có project, concept, slot)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize, slug, validate, mergeStyle } from './render.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.CRAFT_ICON_DATA || path.join(ROOT, 'data');
export const DATA_DIR = path.join(BASE, 'icons');
export const PROJECT_DIR = path.join(BASE, 'projects');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(PROJECT_DIR, { recursive: true });

const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const iconFile = (id) => path.join(DATA_DIR, `${slug(id)}.json`);
const projFile = (id) => path.join(PROJECT_DIR, `${slug(id)}.json`);
const stamp = (obj, prev) => { const now = new Date().toISOString(); obj.createdAt = prev?.createdAt || now; obj.updatedAt = now; return obj; };

// ---------- projects ----------
export function listProjects() {
  return fs.readdirSync(PROJECT_DIR).filter((f) => f.endsWith('.json')).map((f) => readJSON(path.join(PROJECT_DIR, f))).filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name));
}
export const getProject = (id) => (id && fs.existsSync(projFile(id)) ? readJSON(projFile(id)) : null);
export const styleOf = (icon) => getProject(icon?.project)?.style || null;

export function saveProject({ id, name, style, description }, { overwrite = false } = {}) {
  let pid = slug(id || name);
  if (!overwrite) { let n = 2; const b = pid; while (fs.existsSync(projFile(pid))) pid = `${b}-${n++}`; }
  const prev = getProject(pid);
  const p = stamp({ id: pid, name: name || prev?.name || pid, description: description ?? prev?.description ?? '', style: mergeStyle({ ...(prev?.style || {}), ...(style || {}), name: name || prev?.name || pid }) }, prev);
  fs.writeFileSync(projFile(pid), JSON.stringify(p, null, 2));
  return p;
}

export function deleteProject(id) {
  const f = projFile(id);
  if (!fs.existsSync(f)) return false;
  fs.unlinkSync(f);
  return true;
}

// ---------- icons ----------
export function listIcons({ project, slot, concept } = {}) {
  return fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.json')).map((f) => readJSON(path.join(DATA_DIR, f))).filter(Boolean)
    .filter((i) => (!project || i.project === project) && (!slot || i.slot === slot) && (!concept || i.concept === slug(concept)))
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}
export const getIcon = (id) => (fs.existsSync(iconFile(id)) ? readJSON(iconFile(id)) : null);

function uniqueId(base) {
  let id = slug(base), n = 2;
  while (fs.existsSync(iconFile(id))) id = `${slug(base)}-${n++}`;
  return id;
}

/** Tạo mới (id tự sinh duy nhất) hoặc ghi đè nếu overwrite = true. Trả về { icon, warnings } */
export function saveIcon(spec, { overwrite = false } = {}) {
  const s = normalize(spec);
  delete s.createdAt; delete s.updatedAt;
  if (overwrite && spec.id) s.id = slug(spec.id);
  else s.id = uniqueId(spec.id || (s.concept && s.slot ? `${s.concept}-${s.slot}` : s.name));
  const warnings = validate(s, { style: styleOf(s) });
  const prev = getIcon(s.id);
  stamp(s, prev);
  fs.writeFileSync(iconFile(s.id), JSON.stringify(s, null, 2));
  return { icon: s, warnings };
}

export function deleteIcon(id) {
  const f = iconFile(id);
  if (!fs.existsSync(f)) return false;
  fs.unlinkSync(f);
  return true;
}
