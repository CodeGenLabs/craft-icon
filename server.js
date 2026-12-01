// Web server cho craft-icon studio — không cần framework.
// API:
//   /api/projects (GET, POST)   /api/projects/:id (GET, PUT, DELETE)
//   /api/icons?project=&slot=   /api/icons/:id (GET, PUT, DELETE)   POST /api/icons
//   /api/icons/:id/export?format=svg|html|react|vue|png
//   /api/bundle.js?project=     /api/validate (POST)   /api/events (SSE)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listIcons, getIcon, saveIcon, deleteIcon, listProjects, getProject, saveProject, deleteProject, styleOf, DATA_DIR, PROJECT_DIR } from './shared/store.js';
import { toSVG, toHTML, toReact, toVue, toWebComponent, validate } from './shared/render.js';
import { toPNG } from './shared/png.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 5178);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

const clients = new Set();
let pending;
const notify = () => {
  clearTimeout(pending);
  pending = setTimeout(() => { for (const res of clients) res.write('event: change\ndata: {}\n\n'); }, 120);
};
fs.watch(DATA_DIR, notify);
fs.watch(PROJECT_DIR, notify);

const send = (res, code, body, type = 'application/json; charset=utf-8', extra = {}) => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = (req) => new Promise((ok, fail) => {
  let b = '';
  req.on('data', (c) => { b += c; if (b.length > 2e6) req.destroy(); });
  req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { fail(e); } });
});

const EXPORTS = {
  svg: [toSVG, 'image/svg+xml', 'svg'],
  html: [toHTML, 'text/html; charset=utf-8', 'html'],
  react: [toReact, 'text/javascript; charset=utf-8', 'jsx'],
  vue: [toVue, 'text/plain; charset=utf-8', 'vue'],
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const q = (k) => url.searchParams.get(k) || undefined;
  try {
    if (p === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(': ok\n\n');
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    // projects
    if (p === '/api/projects' && req.method === 'GET') return send(res, 200, listProjects());
    if (p === '/api/projects' && req.method === 'POST') return send(res, 201, saveProject(await readBody(req)));
    let m = p.match(/^\/api\/projects\/([^/]+)$/);
    if (m) {
      const id = decodeURIComponent(m[1]);
      if (req.method === 'GET') { const pr = getProject(id); return pr ? send(res, 200, pr) : send(res, 404, { error: 'not found' }); }
      if (req.method === 'PUT') return send(res, 200, saveProject({ ...(await readBody(req)), id }, { overwrite: true }));
      if (req.method === 'DELETE') return send(res, deleteProject(id) ? 200 : 404, { ok: true });
    }
    // icons
    if (p === '/api/icons' && req.method === 'GET') return send(res, 200, listIcons({ project: q('project'), slot: q('slot'), concept: q('concept') }));
    if (p === '/api/icons' && req.method === 'POST') return send(res, 201, saveIcon(await readBody(req)));
    if (p === '/api/validate' && req.method === 'POST') { const s = await readBody(req); return send(res, 200, { warnings: validate(s, { style: styleOf(s) }) }); }
    if (p === '/api/bundle.js') {
      const icons = listIcons({ project: q('project') });
      return send(res, 200, toWebComponent(icons, styleOf), 'text/javascript; charset=utf-8', url.searchParams.has('download') ? { 'content-disposition': 'attachment; filename="craft-icons.js"' } : {});
    }
    m = p.match(/^\/api\/icons\/([^/]+)$/);
    if (m) {
      const id = decodeURIComponent(m[1]);
      if (req.method === 'GET') { const i = getIcon(id); return i ? send(res, 200, i) : send(res, 404, { error: 'not found' }); }
      if (req.method === 'PUT') return send(res, 200, saveIcon({ ...(await readBody(req)), id }, { overwrite: true }));
      if (req.method === 'DELETE') return send(res, deleteIcon(id) ? 200 : 404, { ok: true });
    }
    m = p.match(/^\/api\/icons\/([^/]+)\/export$/);
    if (m) {
      const icon = getIcon(decodeURIComponent(m[1]));
      if (!icon) return send(res, 404, { error: 'not found' });
      const style = styleOf(icon);
      const fmt = q('format') || 'svg';
      const dl = url.searchParams.has('download');
      if (fmt === 'png') {
        const png = await toPNG(icon, Number(q('size') || 480), { style });
        if (!png) return send(res, 501, { error: 'Chưa cài @resvg/resvg-js' });
        return send(res, 200, png, 'image/png', dl ? { 'content-disposition': `attachment; filename="${icon.id}.png"` } : {});
      }
      const ex = EXPORTS[fmt];
      if (!ex) return send(res, 400, { error: 'format không hỗ trợ' });
      return send(res, 200, ex[0](icon, { style }), ex[1], dl ? { 'content-disposition': `attachment; filename="${icon.id}.${ex[2]}"` } : {});
    }
    // static
    let rel = p === '/' ? '/public/index.html' : p;
    if (!rel.startsWith('/public/') && !rel.startsWith('/shared/')) rel = '/public' + rel;
    const blocked = ['/shared/store', '/shared/png'].some((b) => rel.startsWith(b));
    const fp = path.join(ROOT, path.normalize(rel));
    if (blocked || !fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) return send(res, 404, 'Not found', 'text/plain');
    return send(res, 200, fs.readFileSync(fp), MIME[path.extname(fp)] || 'application/octet-stream');
  } catch (e) {
    return send(res, 500, { error: String(e.message || e) });
  }
});

server.listen(PORT, '127.0.0.1', () => console.log(`craft-icon studio: http://localhost:${PORT}`));
