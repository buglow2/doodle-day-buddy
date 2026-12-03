// 일정 · D-Day 데이터 저장/불러오기
// PC 버전과 같은 데이터 구조(events)를 사용합니다.
// 지금은 폰 저장소(localStorage)만 씁니다. 나중에 Supabase 동기화를 붙이면 폰↔PC가 같은 일정을 봅니다.

const KEY = 'momentplan_mobile_v1';

function readAll() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null') || {}; return { events: d.events || [], ddays: d.ddays || [], memos: d.memos || {}, feedback: d.feedback || [], pcMemos: d.pcMemos || [], timers: d.timers || [], alarms: d.alarms || [], tsound: d.tsound !== false, wfJobs: d.wfJobs || [], dwgLib: d.dwgLib || [] }; }
  catch { return { events: [], ddays: [], memos: {}, feedback: [], pcMemos: [], timers: [], alarms: [], tsound: true, wfJobs: [], dwgLib: [] }; }
}
function writeAll(data) {
  try { localStorage.setItem(KEY, JSON.stringify({ events: data.events || [], ddays: data.ddays || [], memos: data.memos || {}, feedback: data.feedback || [], pcMemos: data.pcMemos || [], timers: data.timers || [], alarms: data.alarms || [], tsound: data.tsound !== false, wfJobs: data.wfJobs || [], dwgLib: data.dwgLib || [] })); } catch {}
  // TODO(동기화): 여기서 Supabase에 업로드하면 PC와 공유됩니다.
  // 예) supabase.from('user_events').upsert(data.events)
}

export function loadEvents() { return readAll().events || []; }
export function loadDdays() { return readAll().ddays || []; }
export function getAll() { return { ...readAll(), deleted: loadDeleted() }; }
export function setAll(data) { const cur = readAll(); writeAll({ events: data.events || [], ddays: data.ddays || [], memos: data.memos || {}, feedback: data.feedback || cur.feedback || [], pcMemos: data.pcMemos || cur.pcMemos || [], timers: data.timers || cur.timers || [], alarms: data.alarms || cur.alarms || [], tsound: data.tsound != null ? data.tsound : cur.tsound, wfJobs: data.wfJobs || cur.wfJobs || [], dwgLib: data.dwgLib || cur.dwgLib || [] }); }
export function loadFeedback() { return readAll().feedback || []; }
export function loadWfJobs() { return readAll().wfJobs || []; }
export function loadDwgLib() { return readAll().dwgLib || []; }
export function loadPcMemos() { return readAll().pcMemos || []; }
export function loadAlarms() { return readAll().alarms || []; }
export function loadTSound() { return readAll().tsound !== false; }
export function loadTimers() { return (readAll().timers || []).filter(t => t && t.at > Date.now()); }
export function loadMemos() { return readAll().memos || {}; }
export function setMemo(dateStr, text) { const d = readAll(); d.memos = { ...(d.memos || {}) }; if (text && text.trim()) d.memos[dateStr] = text; else delete d.memos[dateStr]; writeAll(d); }

export function addEvent(ev) {
  const d = readAll();
  const item = { id: 'ev-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), isAllDay: true, color: 'blue', ...ev };
  d.events = [...(d.events || []), item];
  writeAll(d);
  return item;
}

// 폰에서 지운 항목 기록(클라우드와 합칠 때 다시 살아나지 않게) — 최근 300개
function markDeleted(id) { try { const a = JSON.parse(localStorage.getItem('mp_deleted_ids') || '[]'); a.push(id); localStorage.setItem('mp_deleted_ids', JSON.stringify(a.slice(-300))); } catch {} }
export function loadDeleted() { try { return JSON.parse(localStorage.getItem('mp_deleted_ids') || '[]'); } catch { return []; } }
export function deleteEvent(id) {
  markDeleted(id);
  const d = readAll();
  d.events = (d.events || []).filter(e => e.id !== id);
  writeAll(d);
}

export function addDday(dd) {
  const d = readAll();
  const item = { id: 'dd-' + Date.now().toString(36), ...dd };
  d.ddays = [...(d.ddays || []), item];
  writeAll(d);
  return item;
}

export function deleteDday(id) {
  markDeleted(id);
  const d = readAll();
  d.ddays = (d.ddays || []).filter(x => x.id !== id);
  writeAll(d);
}

// PC 백업(JSON)에서 가져오기 — PC 버전 "백업 저장"으로 받은 파일 붙여넣기용
export function importFromPcBackup(jsonText) {
  try {
    const p = JSON.parse(jsonText);
    const d = readAll();
    if (Array.isArray(p.events)) d.events = p.events;
    if (Array.isArray(p.ddays)) d.ddays = p.ddays;
    writeAll(d);
    return true;
  } catch { return false; }
}

export const COLORS = {
  red: '#ef4444', orange: '#f97316', yellow: '#eab308', green: '#22c55e',
  teal: '#14b8a6', blue: '#3b82f6', purple: '#a855f7', pink: '#ec4899'
};
