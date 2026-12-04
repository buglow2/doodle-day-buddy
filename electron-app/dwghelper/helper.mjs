// MomentPlan DWG 미리보기 도우미 (별도 프로그램, GPL-3.0 부품 libredwg-web 사용)
// 입력(한 줄에 하나): {"id":1,"file":"C:\\...\\a.dwg"}
// 출력(한 줄에 하나): {"id":1,"ok":true,"bb":[x0,y0,x1,y1],"segs":[{"c":"#111","p":[x,y,x,y,...]}],"texts":[...],"fills":[...]}
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { LibreDwg, Dwg_File_Type } from './lib/libredwg-web/dist/libredwg-web.js';

const here = path.dirname(fileURLToPath(import.meta.url));
let libP = null;
const lib = () => (libP = libP || LibreDwg.create(path.join(here, 'lib', 'libredwg-web', 'wasm').replace(/\\/g, '/')));

const ACI = { 1: '#e00000', 2: '#b8a000', 3: '#00a000', 4: '#009aa8', 5: '#0030e0', 6: '#c000c0', 7: '#111111', 8: '#666666', 9: '#999999' };
const r2 = v => Math.round(v * 100) / 100;
const cleanText = s => String(s || '')
  .replace(/\\[Pp]/g, '\n').replace(/\\~/g, ' ')
  .replace(/\\[A-Za-z][^;\\{}]*;/g, '').replace(/\\[LlOoKk]/g, '')
  .replace(/[{}]/g, '')
  .replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').replace(/%%%/g, '%');

