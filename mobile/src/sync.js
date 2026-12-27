// PC 앱과 같은 Supabase 프로젝트에 연결 (같은 계정 = 같은 데이터)
import { createClient } from '@supabase/supabase-js';
import { App as CapApp } from '@capacitor/app';

const SUPA_URL = 'https://hqeukjoalmcpmjuslxmm.supabase.co';
const SUPA_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhxZXVram9hbG1jcG1qdXNseG1tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUxNTQ5MTUsImV4cCI6MjEwMDczMDkxNX0.f4tlaie_OcXDpzyrizcicLC2KFWYMDbchrof2ibUGQk';

export const sb = createClient(SUPA_URL, SUPA_ANON, {
  auth: { persistSession: true, autoRefreshToken: true }
});

// 자동 로그인: 폰에 저장된 로그인 정보(세션)를 먼저 확인 → 인터넷이 늦게 붙어도 로그아웃으로 보이지 않음
// (예전엔 매번 서버에 물어봐서(getUser) 앱 켤 때 인터넷이 잠깐 안 되면 '로그인 필요'로 보였음)
export async function currentUser() {
  try { const { data } = await sb.auth.getSession(); if (data && data.session && data.session.user) return data.session.user; } catch {}
  try { const { data } = await sb.auth.getUser(); return (data && data.user) || null; } catch { return null; }
}
// 로그인 상태가 바뀌면(저장된 세션 복원·토큰 갱신 포함) 알려줌
export function onAuth(cb) { try { const { data } = sb.auth.onAuthStateChange((ev, session) => cb(session ? session.user : null, ev)); return () => { try { data.subscription.unsubscribe(); } catch {} }; } catch { return () => {}; } }

export async function signIn(email, password) {
  return sb.auth.signInWithPassword({ email: email.trim(), password });
}
export async function signUp(email, password) {
  return sb.auth.signUp({ email: email.trim(), password });
}
export async function signOut() { try { await sb.auth.signOut(); } catch {} }

// PC 앱이 쓰는 기존 테이블 (전체 상태가 data 안에 들어있고, 일정은 data.events / data.ddays)
const TABLE = 'user_data';

// v600: 업무 양식 한 건 → 폰 요약(단계·칸·파일 분류·메모·BOM)
function wfSummary(j) { const steps = (j.steps || []).map(s => { const d = (j.data || {})[s.id] || {}; const b = d.b || {}; const info = []; const issues = []; const files = []; const notes = []; const md = t => t ? String(t).slice(5, 16) : '';
      /* v593: 폰에서도 파일 분류(누락·불량 등)·파일 메모·단계 메모·BOM 요약을 보이게 */
      const fileRow = (nm, x) => { const tg = (x.tags || []).map(t => t + ((x.tagAt || {})[t] ? ' ' + md(x.tagAt[t]) : '')); if (tg.length || x.note || x.flag || x.thumb) files.push({ n: String(nm).split('/').pop().slice(0, 80), tags: tg.slice(0, 6), note: x.note ? String(x.note).slice(0, 200) + (x.noteAt ? ' (' + md(x.noteAt) + ')' : '') : '', flag: !!x.flag, th: x.thumb || '' }); };
      Object.values(b).forEach(v => { if (Array.isArray(v)) { v.forEach(x => { if (x && x.at && (x.types || x.text !== undefined)) issues.push({ at: x.at, types: Object.keys(x.types || {}).filter(k => x.types[k]).join('·'), text: String(x.text || '').slice(0, 120), solved: x.solved || null }); if (x && x.name && x.added) { fileRow(x.name, x); (x.zip || []).forEach(z => { if (z && z.n) fileRow(z.n, z); }); } }); const nf = v.filter(x => x && x.name && x.added).length; if (nf) info.push('파일 ' + nf + '개'); } else if (typeof v === 'string') { if (v.trim()) notes.push(v.trim().slice(0, 400)); } else if (v && typeof v === 'object') { if (Array.isArray(v.rows) && Array.isArray(v.cols)) { const ok = v.rows.filter(r => r && r.ok).length; info.push('BOM ' + v.rows.length + '줄 · 확인 ' + ok); } else if (typeof v.v === 'number') info.push('진행 ' + v.v + '%'); else if (typeof v.t === 'string' || typeof v.text === 'string') { const t = String(v.t || v.text || '').trim(); if (t) notes.push(t.slice(0, 400)); } else Object.keys(v).forEach(k => { if (v[k] === true || (v[k] && typeof v[k] !== 'object')) info.push(k); }); } }); return { name: s.name || '', done: d.done || null, info: info.slice(0, 12), issues, files: files.slice(0, 120), notes: notes.slice(0, 5) }; }); return { id: j.id, name: j.name || '', no: j.no || '', tpl: j.tplName || '', created: j.created || '', closed: j.closed || null, steps }; }

