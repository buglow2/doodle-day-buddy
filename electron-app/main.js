// MomentPlan — Electron 실행기
const { app, BrowserWindow, shell, ipcMain, desktopCapturer, screen, globalShortcut, clipboard, nativeImage, dialog, Menu } = require('electron');
// v555: 기본 메뉴줄 없앰 — Alt를 누르면 숨은 메뉴줄이 키를 가로채서 표의 Alt 단축키(Alt→H O W 등)가 안 먹고 글자가 칸에 입력되던 원인. (Ctrl+R 새로고침 같은 기본 단축키도 같이 사라져 표의 Ctrl+R 채우기와 안 겹침)
try { Menu.setApplicationMenu(null); } catch (e) {}
// v555: 캡처 결과를 메인 프로세스에서 바로 클립보드에 복사(화면 쪽 복사가 실패해도 항상 복사됨). 설정에서 '자동 복사'를 끈 경우만 안 함
function ddbCopyShot(dataUrl) { try { const img = nativeImage.createFromDataURL(String(dataUrl || '')); if (!img.isEmpty()) clipboard.writeImage(img); } catch (e) {} }
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
// v584: DWG 미리보기 도우미(별도 프로그램) — 한 번 켜 두고 줄 단위로 요청/응답
let ddbDwgProc = null, ddbDwgQ = {}, ddbDwgSeq = 0, ddbDwgBuf = '';
function ddbDwgDir() { try { const a = path.join(process.resourcesPath || '', 'dwghelper'); if (fs.existsSync(path.join(a, 'helper.mjs'))) return a; } catch (e) {} return path.join(__dirname, 'dwghelper'); }
function ddbDwgStart() {
  if (ddbDwgProc) return ddbDwgProc;
  try {
    const h = path.join(ddbDwgDir(), 'helper.mjs'); if (!fs.existsSync(h)) return null;
    const { spawn } = require('child_process');
    const p = spawn(process.execPath, [h], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    ddbDwgProc = p; ddbDwgBuf = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', d => { ddbDwgBuf += d; let i; while ((i = ddbDwgBuf.indexOf('\n')) >= 0) { const line = ddbDwgBuf.slice(0, i); ddbDwgBuf = ddbDwgBuf.slice(i + 1); try { const m = JSON.parse(line); const cb = ddbDwgQ[m.id]; if (cb) { delete ddbDwgQ[m.id]; cb(m); } } catch (e) {} } });
    p.on('exit', () => { if (ddbDwgProc === p) ddbDwgProc = null; const q = ddbDwgQ; ddbDwgQ = {}; Object.keys(q).forEach(k => { try { q[k]({ ok: false, err: 'exit' }); } catch (e) {} }); });
    p.on('error', () => { if (ddbDwgProc === p) ddbDwgProc = null; });
    return p;
  } catch (e) { ddbDwgProc = null; return null; }
}

// 업데이트 파일 다운로드: GitHub 릴리스 → githubusercontent 로 리다이렉트를 따라가며 저장
function ddbDownloadFile(url, dest, onProg, depth) {
  depth = depth || 0;
  return new Promise((resolve, reject) => {
    let u; try { u = new URL(url); } catch (e) { return reject(new Error('bad-url')); }
    if (!/(^|\.)github\.com$|(^|\.)githubusercontent\.com$/i.test(u.hostname) && !(process.env.DDB_UPDATE_TEST && /^(localhost|127\.0\.0\.1)$/.test(u.hostname))) return reject(new Error('host-not-allowed'));
    const mod = u.protocol === 'http:' ? http : https;
    const req = mod.get(u, { headers: { 'User-Agent': 'MomentPlan-Updater', 'Accept': 'application/octet-stream' } }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        if (depth > 8) return reject(new Error('too-many-redirects'));
        return resolve(ddbDownloadFile(new URL(res.headers.location, u).toString(), dest, onProg, depth + 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
      const total = parseInt(res.headers['content-length'] || '0', 10) || 0;
      let got = 0;
      const tmp = dest + '.part';
      const f = fs.createWriteStream(tmp);
      res.on('data', c => { got += c.length; if (onProg) onProg(got, total); });
      res.on('error', err => { try { f.destroy(); } catch (e) {} reject(err); });
      f.on('error', reject);
      f.on('finish', () => f.close(() => {
        if (total && got !== total) return reject(new Error('incomplete'));
        try { if (fs.existsSync(dest)) fs.unlinkSync(dest); fs.renameSync(tmp, dest); } catch (e) { return reject(e); }
        resolve(dest);
      }));
      res.pipe(f);
    });
    req.on('error', reject);
    req.setTimeout(120000, () => req.destroy(new Error('timeout')));
  });
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };
const DIST = path.join(__dirname, 'dist');

function serve() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      if (req.method === 'POST' && req.url.split('?')[0] === '/ocr-proxy') {
        let body = '';
        req.on('data', c => { body += c; if (body.length > 30 * 1024 * 1024) req.destroy(); });
        req.on('end', () => {
          let j; try { j = JSON.parse(body); } catch (e) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end('{"error":"bad request"}'); return; }
          try {
            const u = new URL(j.url);
            const payload = JSON.stringify({ version: 'V2', requestId: 'ddb-' + Date.now(), timestamp: Date.now(), images: [{ format: j.format || 'png', name: 'ocr', data: j.data }] });
            const opts = { hostname: u.hostname, path: u.pathname + (u.search || ''), method: 'POST', port: u.port || 443, headers: { 'Content-Type': 'application/json', 'X-OCR-SECRET': j.secret || '', 'Content-Length': Buffer.byteLength(payload) } };
            const rq = https.request(opts, rr => { let d = ''; rr.on('data', c => d += c); rr.on('end', () => { res.writeHead(rr.statusCode || 200, { 'Content-Type': 'application/json' }); res.end(d); }); });
            rq.on('error', e => { res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: String(e && e.message || e) })); });
            rq.write(payload); rq.end();
          } catch (e) { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: String(e && e.message || e) })); }
        });
        return;
      }
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/index.html';
      const file = path.join(DIST, p);
      if (!file.startsWith(DIST) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    // 고정 포트 사용 — 매 실행마다 주소가 같아야 localStorage(로그인 세션·자동로그인)가 유지됩니다.
    const FIXED_PORT = 47615;
    let _tries = 0;
    srv.on('listening', () => resolve(srv.address().port));
    srv.on('error', (e) => {
      if (e && e.code === 'EADDRINUSE') {
        _tries++;
        if (_tries <= 8) setTimeout(() => { try { srv.listen(FIXED_PORT, '127.0.0.1'); } catch (_) {} }, 400);
        else { try { srv.listen(0, '127.0.0.1'); } catch (_) {} } // 최후의 수단(랜덤 포트)
      }
    });
    srv.listen(FIXED_PORT, '127.0.0.1');
  });
}