function render(buf, isDxf) {
  return lib().then(L => {
    const ptr = L.dwg_read_data(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), isDxf ? Dwg_File_Type.DXF : Dwg_File_Type.DWG);
    if (ptr == null) throw new Error('read');
    const db = L.convert(ptr);
    try { L.dwg_free(ptr); } catch (e) {}
    const blocks = {}; ((db.tables.BLOCK_RECORD || {}).entries || []).forEach(b => { blocks[b.name] = b; });
    const layers = {}; ((db.tables.LAYER || {}).entries || []).forEach(l => { layers[l.name] = l; });
    const segs = [], texts = [], fills = [];
    let n = 0; const LIM = 600000;
    const colorOf = (e, parent) => { let ci = e.colorIndex; if (ci === 256 || ci == null) { const ly = layers[e.layer]; ci = ly ? Math.abs(ly.colorIndex || 7) : 7; } if (ci === 0) return parent || '#111111'; return ACI[ci] || '#444444'; };
    // 행렬 [a,b,c,d,e,f] : x' = a*x + c*y + e, y' = b*x + d*y + f
    const ap = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
    const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
    const sc = M => Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) || 1;
    const rotOf = M => Math.atan2(M[1], M[0]);
    const seg = (M, pts, c) => { if (pts.length < 2 || n > LIM) return; n += pts.length; const p = []; pts.forEach(q => { const w = ap(M, q[0], q[1]); p.push(r2(w[0]), r2(w[1])); }); segs.push({ c, p }); };
    const arcPts = (cx, cy, r, a0, a1) => { while (a1 <= a0) a1 += Math.PI * 2; const k = Math.max(8, Math.min(180, Math.ceil((a1 - a0) / (Math.PI / 48)))); const o = []; for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; };
    const bulge = (p1, p2, b) => { if (!b) return [p2]; const th = 4 * Math.atan(b), dx = p2[0] - p1[0], dy = p2[1] - p1[1], d = Math.hypot(dx, dy); if (!d) return [p2]; const rr = d / (2 * Math.sin(th / 2)), h = rr * Math.cos(th / 2); const cx = (p1[0] + p2[0]) / 2 - h * dy / d, cy = (p1[1] + p2[1]) / 2 + h * dx / d; const a0 = Math.atan2(p1[1] - cy, p1[0] - cx); const k = Math.max(4, Math.min(64, Math.ceil(Math.abs(th) / (Math.PI / 24)))); const o = []; for (let i = 1; i <= k; i++) { const a = a0 + th * i / k; o.push([cx + Math.abs(rr) * Math.cos(a), cy + Math.abs(rr) * Math.sin(a)]); } o[o.length - 1] = p2; return o; };
    const poly = (M, vs, closed, c) => { if (!vs || vs.length < 2) return; const pts = [[vs[0].x, vs[0].y]]; const m = vs.length - 1 + (closed ? 1 : 0); for (let i = 0; i < m; i++) { const a = vs[i], b = vs[(i + 1) % vs.length]; bulge([a.x, a.y], [b.x, b.y], a.bulge || 0).forEach(q => pts.push(q)); } seg(M, pts, c); };
    const text = (M, x, y, h, rot, s, c, ha, va, wf) => { s = cleanText(s); if (!s.trim() || !h) return; const w = ap(M, x, y); texts.push({ x: r2(w[0]), y: r2(w[1]), h: r2(h * sc(M)), r: r2((rot || 0) + rotOf(M)), s, c, ha: ha || 0, va: va || 0, wf: wf && wf > 0.2 ? r2(wf) : 1 }); };
    const draw = (ents, M, parentC, depth) => {
      for (const e of ents || []) {
        if (!e || e.isVisible === false || n > LIM) continue;
        const c = colorOf(e, parentC);
        try {
          switch (e.type) {
            case 'LINE': seg(M, [[e.startPoint.x, e.startPoint.y], [e.endPoint.x, e.endPoint.y]], c); break;
            case 'CIRCLE': seg(M, arcPts(e.center.x, e.center.y, e.radius, 0, Math.PI * 2), c); break;
            case 'ARC': seg(M, arcPts(e.center.x, e.center.y, e.radius, e.startAngle, e.endAngle), c); break;
            case 'ELLIPSE': { const m = e.majorAxisEndPoint, ra = e.axisRatio; let a0 = e.startAngle || 0, a1 = e.endAngle || Math.PI * 2; while (a1 <= a0) a1 += Math.PI * 2; const pts = []; for (let i = 0; i <= 72; i++) { const t = a0 + (a1 - a0) * i / 72; pts.push([e.center.x + m.x * Math.cos(t) - m.y * ra * Math.sin(t), e.center.y + m.y * Math.cos(t) + m.x * ra * Math.sin(t)]); } seg(M, pts, c); break; }
            case 'LWPOLYLINE': case 'POLYLINE2D': case 'POLYLINE3D': poly(M, e.vertices, ((e.flag || 0) & 1) === 1, c); break;
            case 'SPLINE': { const v = (e.fitPoints && e.fitPoints.length >= 2) ? e.fitPoints : e.controlPoints; if (v && v.length >= 2) seg(M, v.map(q => [q.x, q.y]), c); break; }
            case 'SOLID': case 'TRACE': { const q = [e.corner1, e.corner2, e.corner4 || e.corner3, e.corner3].filter(Boolean); if (q.length >= 3) { const p = []; q.forEach(z => { const w = ap(M, z.x, z.y); p.push(r2(w[0]), r2(w[1])); }); fills.push({ c, p }); } break; }
            case 'TEXT': { const al = (e.halign || e.valign) && e.endPoint && (e.endPoint.x || e.endPoint.y) ? e.endPoint : e.startPoint; text(M, al.x, al.y, e.textHeight, e.rotation, e.text, c, e.halign, e.valign, e.xScale); break; }
            case 'ATTRIB': { const t = e.text || {}; const al = (t.halign || t.valign) && t.endPoint && (t.endPoint.x || t.endPoint.y) ? t.endPoint : t.startPoint; if (al) text(M, al.x, al.y, t.textHeight, t.rotation, t.text, c, t.halign, t.valign, t.xScale); break; }
            case 'MTEXT': { const ap0 = e.attachmentPoint || 1; const ha = [0, 0, 1, 2, 0, 1, 2, 0, 1, 2][ap0] || 0; const va = ap0 <= 3 ? 3 : ap0 <= 6 ? 2 : 1; const rot = e.direction ? Math.atan2(e.direction.y || 0, e.direction.x || 1) : (e.rotation || 0); text(M, e.insertionPoint.x, e.insertionPoint.y, e.textHeight, rot, e.text, c, ha, va, 1); texts[texts.length - 1] && (texts[texts.length - 1].mt = 1); break; }
            case 'INSERT': case 'DIMENSION': {
              if (depth > 8) break;
              const nm = e.type === 'INSERT' ? e.name : (e.name || e.blockName); const b = blocks[nm]; if (!b) break;
              const ip = e.type === 'INSERT' ? (e.insertionPoint || { x: 0, y: 0 }) : { x: 0, y: 0 };
              const sx = e.type === 'INSERT' ? (e.xScale || 1) : 1, sy = e.type === 'INSERT' ? (e.yScale || 1) : 1, ro = e.type === 'INSERT' ? (e.rotation || 0) : 0;
              const bp = b.basePoint || b.origin || { x: 0, y: 0 };
              const co = Math.cos(ro), si = Math.sin(ro);
              const cols = Math.max(1, e.columnCount || 1), rows = Math.max(1, e.rowCount || 1);
              for (let rI = 0; rI < Math.min(rows, 50); rI++) for (let cI = 0; cI < Math.min(cols, 50); cI++) {
                const ox = cI * (e.columnSpacing || 0), oy = rI * (e.rowSpacing || 0);
                const L2 = [sx * co, sx * si, -sy * si, sy * co, ip.x + ox * co - oy * si, ip.y + ox * si + oy * co];
                const L3 = mul(L2, [1, 0, 0, 1, -(bp.x || 0), -(bp.y || 0)]);
                draw(b.entities, mul(M, L3), c, depth + 1);
              }
              if (e.attribs) draw(e.attribs, M, c, depth + 1);
              break;
            }
            default: if (Array.isArray(e.vertices) && e.vertices.length >= 2 && e.vertices[0] && e.vertices[0].x != null) poly(M, e.vertices, false, c);
          }
        } catch (er) { /* 한 개 실패는 건너뜀 */ }
      }
    };
    const ms = blocks['*Model_Space'];
    draw(ms ? ms.entities : db.entities, [1, 0, 0, 1, 0, 0], '#111111', 0);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const acc = (x, y) => { if (isFinite(x) && isFinite(y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } };
    segs.forEach(s => { for (let i = 0; i < s.p.length; i += 2) acc(s.p[i], s.p[i + 1]); });
    fills.forEach(s => { for (let i = 0; i < s.p.length; i += 2) acc(s.p[i], s.p[i + 1]); });
    if (!isFinite(x0)) texts.forEach(t => acc(t.x, t.y));
    if (!isFinite(x0)) throw new Error('empty');
    return { bb: [r2(x0), r2(y0), r2(x1), r2(y1)], segs, texts, fills };
  });
}

const rl = readline.createInterface({ input: process.stdin });
let chain = Promise.resolve();
rl.on('line', line => {
  chain = chain.then(async () => {
    let id = 0;
    try {
      const q = JSON.parse(line); id = q.id;
      if (q.ping) { await lib(); process.stdout.write(JSON.stringify({ id, ok: true, node: process.version, arch: process.arch }) + '\n'); return; }
      const buf = fs.readFileSync(q.file);
      const r = await render(buf, /\.dxf$/i.test(q.file) || (buf.length > 20 && !/^AC10/.test(buf.subarray(0, 6).toString('latin1'))));
      process.stdout.write(JSON.stringify({ id, ok: true, ...r }) + '\n');
    } catch (e) {
      process.stdout.write(JSON.stringify({ id, ok: false, err: String((e && e.message) || e) }) + '\n');
    }
  });
});
rl.on('close', () => process.exit(0));