// PC 메모(메모 탭 항목)·피드백 메모는 폰에서 '보기 전용'으로 가져옴 (용량 줄이려고 앞부분만)
function pcExtras(d) {
  const pcMemos = [];
  (d.memoTabs || []).forEach(t => { if (!t || t.id === 'calendar') return; (t.items || []).forEach(it => { if (!it || !it.createdAt) return; const c = String(it.content || ''); pcMemos.push({ id: it.id, tab: t.title || '', color: t.color || '#a78bfa', createdAt: it.createdAt, text: c.slice(0, 400) }); }); });
  pcMemos.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const feedback = (d.feedbackMemos || []).map(f => ({ id: f.id, content: String(f.content || '').slice(0, 300), createdAt: f.createdAt, isDismissed: f.isDismissed, completedAt: f.completedAt, color: f.color, tabTitle: f.tabTitle }));
  // PC 시계 타이머 중 '휴대폰에도 알림' 켠 것 (앞으로 울릴 것만)
  const now = Date.now();
  const st = d.settings || {}; const tc = st.timerClock || {};
  const timers = tc.phone ? (st.timers || []).filter(t => t && !t.done && t.at > now).map(t => ({ id: t.id, label: String(t.label || '타이머').slice(0, 120), at: t.at })) : [];
  const alarms = tc.phone ? (st.alarms || []).filter(a => a && a.on && /^\d{1,2}:\d{2}$/.test(a.hm || '') && (a.days || []).length).map(a => ({ id: a.id, label: String(a.label || '알람').slice(0, 120), hm: a.hm, days: a.days })) : [];
  // v573: PC 업무 양식(건) 요약 — 폰은 보기 전용
  const wfJobs = []; try { const wf = st.wf || {}; (wf.jobs || []).slice(0, 80).forEach(j => { if (!j) return; wfJobs.push(wfSummary(j)); }); } catch (e) {}
  // v596: PC 도면집 — 이름·날짜·미리보기 키만(그림은 클라우드 사진에서)
  const dwgLib = ((st.dwgLib || {}).items || []).slice(0, 3000).map(x => ({ n: String(x.name || '').slice(0, 120), m: x.mtime || 0, a: String(x.added || '').slice(0, 16), th: x.thumb || '', q: x.thq || '' }));
  return { pcMemos: pcMemos.slice(0, 800), feedback, timers, alarms, tsound: tc.phoneSound !== false, wfJobs, dwgLib };
}


