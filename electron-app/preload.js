// MomentPlan — 렌더러에서 외부 링크를 안전하게 여는 브리지
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('ddbNative', {
  // v565: 업무 양식 — 끌어 놓은 파일의 실제 경로(파일은 열지 않음) · 그 파일이 있는 폴더 열기
  filePath: (f) => { try { return (webUtils && webUtils.getPathForFile) ? webUtils.getPathForFile(f) : ((f && f.path) || ''); } catch (e) { try { return (f && f.path) || ''; } catch (e2) { return ''; } } },
  // v584: DWG 선명 미리보기 — 별도 도우미 프로그램이 읽은 선·글자 목록 받기
  readFile: (p) => { try { return ipcRenderer.invoke('ddb-read-file', String(p || '')); } catch (e) { return Promise.resolve(null); } },
  dwgPing: () => { try { return ipcRenderer.invoke('ddb-dwg-ping'); } catch (e) { return Promise.resolve({ ok: false, err: String(e) }); } },
  setProtect: (on) => { try { return ipcRenderer.invoke('ddb-protect', !!on); } catch (e) { return Promise.resolve(false); } },
  dwgRender: (u8) => { try { return ipcRenderer.invoke('ddb-dwg-render', u8); } catch (e) { return Promise.resolve({ ok: false, err: String(e) }); } },
  showInFolder: (p) => { try { return ipcRenderer.invoke('ddb-show-in-folder', String(p || '')); } catch (e) { return Promise.resolve(false); } },
  openExternal: (url) => { try { return ipcRenderer.invoke('ddb-open-external', String(url || '')); } catch (e) { return Promise.resolve(false); } },
  setWvNewWindow: (v) => { try { return ipcRenderer.invoke('ddb-wv-newwindow', !!v); } catch (e) { return Promise.resolve(false); } },
  backupSave: (json) => { try { return ipcRenderer.invoke('ddb-backup-save', String(json || '')); } catch (e) { return Promise.resolve(false); } },
  backupList: () => { try { return ipcRenderer.invoke('ddb-backup-list'); } catch (e) { return Promise.resolve([]); } },
  backupRead: (file) => { try { return ipcRenderer.invoke('ddb-backup-read', String(file || '')); } catch (e) { return Promise.resolve(null); } },
  capture: () => { try { return ipcRenderer.invoke('ddb-capture'); } catch (e) { return Promise.resolve(null); } },
  clipboardImage: (u) => { try { return ipcRenderer.invoke('ddb-clipboard-image', String(u || '')); } catch (e) { return Promise.resolve(false); } },
  saveCapture: (u, dir) => { try { return ipcRenderer.invoke('ddb-save-capture', { u: String(u || ''), dir: String(dir || '') }); } catch (e) { return Promise.resolve(null); } },
  pickDir: (title) => { try { return ipcRenderer.invoke('ddb-pick-dir', String(title || '')); } catch (e) { return Promise.resolve(null); } },
  saveFile: (dir, name, data) => { try { return ipcRenderer.invoke('ddb-save-file', { dir: String(dir || ''), name: String(name || ''), data }); } catch (e) { return Promise.resolve(null); } },
  sameName: (list, idw, extra) => { try { return ipcRenderer.invoke('ddb-same-name', Array.isArray(list) ? list.map(String) : [], String(idw || ''), Array.isArray(extra) ? extra.map(String) : []); } catch (e) { return Promise.resolve({}); } },
  shareWrite: (dir, sub, name, text) => { try { return ipcRenderer.invoke('ddb-share-write', { dir: String(dir || ''), sub: String(sub || ''), name: String(name || ''), text: String(text || '') }); } catch (e) { return Promise.resolve(false); } },
  openPath: (p) => { try { return ipcRenderer.invoke('ddb-open-path', String(p || '')); } catch (e) { return Promise.resolve(false); } },
  coList: (dir, sub) => { try { return ipcRenderer.invoke('ddb-co-list', { dir: String(dir || ''), sub: String(sub || '') }); } catch (e) { return Promise.resolve([]); } },
  coRead: (dir, sub, name) => { try { return ipcRenderer.invoke('ddb-co-read', { dir: String(dir || ''), sub: String(sub || ''), name: String(name || '') }); } catch (e) { return Promise.resolve(null); } },
  coWrite: (dir, sub, name, text, data) => { try { return ipcRenderer.invoke('ddb-co-write', { dir: String(dir || ''), sub: String(sub || ''), name: String(name || ''), text: text == null ? '' : String(text), data: data || null }); } catch (e) { return Promise.resolve(false); } },
  coTrash: (dir, sub, name) => { try { return ipcRenderer.invoke('ddb-co-trash', { dir: String(dir || ''), sub: String(sub || ''), name: String(name || '') }); } catch (e) { return Promise.resolve(false); } },
  coCanWrite: (dir, sub) => { try { return ipcRenderer.invoke('ddb-co-canwrite', { dir: String(dir || ''), sub: String(sub || '') }); } catch (e) { return Promise.resolve(false); } },
  googStatus: () => { try { return ipcRenderer.invoke('ddb-goog-status'); } catch (e) { return Promise.resolve({ on: false }); } },
  googLogin: (o) => { try { return ipcRenderer.invoke('ddb-goog-login', o || {}); } catch (e) { return Promise.resolve({ ok: false }); } },
  googLogout: () => { try { return ipcRenderer.invoke('ddb-goog-logout'); } catch (e) { return Promise.resolve(false); } },
  googPut: (name, text, folder) => { try { return ipcRenderer.invoke('ddb-goog-put', { name: String(name || ''), text: String(text || ''), folder: folder || '' }); } catch (e) { return Promise.resolve({ ok: false }); } },
  googGet: (name, since, folder) => { try { return ipcRenderer.invoke('ddb-goog-get', { name: String(name || ''), since: since || 0, folder: folder || '' }); } catch (e) { return Promise.resolve({ ok: false }); } },
  googList: (folder) => { try { return ipcRenderer.invoke('ddb-goog-list', { folder: folder || '' }); } catch (e) { return Promise.resolve({ ok: false }); } },
  lanStart: (o) => { try { return ipcRenderer.invoke('ddb-lan-start', o || {}); } catch (e) { return Promise.resolve({ ok: false }); } },
  lanStop: () => { try { return ipcRenderer.invoke('ddb-lan-stop'); } catch (e) { return Promise.resolve(false); } },
  lanPublish: (t) => { try { return ipcRenderer.invoke('ddb-lan-publish', String(t || '')); } catch (e) { return Promise.resolve(false); } },
  onLanPush: (cb) => { try { const h = (_e, b) => { try { cb(b); } catch (e) {} }; ipcRenderer.on('ddb-lan-push', h); return () => ipcRenderer.removeListener('ddb-lan-push', h); } catch (e) { return () => {}; } },
  dataWrite: (dir, name, text) => { try { return ipcRenderer.invoke('ddb-data-write', { dir: String(dir || ''), name: String(name || ''), text: String(text || '') }); } catch (e) { return Promise.resolve(false); } },
  dataList: (dir) => { try { return ipcRenderer.invoke('ddb-data-list', { dir: String(dir || '') }); } catch (e) { return Promise.resolve([]); } },
  dataRead: (dir, name) => { try { return ipcRenderer.invoke('ddb-data-read', { dir: String(dir || ''), name: String(name || '') }); } catch (e) { return Promise.resolve(null); } },
  shareList: (dir, sub) => { try { return ipcRenderer.invoke('ddb-share-list', { dir: String(dir || ''), sub: String(sub || '') }); } catch (e) { return Promise.resolve([]); } },
  stat: (list) => { try { return ipcRenderer.invoke('ddb-stat', Array.isArray(list) ? list.map(String) : []); } catch (e) { return Promise.resolve({}); } },
  pickCaptureDir: () => { try { return ipcRenderer.invoke('ddb-pick-capture-dir'); } catch (e) { return Promise.resolve(null); } },
  captureRegion: () => { try { return ipcRenderer.invoke('ddb-capture-region'); } catch (e) { return Promise.resolve(false); } },
  setCapturePrefs: (obj) => { try { return ipcRenderer.invoke('ddb-cap-prefs', obj || {}); } catch (e) { return Promise.resolve(false); } },
  setCaptureHotkey: (a, mode) => { try { return ipcRenderer.invoke('ddb-set-capture-hotkey', String(a || ''), String(mode || 'region')); } catch (e) { return Promise.resolve(false); } },
  updateInstall: (url) => { try { return ipcRenderer.invoke('ddb-update-install', String(url || '')); } catch (e) { return Promise.resolve({ ok: false, error: String(e) }); } },
  onUpdateProgress: (cb) => { const h = (_e, d) => { try { cb(d); } catch (er) {} }; try { ipcRenderer.on('ddb-update-progress', h); } catch (e) {} return () => { try { ipcRenderer.removeListener('ddb-update-progress', h); } catch (e) {} }; }
});
try { ipcRenderer.on('ddb-screenshot', (_e, url) => { try { window.dispatchEvent(new CustomEvent('ddb-capture-result', { detail: { url: url } })); } catch (e) {} }); } catch (e) {}
try { ipcRenderer.on('ddb-cap-toggle', (_e, d) => { try { window.dispatchEvent(new CustomEvent('ddb-cap-toggle', { detail: d || {} })); } catch (e) {} }); } catch (e) {}
try { ipcRenderer.on('ddb-open-capset', () => { try { window.dispatchEvent(new CustomEvent('ddb-open-capset-relay')); } catch (e) {} }); } catch (e) {}