let win;
let wvNewWindow = false;
async function createWindow() {
  const port = await serve();
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 600,
    autoHideMenuBar: true, title: 'MomentPlan',
    icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: { contextIsolation: true, webviewTag: true, preload: path.join(__dirname, 'preload.js') }
  });
  win.loadURL(`http://127.0.0.1:${port}/`);
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  // 렌더러가 직접 요청하는 외부 링크 열기 (window.open 우회 — 주소 유실 방지)
  // v565: 업무 양식 — 파일을 실행하지 않고 탐색기에서 그 파일 위치(폴더)만 보여 줌. 파일이 없으면 상위 폴더라도 엶
  ipcMain.handle('ddb-show-in-folder', (_e, p) => { try { const fs = require('fs'), path = require('path'); p = String(p || ''); if (!p) return false; if (fs.existsSync(p)) { shell.showItemInFolder(p); return true; } let d = path.dirname(p); for (let i = 0; i < 6 && d && !fs.existsSync(d); i++) d = path.dirname(d); if (d && fs.existsSync(d)) { shell.openPath(d); return 'dir'; } } catch (e) {} return false; });
  // v584: DWG 선명 미리보기 — 별도 도우미 프로그램(dwghelper, GPL-3.0 libredwg-web)을 따로 실행. 파일 경로만 주고 선·글자 목록(JSON)만 받음
  // v586: 업무 양식 — 기록된 경로의 파일을 '읽기만' 해서 미리보기 다시 만들기(실행·수정 안 함)
  ipcMain.handle('ddb-read-file', (_e, p) => { try { p = String(p || ''); if (!p || !fs.existsSync(p)) return null; const st = fs.statSync(p); if (!st.isFile() || st.size > 200 * 1048576) return null; return fs.readFileSync(p); } catch (e) { return null; } });
  // v588b: 도면 도우미 점검(켜지는지·Node 버전) — 윈도우7 판 화질 문제 확인용
  ipcMain.handle('ddb-dwg-ping', async () => { try { const p = ddbDwgStart(); if (!p) return { ok: false, err: 'nohelper', dir: ddbDwgDir() }; const id = ++ddbDwgSeq; return await new Promise(res => { const to = setTimeout(() => { delete ddbDwgQ[id]; res({ ok: false, err: 'timeout' }); }, 30000); ddbDwgQ[id] = m => { clearTimeout(to); res({ ...m, electron: process.versions.electron, os: require('os').release() }); }; try { p.stdin.write(JSON.stringify({ id, ping: true }) + '\n'); } catch (er) { clearTimeout(to); res({ ok: false, err: 'write' }); } }); } catch (err) { return { ok: false, err: String((err && err.message) || err) }; } });
  // v603: 팀 '보기만' 권한 도면을 보는 동안 이 창을 화면 캡처·녹화에서 검게(윈도우 SetWindowDisplayAffinity)
  ipcMain.handle('ddb-protect', (e, on) => { try { const w = BrowserWindow.fromWebContents(e.sender); if (w) { w.setContentProtection(!!on); return true; } } catch (err) {} return false; });
  ipcMain.handle('ddb-dwg-render', async (_e, data) => {
    try {
      const p = ddbDwgStart(); if (!p) return { ok: false, err: 'nohelper' };
      const u8 = Buffer.from(data instanceof ArrayBuffer ? new Uint8Array(data) : data);
      if (!u8.length || u8.length > 80 * 1048576) return { ok: false, err: 'size' };
      const id = ++ddbDwgSeq; const tmp = path.join(app.getPath('temp'), 'ddb_dwg_' + process.pid + '_' + id + '.dwg');
      fs.writeFileSync(tmp, u8);
      return await new Promise(res => {
        const done = m => { try { fs.unlinkSync(tmp); } catch (er) {} res(m); };
        const to = setTimeout(() => { if (ddbDwgQ[id]) { delete ddbDwgQ[id]; try { ddbDwgProc && ddbDwgProc.kill(); } catch (er) {} done({ ok: false, err: 'timeout' }); } }, 45000);
        ddbDwgQ[id] = m => { clearTimeout(to); done(m); };
        try { p.stdin.write(JSON.stringify({ id, file: tmp }) + '\n'); } catch (er) { delete ddbDwgQ[id]; clearTimeout(to); done({ ok: false, err: 'write' }); }
      });
    } catch (err) { return { ok: false, err: String((err && err.message) || err) }; }
  });
  ipcMain.handle('ddb-open-external', (_e, url) => { try { if (url && /^(https?:|mailto:)/i.test(url)) { shell.openExternal(url); return true; } } catch (e) {} return false; });
  // 앱 안에서 업데이트 설치파일을 직접 받아 실행 (브라우저 다운로드가 아니라 SmartScreen '인터넷에서 받은 파일' 표시가 붙지 않음)
  ipcMain.handle('ddb-update-install', async (e, url) => {
    try {
      url = String(url || '');
      if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/releases\/download\/[^?#]+\.exe$/i.test(url)) return { ok: false, error: 'bad-url' };
      const name = decodeURIComponent(url.split('/').pop()).replace(/[^\w.\-]/g, '_');
      const dest = path.join(app.getPath('temp'), name);
      let last = 0;
      await ddbDownloadFile(url, dest, (got, total) => { const now = Date.now(); if (now - last > 150 || got === total) { last = now; try { e.sender.send('ddb-update-progress', { got, total }); } catch (er) {} } });
      const { spawn } = require('child_process');
      const child = spawn(dest, ['--updated', '/S', '--force-run'], { detached: true, stdio: 'ignore' });
      child.unref();
      // v576: 설치 프로그램이 파일을 바꿀 수 있게 앱을 확실히 끝냄(quit은 창·단축키 등 때문에 늦거나 멈출 수 있음 → 잠시 뒤 강제 종료)
      setTimeout(() => { try { globalShortcut.unregisterAll(); } catch (er) {} try { app.quit(); } catch (er) {} setTimeout(() => { try { app.exit(0); } catch (er) {} }, 1200); }, 400);
      return { ok: true };
    } catch (err) { return { ok: false, error: String((err && err.message) || err) }; }
  });
  // ── 검색/AI 웹뷰 팝업 처리: 같은 탭 이동(기본) 또는 새 창(외부 브라우저) 선택 ──
  ipcMain.handle('ddb-wv-newwindow', (_e, v) => { wvNewWindow = !!v; return true; });
  win.webContents.on('did-attach-webview', (_e, wc) => {
    try {
      wc.setWindowOpenHandler(({ url }) => {
        if (!/^https?:/i.test(url)) return { action: 'deny' };
        if (wvNewWindow) { try { shell.openExternal(url); } catch (e) {} }
        else { try { wc.loadURL(url); } catch (e) {} }
        return { action: 'deny' };
      });
    } catch (e) {}
  });

  // ── 화면 캡처 ──────────────────────
  async function captureScreenDataUrl() {
    try {
      const d = screen.getPrimaryDisplay();
      const sf = d.scaleFactor || 1;
      const w = Math.round(d.size.width * sf), h = Math.round(d.size.height * sf);
      const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: w, height: h } });
      const src = (sources || [])[0];
      if (!src || !src.thumbnail) return null;
      return src.thumbnail.toDataURL();
    } catch (e) { return null; }
  }
  ipcMain.handle('ddb-capture', async () => await captureScreenDataUrl());
  ipcMain.handle('ddb-clipboard-image', (_e, dataUrl) => { try { const img = nativeImage.createFromDataURL(String(dataUrl || '')); if (img.isEmpty()) return false; clipboard.writeImage(img); try { if (clipboard.readImage().isEmpty()) { clipboard.clear(); clipboard.writeImage(img); } } catch (e2) {} return !clipboard.readImage().isEmpty(); } catch (e) { return false; } });
  ipcMain.handle('ddb-save-capture', (_e, arg) => { try { const dataUrl = (arg && arg.u) || arg || ''; let dir = (arg && arg.dir) || ''; if (!dir) dir = path.join(app.getPath('pictures'), 'MomentPlan'); try { fs.mkdirSync(dir, { recursive: true }); } catch (e) {} const b = Buffer.from(String(dataUrl).split(',')[1] || '', 'base64'); const fn = 'capture-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + '.png'; const fp = path.join(dir, fn); fs.writeFileSync(fp, b); return fp; } catch (e) { return null; } });
  // v616: 도면 보내기 — 폴더 고르기 · 고른 폴더에 파일 쓰기(같은 이름 있으면 (2) 붙임)
  ipcMain.handle('ddb-pick-dir', async (_e, title) => { try { const r = await dialog.showOpenDialog(win, { title: String(title || '저장할 폴더 선택'), properties: ['openDirectory', 'createDirectory'] }); return (r.canceled || !r.filePaths || !r.filePaths[0]) ? null : r.filePaths[0]; } catch (e) { return null; } });
  ipcMain.handle('ddb-save-file', (_e, a) => { try { const dir = String((a && a.dir) || ''); let name = String((a && a.name) || 'file').replace(/[\\/:*?"<>|]/g, '_'); if (!dir) return null; fs.mkdirSync(dir, { recursive: true }); const ext = path.extname(name), base = name.slice(0, name.length - ext.length); let fp = path.join(dir, name); for (let i = 2; fs.existsSync(fp) && i < 500; i++) fp = path.join(dir, base + ' (' + i + ')' + ext); fs.writeFileSync(fp, Buffer.from(a.data)); return fp; } catch (e) { return null; } });
  // v620: IDW 참조 파일마다 — 그 폴더에서 이름(확장자 뺀)이 같은 ipt·iam·ipn·idw·dwg·dxf·dwf·pdf 찾기 · 파일 있는지
  // v620·621: IDW 참조 파일마다 — 그 폴더에서 이름(확장자 뺀)이 같은 파일 찾기 · 파일 있는지 · 없으면 IDW 근처(IDW 폴더·그 위·그 위의 하위 폴더)에서 같은 파일 이름 찾기(alt)
  ipcMain.handle('ddb-same-name', (_e, list, idw, extra) => { const out = {}; const dirs = {}; const EXT = /\.(ipt|iam|ipn|idw|dwg|dxf|dwf|dwfx|pdf)$/i; const ls = d => { if (dirs[d] === undefined) { try { dirs[d] = fs.readdirSync(d); } catch (e) { dirs[d] = null; } } return dirs[d]; };
    let near = null; const nearDirs = () => { if (near) return near; near = []; try { const d0 = idw ? path.dirname(String(idw)) : ''; if (d0) { const up = path.dirname(d0); near.push(d0); if (up && up !== d0) { near.push(up); (ls(up) || []).slice(0, 80).forEach(n => { const f = path.join(up, n); try { if (fs.statSync(f).isDirectory() && f !== d0) near.push(f); } catch (e) {} }); } } } catch (e) {} /* v622: 사용자가 추가한 폴더 + 그 안 폴더 2단계까지(최대 400개) */ try { const q = (Array.isArray(extra) ? extra : []).map(String).filter(Boolean).map(d => [d, 0]); let n = 0; while (q.length && n < 400) { const [d, lv] = q.shift(); n++; if (near.indexOf(d) < 0) near.push(d); if (lv < 2) (ls(d) || []).slice(0, 200).forEach(nm => { const f = path.join(d, nm); try { if (!/\.[a-z0-9]{2,4}$/i.test(nm) && fs.statSync(f).isDirectory()) q.push([f, lv + 1]); } catch (e) {} }); } } catch (e) {} return near; };
    try { (Array.isArray(list) ? list : []).slice(0, 800).forEach(p0 => { const p = String(p0 || ''); if (!p) return; let ex = false; try { ex = fs.existsSync(p); } catch (e) {} let real = p, alt = '';
      if (!ex) { const fn = path.basename(p).toLowerCase(); for (const d of nearDirs()) { const hit = (ls(d) || []).find(n => n.toLowerCase() === fn); if (hit) { alt = path.join(d, hit); real = alt; break; } } }
      const d = path.dirname(real), b = path.basename(real).replace(/\.[^.]+$/, '').toLowerCase(); const names = ls(d);
      out[p] = { exists: ex, alt, dir: names !== null, same: (names || []).filter(n => EXT.test(n) && n.replace(/\.[^.]+$/, '').toLowerCase() === b).map(n => path.join(d, n)).filter(f => f.toLowerCase() !== real.toLowerCase()) }; }); } catch (e) {} return out; });
  // v621: 파일 날짜·크기 (IDW 바뀜 확인용)
  // v649: 팀 공유 폴더(NAS·구글·MS 동기화 폴더) — 그 폴더 안 'MomentPlan_팀' 아래 .json만 읽고 씀(덮어쓰기는 임시 파일 → 이름 바꾸기)
  const shDir = d => { d = String(d || ''); if (!d) return null; return path.join(d, 'MomentPlan_팀'); };
  ipcMain.handle('ddb-share-write', (_e, a) => { try { const base = shDir(a && a.dir); if (!base) return false; const sub = String((a && a.sub) || '').replace(/[^\w가-힣.\-]/g, '_'); const dir = sub ? path.join(base, sub) : base; let name = String((a && a.name) || 'x.json').replace(/[\\/:*?"<>|]/g, '_'); if (!/\.json$/i.test(name)) name += '.json'; fs.mkdirSync(dir, { recursive: true }); const fp = path.join(dir, name), tmp = fp + '.tmp' + process.pid; fs.writeFileSync(tmp, String((a && a.text) || ''), 'utf8'); fs.renameSync(tmp, fp); return true; } catch (e) { return false; } });
  // v661: 🏢 회사 공유 폴더 — '<회사 폴더>/MomentPlan/<부서>/…' 안에서만 읽고 씀(.. 금지). 쓸 수 없으면(NAS·구글 권한) false → 화면은 읽기 전용
  const coBase = (d, sub) => { d = String(d || ''); if (!d) return null; const parts = String(sub || '').split(/[\\/]+/).filter(x => x && x !== '.' && x !== '..').map(x => x.replace(/[:*?"<>|]/g, '_')); return path.join(d, 'MomentPlan', ...parts); };
  const coName = n => String(n || 'x').replace(/[\\/:*?"<>|]/g, '_');
  ipcMain.handle('ddb-open-path', async (_e, p) => { try { p = String(p || ''); if (!p || !fs.existsSync(p)) return false; const r = await shell.openPath(p); return !r; } catch (e) { return false; } });
  ipcMain.handle('ddb-co-list', (_e, a) => { try { const b = coBase(a && a.dir, a && a.sub); if (!b || !fs.existsSync(b)) return []; return fs.readdirSync(b).slice(0, 2000).map(n => { try { const st = fs.statSync(path.join(b, n)); return { name: n, dir: st.isDirectory(), size: st.size, mtime: st.mtimeMs }; } catch (e) { return null; } }).filter(Boolean); } catch (e) { return []; } });
  ipcMain.handle('ddb-co-read', (_e, a) => { try { const b = coBase(a && a.dir, a && a.sub); if (!b) return null; const fp = path.join(b, coName(a && a.name)); if (!fs.existsSync(fp)) return null; return fs.readFileSync(fp, 'utf8'); } catch (e) { return null; } });
  ipcMain.handle('ddb-co-write', (_e, a) => { try { const b = coBase(a && a.dir, a && a.sub); if (!b) return false; fs.mkdirSync(b, { recursive: true }); const fp = path.join(b, coName(a && a.name)), tmp = fp + '.tmp' + process.pid; if (a && a.data) fs.writeFileSync(tmp, Buffer.from(a.data)); else fs.writeFileSync(tmp, String((a && a.text) || ''), 'utf8'); fs.renameSync(tmp, fp); return fp; } catch (e) { return false; } });
  ipcMain.handle('ddb-co-trash', (_e, a) => { try { const b = coBase(a && a.dir, a && a.sub); if (!b) return false; const fp = path.join(b, coName(a && a.name)); if (!fs.existsSync(fp)) return false; const tr = path.join(b, '.휴지통'); fs.mkdirSync(tr, { recursive: true }); const ext = path.extname(fp); fs.renameSync(fp, path.join(tr, path.basename(fp, ext) + '_' + Date.now() + ext)); return true; } catch (e) { return false; } });
  ipcMain.handle('ddb-co-canwrite', (_e, a) => { try { const b = coBase(a && a.dir, a && a.sub); if (!b) return false; fs.mkdirSync(b, { recursive: true }); const fp = path.join(b, '.쓰기확인_' + process.pid); fs.writeFileSync(fp, 'x'); fs.unlinkSync(fp); return true; } catch (e) { return false; } });
  // v657: ☁ 구글 드라이브로 폰과 연결 — 사용자의 구글 계정 'MomentPlan이 만든 파일만'(drive.file) 권한. 로그인 열쇠(refresh token)는 이 PC에만 암호화해서 보관(electron safeStorage)
  const GFILE = path.join(app.getPath('userData'), 'ddb-goog.bin');
  const gSave = o => { try { const t = JSON.stringify(o); const { safeStorage } = require('electron'); fs.writeFileSync(GFILE, safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(t) : Buffer.from('P' + t)); } catch (e) {} };
  const gLoad = () => { try { const b = fs.readFileSync(GFILE); const { safeStorage } = require('electron'); if (b[0] === 0x50 && b.toString('utf8', 0, 2) === 'P{') return JSON.parse(b.toString('utf8').slice(1)); return JSON.parse(safeStorage.decryptString(b)); } catch (e) { return null; } };
  const gReq = (method, url, headers, body) => new Promise((res) => { try { const u = new URL(url); const r = https.request({ method, hostname: u.hostname, path: u.pathname + u.search, headers: headers || {} }, rs => { const ch = []; rs.on('data', c => ch.push(c)); rs.on('end', () => { const t = Buffer.concat(ch).toString('utf8'); let j = null; try { j = JSON.parse(t); } catch (e) {} res({ status: rs.statusCode, json: j, text: t, loc: rs.headers && rs.headers.location }); }); }); r.on('error', e => res({ status: 0, json: null, text: String(e && e.message || e) })); r.setTimeout(60000, () => { try { r.destroy(new Error('timeout')); } catch (e) {} }); if (body) r.write(body); r.end(); } catch (e) { res({ status: 0, json: null, text: String(e) }); } });
  const gForm = o => Object.keys(o).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(o[k])).join('&');
  const b64u = buf => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const gAccess = async () => { const g = gLoad(); if (!g || !g.refresh) return null; if (g.access && g.exp > Date.now() + 60000) return { g, tok: g.access }; const r = await gReq('POST', 'https://oauth2.googleapis.com/token', { 'Content-Type': 'application/x-www-form-urlencoded' }, gForm({ client_id: g.id, client_secret: g.secret || '', refresh_token: g.refresh, grant_type: 'refresh_token' })); if (r.status !== 200 || !r.json || !r.json.access_token) return { g, err: (r.json && (r.json.error_description || r.json.error)) || ('HTTP ' + r.status) }; g.access = r.json.access_token; g.exp = Date.now() + (r.json.expires_in || 3600) * 1000; gSave(g); return { g, tok: g.access }; };
  /* v665: 설치파일 안에 넣은 구글 연결 정보(CI가 GitHub Secret GOOGLE_PC_JSON으로 goog-client.json 만듦) — 직원은 JSON 없이 로그인만 */
  const gBuiltin = () => { try { const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'goog-client.json'), 'utf8')); const x = j.installed || j.web || j; return x && x.client_id ? { id: x.client_id, secret: x.client_secret || '' } : null; } catch (e) { return null; } };
  ipcMain.handle('ddb-goog-builtin', () => { const b = gBuiltin(); return b ? { has: true, id: b.id } : { has: false }; });
  ipcMain.handle('ddb-goog-status', () => { const g = gLoad(); return g && g.refresh ? { on: true, email: g.email || '', last: g.last || 0 } : { on: false }; });
  ipcMain.handle('ddb-goog-logout', () => { try { fs.unlinkSync(GFILE); } catch (e) {} return true; });
  ipcMain.handle('ddb-goog-login', (_e, a) => new Promise(res => { try { const _b = gBuiltin(); let id = String((a && a.id) || ''), secret = String((a && a.secret) || ''); if (!id && _b) id = _b.id; if (!secret && _b && _b.id === id) secret = _b.secret; if (!id) { res({ ok: false, err: 'noid' }); return; } const crypto = require('crypto'); const ver = b64u(crypto.randomBytes(32)); const chal = b64u(crypto.createHash('sha256').update(ver).digest()); const st = b64u(crypto.randomBytes(12)); let done = false;
      const srv = http.createServer(async (req, rs) => { try { const u = new URL(req.url, 'http://127.0.0.1'); if (u.searchParams.get('state') !== st) { rs.writeHead(404); rs.end(); return; } const code = u.searchParams.get('code'); const er = u.searchParams.get('error'); rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); rs.end('<html><body style="font-family:sans-serif;padding:40px;font-size:18px">' + (code ? '✅ MomentPlan이 구글 드라이브에 연결됐어요. 이 창은 닫아도 돼요.' : '⚠ 연결하지 못했어요: ' + (er || '')) + '</body></html>'); if (done) return; done = true; setTimeout(() => { try { srv.close(); } catch (e) {} }, 500); if (!code) { res({ ok: false, err: er || 'nocode' }); return; } const redirect = 'http://127.0.0.1:' + srv.address().port; const t = await gReq('POST', 'https://oauth2.googleapis.com/token', { 'Content-Type': 'application/x-www-form-urlencoded' }, gForm({ code, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: 'authorization_code', code_verifier: ver })); if (t.status !== 200 || !t.json || !t.json.refresh_token) { res({ ok: false, err: (t.json && (t.json.error_description || t.json.error)) || ('HTTP ' + t.status) }); return; } let email = ''; try { const p = String(t.json.id_token || '').split('.')[1]; if (p) email = JSON.parse(Buffer.from(p.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')).email || ''; } catch (e) {} gSave({ id, secret, refresh: t.json.refresh_token, access: t.json.access_token, exp: Date.now() + (t.json.expires_in || 3600) * 1000, email }); res({ ok: true, email }); if (win && !win.isDestroyed()) { try { win.focus(); } catch (e) {} } } catch (e) { if (!done) { done = true; res({ ok: false, err: String(e && e.message || e) }); } } });
      srv.listen(0, '127.0.0.1', () => { const redirect = 'http://127.0.0.1:' + srv.address().port; const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + gForm({ client_id: id, redirect_uri: redirect, response_type: 'code', scope: 'https://www.googleapis.com/auth/drive.file openid email', code_challenge: chal, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent', state: st }); shell.openExternal(url); });
      setTimeout(() => { if (!done) { done = true; try { srv.close(); } catch (e) {} res({ ok: false, err: 'timeout' }); } }, 5 * 60000); } catch (e) { res({ ok: false, err: String(e && e.message || e) }); } }));
  /* 'MomentPlan (폰 연동)' 폴더 안의 파일 하나를 만들거나 덮어씀 / 읽음 (이름으로 찾음) */
  const gFolder = async (tok, g, fname) => { fname = fname || 'MomentPlan (폰 연동)'; g.folders = g.folders || {}; if (fname === 'MomentPlan (폰 연동)' && g.folder) return g.folder; if (g.folders[fname]) return g.folders[fname]; const q = encodeURIComponent("name='" + fname.replace(/'/g, "\\'") + "' and mimeType='application/vnd.google-apps.folder' and trashed=false"); const l = await gReq('GET', 'https://www.googleapis.com/drive/v3/files?q=' + q + '&fields=files(id)', { Authorization: 'Bearer ' + tok }); let fid = l.json && l.json.files && l.json.files[0] && l.json.files[0].id; if (!fid) { const c = await gReq('POST', 'https://www.googleapis.com/drive/v3/files?fields=id', { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, JSON.stringify({ name: fname, mimeType: 'application/vnd.google-apps.folder' })); fid = c.json && c.json.id; } if (fid) { if (fname === 'MomentPlan (폰 연동)') g.folder = fid; else g.folders[fname] = fid; gSave(g); } return fid; };
  const gFind = async (tok, folder, name) => { const q = encodeURIComponent("name='" + name + "' and '" + folder + "' in parents and trashed=false"); const l = await gReq('GET', 'https://www.googleapis.com/drive/v3/files?q=' + q + '&orderBy=modifiedTime desc&fields=files(id,modifiedTime)', { Authorization: 'Bearer ' + tok }); return (l.json && l.json.files && l.json.files[0]) || null; };
  ipcMain.handle('ddb-goog-put', async (_e, a) => { try { const A = await gAccess(); if (!A || !A.tok) return { ok: false, err: (A && A.err) || 'login' }; const { g, tok } = A; const name = String((a && a.name) || 'MomentPlan-phone.json'); const folder = await gFolder(tok, g, a && a.folder); if (!folder) return { ok: false, err: 'folder' }; const f = await gFind(tok, folder, name); const body = Buffer.from(String((a && a.text) || ''), 'utf8'); let r; if (f) r = await gReq('PATCH', 'https://www.googleapis.com/upload/drive/v3/files/' + f.id + '?uploadType=media', { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', 'Content-Length': body.length }, body); else { const bd = 'mpb' + Date.now(); const pre = Buffer.from('--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name, parents: [folder], mimeType: 'application/json' }) + '\r\n--' + bd + '\r\nContent-Type: application/json\r\n\r\n'); const post = Buffer.from('\r\n--' + bd + '--'); const all = Buffer.concat([pre, body, post]); r = await gReq('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { Authorization: 'Bearer ' + tok, 'Content-Type': 'multipart/related; boundary=' + bd, 'Content-Length': all.length }, all); } if (r.status === 404) { g.folder = ''; g.folders = {}; gSave(g); } if (r.status !== 200) return { ok: false, err: 'HTTP ' + r.status }; g.last = Date.now(); gSave(g); return { ok: true, at: g.last }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } });
  /* v665: 🧪 회사 공유 시험 — make: 'MomentPlan 회사 시험' 폴더+내 이름 파일 만들고 링크 돌려줌(구글에서 다른 계정에 공유) / read: 공유받은 그 폴더가 보이는지·안 파일을 읽을 수 있는지(drive.file 범위로) */
  ipcMain.handle('ddb-goog-cotest', async (_e, a) => { try { const A = await gAccess(); if (!A || !A.tok) return { ok: false, err: (A && A.err) || 'login' }; const { g, tok } = A; const H = { Authorization: 'Bearer ' + tok }; const FN = 'MomentPlan 회사 시험'; const ALL = '&supportsAllDrives=true&includeItemsFromAllDrives=true&corpora=allDrives';
      if (a && a.mode === 'make') { const fid = await gFolder(tok, g, FN); if (!fid) return { ok: false, err: 'folder' }; const name = '시험-' + String(g.email || 'me').split('@')[0] + '.json'; const body = Buffer.from(JSON.stringify({ by: g.email || '', at: Date.now(), hello: 'MomentPlan 회사 공유 시험' }), 'utf8'); const bd = 'mpb' + Date.now(); const all = Buffer.concat([Buffer.from('--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name, parents: [fid], mimeType: 'application/json' }) + '\r\n--' + bd + '\r\nContent-Type: application/json\r\n\r\n'), body, Buffer.from('\r\n--' + bd + '--')]); const r = await gReq('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true', { ...H, 'Content-Type': 'multipart/related; boundary=' + bd, 'Content-Length': all.length }, all); return { ok: r.status === 200, err: r.status === 200 ? '' : 'HTTP ' + r.status, link: 'https://drive.google.com/drive/folders/' + fid, email: g.email || '' }; }
      const q = encodeURIComponent("name='" + FN + "' and mimeType='application/vnd.google-apps.folder' and trashed=false"); const l = await gReq('GET', 'https://www.googleapis.com/drive/v3/files?q=' + q + ALL + '&fields=files(id,owners(emailAddress),ownedByMe)', H); if (l.status !== 200) return { ok: false, err: 'HTTP ' + l.status + ' ' + String(l.text || '').slice(0, 120) };
      const fold = ((l.json && l.json.files) || []); const out = { ok: true, email: g.email || '', folders: fold.length, others: fold.filter(f => !f.ownedByMe).length, files: [], read: 0, err2: '' };
      for (const f of fold) { const q2 = encodeURIComponent("'" + f.id + "' in parents and trashed=false"); const c = await gReq('GET', 'https://www.googleapis.com/drive/v3/files?q=' + q2 + ALL + '&fields=files(id,name,owners(emailAddress))', H); if (c.status !== 200) { out.err2 = 'HTTP ' + c.status; continue; } for (const x of ((c.json && c.json.files) || [])) { const rd = await gReq('GET', 'https://www.googleapis.com/drive/v3/files/' + x.id + '?alt=media&supportsAllDrives=true', H); out.files.push({ name: x.name, owner: (x.owners && x.owners[0] && x.owners[0].emailAddress) || '', mine: !f.ownedByMe ? false : true, read: rd.status === 200 }); if (rd.status === 200) out.read++; } }
      return out; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } });
  /* v660: '구글 드라이브에 저장' — 폴더 안 .json 목록(이름·바뀐 시각) */
  ipcMain.handle('ddb-goog-list', async (_e, a) => { try { const A = await gAccess(); if (!A || !A.tok) return { ok: false, err: (A && A.err) || 'login' }; const { g, tok } = A; const folder = await gFolder(tok, g, a && a.folder); if (!folder) return { ok: false, err: 'folder' }; const q = encodeURIComponent("'" + folder + "' in parents and trashed=false"); const l = await gReq('GET', 'https://www.googleapis.com/drive/v3/files?q=' + q + '&pageSize=200&fields=files(id,name,modifiedTime,size)', { Authorization: 'Bearer ' + tok }); if (l.status !== 200) return { ok: false, err: 'HTTP ' + l.status }; return { ok: true, files: ((l.json && l.json.files) || []).map(f => ({ name: f.name, mtime: new Date(f.modifiedTime).getTime(), size: Number(f.size || 0) })) }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } });
  ipcMain.handle('ddb-goog-get', async (_e, a) => { try { const A = await gAccess(); if (!A || !A.tok) return { ok: false, err: (A && A.err) || 'login' }; const { g, tok } = A; const folder = await gFolder(tok, g, a && a.folder); if (!folder) return { ok: false, err: 'folder' }; const f = await gFind(tok, folder, String((a && a.name) || '')); if (!f) return { ok: true, none: true }; if (a && a.since && new Date(f.modifiedTime).getTime() <= a.since) return { ok: true, same: true, mt: new Date(f.modifiedTime).getTime() }; const r = await gReq('GET', 'https://www.googleapis.com/drive/v3/files/' + f.id + '?alt=media', { Authorization: 'Bearer ' + tok }); if (r.status !== 200) return { ok: false, err: 'HTTP ' + r.status }; return { ok: true, text: r.text, mt: new Date(f.modifiedTime).getTime() }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } });
  /* v670: Ⓜ 원드라이브(마이크로소프트 계정) — PC 프로그램 없이 '앱 폴더'(Apps\MomentPlan)에만 저장(Files.ReadWrite.AppFolder, 내 다른 파일은 못 봄). 공개 앱(비밀값 없음) + PKCE + localhost 되돌아오기 */
  const MFILE = path.join(app.getPath('userData'), 'ddb-ms.bin');
  const mSave = o => { try { const t = JSON.stringify(o); const { safeStorage } = require('electron'); fs.writeFileSync(MFILE, safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(t) : Buffer.from('P' + t)); } catch (e) {} };
  const mLoad = () => { try { const b = fs.readFileSync(MFILE); const { safeStorage } = require('electron'); if (b[0] === 0x50 && b.toString('utf8', 0, 2) === 'P{') return JSON.parse(b.toString('utf8').slice(1)); return JSON.parse(safeStorage.decryptString(b)); } catch (e) { return null; } };
  const mBuiltin = () => { try { const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'ms-client.json'), 'utf8')); return j && j.client_id ? j.client_id : ''; } catch (e) { return ''; } };
  const MSCOPE = 'offline_access Files.ReadWrite.AppFolder User.Read'; const MTOK = 'https://login.microsoftonline.com/common/oauth2/v2.0/token';
  const mAccess = async () => { const m = mLoad(); if (!m || !m.refresh) return null; if (m.access && m.exp > Date.now() + 60000) return { m, tok: m.access }; const r = await gReq('POST', MTOK, { 'Content-Type': 'application/x-www-form-urlencoded' }, gForm({ client_id: m.id, grant_type: 'refresh_token', refresh_token: m.refresh, scope: MSCOPE })); if (r.status !== 200 || !r.json || !r.json.access_token) return { m, err: (r.json && (r.json.error_description || r.json.error)) || ('HTTP ' + r.status) }; m.access = r.json.access_token; if (r.json.refresh_token) m.refresh = r.json.refresh_token; m.exp = Date.now() + (r.json.expires_in || 3600) * 1000; mSave(m); return { m, tok: m.access }; };
  const mPath = (folder, name) => 'https://graph.microsoft.com/v1.0/me/drive/special/approot:/' + [folder, name].filter(Boolean).map(x => encodeURIComponent(String(x))).join('/') + ':';
  ipcMain.handle('ddb-ms-builtin', () => { const id = mBuiltin(); return id ? { has: true, id } : { has: false }; });
  ipcMain.handle('ddb-ms-status', () => { const m = mLoad(); return m && m.refresh ? { on: true, email: m.email || '', last: m.last || 0 } : { on: false }; });
  ipcMain.handle('ddb-ms-logout', () => { try { fs.unlinkSync(MFILE); } catch (e) {} return true; });
  ipcMain.handle('ddb-ms-login', (_e, a) => new Promise(res => { try { const id = String((a && a.id) || '') || mBuiltin(); if (!id) { res({ ok: false, err: 'noid' }); return; } const crypto = require('crypto'); const ver = b64u(crypto.randomBytes(32)); const chal = b64u(crypto.createHash('sha256').update(ver).digest()); const st = b64u(crypto.randomBytes(12)); let done = false;
      const srv = http.createServer(async (req, rs) => { try { const u = new URL(req.url, 'http://localhost'); if (u.searchParams.get('state') !== st) { rs.writeHead(404); rs.end(); return; } const code = u.searchParams.get('code'); const er = u.searchParams.get('error_description') || u.searchParams.get('error'); rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); rs.end('<html><body style="font-family:sans-serif;padding:40px;font-size:18px">' + (code ? '✅ MomentPlan이 원드라이브에 연결됐어요. 이 창은 닫아도 돼요.' : '⚠ 연결하지 못했어요: ' + String(er || '').replace(/</g, '&lt;')) + '</body></html>'); if (done) return; done = true; setTimeout(() => { try { srv.close(); } catch (e) {} }, 500); if (!code) { res({ ok: false, err: er || 'nocode' }); return; } const redirect = 'http://localhost:' + srv.address().port; const t = await gReq('POST', MTOK, { 'Content-Type': 'application/x-www-form-urlencoded' }, gForm({ client_id: id, grant_type: 'authorization_code', code, redirect_uri: redirect, code_verifier: ver, scope: MSCOPE })); if (t.status !== 200 || !t.json || !t.json.refresh_token) { res({ ok: false, err: (t.json && (t.json.error_description || t.json.error)) || ('HTTP ' + t.status) }); return; } let email = ''; try { const me = await gReq('GET', 'https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName', { Authorization: 'Bearer ' + t.json.access_token }); email = (me.json && (me.json.mail || me.json.userPrincipalName)) || ''; } catch (e) {} mSave({ id, refresh: t.json.refresh_token, access: t.json.access_token, exp: Date.now() + (t.json.expires_in || 3600) * 1000, email }); res({ ok: true, email }); } catch (e) { res({ ok: false, err: String(e && e.message || e) }); } });
      srv.listen(0, '127.0.0.1', () => { const redirect = 'http://localhost:' + srv.address().port; const url = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?' + gForm({ client_id: id, response_type: 'code', redirect_uri: redirect, scope: MSCOPE, code_challenge: chal, code_challenge_method: 'S256', state: st, prompt: 'select_account' }); shell.openExternal(url); });
      setTimeout(() => { if (!done) { done = true; try { srv.close(); } catch (e) {} res({ ok: false, err: 'timeout' }); } }, 5 * 60000); } catch (e) { res({ ok: false, err: String(e && e.message || e) }); } }));
  ipcMain.handle('ddb-ms-put', async (_e, a) => { try { const A = await mAccess(); if (!A || !A.tok) return { ok: false, err: (A && A.err) || 'login' }; const body = Buffer.from(String((a && a.text) || ''), 'utf8'); const r = await gReq('PUT', mPath(a && a.folder, String((a && a.name) || 'data.json')) + '/content', { Authorization: 'Bearer ' + A.tok, 'Content-Type': 'application/json', 'Content-Length': body.length }, body); if (r.status !== 200 && r.status !== 201) return { ok: false, err: 'HTTP ' + r.status }; A.m.last = Date.now(); mSave(A.m); return { ok: true, at: A.m.last }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } });
  ipcMain.handle('ddb-ms-list', async (_e, a) => { try { const A = await mAccess(); if (!A || !A.tok) return { ok: false, err: (A && A.err) || 'login' }; const r = await gReq('GET', mPath(a && a.folder, '') + '/children?$select=name,lastModifiedDateTime,size&$top=200', { Authorization: 'Bearer ' + A.tok }); if (r.status === 404) return { ok: true, files: [] }; if (r.status !== 200) return { ok: false, err: 'HTTP ' + r.status }; return { ok: true, files: ((r.json && r.json.value) || []).map(f => ({ name: f.name, mtime: new Date(f.lastModifiedDateTime).getTime(), size: Number(f.size || 0) })) }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } });
  ipcMain.handle('ddb-ms-get', async (_e, a) => { try { const A = await mAccess(); if (!A || !A.tok) return { ok: false, err: (A && A.err) || 'login' }; const p = mPath(a && a.folder, String((a && a.name) || '')); const meta = await gReq('GET', p + '?$select=lastModifiedDateTime', { Authorization: 'Bearer ' + A.tok }); if (meta.status === 404) return { ok: true, none: true }; if (meta.status !== 200) return { ok: false, err: 'HTTP ' + meta.status }; const mt = new Date(meta.json.lastModifiedDateTime).getTime(); if (a && a.since && mt <= a.since) return { ok: true, same: true, mt }; let r = await gReq('GET', p + '/content', { Authorization: 'Bearer ' + A.tok }); if ((r.status === 302 || r.status === 301) && r.loc) r = await gReq('GET', r.loc, {}); if (r.status !== 200) return { ok: false, err: 'HTTP ' + r.status }; return { ok: true, text: r.text, mt }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } });
  // v656: 📱 같은 와이파이에서 폰과 바로 연결 — 이 PC가 작은 주소를 열어 둠(인터넷 밖으로 안 나감). 6자리 연결 번호가 맞아야만 응답. 켤 때만 열림
  let lanSrv = null, lanCode = '', lanData = '', lanName = '';
  const lanIps = () => { const out = []; try { const ni = require('os').networkInterfaces(); Object.keys(ni).forEach(k => (ni[k] || []).forEach(a => { if (a && a.family === 'IPv4' && !a.internal) out.push(a.address); })); } catch (e) {} return out; };
  const lanOk = (u) => { try { return new URL(u, 'http://x').searchParams.get('k') === lanCode && !!lanCode; } catch (e) { return false; } };
  ipcMain.handle('ddb-lan-start', (_e, a) => new Promise(res => { try { lanCode = String((a && a.code) || ''); lanName = String((a && a.name) || ''); const port = Number((a && a.port) || 47800); if (lanSrv) { res({ ok: true, ips: lanIps(), port }); return; }
      lanSrv = http.createServer((req, rs) => { const send = (code, body, type) => { rs.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store' }); rs.end(body); };
        if (req.method === 'OPTIONS') return send(204, '');
        const u = req.url || ''; if (!/^\/mp\//.test(u)) return send(404, '{}'); if (!lanOk(u)) return send(403, JSON.stringify({ ok: false, err: 'code' }));
        if (u.indexOf('/mp/ping') === 0) return send(200, JSON.stringify({ ok: true, name: lanName, at: Date.now(), has: !!lanData }));
        if (u.indexOf('/mp/data') === 0) return send(200, lanData || '{}');
        if (u.indexOf('/mp/push') === 0 && req.method === 'POST') { let b = ''; req.on('data', c => { b += c; if (b.length > 20 * 1048576) { try { req.destroy(); } catch (e) {} } }); req.on('end', () => { try { JSON.parse(b); if (win && !win.isDestroyed()) win.webContents.send('ddb-lan-push', b); send(200, '{"ok":true}'); } catch (e) { send(400, '{"ok":false}'); } }); return; }
        send(404, '{}'); });
      lanSrv.on('error', err => { const e2 = String((err && err.code) || err); try { lanSrv.close(); } catch (e) {} lanSrv = null; res({ ok: false, err: e2 }); });
      lanSrv.listen(port, '0.0.0.0', () => res({ ok: true, ips: lanIps(), port })); } catch (e) { res({ ok: false, err: String(e && e.message || e) }); } }));
  ipcMain.handle('ddb-lan-stop', () => { try { if (lanSrv) lanSrv.close(); } catch (e) {} lanSrv = null; return true; });
  ipcMain.handle('ddb-lan-publish', (_e, t) => { lanData = String(t || ''); return true; });
  // v654: 앱 데이터 폴더(사용자가 고른 NAS·구글·MS 폴더) — '<폴더>/MomentPlan_데이터/<기기>.json'. PC마다 자기 파일만 씀(임시 파일 → 이름 바꾸기)
  const dataDir = d => { d = String(d || ''); if (!d) return null; return path.join(d, 'MomentPlan_데이터'); };
  const dataName = n => { n = String(n || 'x').replace(/[\\/:*?"<>|]/g, '_'); return /\.json$/i.test(n) ? n : n + '.json'; };
  ipcMain.handle('ddb-data-write', (_e, a) => { try { const base = dataDir(a && a.dir); if (!base) return false; fs.mkdirSync(base, { recursive: true }); const fp = path.join(base, dataName(a && a.name)), tmp = fp + '.tmp' + process.pid; fs.writeFileSync(tmp, String((a && a.text) || ''), 'utf8'); fs.renameSync(tmp, fp); return true; } catch (e) { return false; } });
  ipcMain.handle('ddb-data-list', (_e, a) => { try { const base = dataDir(a && a.dir); if (!base || !fs.existsSync(base)) return []; return fs.readdirSync(base).filter(n => /\.json$/i.test(n)).slice(0, 100).map(n => { try { const st = fs.statSync(path.join(base, n)); return { name: n, mtime: st.mtimeMs, size: st.size }; } catch (e) { return null; } }).filter(Boolean); } catch (e) { return []; } });
  ipcMain.handle('ddb-data-read', (_e, a) => { try { const base = dataDir(a && a.dir); if (!base) return null; const fp = path.join(base, dataName(a && a.name)); const st = fs.statSync(fp); if (st.size > 80 * 1048576) return null; return fs.readFileSync(fp, 'utf8'); } catch (e) { return null; } });
  ipcMain.handle('ddb-share-list', (_e, a) => { try { const base = shDir(a && a.dir); if (!base) return []; const sub = String((a && a.sub) || '').replace(/[^\w가-힣.\-]/g, '_'); const dir = sub ? path.join(base, sub) : base; if (!fs.existsSync(dir)) return []; return fs.readdirSync(dir).filter(n => /\.json$/i.test(n)).slice(0, 200).map(n => { try { const fp = path.join(dir, n); const st = fs.statSync(fp); if (st.size > 20 * 1048576) return null; return { name: n, mtime: st.mtimeMs, text: fs.readFileSync(fp, 'utf8') }; } catch (e) { return null; } }).filter(Boolean); } catch (e) { return []; } });
  ipcMain.handle('ddb-stat', (_e, list) => { const out = {}; (Array.isArray(list) ? list : []).slice(0, 2000).forEach(p0 => { const p = String(p0 || ''); try { const st = fs.statSync(p); out[p] = { mtime: st.mtimeMs, size: st.size }; } catch (e) { out[p] = null; } }); return out; });
  ipcMain.handle('ddb-pick-capture-dir', async () => { try { const r = await dialog.showOpenDialog(win, { title: '캡처 저장 폴더 선택', properties: ['openDirectory', 'createDirectory'] }); return (r.canceled || !r.filePaths || !r.filePaths[0]) ? null : r.filePaths[0]; } catch (e) { return null; } });
  // 영역 드래그 캡처 오버레이
  const OVERLAY_BTN = "display:flex;flex-direction:column;align-items:center;gap:2px;min-width:56px;padding:8px 6px;background:transparent;border:none;color:#e5e7eb;font:12px sans-serif;cursor:pointer;border-radius:8px";
  const OVERLAY_HTML = "<!doctype html><html><head><meta charset='utf-8'></head><body style='margin:0;overflow:hidden;cursor:crosshair;background:transparent'>"
    + "<img id='bg' style='position:fixed;inset:0;width:100vw;height:100vh;-webkit-user-drag:none;user-select:none'>"
    + "<div id='dim' style='position:fixed;inset:0;background:rgba(0,0,0,0.35)'></div>"
    + "<div id='sel' style='position:fixed;border:2px solid #22c55e;box-shadow:0 0 0 9999px rgba(0,0,0,0.35);display:none'></div>"
    + "<div id='fbox' style='position:fixed;display:none;border:2px solid #22c55e;box-shadow:0 0 0 9999px rgba(0,0,0,0.35);box-sizing:border-box'>"
    + "<div id='fctrl' style='position:absolute;left:0;top:-42px;display:flex;gap:4px;align-items:center;background:rgba(20,24,34,0.96);border:1px solid rgba(255,255,255,0.18);border-radius:8px;padding:4px 6px;font:12px sans-serif;color:#e5e7eb;white-space:nowrap'>"
    + "<input id='fwv' type='number' value='1000' style='width:60px;background:#0b0e16;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:4px;padding:2px 4px'> × "
    + "<input id='fhv' type='number' value='1000' style='width:60px;background:#0b0e16;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:4px;padding:2px 4px'>"
    + "<button onclick='applySize()' style='background:rgba(255,255,255,0.12);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:4px;padding:3px 8px;cursor:pointer'>적용</button>"
    + "<button onclick='confirmFixed()' style='background:#22c55e;color:#06240f;border:none;border-radius:4px;padding:3px 10px;cursor:pointer;font-weight:700'>✔ 캡처</button>"
    + "</div></div>"
    + "<div id='hint' style='position:fixed;top:12px;left:50%;transform:translateX(-50%);color:#fff;background:rgba(0,0,0,0.65);padding:6px 14px;border-radius:8px;font:13px sans-serif;pointer-events:none'>드래그해서 영역 선택 · Esc 취소 · 클릭만 하면 전체화면</div>"
    + "<div id='bar' style='position:fixed;top:12px;right:16px;display:flex;gap:2px;background:rgba(20,24,34,0.95);border:1px solid rgba(255,255,255,0.15);border-radius:12px;padding:4px;box-shadow:0 6px 24px rgba(0,0,0,0.5)'>"
    + "<button id='b-region' style='" + OVERLAY_BTN + "' onclick='setMode(\"region\")'><span style='font-size:18px'>▭</span>영역</button>"
    + "<button id='b-fixed' style='" + OVERLAY_BTN + "' onclick='setMode(\"fixed\")'><span style='font-size:18px'>⬚</span>크기지정</button>"
    + "<button id='b-full' style='" + OVERLAY_BTN + "' onclick='setMode(\"full\")'><span style='font-size:18px'>⛶</span>전체화면</button>"
    + "<button id='b-scroll' style='" + OVERLAY_BTN + "' onclick='setMode(\"scroll\")'><span style='font-size:18px'>📜</span>스크롤</button>"
    + "<button id='b-redo' style='" + OVERLAY_BTN + "' onclick='setMode(\"region\")'><span style='font-size:18px'>⟳</span>새 캡처</button>"
    + "<button id='b-menu' style='" + OVERLAY_BTN + "' onclick='toggleMenu(event)'><span style='font-size:18px'>≡</span>메뉴</button>"
    + "<button id='b-cancel' style='" + OVERLAY_BTN + ";color:#fca5a5' onclick='doCancel()'><span style='font-size:18px'>✕</span>취소</button>"
    + "</div>"
    + "<div id='menu' style='display:none;position:fixed;top:88px;right:16px;min-width:170px;background:rgba(20,24,34,0.98);border:1px solid rgba(255,255,255,0.18);border-radius:10px;padding:4px;box-shadow:0 8px 28px rgba(0,0,0,0.55);font:13px sans-serif;color:#e5e7eb;z-index:10'>"
    + "<button id='m-ac' onclick='togMenu(\"autoCopy\")' style='display:flex;justify-content:space-between;align-items:center;width:100%;gap:8px;padding:8px 10px;background:transparent;border:none;color:#e5e7eb;font:13px sans-serif;cursor:pointer;border-radius:6px;text-align:left'><span>자동 복사</span><span class='ck'>□</span></button>"
    + "<button id='m-as' onclick='togMenu(\"autoSave\")' style='display:flex;justify-content:space-between;align-items:center;width:100%;gap:8px;padding:8px 10px;background:transparent;border:none;color:#e5e7eb;font:13px sans-serif;cursor:pointer;border-radius:6px;text-align:left'><span>자동 저장</span><span class='ck'>□</span></button>"
    + "<div style='height:1px;background:rgba(255,255,255,0.12);margin:3px 6px'></div>"
    + "<button onclick='openSet()' style='display:flex;align-items:center;width:100%;gap:8px;padding:8px 10px;background:transparent;border:none;color:#e5e7eb;font:13px sans-serif;cursor:pointer;border-radius:6px;text-align:left'>⚙ 환경설정</button>"
    + "<button onclick='showHelp()' style='display:flex;align-items:center;width:100%;gap:8px;padding:8px 10px;background:transparent;border:none;color:#e5e7eb;font:13px sans-serif;cursor:pointer;border-radius:6px;text-align:left'>❔ 도움말</button>"
    + "</div>"
    + "<script>const{ipcRenderer}=require('electron');let shot=null,sx=0,sy=0,drag=false,mode='region',fw=1000,fh=1000,bx=0,by=0,bw=1000,bh=1000,ds=null;const img=document.getElementById('bg'),sel=document.getElementById('sel'),dim=document.getElementById('dim'),hint=document.getElementById('hint'),fbox=document.getElementById('fbox'),fwv=document.getElementById('fwv'),fhv=document.getElementById('fhv');"
    + "ipcRenderer.on('shot',(e,p)=>{shot=(p&&p.url)||p;img.src=shot;if(p&&p.fw){fw=p.fw;fh=p.fh;bw=p.fw;bh=p.fh;if(fwv)fwv.value=fw;if(fhv)fhv.value=fh;}if(p){if(p.guide){try{sel.style.borderColor=p.guide;fbox.style.borderColor=p.guide;var hs=fbox.querySelectorAll('[data-d]');for(var i=0;i<hs.length;i++)hs[i].style.background=p.guide;}catch(er){}}if(p.bar===false){var bar=document.getElementById('bar');if(bar)bar.style.display='none';}if(p.presets&&p.presets.length)buildPresets(p.presets);mAc=!!p.ac;mAs=!!p.as;refreshMenu();}});"
    + "function buildPresets(ps){var ctr=document.getElementById('fctrl');if(!ctr)return;var wrap=document.createElement('div');wrap.style.cssText='display:flex;gap:3px;margin-left:6px';ps.forEach(function(p){var b=document.createElement('button');b.textContent=p.w+'×'+p.h;b.style.cssText='background:rgba(255,255,255,0.1);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:4px;padding:3px 6px;cursor:pointer;font-size:11px';b.onclick=function(){bw=Math.min(p.w,innerWidth);bh=Math.min(p.h,innerHeight);bx=Math.round((innerWidth-bw)/2);by=Math.round((innerHeight-bh)/2);layout();};wrap.appendChild(b);});ctr.appendChild(wrap);}"
    + "var DIRS=[['nw','0','0','nwse'],['n','50%','0','ns'],['ne','100%','0','nesw'],['e','100%','50%','ew'],['se','100%','100%','nwse'],['s','50%','100%','ns'],['sw','0','100%','nesw'],['w','0','50%','ew']];DIRS.forEach(function(d){var h=document.createElement('div');h.setAttribute('data-d',d[0]);h.style.cssText='position:absolute;width:14px;height:14px;background:#22c55e;border:1px solid #fff;border-radius:2px;transform:translate(-50%,-50%);left:'+d[1]+';top:'+d[2]+';cursor:'+d[3]+'-resize;pointer-events:auto';fbox.appendChild(h);});"
    + "function inBar(t){return t&&t.closest&&(t.closest('#bar')||t.closest('#menu'));}function inCtrl(t){return t&&t.closest&&t.closest('#fctrl');}function doCancel(){ipcRenderer.send('ddb-region-cancel');}"
    + "var mAc=false,mAs=false;function refreshMenu(){var a=document.querySelector('#m-ac .ck');if(a)a.textContent=mAc?'☑':'□';var b=document.querySelector('#m-as .ck');if(b)b.textContent=mAs?'☑':'□';}"
    + "function toggleMenu(e){if(e)e.stopPropagation();var m=document.getElementById('menu');m.style.display=(m.style.display==='none'||!m.style.display)?'block':'none';}"
    + "function togMenu(k){if(k==='autoCopy'){mAc=!mAc;ipcRenderer.send('ddb-cap-toggle',{key:'autoCopy',val:mAc});}else{mAs=!mAs;ipcRenderer.send('ddb-cap-toggle',{key:'autoSave',val:mAs});}refreshMenu();}"
    + "function openSet(){ipcRenderer.send('ddb-open-capset');}function showHelp(){var h=document.getElementById('hint');if(h)h.textContent='영역:드래그 · 크기지정:모서리 드래그로 크기·안쪽 잡고 이동·W×H 입력 · 전체화면:즉시 · 새캡처:다시 · Esc:취소';var m=document.getElementById('menu');if(m)m.style.display='none';}"
    + "function hl(){['region','fixed','full','redo','cancel'].forEach(function(k){var b=document.getElementById('b-'+k);if(b)b.style.background='transparent';});var a=document.getElementById('b-'+(mode==='fixed'?'fixed':'region'));if(a)a.style.background='rgba(59,130,246,0.5)';}"
    + "function layout(){bw=Math.max(40,bw);bh=Math.max(40,bh);bx=Math.max(0,Math.min(bx,innerWidth-bw));by=Math.max(0,Math.min(by,innerHeight-bh));fbox.style.left=bx+'px';fbox.style.top=by+'px';fbox.style.width=bw+'px';fbox.style.height=bh+'px';if(fwv)fwv.value=Math.round(bw);if(fhv)fhv.value=Math.round(bh);}"
    + "function setMode(m){drag=false;ds=null;if(m==='full'){crop(0,0,innerWidth,innerHeight);return;}mode=m;sel.style.display='none';if(m==='fixed'){dim.style.display='none';fbox.style.display='block';bw=Math.min(fw,innerWidth);bh=Math.min(fh,innerHeight);bx=Math.round((innerWidth-bw)/2);by=Math.round((innerHeight-bh)/2);layout();hint.textContent='모서리를 끌어 크기조절 · 안쪽을 끌어 이동 · W×H 입력 후 적용 · [✔캡처] 또는 Enter로 확정';}else{fbox.style.display='none';dim.style.display='block';hint.textContent=(m==='scroll')?'📜 스크롤 캡처: 캡처할 영역을 드래그로 지정 → 아래로 천천히 스크롤 → 완료':'드래그해서 영역 선택 · Esc 취소';}hl();}"
    + "function applySize(){var w=parseInt(fwv.value,10),h=parseInt(fhv.value,10);if(w>=10)bw=Math.min(w,innerWidth);if(h>=10)bh=Math.min(h,innerHeight);bx=Math.round((innerWidth-bw)/2);by=Math.round((innerHeight-bh)/2);layout();}"
    + "function confirmFixed(){fw=Math.round(bw);fh=Math.round(bh);ipcRenderer.send('ddb-cap-fixed',{w:fw,h:fh});crop(bx,by,bw,bh);}"
    + "function rc(e){return{x:Math.min(sx,e.clientX),y:Math.min(sy,e.clientY),w:Math.abs(e.clientX-sx),h:Math.abs(e.clientY-sy)};}function up(e){var r=rc(e);sel.style.left=r.x+'px';sel.style.top=r.y+'px';sel.style.width=r.w+'px';sel.style.height=r.h+'px';}"
    + "document.addEventListener('mousedown',e=>{var mn=document.getElementById('menu');if(mn&&mn.style.display==='block'&&!(e.target.closest&&(e.target.closest('#menu')||e.target.closest('#b-menu')))){mn.style.display='none';}if(inBar(e.target))return;if(mode==='fixed'){if(inCtrl(e.target))return;var hd=e.target.closest&&e.target.closest('[data-d]');if(hd){ds={t:'rz',d:hd.getAttribute('data-d'),mx:e.clientX,my:e.clientY,bx:bx,by:by,bw:bw,bh:bh};e.preventDefault();return;}if(e.target.closest&&e.target.closest('#fbox')){ds={t:'mv',mx:e.clientX,my:e.clientY,bx:bx,by:by};e.preventDefault();return;}return;}drag=true;sx=e.clientX;sy=e.clientY;dim.style.display='none';sel.style.display='block';up(e);});"
    + "document.addEventListener('mousemove',e=>{if(mode==='fixed'){if(!ds)return;var dx=e.clientX-ds.mx,dy=e.clientY-ds.my;if(ds.t==='mv'){bx=ds.bx+dx;by=ds.by+dy;}else{var x=ds.bx,y=ds.by,w=ds.bw,h=ds.bh,d=ds.d;if(d.indexOf('e')>=0)w=ds.bw+dx;if(d.indexOf('s')>=0)h=ds.bh+dy;if(d.indexOf('w')>=0){w=ds.bw-dx;x=ds.bx+dx;}if(d.indexOf('n')>=0){h=ds.bh-dy;y=ds.by+dy;}if(w<40){if(d.indexOf('w')>=0)x=ds.bx+ds.bw-40;w=40;}if(h<40){if(d.indexOf('n')>=0)y=ds.by+ds.bh-40;h=40;}bx=x;by=y;bw=w;bh=h;}layout();return;}if(drag)up(e);});"
    + "document.addEventListener('mouseup',e=>{if(mode==='fixed'){ds=null;return;}if(!drag)return;drag=false;var r=rc(e);if(mode==='scroll'){if(r.w>20&&r.h>20){ipcRenderer.send('ddb-scroll-start',{fx:r.x/innerWidth,fy:r.y/innerHeight,fw:r.w/innerWidth,fh:r.h/innerHeight});}else{doCancel();}return;}if(r.w<5||r.h<5)crop(0,0,innerWidth,innerHeight);else crop(r.x,r.y,r.w,r.h);});"
    + "window.addEventListener('keydown',e=>{if(e.key==='Escape')doCancel();else if(e.key==='Enter'&&mode==='fixed')confirmFixed();});"
    + "function crop(x,y,w,h){var im=new Image();im.onload=function(){/* v558: 화면에 보이는 배경 그림 위치·크기 기준으로 가로·세로 비율을 따로 계산(예전엔 가로 비율 하나로 세로까지 계산해 창 크기가 화면과 조금만 달라도 아래쪽이 어긋남) */var rb=document.getElementById('bg').getBoundingClientRect();var sx=im.naturalWidth/(rb.width||window.innerWidth),sy=im.naturalHeight/(rb.height||window.innerHeight);x-=rb.left;y-=rb.top;var cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w*sx));cv.height=Math.max(1,Math.round(h*sy));var g=cv.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(im,Math.round(x*sx),Math.round(y*sy),cv.width,cv.height,0,0,cv.width,cv.height);ipcRenderer.send('ddb-region-result',cv.toDataURL('image/png'));};im.src=shot;}hl();<\/script></body></html>";
  let overlayWin = null;
  let capFixed = { w: 1000, h: 1000 };
  const capCfgPath = path.join(app.getPath('userData'), 'ddb-capture.json');
  try { const j = JSON.parse(fs.readFileSync(capCfgPath, 'utf8')); if (j && j.w > 0 && j.h > 0) capFixed = { w: Math.round(j.w), h: Math.round(j.h) }; } catch (e) {}
  ipcMain.on('ddb-cap-fixed', (_e, sz) => { try { if (sz && sz.w > 0 && sz.h > 0) { capFixed = { w: Math.round(sz.w), h: Math.round(sz.h) }; fs.writeFileSync(capCfgPath, JSON.stringify(capFixed)); } } catch (e) {} });
  let capPrefs = { guideColor: '#22c55e', overlayBar: true, presets: [], autoCopy: true, autoSave: false };
  ipcMain.handle('ddb-cap-prefs', (_e, obj) => { try { if (obj && typeof obj === 'object') { capPrefs = { guideColor: obj.guideColor || '#22c55e', overlayBar: obj.overlayBar !== false, presets: Array.isArray(obj.presets) ? obj.presets.slice(0, 6) : [], autoCopy: obj.autoCopy !== false, autoSave: !!obj.autoSave }; } } catch (e) {} return true; });
  ipcMain.on('ddb-cap-toggle', (_e, d) => { try { if (d && d.key) { capPrefs[d.key] = !!d.val; if (win) win.webContents.send('ddb-cap-toggle', d); } } catch (e) {} });
  ipcMain.on('ddb-open-capset', () => { try { if (overlayWin) { overlayWin.close(); overlayWin = null; } } catch (e) {} try { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); win.webContents.send('ddb-open-capset'); } } catch (e) {} });
  async function startRegionCapture() {
    try {
      if (overlayWin) { try { overlayWin.close(); } catch (e) {} overlayWin = null; }
      const url = await captureScreenDataUrl();
      if (!url) return;
      const d = screen.getPrimaryDisplay();
      const b = d.bounds;
      overlayWin = new BrowserWindow({ x: b.x, y: b.y, width: b.width, height: b.height, frame: false, transparent: true, alwaysOnTop: true, skipTaskbar: true, resizable: false, movable: false, minimizable: false, hasShadow: false, fullscreenable: false, webPreferences: { nodeIntegration: true, contextIsolation: false } });
      try { overlayWin.setAlwaysOnTop(true, 'screen-saver'); } catch (e) {}
      try { overlayWin.setBounds({ x: b.x, y: b.y, width: b.width, height: b.height }); } catch (e) {} // v558: 창이 화면보다 작게 잡혀 캡처 위치가 어긋나지 않게 한 번 더 맞춤
      overlayWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(OVERLAY_HTML));
      overlayWin.webContents.on('did-finish-load', () => { try { overlayWin.webContents.send('shot', { url: url, fw: capFixed.w, fh: capFixed.h, guide: capPrefs.guideColor, bar: capPrefs.overlayBar, presets: capPrefs.presets, ac: capPrefs.autoCopy, as: capPrefs.autoSave }); overlayWin.focus(); } catch (e) {} });
      overlayWin.on('closed', () => { overlayWin = null; });
    } catch (e) {}
  }
  ipcMain.on('ddb-region-cancel', () => { try { if (overlayWin) { overlayWin.close(); overlayWin = null; } } catch (e) {} });
  ipcMain.on('ddb-region-result', (_e, croppedUrl) => { try { if (overlayWin) { overlayWin.close(); overlayWin = null; } } catch (e) {} try { if (croppedUrl && capPrefs.autoCopy !== false) ddbCopyShot(croppedUrl); } catch (e) {} try { if (croppedUrl && win) { win.webContents.send('ddb-screenshot', croppedUrl); if (win.isMinimized()) win.restore(); win.show(); win.focus(); } } catch (e) {} });
  ipcMain.handle('ddb-capture-region', async () => { await startRegionCapture(); return true; });

  // ── 스크롤 캡처 ──────────────────────
  const STITCH_HTML = "<!doctype html><html><head><meta charset='utf-8'></head><body style='margin:0;background:#141822;overflow:hidden;font:12px sans-serif;color:#e5e7eb;user-select:none'>"
    + "<div style='display:flex;align-items:center;gap:8px;padding:8px 10px'>"
    + "<span style='font-size:16px'>📜</span><div style='flex:1'><div style='font-weight:700'>스크롤 캡처 중</div><div id='st' style='color:#9aa4b2;font-size:11px'>지정한 영역을 아래로 천천히 스크롤하세요</div></div>"
    + "<button onclick='done()' style='background:#22c55e;color:#06240f;border:none;border-radius:6px;padding:6px 12px;font-weight:700;cursor:pointer'>✔ 완료</button>"
    + "<button onclick='cancel()' style='background:rgba(255,255,255,0.1);color:#fca5a5;border:1px solid rgba(255,255,255,0.15);border-radius:6px;padding:6px 10px;cursor:pointer'>✕ 취소</button>"
    + "</div>"
    + "<script>const{ipcRenderer}=require('electron');let acc=null,aw=0,ah=0,frames=0,busy=false;const st=document.getElementById('st');"
    + "function cropFrame(img,reg){var nw=img.naturalWidth,nh=img.naturalHeight;var x=Math.round(reg.fx*nw),y=Math.round(reg.fy*nh),w=Math.round(reg.fw*nw),h=Math.round(reg.fh*nh);var cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h);return cv;}"
    + "function stitch(fr){var fw=fr.width,fh=fr.height;if(!acc){acc=document.createElement('canvas');acc.width=fw;acc.height=fh;acc.getContext('2d').drawImage(fr,0,0);aw=fw;ah=fh;return true;}if(fw!==aw)return false;var band=Math.min(90,fh-2,ah-2);if(band<8)return false;var ag=acc.getContext('2d');var fg=fr.getContext('2d');var accB=ag.getImageData(0,ah-band,aw,band).data;var best=-1,bestDiff=1e18;for(var off=0;off<=fh-band;off+=2){var fd=fg.getImageData(0,off,fw,band).data;var diff=0;for(var i=0;i<fd.length;i+=64){var dv=fd[i]-accB[i];diff+=dv<0?-dv:dv;if(diff>=bestDiff)break;}if(diff<bestDiff){bestDiff=diff;best=off;}}var moved=(best>=0)&&(bestDiff/(band*aw/64)<24);if(!moved||best<0)return false;var newStart=best+band;var addH=fh-newStart;if(addH<3)return false;var nc=document.createElement('canvas');nc.width=aw;nc.height=ah+addH;var ng=nc.getContext('2d');ng.drawImage(acc,0,0);ng.drawImage(fr,0,newStart,aw,addH,0,ah,aw,addH);acc=nc;ah+=addH;return true;}"
    + "ipcRenderer.on('frame',function(e,p){if(busy||!p||!p.url)return;busy=true;var img=new Image();img.onload=function(){try{var fr=cropFrame(img,p.reg);var ok=stitch(fr);frames++;st.textContent='이어붙인 높이 '+ah+'px · 프레임 '+frames+(ok?' ✓':'');}catch(er){}busy=false;};img.onerror=function(){busy=false;};img.src=p.url;});"
    + "function done(){if(acc)ipcRenderer.send('ddb-scroll-done',acc.toDataURL('image/png'));else ipcRenderer.send('ddb-scroll-cancel');}function cancel(){ipcRenderer.send('ddb-scroll-cancel');}"
    + "window.addEventListener('keydown',function(e){if(e.key==='Escape')cancel();else if(e.key==='Enter')done();});<\/script></body></html>";
  let scrollWin = null, scrollTimer = null;
  function stopScroll() { try { if (scrollTimer) { clearInterval(scrollTimer); scrollTimer = null; } } catch (e) {} try { if (scrollWin) { scrollWin.close(); scrollWin = null; } } catch (e) {} }
  ipcMain.on('ddb-scroll-start', (_e, reg) => {
    try {
      if (overlayWin) { try { overlayWin.close(); } catch (e) {} overlayWin = null; }
      stopScroll();
      const d = screen.getPrimaryDisplay(); const b = d.bounds;
      // 컨트롤 창: 지정 영역과 안 겹치게 화면 하단 중앙에 작게
      const cw = 360, ch = 56; const cx = b.x + Math.round((b.width - cw) / 2); const cy = b.y + b.height - ch - 24;
      scrollWin = new BrowserWindow({ x: cx, y: cy, width: cw, height: ch, frame: false, transparent: false, alwaysOnTop: true, skipTaskbar: true, resizable: false, hasShadow: true, webPreferences: { nodeIntegration: true, contextIsolation: false } });
      try { scrollWin.setAlwaysOnTop(true, 'screen-saver'); } catch (e) {}
      scrollWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(STITCH_HTML));
      scrollWin.on('closed', () => { scrollWin = null; });
      const tick = async () => { try { const url = await captureScreenDataUrl(); if (url && scrollWin && !scrollWin.isDestroyed()) scrollWin.webContents.send('frame', { url: url, reg: reg }); } catch (e) {} };
      scrollWin.webContents.on('did-finish-load', () => { try { scrollWin.focus(); } catch (e) {} tick(); scrollTimer = setInterval(tick, 350); });
    } catch (e) { stopScroll(); }
  });
  ipcMain.on('ddb-scroll-cancel', () => { stopScroll(); });
  ipcMain.on('ddb-scroll-done', (_e, finalUrl) => { stopScroll(); try { if (finalUrl && capPrefs.autoCopy !== false) ddbCopyShot(finalUrl); } catch (e) {} try { if (finalUrl && win) { win.webContents.send('ddb-screenshot', finalUrl); if (win.isMinimized()) win.restore(); win.show(); win.focus(); } } catch (e) {} });
  let capHotkey = '', capMode = 'region';
  ipcMain.handle('ddb-set-capture-hotkey', (_e, accel, mode) => {
    try {
      capMode = mode === 'full' ? 'full' : 'region';
      if (capHotkey) { try { globalShortcut.unregister(capHotkey); } catch (e) {} capHotkey = ''; }
      accel = String(accel || '').trim();
      if (!accel) return true;
      const ok = globalShortcut.register(accel, async () => {
        if (capMode === 'region') { startRegionCapture(); return; }
        const url = await captureScreenDataUrl();
        try { if (url && capPrefs.autoCopy !== false) ddbCopyShot(url); } catch (e) {}
        try { win && win.webContents.send('ddb-screenshot', url); } catch (e) {}
        try { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } } catch (e) {}
      });
      if (ok) capHotkey = accel;
      return ok;
    } catch (e) { return false; }
  });

  // ── 자동 로컬 백업 (데이터 유실 방지) ──────────────────────
  const BKDIR = path.join(app.getPath('userData'), 'ddb-backups');
  ipcMain.handle('ddb-backup-save', (_e, json) => {
    try {
      if (!json || json.length < 20) return false;
      if (!fs.existsSync(BKDIR)) fs.mkdirSync(BKDIR, { recursive: true });
      const files = fs.readdirSync(BKDIR).filter(f => f.startsWith('bk-') && f.endsWith('.json')).sort();
      // 직전 백업과 내용 같으면 저장 안 함(중복 방지)
      if (files.length) { try { const last = fs.readFileSync(path.join(BKDIR, files[files.length - 1]), 'utf8'); if (last === json) return true; } catch (e) {} }
      const name = 'bk-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
      fs.writeFileSync(path.join(BKDIR, name), json, 'utf8');
      // 최근 10개만 유지
      const all = fs.readdirSync(BKDIR).filter(f => f.startsWith('bk-') && f.endsWith('.json')).sort();
      while (all.length > 10) { try { fs.unlinkSync(path.join(BKDIR, all.shift())); } catch (e) {} }
      // 하루 보관본(30일): 그날 가장 큰(=내용 많은) 상태를 남김 → 빈 화면·실수로 줄어든 상태가 최근 10개를 밀어내도 복구 가능
      try { const d = new Date(); const dn = 'day-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json'; const dp = path.join(BKDIR, dn); let old = 0; try { old = fs.statSync(dp).size; } catch (e) {} if (json.length >= old * 0.6) fs.writeFileSync(dp, json, 'utf8'); const days = fs.readdirSync(BKDIR).filter(f => f.startsWith('day-') && f.endsWith('.json')).sort(); while (days.length > 30) { try { fs.unlinkSync(path.join(BKDIR, days.shift())); } catch (e) {} } } catch (e) {}
      return true;
    } catch (e) { return false; }
  });
  ipcMain.handle('ddb-backup-list', () => {
    try { if (!fs.existsSync(BKDIR)) return []; return fs.readdirSync(BKDIR).filter(f => (f.startsWith('bk-') || f.startsWith('day-')) && f.endsWith('.json')).sort().reverse().map(f => { let sz = 0; try { sz = fs.statSync(path.join(BKDIR, f)).size; } catch (e) {} return { file: f, size: sz }; }); } catch (e) { return []; }
  });
  ipcMain.handle('ddb-backup-read', (_e, file) => {
    try { if (!/^(bk|day)-[\w.\-]+\.json$/.test(String(file))) return null; const p = path.join(BKDIR, file); if (!p.startsWith(BKDIR) || !fs.existsSync(p)) return null; return fs.readFileSync(p, 'utf8'); } catch (e) { return null; }
  });

  // 창을 닫기 전에 클라우드 동기화를 한 번 실행하고 종료 (최대 5초 대기)
  let _closing = false;
  win.on('close', (e) => {
    if (_closing) return;
    e.preventDefault();
    _closing = true;
    const finish = () => { try { win.destroy(); } catch (_) { try { app.quit(); } catch (__) {} } };
    const timer = setTimeout(finish, 5000);
    Promise.resolve(
      win.webContents.executeJavaScript(
        'Promise.resolve(window.__ddbFinalSync ? window.__ddbFinalSync() : null).then(function(){return true}).catch(function(){return true})'
      )
    ).then(() => { clearTimeout(timer); finish(); })
     .catch(() => { clearTimeout(timer); finish(); });
  });
}

const lock = app.requestSingleInstanceLock();
if (!lock) app.quit();
else {
  app.on('second-instance', () => { if (win) { win.isMinimized() && win.restore(); win.focus(); } });
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (e) {} try { ddbDwgProc && ddbDwgProc.kill(); } catch (e) {} });
}