// v656: 📱 같은 와이파이에서 PC와 바로 연결 (우리 서버를 거치지 않음) — PC 앱 '저장 방식' 창에 나오는 주소·6자리 번호
export function lanCfg() { try { const c = JSON.parse(localStorage.getItem('mp_lan') || 'null'); return c && c.addr && c.code ? c : null; } catch { return null; } }
export function setLanCfg(c) { try { if (c) localStorage.setItem('mp_lan', JSON.stringify(c)); else localStorage.removeItem('mp_lan'); } catch {} }
const _to = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
async function lanReq(path, opt, cfg) { const c = cfg || lanCfg(); if (!c) return null; const host = String(c.addr).trim().replace(/^https?:\/\//, '').replace(/\/.*$/, ''); const url = 'http://' + (host.indexOf(':') > 0 ? host : host + ':47800') + path + (path.indexOf('?') >= 0 ? '&' : '?') + 'k=' + encodeURIComponent(String(c.code).trim()); try { const r = await _to(fetch(url, opt), 4000); if (!r || !r.ok) return r && r.status === 403 ? { _err: 'code' } : null; return await r.json(); } catch { return null; } }
export async function lanPing(cfg) { return lanReq('/mp/ping', undefined, cfg); }
export async function lanPull() { const j = await lanReq('/mp/data'); if (!j || !j.data) return null; try { localStorage.setItem('mp_lan_last', String(Date.now())); } catch {} const d = j.data; return { events: (d.events || []).concat(d._coEv || []), ddays: d.ddays || [], memos: d.mobileMemos || {}, ...pcExtras(d), _lan: 1 }; }
export async function lanPush(payload) { const j = await lanReq('/mp/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ events: (payload.events || []).filter(e => !(e && String(e.id || '').indexOf('co:') === 0)) || [], ddays: payload.ddays || [], memos: payload.memos || {}, deleted: payload.deleted || [] }) }); return !!(j && j.ok); }

// v657: ☁ 구글 드라이브로 PC와 연결 (밖에서도) — 내 구글 계정의 'MomentPlan (폰 연동)' 폴더에서 PC가 올린 MomentPlan-phone.json을 읽고, 폰에서 넣은 것은 MomentPlan-from-phone.json으로 올림. 권한은 'MomentPlan이 만든 파일만'(drive.file)
const G_ID = '8840654878-bmhfc4a5ji1je76ggus85prr66bqsnnf.apps.googleusercontent.com';
const G_REDIR = 'com.momentplan.mobile:/oauth2redirect';
const G_FOLDER = 'MomentPlan (폰 연동)';
export function googCfg() { try { const c = JSON.parse(localStorage.getItem('mp_goog') || 'null'); return c && c.refresh ? c : null; } catch { return null; } }
function googSave(c) { try { if (c) localStorage.setItem('mp_goog', JSON.stringify(c)); else localStorage.removeItem('mp_goog'); } catch {} }
const b64u = a => btoa(String.fromCharCode.apply(null, new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return b64u(a); };
const form = o => Object.keys(o).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(o[k])).join('&');
let _gWait = null;
try { CapApp.addListener('appUrlOpen', async ev => { try { const url = String((ev && ev.url) || ''); if (url.indexOf(G_REDIR) !== 0 || !_gWait) return; const q = new URL(url.replace(G_REDIR, 'https://x/cb')).searchParams; const w = _gWait; _gWait = null; try { await Browser.close(); } catch {} if (q.get('state') !== w.st || !q.get('code')) { w.res({ ok: false, err: q.get('error') || 'state' }); return; } const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ client_id: G_ID, code: q.get('code'), code_verifier: w.ver, grant_type: 'authorization_code', redirect_uri: G_REDIR }) }); const j = await r.json(); if (!j || !j.refresh_token) { w.res({ ok: false, err: (j && (j.error_description || j.error)) || 'token' }); return; } let email = ''; try { const p = String(j.id_token || '').split('.')[1]; if (p) email = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/'))).email || ''; } catch {} googSave({ refresh: j.refresh_token, access: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000, email }); w.res({ ok: true, email }); } catch (e) { if (_gWait) { const w = _gWait; _gWait = null; w.res({ ok: false, err: String(e && e.message || e) }); } } }); } catch {}
export async function googLogin() { const ver = rnd(32); const chal = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver))); const st = rnd(12); const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + form({ client_id: G_ID, redirect_uri: G_REDIR, response_type: 'code', scope: 'https://www.googleapis.com/auth/drive.file openid email', code_challenge: chal, code_challenge_method: 'S256', state: st }); return new Promise(res => { _gWait = { ver, st, res }; Browser.open({ url }).catch(e => { _gWait = null; res({ ok: false, err: String(e) }); }); setTimeout(() => { if (_gWait && _gWait.st === st) { _gWait = null; res({ ok: false, err: 'timeout' }); } }, 5 * 60000); }); }
export function googLogout() { googSave(null); }
async function gTok() { const c = googCfg(); if (!c) return null; if (c.access && c.exp > Date.now() + 60000) return c.access; try { const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ client_id: G_ID, refresh_token: c.refresh, grant_type: 'refresh_token' }) }); const j = await r.json(); if (!j || !j.access_token) return null; c.access = j.access_token; c.exp = Date.now() + (j.expires_in || 3600) * 1000; googSave(c); return c.access; } catch { return null; } }
async function gApi(tok, url, opt) { const r = await _to(fetch(url, { ...(opt || {}), headers: { Authorization: 'Bearer ' + tok, ...((opt && opt.headers) || {}) } }), 20000); return r; }
async function gFolder(tok) { const c = googCfg() || {}; if (c.folder) return c.folder; const q = encodeURIComponent("name='" + G_FOLDER + "' and mimeType='application/vnd.google-apps.folder' and trashed=false"); const r = await gApi(tok, 'https://www.googleapis.com/drive/v3/files?q=' + q + '&fields=files(id)'); const j = r && r.ok ? await r.json() : null; let id = j && j.files && j.files[0] && j.files[0].id; if (!id) { const c2 = await gApi(tok, 'https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: G_FOLDER, mimeType: 'application/vnd.google-apps.folder' }) }); const j2 = c2 && c2.ok ? await c2.json() : null; id = j2 && j2.id; } if (id) { const cc = googCfg(); if (cc) { cc.folder = id; googSave(cc); } } return id; }
async function gFind(tok, folder, name) { const q = encodeURIComponent("name='" + name + "' and '" + folder + "' in parents and trashed=false"); const r = await gApi(tok, 'https://www.googleapis.com/drive/v3/files?q=' + q + '&orderBy=modifiedTime desc&fields=files(id,modifiedTime)'); const j = r && r.ok ? await r.json() : null; return (j && j.files && j.files[0]) || null; }
export async function googPull() { try { const tok = await gTok(); if (!tok) return null; const folder = await gFolder(tok); if (!folder) return null; const f = await gFind(tok, folder, 'MomentPlan-phone.json'); if (!f) return { _none: 1 }; const r = await gApi(tok, 'https://www.googleapis.com/drive/v3/files/' + f.id + '?alt=media'); if (!r || !r.ok) return null; const j = await r.json(); if (!j || !j.data) return null; try { localStorage.setItem('mp_goog_last', String(Date.now())); } catch {} const d = j.data; return { events: (d.events || []).concat(d._coEv || []), ddays: d.ddays || [], memos: d.mobileMemos || {}, ...pcExtras(d), _goog: 1 }; } catch { return null; } }
export async function googPush(payload) { try { const tok = await gTok(); if (!tok) return false; const folder = await gFolder(tok); if (!folder) return false; const body = JSON.stringify({ events: (payload.events || []).filter(e => !(e && String(e.id || '').indexOf('co:') === 0)) || [], ddays: payload.ddays || [], memos: payload.memos || {}, deleted: payload.deleted || [], at: Date.now() }); const f = await gFind(tok, folder, 'MomentPlan-from-phone.json'); let r; if (f) r = await gApi(tok, 'https://www.googleapis.com/upload/drive/v3/files/' + f.id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body }); else { const bd = 'mpb' + Date.now(); const all = '--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: 'MomentPlan-from-phone.json', parents: [folder], mimeType: 'application/json' }) + '\r\n--' + bd + '\r\nContent-Type: application/json\r\n\r\n' + body + '\r\n--' + bd + '--'; r = await gApi(tok, 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bd }, body: all }); } return !!(r && r.ok); } catch { return false; } }

// 클라우드에서 내 데이터 가져오기 → { events, ddays }
export async function pull() {
  const u = await currentUser();
  if (!u) return null;
  const { data, error } = await sb.from(TABLE).select('data').eq('user_id', u.id).maybeSingle();
  if (error) return null;
  const d = (data && data.data) || {};
  return { events: d.events || [], ddays: d.ddays || [], memos: d.mobileMemos || {}, ...pcExtras(d) };
}

// 클라우드에 저장 — PC의 다른 데이터는 건드리지 않게 전체를 불러와 events/ddays만 갱신
export async function push(payload) {
  const u = await currentUser();
  if (!u) return false;
  let full = {};
  try {
    const { data } = await sb.from(TABLE).select('data').eq('user_id', u.id).maybeSingle();
    full = (data && data.data) || {};
  } catch {}
  // ⚠️ 통째로 덮어쓰지 않고 합치기: 클라우드(PC가 올린 최신) + 폰에서 추가·수정한 것 − 폰에서 지운 것
  //    (예전엔 폰 목록으로 덮어써서, 폰이 오래된 목록이면 PC에서 새로 쓴 일정이 지워질 위험이 있었음)
  const del = new Set(payload.deleted || []);
  const merge = (cloud, phone) => { const m = new Map(); (cloud || []).forEach(x => { if (x && x.id && !del.has(x.id)) m.set(x.id, x); }); (phone || []).forEach(x => { if (x && x.id && !del.has(x.id)) m.set(x.id, { ...(m.get(x.id) || {}), ...x }); }); return [...m.values()]; };
  full.events = merge(full.events, (payload.events || []).filter(e => !(e && String(e.id || '').indexOf('co:') === 0)));
  full.ddays = merge(full.ddays, payload.ddays);
  full.mobileMemos = payload.memos || {};
  const { error } = await sb.from(TABLE).upsert({
    user_id: u.id, data: full, updated_at: new Date().toISOString()
  }, { onConflict: 'user_id' });
  return !error;
}

// 다른 기기(PC)에서 바뀌면 자동 반영 (실시간)
export function subscribe(onChange) {
  let ch = null;
  (async () => {
    const u = await currentUser();
    if (!u) return;
    ch = sb.channel('user_data_' + u.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: 'user_id=eq.' + u.id }, payload => {
        try { const d = payload.new && payload.new.data; if (d) onChange({ events: d.events || [], ddays: d.ddays || [], memos: d.mobileMemos || {}, ...pcExtras(d) }); } catch {}
      })
      .subscribe();
  })();
  return () => { try { ch && sb.removeChannel(ch); } catch {} };
}

// v598: 팀공유문서 — 내 팀 목록, 팀 도면집 목록, 팀 파일 그림 받기 (팀원 모두 같은 내용, 폰은 보기)
export async function myTeams() { try { const { data, error } = await sb.rpc('my_teams'); if (error) return []; return Array.isArray(data) ? data : JSON.parse(data || '[]'); } catch { return []; } }
export async function acceptInvites() { try { const { data } = await sb.rpc('accept_my_invites'); const j = typeof data === 'string' ? JSON.parse(data) : data; return (j && j.joined) || 0; } catch { return 0; } }
export async function teamDwg(teamId) {
  const { data, error } = await sb.from('team_items').select('id,name,data,created_at').eq('team_id', teamId).eq('kind', 'dwg');
  if (error) throw error;
  return (data || []).map(r => { const d = r.data || {}; return { id: r.id, n: r.name, m: d.mtime || 0, a: String(r.created_at || '').replace('T', ' ').slice(0, 16), tth: d.thumb || '', tf: d.file || '', by: d.by || '' }; });
}
const _tfCache = {};
export async function teamFileUrl(path) { if (_tfCache[path]) return _tfCache[path]; const { data, error } = await sb.storage.from('team-files').download(path); if (error || !data) return null; const u = URL.createObjectURL(data); _tfCache[path] = u; return u; }

// v599: 폰 팀 달력 — 내가 속한 모든 팀의 팀 일정(team_events). '일정' 권한이 있으면 폰에서 추가·삭제
export async function teamEvents(teams) {
  const out = [];
  for (const t of (teams || [])) { try { const { data } = await sb.from('team_events').select('id,data').eq('team_id', t.team_id); (data || []).forEach(r => { const d = r.data || {}; if (d.date) out.push({ id: 'team:' + r.id, rid: r.id, team_id: t.team_id, teamName: t.name, date: d.date, title: d.title || '', color: d.color, customColor: d.customColor || '#2dd4bf', _team: true, canDel: !!(t.is_owner || (t.caps && t.caps.event)) }); }); } catch {} }
  return out;
}
export async function addTeamEvent(teamId, ev) { const u = await currentUser(); const { error } = await sb.from('team_events').insert({ team_id: teamId, data: { title: ev.title, date: ev.date, color: ev.color, isAllDay: true }, created_by: u && u.id }); if (error) throw error; }
export async function delTeamEvent(rid) { const { error } = await sb.from('team_events').delete().eq('id', rid); if (error) throw error; }
export function subscribeTeam(onChange) { try { const ch = sb.channel('m-team-' + Math.random().toString(36).slice(2)).on('postgres_changes', { event: '*', schema: 'public', table: 'team_events' }, () => onChange()).on('postgres_changes', { event: '*', schema: 'public', table: 'team_items' }, () => onChange()).subscribe(); return () => { try { sb.removeChannel(ch); } catch {} }; } catch { return () => {}; } }

// v599: 폰 팀 문서함·팀 사진 — 목록, 내려받기(잠깐 쓰는 주소), 사진 찍어 올리기(권한 '사진')
export async function teamItems(teamId, kind) { const { data, error } = await sb.from('team_items').select('id,name,data,created_at').eq('team_id', teamId).eq('kind', kind); if (error) throw error; return data || []; }
export async function teamSignedUrl(path, name) { const { data, error } = await sb.storage.from('team-files').createSignedUrl(path, 3600, name ? { download: name } : undefined); if (error) return null; return data && data.signedUrl; }
const toWebp = (file, max, q) => new Promise(res => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => { try { const r = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => { URL.revokeObjectURL(u); res(b); }, 'image/webp', q); } catch { res(null); } }; im.onerror = () => res(null); im.src = u; });
export async function uploadTeamPhoto(teamId, file, caption) {
  const u = await currentUser(); const id = (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()); const ver = Date.now().toString(36); const base = teamId + '/photo/' + id + '/';
  const big = await toWebp(file, 2560, 0.85); const th = await toWebp(file, 480, 0.8); if (!big) throw new Error('img');
  const fp = base + ver + '_photo.webp', tp = base + ver + '_thumb.webp';
  let e1 = (await sb.storage.from('team-files').upload(fp, big, { upsert: true, contentType: 'image/webp' })).error; if (e1) throw e1;
  if (th) await sb.storage.from('team-files').upload(tp, th, { upsert: true, contentType: 'image/webp' });
  const d = new Date(); const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const { error } = await sb.from('team_items').insert({ id, team_id: teamId, kind: 'photo', name: (file.name || 'photo').replace(/\.[^.]+$/, '') + '.webp', data: { caption: caption || '', day, file: fp, thumb: th ? tp : null, size: big.size, by: (u && u.email) || '', at: d.toISOString(), from: 'phone' }, created_by: u && u.id });
  if (error) throw error;
}

// v600: 팀 업무 양식 — 칸 단위로 저장된 것을 한 건으로 다시 모아 요약(폰은 보기)
export async function teamWfJobs(teams) {
  const out = [];
  for (const t of (teams || [])) { try {
    const items = await teamItems(t.team_id, 'wf'); if (!items.length) continue;
    const { data: cells } = await sb.from('team_wf_cells').select('job_id,cell,data').eq('team_id', t.team_id);
    const byJ = {}; (cells || []).forEach(c => { (byJ[c.job_id] = byJ[c.job_id] || []).push(c); });
    items.forEach(it => { const cs = byJ[it.id] || []; const m = cs.find(c => c.cell === 'meta'); if (!m || !m.data) return; const j = { ...m.data, id: it.id, data: {} };
      cs.forEach(c => { if (c.cell.indexOf('d:') === 0) { const sid = c.cell.slice(2); j.data[sid] = { ...(j.data[sid] || {}), ...(c.data || {}) }; } else if (c.cell.indexOf('b:') === 0) { const p = c.cell.split(':'); const sid = p[1], bid = p.slice(2).join(':'); const d = j.data[sid] = j.data[sid] || {}; d.b = { ...(d.b || {}), [bid]: c.data }; } });
      const sm = wfSummary(j); sm.team = t.name; sm.tthumb = true; out.push(sm); });
  } catch {} }
  return out;
}

// v603: 🖍 표시 피드백 보내기 (보기+표시 이상)
export async function sendMark(teamId, item, kind, strokes, note) { const u = await currentUser(); const { error } = await sb.from('team_marks').insert({ team_id: teamId, item_id: item.id, kind, name: item.name, data: { strokes, note, thumb: item.thumb || null, from: 'phone' }, created_by: u && u.id, email: (u && u.email) || '' }); if (error) throw error; }

// v604: 🗓 근태 — 신청·결재·잔여·메시지 (SQL: team-hr.sql)
export async function hrRpc(fn, args) { const { data, error } = await sb.rpc(fn, args); if (error) throw error; const j = typeof data === 'string' ? JSON.parse(data) : data; if (j && j.ok === false) throw new Error(j.error || 'FAIL'); return j; }
export async function hrLeaves(teamId) { const { data, error } = await sb.from('team_leaves').select('*').eq('team_id', teamId).order('start_date', { ascending: false }).limit(400); if (error) throw error; return data || []; }
export async function hrMsgs(teamId) { const { data, error } = await sb.from('team_hr_msgs').select('*').eq('team_id', teamId).order('created_at', { ascending: true }).limit(300); if (error) throw error; return data || []; }
export function subscribeHr(teamId, onChange) { try { const ch = sb.channel('m-hr-' + Math.random().toString(36).slice(2)).on('postgres_changes', { event: '*', schema: 'public', table: 'team_leaves', filter: 'team_id=eq.' + teamId }, () => onChange()).on('postgres_changes', { event: '*', schema: 'public', table: 'team_hr_msgs', filter: 'team_id=eq.' + teamId }, () => onChange()).subscribe(); return () => { try { sb.removeChannel(ch); } catch {} }; } catch { return () => {}; } }
