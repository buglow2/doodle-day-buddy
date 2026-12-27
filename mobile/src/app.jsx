import React, { useState, useMemo, useEffect } from 'react';
import { loadEvents, loadDdays, addEvent, deleteEvent, addDday, deleteDday, importFromPcBackup, getAll, setAll, loadMemos, setMemo, loadFeedback, loadPcMemos, loadWfJobs, loadDwgLib, loadTimers, loadAlarms, loadTSound, COLORS } from './data.js';
import { Browser } from '@capacitor/browser';
import { checkUpdate, applyWebNow, installApk, noteApplied, isNative, WEB_VERSION } from './update.js';
import { buildReminders, scheduleReminders, scheduleTimers, scheduleBriefFallback, webNotifyToday, askWebPermission, isNativeApp, remOffsets } from './remind.js';
import { loadBriefCfg, saveBriefCfg, pushBriefCfg, setRemCache, fetchBrief, fetchNews, fetchArticle, newsSrcOf, NEWS_SRC, briefStatus, fmtN, IDX_ALL, FX_ALL, NEWS_ALL, FX_SYM, newsCatsOf } from './brief.js';
import { scheduleEventAlarm } from './notify.js';
import { googCfg, googLogin, googLogout, googPull, googPush, lanCfg, setLanCfg, lanPing, lanPull, lanPush, currentUser, signIn, signUp, signOut, pull, push, subscribe, onAuth, sb, myTeams, acceptInvites, teamDwg, teamFileUrl, teamEvents, addTeamEvent, delTeamEvent, subscribeTeam, teamItems, teamSignedUrl, uploadTeamPhoto, teamWfJobs, sendMark, hrRpc, hrLeaves, hrMsgs, subscribeHr } from './sync.js';
import { setSecure, accOf, ACC_NAMES } from './secure.js';
import { lunarText, lunarShort, holidayName } from './kcal.js';
import { ddayInfo, ddayLabel, ddayKindText } from './dday.js';

import { daysBefore as daysBeforeL, tr, getLang, setLang as setLangG, LANGS, wdList, wdLong, fmtYM, fmtMD, fmtMDW, cnt, daysSel, untilDay, ledgerEmpty, monthName } from './i18n.js';
const WD = wdList(); /* v589: 요일 이름도 고른 언어로 */

const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => ymd(new Date());

function daysBetween(a, b) {
  const A = new Date(a + 'T00:00:00'), B = new Date(b + 'T00:00:00');
  return Math.round((A - B) / 86400000);
}

export default function App() {
  const [tab, setTab] = useState('today');
  const [events, setEvents] = useState(loadEvents());
  const [ddays, setDdays] = useState(loadDdays());
  const [memos, setMemos] = useState(loadMemos());
  const [feedback, setFeedback] = useState(loadFeedback());
  const [pcMemos, setPcMemos] = useState(loadPcMemos());
  const [wfJobs, setWfJobs] = useState(loadWfJobs()); const [dwgLib, setDwgLib] = useState(loadDwgLib()); const [workView, setWorkView0] = useState(() => localStorage.getItem('mp_work_view') || 'wf'); const setWorkView = v => { setWorkView0(v); try { localStorage.setItem('mp_work_view', v); } catch {} };
  const [timers, setTimers] = useState(loadTimers());
  const [alarms, setAlarms] = useState(loadAlarms());
  const [tsound, setTsound] = useState(loadTSound());
  useEffect(() => { try { if (localStorage.getItem('mp_timer_on') === '0') { scheduleTimers([], [], tsound); return; } } catch {} scheduleTimers(timers, alarms, tsound); }, [JSON.stringify(timers), JSON.stringify(alarms), tsound, localStorage.getItem('mp_timer_on')]);
  const [cur, setCur] = useState(new Date());
  const [addDate, setAddDate] = useState(todayStr());
  const [user, setUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showSet, setShowSet] = useState(false);
  const [lang] = useState(getLang()); const setLang = v => { if (v === getLang()) return; setLangG(v); try { location.reload(); } catch {} };
  const [timerOn, setTimerOn0] = useState(() => { try { return localStorage.getItem('mp_timer_on') !== '0'; } catch { return true; } }); const setTimerOn = v => { try { localStorage.setItem('mp_timer_on', v ? '1' : '0'); } catch {} setTimerOn0(v); };
  /* v587: 화면 크기(확대·축소) — 설정 ⚙에서. 앱 전체를 같은 비율로 키움 */
  const [zoom, setZoom0] = useState(() => { try { return Number(localStorage.getItem('mp_zoom')) || 100; } catch { return 100; } });
  const setZoom = z => { z = Math.max(80, Math.min(170, Math.round(z))); setZoom0(z); try { localStorage.setItem('mp_zoom', String(z)); } catch {} };
  useEffect(() => { try { document.documentElement.style.zoom = zoom === 100 ? '' : String(zoom / 100); } catch {} }, [zoom]);
  const [syncMsg, setSyncMsg] = useState('');
  const refresh = () => { setEvents(loadEvents()); setDdays(loadDdays()); setMemos(loadMemos()); setFeedback(loadFeedback()); setPcMemos(loadPcMemos()); setWfJobs(loadWfJobs()); setDwgLib(loadDwgLib()); setTimers(loadTimers()); setAlarms(loadAlarms()); setTsound(loadTSound()); };
  const [remTick, setRemTick] = useState(0); useEffect(() => { const h = () => setRemTick(t => t + 1); window.addEventListener('mp-rem-cfg', h); return () => window.removeEventListener('mp-rem-cfg', h); }, []);
  const [teams, setTeams] = useState([]); const [teamEv, setTeamEv] = useState([]); const [teamCalOn, setTeamCalOn0] = useState(() => localStorage.getItem('mp_team_cal') !== '0'); const setTeamCalOn = v => { setTeamCalOn0(v); try { localStorage.setItem('mp_team_cal', v ? '1' : '0'); } catch {} };
  /* v601: 팀 일정도 아침 알림(챙길 일)에 — 팀 일정 보기를 켰을 때 */
  const reminders = useMemo(() => buildReminders(ddays, events, feedback, 30, teamCalOn ? teamEv : []), [ddays, events, feedback, remTick, teamEv, teamCalOn]);
  const [briefTick, setBriefTick] = useState(0);
  useEffect(() => { const h = () => setBriefTick(t => t + 1); window.addEventListener('mp-brief-cfg', h); return () => window.removeEventListener('mp-brief-cfg', h); }, []);
  // 알림은 아침 브리핑 시간(기본 6:30) 한 번으로 합침: 브리핑 켜짐 → 브리핑 알림 안에 D-Day·일정·피드백을 함께 / 꺼짐 → 같은 시간에 따로 예약
  useEffect(() => { const t = setTimeout(() => { setRemCache(reminders); const bc = loadBriefCfg(); if (bc.on) { pushBriefCfg(bc); scheduleReminders({}, bc.time); scheduleBriefFallback(reminders, bc.time); } else { scheduleBriefFallback(null); scheduleReminders(reminders, bc.time); } webNotifyToday(reminders[todayStr()] || []); }, 800); return () => clearTimeout(t); }, [reminders, briefTick]);

  // 로그인돼 있으면 클라우드에서 내려받아 합치기 + 실시간 구독
  // 자동 로그인: 저장된 세션을 바로 쓰고, 나중에 복원돼도(인터넷 늦게 연결 등) 자동으로 동기화 시작
  useEffect(() => {
    let unsub = () => {}; let started = false;
    const start = async (u) => { if (!u || started) return; started = true; setUser(u); const cloud = await pull(); if (cloud) { setAll(cloud); refresh(); } unsub = subscribe(d => { setAll(d); refresh(); }); };
    (async () => { const u = await currentUser(); if (u) start(u); })();
    const off = onAuth((u, ev) => { if (u) start(u); else if (ev === 'SIGNED_OUT') { setUser(null); started = false; try { unsub(); } catch {} } });
    return () => { try { unsub(); } catch {} off(); };
  }, []);

  /* v656: 📱 같은 와이파이의 PC에서 바로 받기 — 연결해 두면 켤 때·30초마다·앱으로 돌아올 때 (로그인 없이도 됨) */
  const [lanTick, setLanTick] = useState(0);
  useEffect(() => { const h = () => setLanTick(t => t + 1); window.addEventListener('mp-lan-changed', h); return () => window.removeEventListener('mp-lan-changed', h); }, []);
  useEffect(() => { if (!lanCfg() && !googCfg()) return; let dead = false; const go = async () => { let d = lanCfg() ? await lanPull() : null; if (!d && googCfg()) { const g = await googPull(); if (g && !g._none) d = g; } if (!dead && d) { setAll(d); refresh(); } }; go(); const iv = setInterval(go, 30000); const vis = () => { if (document.visibilityState === 'visible') go(); }; document.addEventListener('visibilitychange', vis); return () => { dead = true; clearInterval(iv); document.removeEventListener('visibilitychange', vis); }; }, [lanTick]);

  // 변경 후 클라우드에 올리기 (로그인 시)
  const pushCloud = async () => {
    if (lanCfg()) { const okL = await lanPush(getAll()); if (okL) { setSyncMsg(tr('PC에 보냈어요 ✓')); setTimeout(() => setSyncMsg(''), 1500); return; } }
    if (googCfg()) { const okG = await googPush(getAll()); if (okG) { setSyncMsg(tr('구글 드라이브에 올렸어요 ✓')); setTimeout(() => setSyncMsg(''), 1500); if (!(await currentUser())) return; } }
    if (!(await currentUser())) return;
    setSyncMsg('동기화 중…');
    const ok = await push(getAll());
    setSyncMsg(ok ? '동기화됨 ✓' : '동기화 실패');
    setTimeout(() => setSyncMsg(''), 1500);
  };

  const onAuthed = async (u) => {
    setUser(u); setShowAuth(false);
    const cloud = await pull();
    if (cloud && ((cloud.events || []).length || (cloud.ddays || []).length)) {
      setAll(cloud); refresh();          // 클라우드에 데이터가 있으면 그걸로
    } else {
      await push(getAll());              // 없으면 지금 폰 데이터를 올림
    }
    subscribe(d => { setAll(d); refresh(); });
  };
  const onSignOut = async () => { await signOut(); setUser(null); };

  /* v599: 팀 일정 — 로그인했으면 내 모든 팀의 일정을 같이 보여 줌(🏢, 켜고 끄기는 설정), 실시간 반영 */
  const loadTeamEv = async () => { if (!user) { setTeams([]); setTeamEv([]); return; } await acceptInvites(); const ts = await myTeams(); setTeams(ts); setTeamEv(await teamEvents(ts)); };
  useEffect(() => { loadTeamEv(); if (!user) return; let t = null; const off = subscribeTeam(() => { clearTimeout(t); t = setTimeout(loadTeamEv, 800); }); return () => { off(); clearTimeout(t); }; }, [user && user.id]);
  const evByDate = useMemo(() => {
    const m = {};
    events.filter(e => e.amount === undefined).forEach(e => { (m[e.date] = m[e.date] || []).push(e); });
    if (teamCalOn) teamEv.forEach(e => { (m[e.date] = m[e.date] || []).push({ ...e, title: '🏢 ' + e.title + (teams.length > 1 ? ' (' + e.teamName + ')' : '') }); });
    return m;
  }, [events, teamEv, teamCalOn, teams.length]);
  const delAny = async id => { if (String(id).indexOf('team:') === 0) { const e = teamEv.find(x => x.id === id); if (!e) return; if (!e.canDel) { alert(tr('팀 일정은 \'일정\' 권한이 있어야 지울 수 있어요')); return; } if (!window.confirm(tr('팀 일정을 지울까요? (팀원 모두에게서 사라져요)'))) return; try { await delTeamEvent(e.rid); loadTeamEv(); } catch { alert(tr('지우지 못했어요')); } return; } deleteEvent(id); refresh(); pushCloud(); };
  const evTeams = teams.filter(t => t.is_owner || (t.caps && t.caps.event));
  /* v600: 팀 업무 양식(폰은 보기) */
  const [teamWf, setTeamWf] = useState([]);
  useEffect(() => { if (tab !== 'work' || !teams.length) return; let on = true; teamWfJobs(teams).then(l => on && setTeamWf(l)).catch(() => {}); return () => { on = false; }; }, [tab, teams.length, teamEv.length]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 16px', paddingTop: 'max(14px, env(safe-area-inset-top))', background: '#111827', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 800, fontSize: 20 }}>📅 MomentPlan</div>
          <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>{todayStr()} ({WD[new Date().getDay()]}){syncMsg ? ' · ' + syncMsg : ''} · <span onClick={() => window.dispatchEvent(new Event('mp-check-update'))} title="눌러서 업데이트 확인" style={{ textDecoration: 'underline', cursor: 'pointer' }}>v{WEB_VERSION}</span></div>
        </div>
        <button onClick={() => setShowSet(true)} title="설정 (화면 크기 등)" style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: '#e5e7eb', borderRadius: 999, padding: '6px 10px', fontSize: 13, cursor: 'pointer' }}>⚙</button>
        <button onClick={() => setShowShare(true)} title="일정 공유" style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: '#e5e7eb', borderRadius: 999, padding: '6px 11px', fontSize: 12, cursor: 'pointer' }}>{tr('📤 공유')}</button>
        <button onClick={() => user ? (window.confirm(tr('로그아웃할까요? (로그아웃하면 다음에 다시 로그인해야 해요)')) && onSignOut()) : setShowAuth(true)} style={{
          background: user ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.1)', border: '1px solid ' + (user ? 'rgba(34,197,94,0.5)' : 'rgba(255,255,255,0.2)'),
          color: user ? '#86efac' : '#e5e7eb', borderRadius: 999, padding: '6px 12px', fontSize: 12, cursor: 'pointer'
        }}>{user ? '☁' : tr('☁ 로그인')}</button>
      </header>
      <UpdateBanner />
      {showAuth && <AuthPanel onClose={() => setShowAuth(false)} onAuthed={onAuthed} />}
      {showShare && <SharePanel evByDate={evByDate} onClose={() => setShowShare(false)} />}
      {showSet && <SettingsPanel teamCalOn={teamCalOn} setTeamCalOn={setTeamCalOn} teamCount={teams.length} zoom={zoom} setZoom={setZoom} lang={lang} setLang={setLang} timerOn={timerOn} setTimerOn={setTimerOn} user={user} onPull={async () => { const cloud = await pull(); if (cloud) { setAll(cloud); refresh(); } return !!cloud; }} onClose={() => setShowSet(false)} />}

      <main style={{ flex: 1, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
        {tab === 'today' && <Today evByDate={evByDate} ddays={ddays} reminders={reminders} feedback={feedback} timers={timers} alarms={alarms} tsound={tsound} onDel={delAny} />}
        {tab === 'month' && <Month cur={cur} setCur={setCur} evByDate={evByDate} memos={memos} pcMemos={pcMemos} feedback={feedback} reminders={reminders}
          onDel={delAny}
          onAddDay={ds => { setAddDate(ds); setTab('add'); }}
          onMemo={(ds, txt) => { setMemo(ds, txt); setMemos(loadMemos()); pushCloud(); }} />}
        {tab === 'add' && <AddEvent initialDate={addDate} teams={evTeams} onAdd={async (ev, time, teamId) => { if (teamId) { try { await addTeamEvent(teamId, ev); loadTeamEv(); } catch { alert(tr('팀 일정을 올리지 못했어요 (권한 확인)')); return; } setTab('month'); return; } const it = addEvent(ev); if (time) scheduleEventAlarm(it, time); refresh(); pushCloud(); setTab('month'); }} onImport={txt => { if (importFromPcBackup(txt)) { refresh(); pushCloud(); } }} />}
        {tab === 'dday' && <Dday ddays={ddays} onAdd={dd => { addDday(dd); refresh(); pushCloud(); }} onDel={id => { deleteDday(id); refresh(); pushCloud(); }} />}
        {tab === 'ledger' && <Ledger events={events} user={user} onLogin={() => setShowAuth(true)} />}
        {tab === 'work' && <>
          <div style={{ display: 'flex', gap: 6, padding: '10px 12px 0' }}>{[['wf', '📋 업무 양식'], ['dwg', '📐 도면집'], ['doc', '📁 문서함'], ['photo', '📷 사진'], ['hr', '🗓 근태']].map(([k, l]) => <button key={k} onClick={() => setWorkView(k)} style={{ flex: 1, padding: '9px 0', borderRadius: 9, border: '1px solid ' + (workView === k ? '#fbbf24' : 'rgba(255,255,255,0.2)'), background: workView === k ? 'rgba(251,191,36,0.2)' : 'transparent', color: '#fff', fontSize: 14, fontWeight: workView === k ? 700 : 400 }}>{l}</button>)}</div>
          {workView === 'hr' ? <HrPhone /> : workView === 'dwg' ? <DwgList items={dwgLib} /> : workView === 'doc' || workView === 'photo' ? <TeamShare kind={workView} key={workView} /> : <WorkList jobs={wfJobs.concat(teamWf)} />}
        </>}
      </main>

      <nav style={{ display: 'flex', borderTop: '1px solid rgba(255,255,255,0.1)', background: '#111827', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {[['today', tr('오늘'), '📌'], ['month', tr('달력'), '🗓'], ['work', tr('업무'), '📋'], ['ledger', tr('가계부'), '💰'], ['dday', 'D-Day', '⏳'], ['add', tr('추가'), '➕']].map(t => (
          <button key={t[0]} onClick={() => setTab(t[0])} style={{
            flex: 1, padding: '10px 0 12px', background: 'transparent', border: 'none',
            color: tab === t[0] ? '#60a5fa' : 'rgba(255,255,255,0.5)', fontSize: 12, cursor: 'pointer'
          }}>
            <div style={{ fontSize: 20 }}>{t[2]}</div>{t[1]}
          </button>
        ))}
      </nav>
    </div>
  );
}

function EvRow({ e, onDel }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 10, marginBottom: 8 }}>
      <span style={{ width: 10, height: 10, borderRadius: 999, background: e.customColor || COLORS[e.color] || '#3b82f6', flexShrink: 0 }} />
      <span style={{ flex: 1, fontSize: 15 }}>{e.title}</span>
      {e._team && !e.canDel ? null : <button onClick={() => onDel(e.id)} style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.35)', fontSize: 16 }}>✕</button>}
    </div>
  );
}

function Today({ evByDate, ddays, reminders, feedback, timers, alarms, tsound, onDel }) {
  const t = todayStr();
  const list = evByDate[t] || [];
  const todayRem = (reminders && reminders[t]) || [];
  const soon = Object.keys(reminders || {}).filter(ds => ds > t).sort().slice(0, 7).flatMap(ds => reminders[ds].filter(x => x.kind !== 'feedback').map(x => ({ ...x, ds })));
  const openFb = (feedback || []).filter(f => f && !f.isDismissed && !f.completedAt);
  const [perm, setPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  const upcomingDd = ddays.map(d => ({ ...d, left: ddayInfo(d).left })).filter(d => d.left >= 0).sort((a, b) => a.left - b.left).slice(0, 5);
  const SEC = {
    timers: ((timers || []).length + (alarms || []).length) ? <><div style={{ background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.45)', borderRadius: 12, padding: '10px 12px', marginBottom: 14 }}>
        <b style={{ fontSize: 14, color: '#fca5a5' }}>⏱ PC 타이머·알람 {tsound ? '🔔' : '🔕'}</b>
        {timers.slice().sort((a, b) => a.at - b.at).map(x => <div key={x.id} style={{ fontSize: 13, color: '#fee2e2', marginTop: 4 }}>⏱ {new Date(x.at).toTimeString().slice(0, 5)} · {x.label}</div>)}
        {(alarms || []).map(x => <div key={x.id} style={{ fontSize: 13, color: '#fee2e2', marginTop: 4 }}>⏰ {(x.days || []).length >= 7 ? '매일' : x.days.map(d => '일월화수목금토'[d]).join('·')} {x.hm} · {x.label}</div>)}
        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)', marginTop: 4 }}>{isNativeApp() ? '그 시각에 이 폰에서도 알림이 울려요.' : '알림은 설치형 앱에서만 울려요 (웹은 목록만).'}</div>
      </div></> : null,
    remind: <><div style={{ background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.40)', borderRadius: 12, padding: '10px 12px', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
          <b style={{ flex: 1, fontSize: 14, color: '#fcd34d' }}>🔔 오늘 알림 {todayRem.length ? '(' + todayRem.length + ')' : ''}</b>
          {!isNativeApp() && perm !== 'granted' && perm !== 'unsupported' ? <button onClick={async () => setPerm(await askWebPermission())} style={{ background: 'rgba(245,158,11,0.25)', border: '1px solid rgba(245,158,11,0.6)', color: '#fde68a', borderRadius: 8, padding: '3px 8px', fontSize: 11 }}>알림 허용</button> : null}
        </div>
        {todayRem.length ? todayRem.map((x, i) => <div key={i} style={{ fontSize: 14, color: '#fef3c7', padding: '3px 0', lineHeight: 1.45 }}>{x.icon} {x.text}</div>) : <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)' }}>오늘은 챙길 알림이 없어요.</div>}
        {soon.length ? <div style={{ marginTop: 8, borderTop: '1px solid rgba(245,158,11,0.25)', paddingTop: 6 }}>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)', marginBottom: 3 }}>다가오는 알림</div>
          {soon.slice(0, 6).map((x, i) => <div key={i} style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.88)', padding: '2px 0' }}><span style={{ color: '#fcd34d', marginRight: 6 }}>{x.ds.slice(5).replace('-', '/')}</span>{x.icon} {x.text}</div>)}
        </div> : null}
        <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.6)', marginTop: 6 }}>{isNativeApp() ? '매일 아침 ' + loadBriefCfg().time + ' 브리핑 알림에 함께 들어가요.' : '웹으로 쓰는 중: 앱을 열 때 알려드려요. (앱 설치형은 꺼져 있어도 알림)'}</div>
      </div></>,
    brief: <BriefCard />,
    feedback: openFb.length ? <>
        <h3 style={{ margin: '4px 0 8px', fontSize: 15, color: '#c4b5fd' }}>💬 확인할 피드백 ({openFb.length})</h3>
        {openFb.slice(0, 8).map(f => <div key={f.id} style={{ display: 'flex', gap: 8, padding: '8px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 10, marginBottom: 6, fontSize: 14 }}><span style={{ width: 8, height: 8, borderRadius: 999, background: f.color && f.color[0] === '#' ? f.color : '#a78bfa', marginTop: 6, flexShrink: 0 }} /><span style={{ flex: 1, whiteSpace: 'pre-wrap' }}>{f.content}</span><span style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', flexShrink: 0 }}>{String(f.createdAt || '').slice(5, 10).replace('-', '/')}</span></div>)}
      </> : null,
    events: <><h3 style={{ margin: '4px 0 10px', fontSize: 15, color: '#93c5fd' }}>오늘 일정 ({list.length})</h3>
      {list.length ? list.map(e => <EvRow key={e.id} e={e} onDel={onDel} />) : <Empty>오늘 일정이 없어요.</Empty>}</>,
    dday: upcomingDd.length > 0 ? <>
        <h3 style={{ margin: '18px 0 10px', fontSize: 15, color: '#fca5a5' }}>다가오는 D-Day</h3>
        {upcomingDd.map(d => (
          <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 10, marginBottom: 8 }}>
            <span style={{ flex: 1 }}>{d.title}</span>
            <b style={{ color: '#f59e0b' }}>{ddayLabel(d.left)}</b>
          </div>
        ))}
      </> : null,
  };
  const DEF_ORDER = ['timers', 'remind', 'brief', 'feedback', 'events', 'dday'];
  const [order, setOrder] = useState(() => { try { const o = JSON.parse(localStorage.getItem('mp_today_order') || 'null'); if (Array.isArray(o)) return o.filter(k => DEF_ORDER.includes(k)).concat(DEF_ORDER.filter(k => !o.includes(k))); } catch {} return DEF_ORDER; });
  const visible = order.filter(k => SEC[k]);
  const reorder = vis => { const next = vis.concat(order.filter(k => !vis.includes(k))); setOrder(next); try { localStorage.setItem('mp_today_order', JSON.stringify(next)); } catch {} };
  return (
    <div style={{ padding: 14 }}>
      <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginBottom: 8 }}>
        {lunarText(t)}{holidayName(t) ? ' · ' : ''}<span style={{ color: '#fca5a5' }}>{holidayName(t) || ''}</span>
        <span style={{ float: 'right', fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>칸을 1초 누르고 끌면 순서 변경</span>
      </div>
      <HoldSort items={visible} onChange={reorder} render={k => <div style={{ marginBottom: 4 }}>{SEC[k]}</div>} label={k => ({ timers: '⏱ PC 타이머·알람', remind: '🔔 오늘 알림', brief: '☀️ 아침 브리핑', feedback: '💬 확인할 피드백', events: '📅 오늘 일정', dday: '⏳ 다가오는 D-Day' })[k]} />
    </div>
  );
}

// ★공통 규칙(PC와 같음): 1초 누르기 → 끌면 놓일 자리를 점선으로 미리보기 → 놓으면 그 자리로. 짧게 누르면 그냥 누르기.
function HoldSort({ items, render, onChange, label }) {
  // 1초 누르면 '순서 바꾸기 모드': 모든 칸이 제목 한 줄(ROW px)로 작게 접힘 → 손가락을 한 칸 높이만큼만 움직여도 자리 이동.
  // ⚠️ 손가락이 처음 닿은 요소를 DOM에서 빼면 폰이 이후 움직임·떼기 신호를 앱에 안 줌 → 끄는 칸의 원래 내용은 높이 0으로 숨겨 남겨 둠.
  const ROW = 54;
  const [drag, setDrag] = useState(null);
  const refs = React.useRef({}); const box = React.useRef(null); const tm = React.useRef(null); const st = React.useRef(null); const idle = React.useRef(null);
  const itemsRef = React.useRef(items); itemsRef.current = items; const cbRef = React.useRef(onChange); cbRef.current = onChange;
  const pt = e => (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
  const finish = (commit) => { const s = st.current; clearTimeout(tm.current); clearTimeout(idle.current); st.current = null; if (s && s.detach) s.detach(); if (s && s.armed) { setDrag(null); if (commit && s.to != null && s.to !== s.i) { const arr = itemsRef.current.slice(); const [x] = arr.splice(s.i, 1); arr.splice(s.to, 0, x); cbRef.current(arr); } } };
  const mv = e => { const s = st.current; if (!s) return; const p = pt(e);
    if (!s.armed) { if (Math.abs(p.clientY - s.sy) + Math.abs(p.clientX - s.sx) > 10) finish(false); return; }
    if (e.cancelable) e.preventDefault(); clearTimeout(idle.current); idle.current = setTimeout(() => finish(false), 6000);
    // 처음 누른 칸의 작은 줄이 손가락 아래에 있다고 보고, 움직인 거리 ÷ 줄 높이 만큼 자리 이동
    const n = itemsRef.current.length; const to = Math.max(0, Math.min(n - 1, s.i + Math.round((p.clientY - s.sy) / ROW))); s.to = to; setDrag(d => d && { ...d, y: p.clientY, to }); };
  const up = () => finish(true);
  const down = k => e => { if (e.button) return; /* v592: 기사 읽는 곳에선 손가락을 오래 대고 있어도 순서 바꾸기 모드로 안 들어감(스크롤 막힘 방지) */ if (e.target && e.target.closest && e.target.closest('[data-nohold]')) return; const p = (e.touches && e.touches[0]) || e; finish(false); const el = e.currentTarget;
    const s = { k, sx: p.clientX, sy: p.clientY, armed: false };
    const opt = { passive: false };
    const targets = [document, el];
    targets.forEach(t => { t.addEventListener('touchmove', mv, opt); t.addEventListener('touchend', up); t.addEventListener('touchcancel', up); t.addEventListener('mousemove', mv); t.addEventListener('mouseup', up); });
    s.detach = () => targets.forEach(t => { t.removeEventListener('touchmove', mv, opt); t.removeEventListener('touchend', up); t.removeEventListener('touchcancel', up); t.removeEventListener('mousemove', mv); t.removeEventListener('mouseup', up); });
    st.current = s;
    tm.current = setTimeout(() => { const s2 = st.current; if (!s2 || s2 !== s) return; const its = itemsRef.current; const i = its.indexOf(k); if (i < 0) return finish(false); const r = box.current ? box.current.getBoundingClientRect() : { left: 0, width: window.innerWidth }; try { navigator.vibrate && navigator.vibrate(30); } catch {} Object.assign(s, { armed: true, i, to: i }); idle.current = setTimeout(() => finish(false), 6000); setDrag({ k, i, to: i, y: s.sy, w: r.width, x: r.left }); }, 1000); };
  useEffect(() => () => finish(false), []);
  // 접힌 모드에서 처음 누른 칸의 줄이 손가락 위치에 오도록 목록을 그만큼 내려 줌(위쪽 여백)
  const [pad, setPad] = useState(0);
  React.useLayoutEffect(() => { if (!drag) { setPad(0); return; } if (pad) return; try { const r = box.current.getBoundingClientRect(); const want = drag.y - ROW / 2 - drag.i * ROW; setPad(Math.max(0, want - r.top)); } catch {} }, [!!drag]);
  const lab = k => (label ? label(k) : k);
  const rowSt = { height: ROW - 8, marginBottom: 8, display: 'flex', alignItems: 'center', padding: '0 14px', borderRadius: 12, fontSize: 15, fontWeight: 700, boxSizing: 'border-box' };
  let seq = items.map(k => ({ k }));
  if (drag) { const others = items.filter(k => k !== drag.k).map(k => ({ k })); others.splice(drag.to, 0, { ph: true }); seq = others; seq.splice(Math.min(drag.i, seq.length), 0, { k: drag.k, hidden: true }); }
  return <div ref={box} onContextMenu={e => { if (st.current) e.preventDefault(); }}>
    {drag ? <div style={{ height: pad }} /> : null}
    {/* 같은 key의 같은 div를 계속 쓰므로 끄는 칸(hidden)의 원래 내용은 DOM에서 안 빠지고 숨기기만 됨 → 손가락 신호 유지 */}
    {seq.map(v => v.ph ? <div key="ph" style={{ ...rowSt, border: '2px dashed #fbbf24', background: 'rgba(251,191,36,0.12)' }} />
      : <div key={v.k} ref={el => { refs.current[v.k] = el; }} onTouchStart={drag ? undefined : down(v.k)} onMouseDown={drag ? undefined : down(v.k)} style={v.hidden ? { height: 0, overflow: 'hidden', opacity: 0 } : drag ? { ...rowSt, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.05)', color: '#e5e7eb' } : { WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'auto' }}>{v.hidden || !drag ? render(v.k) : lab(v.k)}</div>)}
    {drag ? <div style={{ ...rowSt, position: 'fixed', left: drag.x, top: drag.y - ROW / 2, width: drag.w, pointerEvents: 'none', zIndex: 9999, opacity: 0.95, transform: 'scale(1.03)', boxShadow: '0 12px 30px rgba(0,0,0,0.6)', background: '#1f2937', border: '1px solid #fbbf24', color: '#fde68a', marginBottom: 0, justifyContent: 'space-between' }}><span>{lab(drag.k)}</span><span style={{ fontSize: 12, fontWeight: 400 }}>↕ 놓을 곳에서 손 떼기</span></div> : null}
  </div>;
}

function Month({ cur, setCur, evByDate, memos, pcMemos, feedback, reminders, onDel, onAddDay, onMemo }) {
  const pcByDate = useMemo(() => { const m = {}; (pcMemos || []).forEach(x => { const ds = ymd(new Date(x.createdAt)); (m[ds] = m[ds] || []).push(x); }); (feedback || []).forEach(f => { if (!f || !f.createdAt) return; const ds = ymd(new Date(f.createdAt)); (m[ds] = m[ds] || []).push({ id: 'fb-' + f.id, tab: '피드백', color: '#a78bfa', text: f.content, fb: true, done: f.isDismissed || f.completedAt }); }); return m; }, [pcMemos, feedback]);
  const y = cur.getFullYear(), m = cur.getMonth();
  const first = new Date(y, m, 1);
  const start = new Date(first); start.setDate(1 - first.getDay());
  const cells = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const [sel, setSel] = useState(todayStr());
  const selList = evByDate[sel] || [];
  const [memo, setMemoText] = useState((memos && memos[sel]) || '');
  useEffect(() => { setMemoText((memos && memos[sel]) || ''); }, [sel, memos]);
  const selDate = new Date(sel + 'T00:00:00');
  const selWd = WD[selDate.getDay()];
  const selHol = holidayName(sel);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* 위: 작은 달력 */}
      <div style={{ flexShrink: 0, padding: '8px 10px 10px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px 8px' }}>
          <button onClick={() => setCur(new Date(y, m - 1, 1))} style={navBtn}>‹</button>
          <b style={{ fontSize: 16 }}>{fmtYM(y, m)}</b>
          <button onClick={() => setCur(new Date(y, m + 1, 1))} style={navBtn}>›</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 2 }}>
          {WD.map((w, i) => <div key={w} style={{ textAlign: 'center', fontSize: 10, color: i === 0 ? '#fca5a5' : i === 6 ? '#93c5fd' : 'rgba(255,255,255,0.4)' }}>{w}</div>)}
          {cells.map((d, i) => {
            const ds = ymd(d), inMonth = d.getMonth() === m, has = (evByDate[ds] || []).length, hasMemo = memos && memos[ds], hasPc = (pcByDate[ds] || []).length, hasRem = (reminders && reminders[ds] || []).some(x => x.kind === 'dday'), isToday = ds === todayStr(), isSel = ds === sel;
            const hol = holidayName(ds), dow = d.getDay();
            const col = !inMonth ? 'rgba(255,255,255,0.22)' : (hol || dow === 0) ? '#fca5a5' : dow === 6 ? '#93c5fd' : '#e5e7eb';
            return (
              <button key={i} onClick={() => setSel(ds)} style={{
                height: 46, border: isSel ? '2px solid #60a5fa' : '1px solid rgba(255,255,255,0.06)',
                borderRadius: 7, background: isToday ? 'rgba(96,165,250,0.18)' : 'transparent',
                color: col, fontSize: 13, position: 'relative', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0, padding: 0
              }}>
                <span style={{ lineHeight: 1.1 }}>{d.getDate()}</span>
                <span style={{ fontSize: 8, color: 'rgba(255,255,255,0.32)', lineHeight: 1.1 }}>{lunarShort(ds)}</span>
                <span style={{ position: 'absolute', bottom: 2, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 2 }}>
                  {has ? <span style={{ width: 4, height: 4, borderRadius: 999, background: '#38bdf8' }} /> : null}
                  {hasMemo ? <span style={{ width: 4, height: 4, borderRadius: 999, background: '#fbbf24' }} /> : null}
                  {hasPc ? <span style={{ width: 4, height: 4, borderRadius: 999, background: '#c084fc' }} /> : null}
                  {hasRem ? <span style={{ width: 4, height: 4, borderRadius: 999, background: '#f87171' }} /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 아래: 넓은 상세 영역 (선택한 날) */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 2 }}>
          <b style={{ fontSize: 20 }}>{fmtMD(selDate.getMonth(), selDate.getDate(), selDate.getFullYear())}</b>
          <span style={{ color: selHol || selDate.getDay() === 0 ? '#fca5a5' : selDate.getDay() === 6 ? '#93c5fd' : 'rgba(255,255,255,0.6)', fontSize: 14 }}>{wdLong(selDate)}</span>
        </div>
        {selHol ? <div style={{ fontSize: 12, color: '#fca5a5', marginBottom: 10 }}>{selHol}</div> : <div style={{ height: 4 }} />}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: selList.length ? 6 : 0 }}>
          <span style={{ fontSize: 13, color: '#93c5fd', fontWeight: 700 }}>일정{selList.length ? ' (' + selList.length + ')' : ''}</span>
          <button onClick={() => onAddDay(sel)} style={{ background: 'rgba(59,130,246,0.25)', border: '1px solid rgba(96,165,250,0.5)', color: '#bfdbfe', borderRadius: 8, padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>＋ 이 날 일정</button>
        </div>
        {selList.length ? selList.map(e => <EvRow key={e.id} e={e} onDel={onDel} />) : null}
        {(reminders && reminders[sel] || []).filter(x => x.kind !== 'feedback').map((x, i) => <div key={'r' + i} style={{ fontSize: 13, color: '#fde68a', padding: '6px 10px', background: 'rgba(245,158,11,0.10)', borderRadius: 8, marginBottom: 6 }}>{x.icon} {x.text}</div>)}
        {(pcByDate[sel] || []).length ? <>
          <div style={{ fontSize: 13, color: '#c4b5fd', fontWeight: 700, margin: '10px 0 6px' }}>PC에서 쓴 메모 ({pcByDate[sel].length})</div>
          {pcByDate[sel].map(x => <details key={x.id} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 10, marginBottom: 6, padding: '8px 12px', borderLeft: '3px solid ' + (x.color && x.color[0] === '#' ? x.color : '#a78bfa'), opacity: x.done ? 0.55 : 1 }}>
            <summary style={{ fontSize: 14, cursor: 'pointer', listStyle: 'none' }}><span style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.7)', marginRight: 6 }}>{x.fb ? '💬 피드백' : '📝 ' + x.tab}</span>{(IMG_RE.test(String(x.text || '').split('\n')[0]) ? '🖼 그림' : linePlain(String(x.text || '').split('\n')[0]).slice(0, 60)) || '(빈 메모)'}</summary>
            <MemoBody text={IMG_RE.test(String(x.text || '').split('\n')[0]) ? String(x.text || '') : String(x.text || '').split('\n').slice(1).join('\n')} />
          </details>)}
        </> : null}

        <div style={{ fontSize: 13, color: '#fbbf24', fontWeight: 700, margin: '10px 0 6px' }}>메모</div>
        <textarea value={memo} onChange={e => setMemoText(e.target.value)} onBlur={() => onMemo(sel, memo)}
          placeholder="이 날의 메모… (자동 저장·동기화)"
          style={{ width: '100%', minHeight: 120, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: '#fff', fontSize: 14, padding: 12, resize: 'none', outline: 'none', lineHeight: 1.6 }} />
      </div>
    </div>
  );
}

function AddEvent({ initialDate, onAdd, onImport, teams }) {
  const [teamId, setTeamId] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(initialDate || todayStr());
  const [color, setColor] = useState('blue');
  const [alarm, setAlarm] = useState(false);
  const [time, setTime] = useState('09:00');
  const [imp, setImp] = useState('');
  return (
    <div style={{ padding: 16 }}>
      <h3 style={{ marginTop: 4, fontSize: 16 }}>일정 추가</h3>
      <label style={lbl}>내용</label>
      <input value={title} onChange={e => setTitle(e.target.value)} placeholder="예: 3시 거래처 미팅" style={inp} />
      <label style={lbl}>날짜</label>
      <input type="date" value={date} onChange={e => setDate(e.target.value)} style={inp} />
      <label style={lbl}>색상</label>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        {Object.keys(COLORS).map(k => (
          <button key={k} onClick={() => setColor(k)} style={{ width: 30, height: 30, borderRadius: 999, background: COLORS[k], border: color === k ? '3px solid #fff' : '2px solid transparent', cursor: 'pointer' }} />
        ))}
      </div>
      <label style={{ ...lbl, display: 'flex', alignItems: 'center', gap: 8 }}>
        <input type="checkbox" checked={alarm} onChange={e => setAlarm(e.target.checked)} /> 알림 받기
      </label>
      {alarm && <input type="time" value={time} onChange={e => setTime(e.target.value)} style={inp} />}
      {(teams || []).length ? <><label style={lbl}>어디에</label><select value={teamId} onChange={e => setTeamId(e.target.value)} style={inp}><option value="">👤 내 일정</option>{teams.map(t => <option key={t.team_id} value={t.team_id}>🏢 {t.name} 팀 일정 (팀원 모두에게 보임)</option>)}</select></> : null}
      <button disabled={!title.trim()} onClick={() => onAdd({ title: title.trim(), date, color }, alarm ? time : null, teamId || null)} style={{ ...bigBtn, opacity: title.trim() ? 1 : 0.4 }}>＋ 추가하기</button>

      <div style={{ marginTop: 26, borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 14 }}>
        <label style={lbl}>PC 백업 붙여넣기 (임시 동기화)</label>
        <textarea value={imp} onChange={e => setImp(e.target.value)} placeholder="PC 버전 '백업 저장'의 JSON을 붙여넣으면 일정을 가져옵니다" rows={3} style={{ ...inp, resize: 'none' }} />
        <button onClick={() => { onImport(imp); setImp(''); }} style={{ ...bigBtn, background: 'rgba(255,255,255,0.1)' }}>가져오기</button>
      </div>
    </div>
  );
}

function Dday({ ddays, onAdd, onDel }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayStr());
  const [kind, setKind] = useState('once'); // 새로 만들 D-Day의 반복 방식: once | yearly | lunar | monthly | hundred
  const [filter, setFilter] = useState('all'); // 목록 보기 종류(탭)
  const [adding, setAdding] = useState(false);
  const kindOf = d => d.countUp ? 'hundred' : d.isLunar ? 'lunar' : d.type === 'repeat' ? 'monthly' : (d.type === 'anniversary' && d.isYearly !== false) ? 'yearly' : 'once';
  const list = ddays.map(d => ({ d, info: ddayInfo(d), kindTxt: ddayKindText(d), k: kindOf(d) }))
    .sort((a, b) => a.info.left - b.info.left);
  const shown = filter === 'all' ? list : list.filter(x => x.k === filter);
  const KINDS = [['once', '한 번'], ['yearly', '매년'], ['lunar', '매년 음력'], ['monthly', '매월'], ['hundred', '100일 단위']];
  const add = () => {
    if (!title.trim()) return;
    const base = { title: title.trim(), date };
    if (kind === 'yearly') onAdd({ ...base, type: 'anniversary', isYearly: true });
    else if (kind === 'lunar') onAdd({ ...base, type: 'anniversary', isYearly: true, isLunar: true });
    else if (kind === 'hundred') onAdd({ ...base, type: 'anniversary', isYearly: false, countUp: true });
    else if (kind === 'monthly') onAdd({ ...base, type: 'repeat', repeatUnit: 'monthly' });
    else onAdd({ ...base, type: 'anniversary', isYearly: false });
    setTitle(''); setAdding(false); setFilter('all');
  };
  const tabBtn = (on) => ({ flexShrink: 0, padding: '6px 11px', borderRadius: 999, border: '1px solid ' + (on ? '#60a5fa' : 'rgba(255,255,255,0.2)'), background: on ? 'rgba(59,130,246,0.3)' : 'transparent', color: '#fff', fontSize: 13 });
  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}>
        <h3 style={{ margin: 0, fontSize: 16, flex: 1 }}>D-Day <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)', fontWeight: 400 }}>{cnt(list.length)}</span></h3>
        <button onClick={() => setAdding(v => !v)} style={{ background: adding ? 'rgba(255,255,255,0.12)' : '#3b82f6', border: 'none', color: '#fff', borderRadius: 999, padding: '7px 14px', fontSize: 14, fontWeight: 700 }}>{adding ? '닫기' : '＋ 추가'}</button>
      </div>
      {adding ? <div style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(96,165,250,0.35)', borderRadius: 12, padding: 12, marginBottom: 14 }}>
        <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="이름 (예: 시험 / 엄마 생신 / 보험료)" style={{ ...inp }} />
        <input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ ...inp }} />
        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)', marginBottom: 6 }}>반복 방식</div>
        <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
          {KINDS.map(k => <button key={k[0]} onClick={() => setKind(k[0])} style={{ flex: '1 0 28%', padding: '8px 0', borderRadius: 8, border: '1px solid ' + (kind === k[0] ? '#60a5fa' : 'rgba(255,255,255,0.15)'), background: kind === k[0] ? 'rgba(59,130,246,0.3)' : 'rgba(255,255,255,0.04)', color: '#fff', fontSize: 13 }}>{k[1]}</button>)}
        </div>
        <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.75)', marginBottom: 10, lineHeight: 1.5 }}>{kind === 'lunar' ? '🌙 위 날짜를 음력 생일로 보고, 해마다 양력 날짜로 바꿔서 알려드려요. (예: 음력 3월 5일 → 날짜칸에 그 해-03-05)' : kind === 'hundred' ? '💯 만난 날·출생일을 넣으면 100일·200일·…·1000일을 자동으로 세요. (시작일 = 1일째)' : kind === 'monthly' ? '💳 매월 같은 날 (카드값·보험료 등)' : kind === 'yearly' ? '🎂 매년 같은 양력 날짜' : '📌 한 번만 (시험·마감 등)'} · 7일·3일·1일 전과 당일에 알려드려요.</div>
        {kind === 'lunar' && date ? (() => { try { const r = ddayInfo({ date, type: 'anniversary', isYearly: true, isLunar: true }); return <div style={{ fontSize: 13, color: '#c7d2fe', marginBottom: 10 }}>🌙 음력 {Number(date.slice(5, 7))}월 {Number(date.slice(8, 10))}일 → 다가오는 날: 양력 {r.next ? r.next.replace(/-0?/g, '.').replace(/^(\d+)\./, '$1.') : '-'} ({ddayLabel(r.left)})</div>; } catch { return null; } })() : null}
        <button disabled={!title.trim()} onClick={add} style={{ ...bigBtn, marginBottom: 0, opacity: title.trim() ? 1 : 0.4 }}>{title.trim() ? '＋ D-Day 저장' : '이름을 먼저 입력하세요'}</button>
      </div> : null}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 12, paddingBottom: 2 }}>
        {[['all', '전체']].concat(KINDS).map(k => { const n = k[0] === 'all' ? list.length : list.filter(x => x.k === k[0]).length; return <button key={k[0]} onClick={() => setFilter(k[0])} style={tabBtn(filter === k[0])}>{k[1]} {n}</button>; })}
      </div>
      {shown.length ? shown.map(({ d, info, kindTxt }) => {
        const past = info.left < 0;
        return (
          <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px', background: 'rgba(255,255,255,0.04)', borderRadius: 10, marginBottom: 8 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.title}</span>
                <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.5)', background: 'rgba(255,255,255,0.1)', borderRadius: 999, padding: '1px 6px', flexShrink: 0 }}>{kindTxt}</span>
              </div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>
                {d.isLunar ? '음 ' + Number(String(d.date).slice(5, 7)) + '.' + Number(String(d.date).slice(8, 10)) + (info.next ? ' (양 ' + Number(info.next.slice(5, 7)) + '.' + Number(info.next.slice(8, 10)) + ')' : '') : (info.next && info.next !== d.date ? '다음 ' + info.next.slice(5).replace('-', '.') : d.date)}
                {info.nthLabel && /[0-9]/.test(info.nthLabel) ? ' · ' + info.nthLabel : ''}{info.milestone ? ' · ' + untilDay(info.milestone) : ''}
              </div>
            </div>
            {info.nthLabel && /[0-9]/.test(info.nthLabel) ? <div style={{ textAlign: 'center', flexShrink: 0 }}>
              <div style={{ fontSize: 17, fontWeight: 700, color: '#e5e7eb', lineHeight: 1 }}>{info.nth}</div>
              <div style={{ fontSize: 8, color: 'rgba(255,255,255,0.4)' }}>{info.nthLabel.replace(/[0-9]+/, '')}</div>
            </div> : null}
            <b style={{ color: past ? 'rgba(255,255,255,0.35)' : '#f59e0b', fontSize: 16, flexShrink: 0, minWidth: 56, textAlign: 'right' }}>{ddayLabel(info.left)}</b>
            <button onClick={() => onDel(d.id)} style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.35)', fontSize: 16, flexShrink: 0 }}>✕</button>
          </div>
        );
      }) : <Empty>{filter === 'all' ? '등록된 D-Day가 없어요. 위 ＋ 추가를 눌러 만들어 보세요.' : '이 종류의 D-Day가 없어요.'}</Empty>}
    </div>
  );
}

function shareGrid(sel, evByDate) {
  const dates = Array.from(sel).sort();
  const cols = dates.map(ds => {
    const d = new Date(ds + 'T00:00:00');
    const label = fmtMDW(d);
    const events = (evByDate[ds] || []).map(e => (e.title || '').replace(/\t/g, ' ').replace(/\r?\n/g, ' '));
    return { ds, label, events };
  });
  const maxEv = Math.max(0, ...cols.map(c => c.events.length));
  return { cols, maxEv };
}
// 날짜를 위에서 아래로 이어서 (빠른 날짜부터) — 읽기 좋은 세로 텍스트
function gridToText(cols) {
  return cols.map(c => [c.label, ...c.events.map(t => '• ' + t)].join('\n')).join('\n\n');
}
// 엑셀/시트용 CSV (날짜=열, 일정=행) — 파일로 내보내기
function csvCell(s) { s = String(s == null ? '' : s); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
function gridToCsv(cols, maxEv) {
  const lines = [cols.map(c => csvCell(c.label)).join(',')];
  for (let i = 0; i < maxEv; i++) lines.push(cols.map(c => csvCell(c.events[i] || '')).join(','));
  return '﻿' + lines.join('\r\n'); // BOM: 엑셀에서 한글 안 깨지게
}
async function shareCsv(csv) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  try {
    const file = new File([blob], 'momentplan.csv', { type: 'text/csv' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return '공유창을 열었어요 (엑셀·시트로 열기)'; }
  } catch (e) { if (e && e.name === 'AbortError') return ''; }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'momentplan.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'CSV 파일로 저장됨 (엑셀·시트로 열기)';
}
// 캔버스 글자 줄바꿈 (한글/영문 모두, 글씨 크기 유지)
function wrapLines(g, text, maxW) {
  const chars = Array.from(String(text)); let line = ''; const out = [];
  for (const ch of chars) {
    const test = line + ch;
    if (g.measureText(test).width > maxW && line) { out.push(line); line = ch; }
    else line = test;
  }
  if (line) out.push(line);
  return out.length ? out : [''];
}
async function shareText(text) {
  try { if (navigator.share) { await navigator.share({ text }); return '공유창을 열었어요'; } } catch (e) { if (e && e.name === 'AbortError') return ''; }
  try { await navigator.clipboard.writeText(text); return '복사됐어요! 엑셀·메모에 붙여넣기 하세요.'; } catch { window.prompt('아래 내용을 복사하세요 (엑셀 붙여넣기용)', text); return ''; }
}
// 날짜를 위→아래로 이어붙인 세로 이미지 (긴 일정은 자동 줄바꿈)
function buildImageBlob(cols) {
  const S = 2, W = 400, pad = 14, headH = 30, lineH = 23, evGap = 3, dayGap = 12, titleH = 30;
  const evFont = '15px sans-serif', headFont = 'bold 15px sans-serif';
  const tmp = document.createElement('canvas').getContext('2d');
  tmp.font = evFont;
  const contentW = W - pad * 2 - 12; // 불릿 들여쓰기 감안
  // 미리 줄 계산해서 전체 높이 산출
  const blocks = cols.map(c => ({
    label: c.label,
    evs: c.events.map(t => wrapLines(tmp, t, contentW))
  }));
  let H = pad + titleH;
  blocks.forEach(b => {
    H += headH + 4;
    if (b.evs.length) b.evs.forEach(ls => { H += ls.length * lineH + evGap; });
    else H += lineH;
    H += dayGap;
  });
  H += 18;
  const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
  const g = cv.getContext('2d'); g.scale(S, S);
  g.fillStyle = '#0f172a'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#e2e8f0'; g.font = 'bold 16px sans-serif';
  g.fillText('📅 일정 공유', pad, pad + 16);
  let y = pad + titleH;
  blocks.forEach(b => {
    g.fillStyle = 'rgba(96,165,250,0.20)'; g.fillRect(pad, y, W - pad * 2, headH);
    g.fillStyle = '#bfdbfe'; g.font = headFont;
    g.fillText(b.label, pad + 8, y + headH / 2 + 5);
    y += headH + 4;
    g.font = evFont;
    if (b.evs.length) {
      b.evs.forEach(ls => {
        ls.forEach((ln, li) => {
          g.fillStyle = '#e2e8f0';
          g.fillText(li === 0 ? '• ' + ln : '   ' + ln, pad + 6, y + 16);
          y += lineH;
        });
        y += evGap;
      });
    } else { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillText('일정 없음', pad + 6, y + 16); y += lineH; }
    y += dayGap;
  });
  g.fillStyle = 'rgba(255,255,255,0.3)'; g.font = '11px sans-serif';
  g.fillText('MomentPlan', W - pad - 74, H - 8);
  return new Promise(res => cv.toBlob(b => res(b), 'image/png'));
}
async function shareImage(blob) {
  try {
    const file = new File([blob], 'momentplan.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return '공유창을 열었어요'; }
  } catch (e) { if (e && e.name === 'AbortError') return ''; }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'momentplan.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  return '이미지를 저장했어요';
}

function SharePanel({ evByDate, onClose }) {
  const [cur, setCur] = useState(new Date());
  const [sel, setSel] = useState(() => new Set());
  const [msg, setMsg] = useState('');
  const y = cur.getFullYear(), m = cur.getMonth();
  const first = new Date(y, m, 1); const start = new Date(first); start.setDate(1 - first.getDay());
  const cells = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const toggle = ds => setSel(s => { const n = new Set(s); n.has(ds) ? n.delete(ds) : n.add(ds); return n; });
  const { cols, maxEv } = shareGrid(sel, evByDate);
  const text = gridToText(cols);
  const doText = async () => { if (!cols.length) return; setMsg(await shareText(text) || ''); setTimeout(() => setMsg(''), 2500); };
  const doImage = async () => { if (!cols.length) return; setMsg('이미지 만드는 중…'); const b = await buildImageBlob(cols); setMsg(await shareImage(b) || ''); setTimeout(() => setMsg(''), 2500); };
  const doExcel = async () => { if (!cols.length) return; setMsg('CSV 만드는 중…'); setMsg(await shareCsv(gridToCsv(cols, maxEv)) || ''); setTimeout(() => setMsg(''), 3000); };
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#0b0e16', zIndex: 90, display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', paddingTop: 'max(12px, env(safe-area-inset-top))', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <b style={{ flex: 1, fontSize: 16 }}>📤 일정 공유</b>
        <span style={{ fontSize: 12, color: '#86efac' }}>{daysSel(sel.size)}{msg ? ' · ' + msg : ''}</span>
        <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.6)', fontSize: 20 }}>✕</button>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginBottom: 8 }}>공유할 날짜를 여러 개 탭하세요.</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px 8px' }}>
          <button onClick={() => setCur(new Date(y, m - 1, 1))} style={navBtn}>‹</button>
          <b style={{ fontSize: 16 }}>{fmtYM(y, m)}</b>
          <button onClick={() => setCur(new Date(y, m + 1, 1))} style={navBtn}>›</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 2 }}>
          {WD.map((w, i) => <div key={w} style={{ textAlign: 'center', fontSize: 10, color: i === 0 ? '#fca5a5' : i === 6 ? '#93c5fd' : 'rgba(255,255,255,0.4)' }}>{w}</div>)}
          {cells.map((d, i) => {
            const ds = ymd(d), inMonth = d.getMonth() === m, has = (evByDate[ds] || []).length, isSel = sel.has(ds);
            return (
              <button key={i} onClick={() => toggle(ds)} style={{
                height: 40, border: isSel ? '2px solid #22c55e' : '1px solid rgba(255,255,255,0.08)', borderRadius: 7,
                background: isSel ? 'rgba(34,197,94,0.22)' : 'transparent', color: inMonth ? '#e5e7eb' : 'rgba(255,255,255,0.22)',
                fontSize: 13, position: 'relative', cursor: 'pointer'
              }}>
                {d.getDate()}
                {isSel ? <span style={{ position: 'absolute', top: 1, right: 3, fontSize: 10, color: '#86efac' }}>✓</span> : null}
                {has ? <span style={{ position: 'absolute', bottom: 3, left: '50%', transform: 'translateX(-50%)', width: 4, height: 4, borderRadius: 999, background: '#38bdf8' }} /> : null}
              </button>
            );
          })}
        </div>
        {cols.length > 0 && (
          <div style={{ marginTop: 14, border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, overflow: 'hidden' }}>
            {cols.map(c => (
              <div key={c.ds} style={{ padding: '7px 10px', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 12 }}>
                <div style={{ color: '#93c5fd', marginBottom: 2 }}>{c.label}</div>
                {c.events.length ? c.events.map((t, i) => <div key={i} style={{ color: 'rgba(255,255,255,0.85)', paddingLeft: 6 }}>• {t}</div>) : <div style={{ color: 'rgba(255,255,255,0.3)', paddingLeft: 6 }}>—</div>}
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', gap: 8, padding: 12, paddingBottom: 'max(12px, env(safe-area-inset-bottom))', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
        <button disabled={!sel.size} onClick={doImage} style={{ ...shBtn, background: '#3b82f6', opacity: sel.size ? 1 : 0.4 }}>🖼 이미지</button>
        <button disabled={!sel.size} onClick={doText} style={{ ...shBtn, background: '#22c55e', color: '#04220f', opacity: sel.size ? 1 : 0.4 }}>📝 텍스트</button>
        <button disabled={!sel.size} onClick={doExcel} style={{ ...shBtn, background: '#059669', opacity: sel.size ? 1 : 0.4 }}>📊 엑셀</button>
      </div>
    </div>
  );
}

function Ledger({ events, user, onLogin }) {
  const [cur, setCur] = useState(new Date());
  const y = cur.getFullYear(), m = cur.getMonth();
  const ym = `${y}-${pad(m + 1)}`;
  const rows = useMemo(() =>
    events.filter(e => typeof e.amount === 'number' && (e.date || '').startsWith(ym))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
    [events, ym]);
  const income = rows.filter(e => e.amount >= 0).reduce((s, e) => s + e.amount, 0);
  const expense = rows.filter(e => e.amount < 0).reduce((s, e) => s + Math.abs(e.amount), 0);
  const net = income - expense;
  const byDate = {};
  rows.forEach(e => { (byDate[e.date] = byDate[e.date] || []).push(e); });
  const dates = Object.keys(byDate).sort();
  const won = n => n.toLocaleString();
  return (
    <div style={{ padding: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <button onClick={() => setCur(new Date(y, m - 1, 1))} style={navBtn}>‹</button>
        <b style={{ fontSize: 16 }}>{fmtYM(y, m)}</b>
        <button onClick={() => setCur(new Date(y, m + 1, 1))} style={navBtn}>›</button>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <div style={{ flex: 1, borderRadius: 10, padding: '8px 10px', background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(96,165,250,0.3)' }}>
          <div style={{ fontSize: 10, color: 'rgba(147,197,253,0.8)', marginBottom: 2 }}>입금 합계</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#bfdbfe' }}>+{won(income)}<span style={{ fontSize: 10, opacity: .6, marginLeft: 1 }}>원</span></div>
        </div>
        <div style={{ flex: 1, borderRadius: 10, padding: '8px 10px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(248,113,113,0.3)' }}>
          <div style={{ fontSize: 10, color: 'rgba(252,165,165,0.8)', marginBottom: 2 }}>출금 합계</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#fecaca' }}>-{won(expense)}<span style={{ fontSize: 10, opacity: .6, marginLeft: 1 }}>원</span></div>
        </div>
        <div style={{ flex: 1, borderRadius: 10, padding: '8px 10px', background: net >= 0 ? 'rgba(16,185,129,0.12)' : 'rgba(244,63,94,0.12)', border: '1px solid ' + (net >= 0 ? 'rgba(52,211,153,0.3)' : 'rgba(251,113,133,0.3)') }}>
          <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)', marginBottom: 2 }}>순수지</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: net >= 0 ? '#a7f3d0' : '#fda4af' }}>{net >= 0 ? '+' : '-'}{won(Math.abs(net))}<span style={{ fontSize: 10, opacity: .6, marginLeft: 1 }}>원</span></div>
        </div>
      </div>
      {dates.length ? dates.map(ds => {
        const d = new Date(ds + 'T00:00:00');
        return (
          <div key={ds} style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: '#93c5fd', fontWeight: 700, marginBottom: 5 }}>{fmtMDW(d)}</div>
            {byDate[ds].map(e => {
              const inc = e.amount >= 0;
              return (
                <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 11px', background: 'rgba(255,255,255,0.04)', borderRadius: 10, marginBottom: 6 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.title || (inc ? '입금' : '출금')}</div>
                    {(e.account || e.category) ? <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)' }}>{[e.category, e.account].filter(Boolean).join(' · ')}</div> : null}
                  </div>
                  <b style={{ color: inc ? '#93c5fd' : '#fca5a5', fontSize: 14, flexShrink: 0 }}>{inc ? '+' : '-'}{won(Math.abs(e.amount))}</b>
                </div>
              );
            })}
          </div>
        );
      }) : (() => { const all = events.filter(e => typeof e.amount === 'number' && e.date); const months = [...new Set(all.map(e => e.date.slice(0, 7)))].sort(); const near = months.filter(x => x < ym).pop() || months.find(x => x > ym);
        return <div style={{ textAlign: 'center', padding: '18px 8px', color: 'rgba(255,255,255,0.85)', fontSize: 14, lineHeight: 1.6 }}>
          {!user ? <>로그인하면 PC 가계부 내역이 보여요.<br /><button onClick={onLogin} style={{ ...bigBtn, marginTop: 10 }}>☁ 로그인</button></>
            : all.length ? <>{ledgerEmpty(m, all.length)}<br />{near ? <button onClick={() => { const [yy, mm] = near.split('-').map(Number); setCur(new Date(yy, mm - 1, 1)); }} style={{ marginTop: 8, background: '#3b82f6', border: 'none', color: '#fff', borderRadius: 999, padding: '7px 14px', fontSize: 13 }}>{tr('가장 가까운 달 보기 (')}{monthName(Number(near.slice(5)) - 1)})</button> : null}</>
            : <>PC에서 가계부를 입력하면 여기에 보여요.</>}
        </div>; })()}
      <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', textAlign: 'center', marginTop: 8 }}>※ 조회 전용 — 입력·수정은 PC 앱에서 하세요.</div>
    </div>
  );
}

function AuthPanel({ onClose, onAuthed }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState(() => { try { return localStorage.getItem('mp_email') || ''; } catch { return ''; } });
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    if (!email.trim() || !pw) { setErr('이메일과 비밀번호를 입력하세요.'); return; }
    setBusy(true); setErr('');
    try {
      const fn = mode === 'login' ? signIn : signUp;
      const { data, error } = await fn(email, pw);
      if (error) { setErr(error.message || '실패'); setBusy(false); return; }
      // 실제 로그인 세션이 생겼는지 서버에 확인 (가짜 성공 방지)
      const u = await currentUser();
      if (!u) {
        if (mode === 'signup') setErr('이미 가입된 이메일 같아요. "로그인"으로 바꿔서 PC와 같은 비밀번호로 시도하세요. (또는 가입 확인 메일을 확인하세요)');
        else setErr('로그인 실패 — 이메일/비밀번호를 확인하세요. (PC 앱과 완전히 같아야 합니다)');
        setBusy(false); return;
      }
      try { localStorage.setItem('mp_email', email.trim()); } catch {}
      await onAuthed(u);
    } catch (e) { setErr(String(e && e.message || e)); }
    setBusy(false);
  };
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 360, background: '#0f1420', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 14, padding: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <b style={{ fontSize: 16 }}>☁ 클라우드 {mode === 'login' ? '로그인' : '회원가입'}</b>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.5)', fontSize: 18 }}>✕</button>
        </div>
        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginBottom: 10 }}>PC 앱과 <b>같은 이메일·비밀번호</b>로 로그인하면 일정이 폰에도 뜹니다. 한 번 로그인하면 <b>다음부터 자동 로그인</b>돼요.</div>
        <input value={email} onChange={e => setEmail(e.target.value)} placeholder="이메일" autoCapitalize="none" style={inp} />
        <input value={pw} onChange={e => setPw(e.target.value)} placeholder="비밀번호" type="password" style={inp} />
        {err && <div style={{ color: '#fca5a5', fontSize: 12, marginBottom: 8 }}>{err}</div>}
        <button disabled={busy} onClick={go} style={{ ...bigBtn, opacity: busy ? 0.5 : 1 }}>{busy ? '처리 중…' : (mode === 'login' ? '로그인' : '회원가입')}</button>
        <button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setErr(''); }} style={{ width: '100%', marginTop: 8, background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.5)', fontSize: 12, textDecoration: 'underline' }}>
          {mode === 'login' ? '계정이 없나요? 회원가입' : '이미 계정이 있나요? 로그인'}
        </button>
      </div>
    </div>
  );
}

const Empty = ({ children }) => <div style={{ color: 'rgba(255,255,255,0.3)', textAlign: 'center', padding: '30px 0', fontSize: 14 }}>{children}</div>;
const lbl = { display: 'block', fontSize: 12, color: 'rgba(255,255,255,0.5)', margin: '10px 0 4px' };
const inp = { width: '100%', padding: '11px 12px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: 15, marginBottom: 12, outline: 'none' };
const bigBtn = { width: '100%', padding: 13, borderRadius: 12, border: 'none', background: '#3b82f6', color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer', marginTop: 6 };
const navBtn = { width: 40, height: 40, borderRadius: 10, border: 'none', background: 'rgba(255,255,255,0.08)', color: '#fff', fontSize: 20, cursor: 'pointer' };
const shBtn = { flex: 1, padding: 13, borderRadius: 12, border: 'none', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer' };

// ===== 아침 브리핑 카드 (지수·환율·뉴스 제목) =====
function BriefCard() {
  const [cfg, setCfg] = useState(loadBriefCfg());
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(false);
  const native = isNativeApp();
  const load = async (c) => { setBusy(true); try { setData(await fetchBrief(c || cfg)); } catch { setData({ idx: [], fx: null, news: [], errs: ['전체'] }); } setBusy(false); };
  const [bst, setBst] = useState(null);
  // 뉴스 분야를 카드 안에서 바로 바꿔 보기 (알림에 넣을 분야는 🔔 표시로 따로 켜고 끔)
  const [cat, setCat] = useState(() => { try { return localStorage.getItem('mp_brief_view') || newsCatsOf(loadBriefCfg())[0] || '경제'; } catch { return '경제'; } });
  const [ncache, setNcache] = useState({}); const [nbusy, setNbusy] = useState(false);
  useEffect(() => { if (data && data.news) setNcache(c => { const n = { ...c }; data.news.forEach(g => { n[g.cat] = g.list; }); return n; }); }, [data]);
  const pickCat = async (c, force) => { setCat(c); try { localStorage.setItem('mp_brief_view', c); } catch {} if (ncache[c] && !force) return; setNbusy(true); try { const l = await fetchNews(c, cfg.newsN || 10, newsSrcOf(cfg)); setNcache(x => ({ ...x, [c]: l })); } catch { setNcache(x => ({ ...x, [c]: null })); } setNbusy(false); };
  const allCats = NEWS_ALL.concat(String(cfg.keywords || '').split(/[,，]/).map(x => x.trim()).filter(Boolean).map(x => '#' + x));
  const inNoti = c => c[0] === '#' ? true : (cfg.newsCats || []).includes(c);
  const togNoti = c => { if (c[0] === '#') return; upd({ news: undefined, newsCats: inNoti(c) ? cfg.newsCats.filter(y => y !== c) : (cfg.newsCats || []).concat([c]) }); };
  useEffect(() => { pushBriefCfg(cfg); if (cfg.on) load(cfg); briefStatus().then(setBst).catch(() => {}); }, []);
  useEffect(() => { if (data && !(cat in ncache) && !(data.news || []).some(g => g.cat === cat)) pickCat(cat); }, [data]);
  const upd = o => { const c = { ...cfg, ...o }; setCfg(c); saveBriefCfg(c); };
  const tog = (k, v) => upd({ [k]: cfg[k].includes(v) ? cfg[k].filter(x => x !== v) : cfg[k].concat([v]) });
  const chip = (on, label, fn) => <button key={label} onClick={fn} style={{ padding: '4px 9px', borderRadius: 999, fontSize: 12, border: '1px solid ' + (on ? '#60a5fa' : 'rgba(255,255,255,0.25)'), background: on ? 'rgba(59,130,246,0.25)' : 'transparent', color: on ? '#dbeafe' : 'rgba(255,255,255,0.8)' }}>{label}</button>;
  return (
    <div style={{ background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.35)', borderRadius: 12, padding: '10px 12px', marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        <b style={{ flex: 1, fontSize: 14, color: '#7dd3fc' }}>☀️ 아침 브리핑 {cfg.on ? <span onClick={() => setEdit(true)} title="눌러서 시간 바꾸기" style={{ fontSize: 11.5, color: '#e0f2fe', fontWeight: 600, marginLeft: 4, padding: '1px 7px', borderRadius: 999, border: '1px solid rgba(125,211,252,0.6)', cursor: 'pointer' }}>⏰ 매일 {cfg.time}{native ? ' 알림' : ''}</span> : <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)', fontWeight: 400 }}>(꺼짐)</span>}</b>
        <button onClick={() => load()} disabled={busy} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.25)', color: '#e5e7eb', borderRadius: 8, padding: '2px 8px', fontSize: 11 }}>{busy ? '…' : '↻'}</button>
        <button onClick={() => setEdit(v => !v)} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.25)', color: '#e5e7eb', borderRadius: 8, padding: '2px 8px', fontSize: 11 }}>⚙ 설정</button>
      </div>
      {native && cfg.on ? <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.8)', marginBottom: 6 }}>{bst && !bst.err ? ('백그라운드 확인: ' + (bst.lastCheckin ? new Date(bst.lastCheckin).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '아직 없음') + (bst.sent ? ' · 마지막 발송 ' + bst.sent.slice(5).replace('-', '/') : '') + (bst.hasCfg ? '' : ' · ⚠️ 설정 미전달')) : '백그라운드 상태 확인 불가' + (bst && bst.err ? ' (' + bst.err + ')' : '')} · 안 울리면 폰 설정 → 앱 → MomentPlan → 배터리 "제한 없음"</div> : null}
      {edit ? <div style={{ fontSize: 12, color: '#e5e7eb', display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 8 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}><input type="checkbox" checked={cfg.on} onChange={e => upd({ on: e.target.checked })} /> 매일 알림 받기 · 시간 <input type="time" value={cfg.time} onChange={e => e.target.value && upd({ time: e.target.value })} style={{ marginLeft: 'auto', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', borderRadius: 6, padding: '2px 6px' }} /></label>
        <div><div style={{ marginBottom: 4, color: 'rgba(255,255,255,0.85)' }}>주가지수</div><div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>{IDX_ALL.map(x => chip(cfg.idx.includes(x), x, () => tog('idx', x)))}</div></div>
        <div><div style={{ marginBottom: 4, color: 'rgba(255,255,255,0.85)' }}>환율 (원)</div><div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>{FX_ALL.map(x => chip(cfg.fx.includes(x), FX_SYM[x] + ' ' + x, () => tog('fx', x)))}</div></div>
        <div><div style={{ marginBottom: 4, color: 'rgba(255,255,255,0.85)' }}>뉴스 분야 (여러 개 선택 가능)</div><div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>{NEWS_ALL.map(x => chip((cfg.newsCats || []).includes(x), x, () => upd({ news: undefined, newsCats: (cfg.newsCats || []).includes(x) ? cfg.newsCats.filter(y => y !== x) : (cfg.newsCats || []).concat([x]) })))}</div></div>
        <div><div style={{ marginBottom: 4, color: 'rgba(255,255,255,0.85)' }}>관심 키워드 (쉼표로 구분 — 그 단어가 들어간 기사만)</div><input value={cfg.keywords || ''} onChange={e => upd({ keywords: e.target.value })} placeholder="예: 판금, 인벤터, 반도체" style={{ width: '100%', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.25)', color: '#fff', borderRadius: 6, padding: '5px 8px', fontSize: 13 }} /></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ color: 'rgba(255,255,255,0.85)' }}>분야별 기사 수</span>{[5, 10, 20, 30].map(n => chip((cfg.newsN || 10) === n, cnt(n), () => upd({ newsN: n })))}</div>
        <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.65)', lineHeight: 1.5 }}>{native ? '휴대폰이 15분마다 확인해서, 정한 시간이 지나면 한 번 알려줘요 (최대 30분 정도 늦을 수 있어요). 미국 증시는 한국시간 새벽 5~6시에 마감해서 6시 반이면 전날 밤 결과가 들어와요.' : '웹으로 쓰는 중이라 알림은 안 가고, 여기서 환율만 볼 수 있어요. 설치형 앱에서는 지수·뉴스까지 알림으로 와요.'} 지수는 지연된 값(보통 전날 종가)이며 참고용입니다.</div>
      </div> : null}
      {data ? <div style={{ fontSize: 13, color: '#f1f5f9', lineHeight: 1.6 }}>
        {data.idx.length ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px' }}>{data.idx.map(x => <span key={x.name}>{x.name} <b>{fmtN(x.p)}</b> <span style={{ color: x.ch == null ? '#cbd5e1' : x.ch >= 0 ? '#f87171' : '#60a5fa' }}>{x.ch == null ? '' : (x.ch >= 0 ? '▲' : '▼') + Math.abs(x.ch).toFixed(2) + '%'}</span></span>)}</div> : null}
        {data.fx ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px', marginTop: 4 }}>{data.fx.list.map(x => <span key={x.c}>{FX_SYM[x.c]} <b>{fmtN(x.v)}</b>원</span>)}</div> : null}
        <div style={{ display: 'flex', gap: 5, overflowX: 'auto', margin: '8px 0 6px', paddingBottom: 2 }}>{allCats.map(c => <button key={c} onClick={() => pickCat(c)} style={{ flexShrink: 0, padding: '5px 10px', borderRadius: 999, fontSize: 12.5, border: '1px solid ' + (cat === c ? '#38bdf8' : 'rgba(255,255,255,0.25)'), background: cat === c ? 'rgba(56,189,248,0.3)' : 'transparent', color: '#fff', fontWeight: cat === c ? 700 : 400 }}>{c.replace(/^#/, '🔎 ')}{inNoti(c) ? ' 🔔' : ''}</button>)}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, marginBottom: 2 }}><b style={{ flex: 1, color: '#7dd3fc' }}>📰 {cat.replace(/^#/, '🔎 ')}<span style={{ fontWeight: 400, fontSize: 11, color: 'rgba(255,255,255,0.7)' }}> · {cat[0] === '#' ? tr('구글 뉴스') : tr(NEWS_SRC[newsSrcOf(cfg)])}</span></b>{cat[0] !== '#' ? <button onClick={() => togNoti(cat)} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.3)', color: '#fff', borderRadius: 999, padding: '2px 8px', fontSize: 11 }}>{inNoti(cat) ? '🔔 아침 알림에 포함됨' : '🔕 아침 알림에 넣기'}</button> : null}<button onClick={() => pickCat(cat, true)} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.3)', color: '#fff', borderRadius: 8, padding: '2px 7px', fontSize: 11 }}>{nbusy ? '…' : '↻'}</button></div>
        {nbusy && !ncache[cat] ? <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)' }}>불러오는 중…</div> : ncache[cat] ? <ol style={{ margin: '4px 0 0', paddingLeft: 20 }}>{ncache[cat].map((n, i) => <NewsItem key={cat + i + n.u} n={n} />)}</ol> : ncache[cat] === null ? <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)' }}>{native ? '뉴스를 못 가져왔어요 (인터넷 확인 후 ↻)' : '뉴스는 설치형 앱에서 보여요.'}</div> : <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)' }}>위에서 분야를 누르면 바로 보여요.</div>}
        {data.errs.length ? <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)', marginTop: 4 }}>{native ? '가져오지 못함: ' + data.errs.join(', ') + ' (인터넷 확인)' : (data.errs.filter(e => e !== '환율').length ? '지수·뉴스는 설치형 앱에서 보여요.' : '')}</div> : null}
      </div> : <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>{busy ? '불러오는 중…' : '↻ 를 누르면 오늘 자료를 가져와요.'}</div>}
    </div>
  );
}

// 앱 업데이트 안내 띠: ① 새 화면 받아 둠 → 지금 적용 / 다음에 열 때 자동 ② 폰 기능 바뀐 새 앱 → 업데이트(설치 한 번)
function UpdateBanner() {
  const [st, setSt] = useState(null); const [pct, setPct] = useState(null); const [err, setErr] = useState(''); const [hide, setHide] = useState(false);
  useEffect(() => {
    if (!isNative()) return; noteApplied();
    let busy = false; const run = async (manual) => { if (busy) return; busy = true; try { const r = await checkUpdate(); if (r && r.kind !== 'none') { setSt(r); setHide(false); } else if (manual === true) { setSt({ kind: 'latest' }); setHide(false); setTimeout(() => setHide(true), 2500); } } catch (e) { if (manual === true) { setSt({ kind: 'err', msg: String((e && e.message) || e) }); setHide(false); } } busy = false; };
    const mc = () => run(true); window.addEventListener('mp-check-update', mc);
    const t = setTimeout(run, 2500); const v = () => { if (document.visibilityState === 'visible') run(); };
    document.addEventListener('visibilitychange', v); const iv = setInterval(run, 3 * 3600e3);
    return () => { clearTimeout(t); clearInterval(iv); document.removeEventListener('visibilitychange', v); window.removeEventListener('mp-check-update', mc); };
  }, []);
  if (!st || hide) return null;
  if (st.kind === 'latest' || st.kind === 'err') return <div style={{ padding: '8px 14px', fontSize: 13, background: st.kind === 'err' ? 'rgba(239,68,68,0.18)' : 'rgba(34,197,94,0.16)', color: '#f1f5f9' }}>{st.kind === 'err' ? '업데이트 확인 실패: ' + st.msg : '✓ 최신 버전이에요 (v' + WEB_VERSION + ')'}</div>;
  const box = { display: 'flex', alignItems: 'center', gap: 8, padding: '9px 14px', background: st.kind === 'apk' ? 'rgba(59,130,246,0.18)' : 'rgba(34,197,94,0.16)', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: 13, color: '#f1f5f9' };
  const btn = (bg) => ({ background: bg, border: 'none', color: '#fff', borderRadius: 999, padding: '6px 12px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' });
  if (st.kind === 'web-ready') return (
    <div style={box}><span style={{ flex: 1 }}>✨ 새 화면(v{st.latest.version})을 받아 뒀어요. 다음에 열 때 자동 적용돼요.</span>
      <button style={btn('#16a34a')} onClick={() => applyWebNow(st.id)}>지금 적용</button>
      <button style={{ ...btn('transparent'), color: 'rgba(255,255,255,0.85)' }} onClick={() => setHide(true)}>✕</button></div>);
  return (
    <div style={{ ...box, flexWrap: 'wrap' }}><span style={{ flex: 1, minWidth: 180 }}>📲 새 앱 버전 v{st.apkVer} — 폰 기능이 바뀌어서 한 번 설치가 필요해요.{pct != null ? ' 받는 중 ' + pct + '%' : ''}</span>
      <button style={btn('#3b82f6')} disabled={pct != null && pct < 100} onClick={async () => { setErr(''); setPct(0); try { await installApk(st.latest.apkUrl, setPct); setPct(null); } catch (e) { setPct(null); setErr('설치 화면을 못 열었어요. 처음 한 번은 "이 출처 허용"(MomentPlan)을 켜 주세요. (' + ((e && e.message) || e) + ')'); } }}>{pct != null ? '받는 중…' : '업데이트'}</button>
      <button style={{ ...btn('transparent'), color: 'rgba(255,255,255,0.85)' }} onClick={() => setHide(true)}>나중에</button>
      {err ? <div style={{ width: '100%', fontSize: 12, color: '#fecaca' }}>{err}</div> : null}</div>);
}

/* v588: 뉴스 한 줄 — 제목 누르면 그 자리에서 요약 펼침/접힘, '본문 펼치기'로 기사 본문만 추려 같은 화면에 (저장 안 함) */
function NewsItem({ n }) {
  const [open, setOpen] = useState(false); const [body, setBody] = useState(null);
  /* v592: 기사 글씨 크기 — 이 폰에 기억 */
  const [fs, setFs0] = useState(() => { const v = +localStorage.getItem('mp_news_fs'); return v >= 12 && v <= 30 ? v : 16; }); const setFs = v => { v = Math.max(12, Math.min(30, v)); setFs0(v); try { localStorage.setItem('mp_news_fs', String(v)); } catch {} };
  const p2 = x => String(x).padStart(2, '0'); const tm = n.at && !isNaN(n.at) ? (n.at.getMonth() + 1) + '.' + n.at.getDate() + ' ' + p2(n.at.getHours()) + ':' + p2(n.at.getMinutes()) : '';
  const loadBody = async () => { if (body && body.paras) { setBody(b => ({ ...b, hide: !b.hide })); return; } if (body && body.loading) return; setBody({ loading: true }); try { setBody(await fetchArticle(n.u)); } catch (e) { setBody({ err: 1 }); } };
  const bs = { padding: '6px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.08)', color: '#fff', fontSize: 12.5 };
  const fsBtn = (t, d) => <button onClick={e => { e.stopPropagation(); setFs(fs + d); }} style={{ ...bs, padding: '4px 10px', fontWeight: 700, fontSize: d > 0 ? 15 : 12 }}>{t}</button>;
  return <li data-notr="1" data-nohold="1" style={{ marginBottom: 6 }}>
    <div onClick={() => setOpen(o => !o)} style={{ cursor: 'pointer', color: open ? '#fff' : '#e2e8f0', fontWeight: open ? 700 : 400, lineHeight: 1.45 }}>{n.t} <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)' }}>{open ? '▴' : '▾'}</span></div>
    {open ? <div style={{ margin: '6px 0 8px', padding: '9px 11px', background: 'rgba(255,255,255,0.06)', borderRadius: 9, fontSize: Math.max(12, fs - 1.5), lineHeight: 1.65 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}><div style={{ flex: 1, fontSize: 11.5, color: 'rgba(255,255,255,0.75)' }}>{[n.src, tm].filter(Boolean).join(' · ')}</div>{fsBtn('A−', -2)}<span style={{ fontSize: 11, color: 'rgba(255,255,255,0.8)', minWidth: 22, textAlign: 'center' }}>{fs}</span>{fsBtn('A＋', 2)}</div>
      {n.img && !(body && body.paras && !body.hide) ? <img src={n.img} style={{ display: 'block', maxWidth: '100%', borderRadius: 6, marginBottom: 6 }} /> : null}
      {n.d ? <div style={{ color: 'rgba(255,255,255,0.92)' }}>{n.d}</div> : <div style={{ color: 'rgba(255,255,255,0.75)' }}>{tr('요약이 없는 기사예요 — 본문 펼치기를 눌러 보세요')}</div>}
      <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}><button onClick={loadBody} style={bs}>{body && body.loading ? tr('불러오는 중…') : (body && body.paras && !body.hide) ? tr('📖 본문 접기') : tr('📖 본문 펼치기')}</button><button onClick={() => openInApp(n.u)} style={bs}>{tr('원문 열기 ↗')}</button></div>
      {body && body.err ? <div style={{ marginTop: 6, color: '#fcd34d', fontSize: 12.5 }}>{tr('본문을 가져오지 못했어요 — 원문 열기로 보세요')}</div> : null}
      {body && body.paras && !body.hide ? <div style={{ marginTop: 10, fontSize: fs, lineHeight: 1.8, color: '#f1f5f9', wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>{body.img ? <img src={body.img} style={{ display: 'block', maxWidth: '100%', borderRadius: 6, marginBottom: 8 }} /> : null}{body.paras.map((p, k) => <p key={k} style={{ margin: '0 0 10px' }}>{p}</p>)}<div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.7)' }}>{tr('출처')}: {n.src || '원문'} — {tr('원문 열기로 전체 기사·사진 보기')}</div><button onClick={() => setBody(b => ({ ...b, hide: true }))} style={{ ...bs, marginTop: 8 }}>{tr('📖 본문 접기')}</button></div> : null}
    </div> : null}
  </li>;
}
// 뉴스·링크를 앱 안에서 열기: 설치형 앱은 앱 위에 겹쳐 뜨는 브라우저 창(크롬 맞춤 탭) → 닫기(✕)/뒤로가기 하면 바로 앱으로 돌아옴
async function openInApp(url) {
  try { if (isNative()) { await Browser.open({ url, toolbarColor: '#111827', presentationStyle: 'popover' }); return; } } catch {}
  try { window.open(url, '_blank', 'noopener'); } catch {}
}


/* v587: 설정 창 — 1단계: 화면 크기(확대·축소). 알림·뉴스 등은 다음 단계 */
/* v656: 같은 와이파이의 PC와 바로 연결 — PC 앱 '💾 저장 방식' 창 아래 '📱 폰 연결'에 나오는 주소·번호를 넣음 */
function GoogBox({ b }) {
  const [c, setC] = useState(googCfg()); const [msg, setMsg] = useState('');
  const last = Number(localStorage.getItem('mp_goog_last') || 0);
  return <>
    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)', lineHeight: 1.6, marginBottom: 8 }}>{tr('PC 앱이 내 구글 드라이브에 올려 둔 자료를 어디서나 받아요. MomentPlan이 만든 파일만 보고, 다른 드라이브 파일은 못 봐요. PC 앱에서도 같은 구글 계정으로 연결해 주세요.')}</div>
    {c ? <div style={{ fontSize: 13, color: '#86efac', marginBottom: 6 }}>{tr('연결됨')}{c.email ? ' · ' + c.email : ''}</div> : null}
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{!c ? b(tr('구글로 로그인'), async () => { setMsg(tr('브라우저에서 구글 로그인을 마쳐 주세요')); const r = await googLogin(); if (r && r.ok) { setC(googCfg()); setMsg(tr('연결됐어요 ✓')); window.dispatchEvent(new Event('mp-lan-changed')); } else setMsg(tr('연결하지 못했어요') + (r && r.err ? ' (' + r.err + ')' : '')); }, false, 'gin') : <>{b(tr('지금 새로 받기'), async () => { setMsg(tr('받는 중…')); const d = await googPull(); setMsg(d && !d._none ? tr('받았어요 ✓') : d && d._none ? tr('아직 PC가 올린 자료가 없어요') : tr('받지 못했어요')); window.dispatchEvent(new Event('mp-lan-changed')); }, false, 'gnow')}{b(tr('연결 끊기'), () => { googLogout(); setC(null); setMsg(tr('연결을 끊었어요')); }, false, 'gout')}</>}</div>
    {msg ? <div style={{ fontSize: 12.5, marginTop: 6, color: '#fcd34d' }}>{msg}</div> : null}
    {c && last ? <div style={{ fontSize: 12, marginTop: 4, color: 'rgba(255,255,255,0.8)' }}>{tr('마지막으로 받은 시각')}: {new Date(last).toLocaleString()}</div> : null}
  </>;
}
function LanBox({ b }) {
  const c0 = lanCfg() || {}; const [addr, setAddr] = useState(c0.addr || ''); const [code, setCode] = useState(c0.code || ''); const [msg, setMsg] = useState(''); const [on, setOn] = useState(!!lanCfg());
  const inp = { fontSize: 15, padding: '7px 9px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.3)', background: '#151a22', color: '#fff', width: '100%', boxSizing: 'border-box' };
  const last = Number(localStorage.getItem('mp_lan_last') || 0);
  const test = async () => { setMsg(tr('확인 중…')); const r = await lanPing({ addr, code }); if (r && r.ok) { setLanCfg({ addr: addr.trim(), code: code.trim() }); setOn(true); setMsg(tr('연결됐어요 ✓') + (r.name ? ' · ' + r.name : '')); window.dispatchEvent(new Event('mp-lan-changed')); } else if (r && r._err === 'code') setMsg(tr('연결 번호가 맞지 않아요')); else setMsg(tr('PC를 찾지 못했어요 — 같은 와이파이인지, PC 앱에서 폰 연결을 켰는지 확인해 주세요')); };
  return <>
    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)', lineHeight: 1.6, marginBottom: 8 }}>{tr('회사·집 와이파이 안에서 PC 앱의 자료를 바로 받아요. 우리 서버를 거치지 않아요. 밖에서는 마지막으로 받은 내용이 보여요.')}</div>
    <div style={{ fontSize: 13, margin: '4px 0' }}>{tr('PC 주소')}</div>
    <input value={addr} onChange={e => setAddr(e.target.value)} placeholder="192.168.0.12:47800" inputMode="url" style={inp} />
    <div style={{ fontSize: 13, margin: '8px 0 4px' }}>{tr('연결 번호 (6자리)')}</div>
    <input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" inputMode="numeric" style={inp} />
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{b(tr('연결하기'), test, false, 'lant')}{on ? b(tr('연결 끊기'), () => { setLanCfg(null); setOn(false); setMsg(tr('연결을 끊었어요')); window.dispatchEvent(new Event('mp-lan-changed')); }, false, 'lanx') : null}</div>
    {msg ? <div style={{ fontSize: 12.5, marginTop: 6, color: '#fcd34d' }}>{msg}</div> : null}
    {on && last ? <div style={{ fontSize: 12, marginTop: 4, color: 'rgba(255,255,255,0.8)' }}>{tr('마지막으로 받은 시각')}: {new Date(last).toLocaleString()}</div> : null}
  </>;
}
function SettingsPanel({ teamCalOn, setTeamCalOn, teamCount, zoom, setZoom, lang, setLang, timerOn, setTimerOn, user, onPull, onClose }) {
  const b = (t, fn, on, k) => <button key={k || t} onClick={fn} style={{ minWidth: 44, padding: '8px 11px', borderRadius: 10, border: '1px solid ' + (on ? '#38bdf8' : 'rgba(255,255,255,0.25)'), background: on ? 'rgba(56,189,248,0.25)' : 'rgba(255,255,255,0.06)', color: '#fff', fontSize: 14, fontWeight: on ? 700 : 400 }}>{t}</button>;
  const sec = (title, kids) => <div style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 14 }}><div style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 9 }}>{tr(title)}</div>{kids}</div>;
  const row = (lab, kids) => <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', margin: '6px 0' }}><span style={{ minWidth: 110, fontSize: 13, color: 'rgba(255,255,255,0.85)' }}>{tr(lab)}</span>{kids}</div>;
  const [bc, setBc] = useState(loadBriefCfg()); const updBc = p => { const n = { ...bc, ...p }; setBc(n); saveBriefCfg(n); };
  const [offs, setOffs] = useState(remOffsets()); const togOff = o => { const n = offs.includes(o) ? offs.filter(x => x !== o) : offs.concat([o]).sort((a, c) => c - a); setOffs(n); try { localStorage.setItem('mp_rem_offs', JSON.stringify(n)); } catch {} window.dispatchEvent(new Event('mp-rem-cfg')); };
  const [pm, setPm] = useState('');
  const src = newsSrcOf(bc);
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#0b0e16', zIndex: 90, display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', paddingTop: 'max(12px, env(safe-area-inset-top))', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <b style={{ flex: 1, fontSize: 16 }}>{tr('⚙ 설정')}</b>
        <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.8)', fontSize: 20 }}>✕</button>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {sec('🔍 화면 크기 (글씨·단추 모두)', <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{b('－', () => setZoom(zoom - 10), false, 'zm')}<b style={{ minWidth: 64, textAlign: 'center', fontSize: 18 }}>{zoom}%</b>{b('＋', () => setZoom(zoom + 10), false, 'zp')}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>{[90, 100, 115, 130, 150].map(z => b(z + '%', () => setZoom(z), zoom === z, 'z' + z))}</div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 8, lineHeight: 1.5 }}>{tr('앱 전체가 같은 비율로 커지고 작아져요. 이 폰에만 기억돼요.')}</div>
        </>)}
        {sec('🌐 언어', <>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{LANGS.map(([k, nm]) => b(nm, () => setLang(k), lang === k, 'lg' + k))}</div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 8, lineHeight: 1.5 }}>{tr('선택한 언어로 보여요. (직접 쓴 일정·메모와 한국어 뉴스는 그대로)')}</div>
        </>)}
        {sec('🏢 팀', <>
          {row('팀 일정 보기', <>{b(tr('켜짐'), () => setTeamCalOn(true), !!teamCalOn, 'tcon')}{b(tr('꺼짐'), () => setTeamCalOn(false), !teamCalOn, 'tcoff')}</>)}
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', lineHeight: 1.5 }}>{teamCount ? tr('내가 속한 팀의 일정을 달력에 🏢 표시로 같이 보여요.') : tr('아직 팀이 없어요 — 관리자에게 이메일 초대를 받고, 그 이메일로 로그인하세요')}</div>
        </>)}
        {sec('🔔 알림', <>
          {row('아침 브리핑 알림', <>{b(tr('켜짐'), () => updBc({ on: true }), !!bc.on, 'bon')}{b(tr('꺼짐'), () => updBc({ on: false }), !bc.on, 'boff')}</>)}
          {row('알림 시간', <input type="time" value={bc.time || '06:30'} onChange={e => updBc({ time: e.target.value })} style={{ fontSize: 15, padding: '6px 8px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.3)', background: '#151a22', color: '#fff' }} />)}
          {row('D-Day 미리 알림', <>{[30, 14, 7, 3, 1, 0].map(o => b(o === 0 ? tr('당일') : daysBeforeL(o), () => togOff(o), offs.includes(o), 'o' + o))}</>)}
          {row('PC 타이머·알람을 폰으로도 알림', <>{b(tr('켜짐'), () => setTimerOn(true), timerOn, 'ton')}{b(tr('꺼짐'), () => setTimerOn(false), !timerOn, 'toff')}</>)}
        </>)}
        {sec('☁ 동기화', <>
          <div style={{ fontSize: 13, marginBottom: 8, color: user ? '#86efac' : '#fcd34d' }}>{user ? tr('로그인됨') + (user.email ? ' · ' + String(user.email).replace(/^(.{2}).*(@.*)$/, '$1***$2') : '') : tr('로그인 안 됨 — 위 ☁ 로그인')}</div>
          {user ? b(pm || tr('지금 새로 받기'), async () => { setPm(tr('받는 중…')); const ok = await onPull(); setPm(ok ? tr('받았어요 ✓') : '실패'); setTimeout(() => setPm(''), 2000); }, false, 'pull') : null}
        </>)}
        {sec('💻 PC와 바로 연결 (같은 와이파이)', <LanBox b={b} />)}
        {sec('☁ 구글 드라이브로 연결 (밖에서도)', <GoogBox b={b} />)}
        {sec('📰 뉴스', <>
          {row('언론사', <>{Object.keys(NEWS_SRC).map(k => b(tr(NEWS_SRC[k]) + (k === 'yna' ? ' ' + tr('(추천)') : ''), () => updBc({ newsSrc: k }), src === k, 'src' + k))}</>)}
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', lineHeight: 1.6 }}>연합뉴스는 국가 기간 뉴스통신사라 해설·주장보다 사실을 짧게 전하는 기사가 대부분이에요(완전히 중립인 언론사는 없어요). 기사마다 요약이 있고 앱 안에서 본문을 펼쳐 읽을 수 있어요. 과학·관심 키워드는 구글 뉴스로 찾아요.</div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 6 }}>{tr('분야·기사 수·관심 키워드는 오늘 탭 브리핑 카드의 ⚙에서 바꿔요.')}</div>
        </>)}
        {sec('ℹ 앱 정보', <button onClick={() => { onClose(); window.dispatchEvent(new Event('mp-check-update')); }} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: 14 }}>{tr('업데이트 확인')}</button>)}
        {sec('🔗 앱 주소 (설치·공유용)', <>{[['📲 폰 앱 설치 파일 (안드로이드)', 'https://github.com/buglow2/doodle-day-buddy/releases/latest/download/MomentPlan-Android.apk'], ['💻 PC 설치 파일 (윈도우)', 'https://github.com/buglow2/doodle-day-buddy/releases/latest/download/MomentPlan-PC-Setup.exe'], ['🌐 웹으로 보기 (설치 없이)', 'https://momentplan-buglow-2026.surge.sh']].map(([lab, url]) => <div key={url} data-applink="1" style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 13, marginBottom: 4 }}>{tr(lab)}</div>
          <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.8)', wordBreak: 'break-all', marginBottom: 5 }}>{url}</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{b(tr('열기'), () => openInApp(url), false, 'o' + url)}{b(tr('주소 복사'), async () => { try { await navigator.clipboard.writeText(url); alert(tr('주소를 복사했어요 — 카톡·문자에 붙여넣기 하세요')); } catch { window.prompt(tr('아래 주소를 복사하세요'), url); } }, false, 'c' + url)}{typeof navigator !== 'undefined' && navigator.share ? b(tr('📤 공유'), () => navigator.share({ title: 'MomentPlan', url }).catch(() => {}), false, 's' + url) : null}</div>
        </div>)}<div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', lineHeight: 1.5 }}>{tr('폰 앱 설치 파일은 처음 한 번만 받으면 돼요. 그다음부터는 앱이 알아서 업데이트해요.')}</div></>)}
      </div>
    </div>
  );
}

/* v658: 그림·도면 크게 보기 — 두 손가락 벌려 확대/좁혀 축소, 한 손가락으로 끌어 옮기기, 두 번 톡 = 2.5배 ↔ 원래, ＋ − ⟲ 단추, ✕로 닫기 (예전엔 확대·이동이 안 돼서 가운데만 보이고 좌우가 잘렸음) */
function ZoomView({ src, onClose, extra, wm }) {
  const [t, setT] = React.useState({ s: 1, x: 0, y: 0 }); const tR = React.useRef(t); tR.current = t; const box = React.useRef(null); const g = React.useRef(null); const lastTap = React.useRef(0);
  const clampS = v => Math.max(1, Math.min(8, v));
  const setZ = (s, px, py) => { const c = tR.current; const ns = clampS(s); if (ns === 1) { setT({ s: 1, x: 0, y: 0 }); return; } px = px || 0; py = py || 0; setT({ s: ns, x: px - (px - c.x) * (ns / c.s), y: py - (py - c.y) * (ns / c.s) }); };
  React.useEffect(() => { const el = box.current; if (!el) return; const rel = (cx, cy) => { const r = el.getBoundingClientRect(); return [cx - r.left - r.width / 2, cy - r.top - r.height / 2]; };
    const ts = e => { const T = e.touches; const c = tR.current; if (T.length >= 2) { const dx = T[0].clientX - T[1].clientX, dy = T[0].clientY - T[1].clientY; const [mx, my] = rel((T[0].clientX + T[1].clientX) / 2, (T[0].clientY + T[1].clientY) / 2); g.current = { m: 'pinch', d0: Math.hypot(dx, dy) || 1, s0: c.s, x0: c.x, y0: c.y, mx, my }; } else if (T.length === 1) { const now = Date.now(); if (now - lastTap.current < 280) { const [px, py] = rel(T[0].clientX, T[0].clientY); lastTap.current = 0; if (c.s > 1.05) setT({ s: 1, x: 0, y: 0 }); else setZ(2.5, px, py); g.current = null; return; } lastTap.current = now; g.current = { m: 'pan', sx: T[0].clientX, sy: T[0].clientY, x0: c.x, y0: c.y }; } };
    const tm = e => { const G = g.current; if (!G) return; e.preventDefault(); const T = e.touches; if (G.m === 'pinch' && T.length >= 2) { const d = Math.hypot(T[0].clientX - T[1].clientX, T[0].clientY - T[1].clientY); const ns = clampS(G.s0 * d / G.d0); const [mx, my] = rel((T[0].clientX + T[1].clientX) / 2, (T[0].clientY + T[1].clientY) / 2); setT({ s: ns, x: mx - (G.mx - G.x0) * (ns / G.s0), y: my - (G.my - G.y0) * (ns / G.s0) }); } else if (G.m === 'pan' && T.length === 1) { setT(c => ({ ...c, x: G.x0 + T[0].clientX - G.sx, y: G.y0 + T[0].clientY - G.sy })); } };
    const te = e => { if (e.touches.length === 0) { g.current = null; if (tR.current.s <= 1.01) setT({ s: 1, x: 0, y: 0 }); } else if (e.touches.length === 1 && g.current && g.current.m === 'pinch') { const c = tR.current; g.current = { m: 'pan', sx: e.touches[0].clientX, sy: e.touches[0].clientY, x0: c.x, y0: c.y }; } };
    const wh = e => { e.preventDefault(); const [px, py] = rel(e.clientX, e.clientY); setZ(tR.current.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), px, py); };
    let md = null; const mdn = e => { md = { sx: e.clientX, sy: e.clientY, x0: tR.current.x, y0: tR.current.y }; }; const mmv = e => { if (!md) return; setT(c => ({ ...c, x: md.x0 + e.clientX - md.sx, y: md.y0 + e.clientY - md.sy })); }; const mup = () => { md = null; };
    el.addEventListener('touchstart', ts, { passive: false }); el.addEventListener('touchmove', tm, { passive: false }); el.addEventListener('touchend', te); el.addEventListener('touchcancel', te); el.addEventListener('wheel', wh, { passive: false }); el.addEventListener('mousedown', mdn); window.addEventListener('mousemove', mmv); window.addEventListener('mouseup', mup);
    return () => { el.removeEventListener('touchstart', ts); el.removeEventListener('touchmove', tm); el.removeEventListener('touchend', te); el.removeEventListener('touchcancel', te); el.removeEventListener('wheel', wh); el.removeEventListener('mousedown', mdn); window.removeEventListener('mousemove', mmv); window.removeEventListener('mouseup', mup); }; }, []);
  const bt = (lab, fn) => <button onClick={e => { e.stopPropagation(); fn(); }} style={{ minWidth: 44, height: 40, borderRadius: 10, border: '1px solid rgba(255,255,255,0.3)', background: 'rgba(30,36,50,0.9)', color: '#fff', fontSize: 18, fontWeight: 700 }}>{lab}</button>;
  return <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.94)', display: 'flex', flexDirection: 'column' }}>
    <div style={{ display: 'flex', gap: 6, padding: '8px 10px', paddingTop: 'max(8px, env(safe-area-inset-top))', alignItems: 'center' }}>{bt('－', () => setZ(tR.current.s / 1.5))}<span style={{ color: '#fff', minWidth: 52, textAlign: 'center', fontSize: 14 }}>{Math.round(t.s * 100)}%</span>{bt('＋', () => setZ(tR.current.s * 1.5))}{bt('⟲', () => setT({ s: 1, x: 0, y: 0 }))}<span style={{ flex: 1 }} />{bt('✕', onClose)}</div>
    <div ref={box} style={{ flex: 1, overflow: 'hidden', position: 'relative', touchAction: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'relative', transform: 'translate(' + t.x + 'px,' + t.y + 'px) scale(' + t.s + ')', transformOrigin: 'center center', willChange: 'transform' }} onContextMenu={wm ? (e => e.preventDefault()) : undefined}><img src={src} draggable={false} style={{ display: 'block', maxWidth: '100vw', maxHeight: 'calc(100vh - 120px)', objectFit: 'contain', background: '#fff', userSelect: 'none' }} />{wm}</div>
    </div>
    <div style={{ display: 'flex', justifyContent: 'center', gap: 8, padding: 8, paddingBottom: 'max(8px, env(safe-area-inset-bottom))', alignItems: 'center' }}><span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12 }}>{tr('두 손가락으로 확대 · 끌어서 이동 · 두 번 톡 = 확대/원래')}</span>{extra}</div>
  </div>;
}

/* v573: PC 메모의 그림 줄(![이미지](ddbimg:날짜|지문)) → 클라우드 사진 보관함에서 받아 그림으로 */
const IMG_RE = /^\s*!\[[^\]]*\]\(ddbimg:([^)\s]+)\)\s*$/;
const _imgCache = {};
function PhoneImg({ k }) {
  const [url, setUrl] = useState(_imgCache[k] || null); const [err, setErr] = useState(false); const [big, setBig] = useState(false);
  useEffect(() => { let on = true; if (_imgCache[k]) { setUrl(_imgCache[k]); return; } (async () => { try { const u = await currentUser(); if (!u) { setErr(true); return; } const i = k.indexOf('|'); const path = u.id + '/' + k.slice(0, i) + '/' + k.slice(i + 1).replace(/[^a-z0-9_]/gi, '_') + '.webp'; const { data, error } = await sb.storage.from('photos').download(path); if (error || !data) { if (on) setErr(true); return; } const ou = URL.createObjectURL(data); _imgCache[k] = ou; if (on) setUrl(ou); } catch (e) { if (on) setErr(true); } })(); return () => { on = false; }; }, [k]);
  if (!url) return <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', padding: '8px 0' }}>{err ? '🖼 그림을 아직 못 받았어요 (PC가 클라우드에 올린 뒤 보여요)' : '🖼 그림 불러오는 중…'}</div>;
  return <>
    <img src={url} onClick={() => setBig(true)} style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 8, margin: '6px 0' }} />
    {big ? <ZoomView src={url} onClose={() => setBig(false)} /> : null}
  </>;
}
/* v582: PC 메모 서식 줄(<p style="text-align:…">굵게·색…</p>) — 허용된 태그·스타일만 남겨서 보여 줌 */
const FMT_RE = /^<p(?: style="([^"]*)")?>([\s\S]*)<\/p>$/;
const escH = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function sanNode(n) { if (n.nodeType === 3) return escH(n.nodeValue); if (n.nodeType !== 1) return ''; const inner = Array.prototype.map.call(n.childNodes, sanNode).join(''); const tg = n.tagName; if (tg === 'B' || tg === 'STRONG') return '<b>' + inner + '</b>'; if (tg === 'I' || tg === 'EM') return '<i>' + inner + '</i>'; if (tg === 'U') return '<u>' + inner + '</u>'; if (tg === 'S') return '<s>' + inner + '</s>'; if (tg === 'SPAN') { const st = String(n.getAttribute('style') || ''); const ok = []; const g = re => { const m = st.match(re); return m ? m[1].trim() : ''; }; const c = g(/(?:^|;)\s*color\s*:\s*([^;]+)/i); if (/^(#[0-9a-f]{3,8}|rgba?\([\d\s.,]+\)|[a-z]+)$/i.test(c)) ok.push('color:' + c); const b = g(/background-color\s*:\s*([^;]+)/i); if (/^(#[0-9a-f]{3,8}|rgba?\([\d\s.,]+\)|[a-z]+)$/i.test(b)) ok.push('background-color:' + b); const f = g(/font-size\s*:\s*([^;]+)/i); if (/^\d+(\.\d+)?(em|px|%)$/.test(f)) ok.push('font-size:' + f); if (/bold/.test(g(/font-weight\s*:\s*([^;]+)/i))) ok.push('font-weight:bold'); return ok.length ? '<span style="' + ok.join(';') + '">' + inner + '</span>' : inner; } return inner; }
function fmtLineHtml(l) { const m = String(l || '').match(FMT_RE); if (!m) return null; const al = ((m[1] || '').match(/text-align\s*:\s*(center|right|justify)/i) || [])[1] || ''; let h = ''; try { const t = document.createElement('template'); t.innerHTML = m[2]; h = Array.prototype.map.call(t.content.childNodes, sanNode).join(''); } catch (e) { h = escH(m[2].replace(/<[^>]*>/g, '')); } return '<div' + (al ? ' style="text-align:' + al + '"' : '') + '>' + (h || '<br>') + '</div>'; }
const linePlain = l => { const m = String(l || '').match(FMT_RE); return m ? m[2].replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&') : String(l || ''); };
function MemoBody({ text }) {
  const out = []; let buf = [];
  const flush = () => { if (buf.length) { const t = buf.join('\n'); if (t.trim()) out.push(buf.some(l => FMT_RE.test(l)) ? <div key={'t' + out.length} style={{ whiteSpace: 'pre-wrap' }} dangerouslySetInnerHTML={{ __html: buf.map(l => fmtLineHtml(l) || '<div>' + (l ? escH(l) : '<br>') + '</div>').join('') }} /> : <div key={'t' + out.length} style={{ whiteSpace: 'pre-wrap' }}>{t}</div>); buf = []; } };
  String(text || '').split('\n').forEach(l => { const m = l.match(IMG_RE); if (m) { flush(); out.push(<PhoneImg key={'i' + out.length} k={m[1]} />); } else buf.push(l); });
  flush();
  return <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.88)', marginTop: 6, lineHeight: 1.55 }}>{out}</div>;
}

/* v596: PC 도면집 보기 — 이름 규칙으로 묶기(언더바 앞 / 겹치는 앞부분), 정렬·찾기, 묶음을 펼칠 때만 그림을 받음, 눌러서 크게 */
function dwgGroups(list) {
  const base = n => String(n).replace(/\.[^.]+$/, ''); const out = {}; const rest = []; const put = (k, x) => { (out[k] = out[k] || []).push(x); };
  list.forEach(x => { const b = base(x.n); const i = b.indexOf('_'); if (i > 0) put(b.slice(0, i).trim() || '기타', x); else rest.push(x); });
  const tok = b => b.split(/(?<=[-\s.])/); const used = new Set();
  rest.forEach(x => { if (used.has(x)) return; const t = tok(base(x.n)); for (let k = t.length - 1; k >= 1; k--) { const pre = t.slice(0, k).join(''); const mates = rest.filter(m => !used.has(m) && base(m.n).startsWith(pre)); if (mates.length >= 2) { const key = pre.replace(/[-\s.]+$/, '') || '기타'; mates.forEach(m => { used.add(m); put(key, m); }); return; } } });
  rest.forEach(x => { if (!used.has(x)) put('기타', x); });
  return Object.keys(out).sort((a, b) => a === '기타' ? 1 : b === '기타' ? -1 : a.localeCompare(b, 'ko', { numeric: true })).map(k => ({ key: k, items: out[k] }));
}
/* v599: 폰 팀 문서함·팀 사진 — 팀원 모두 같은 내용. 문서는 눌러서 내려받기/열기, 사진은 날짜별·눌러 크게, '📷 찍어서 올리기'(권한 '사진') */
/* v604: 🗓 근태 (폰) — 신청·내 연차·결재함·메시지·공용 양식·우리 부서(보기). 직원 정보·근태 설정은 PC에서 */
const HR_KINDS = [['annual', '연차'], ['half_am', '오전 반차'], ['half_pm', '오후 반차'], ['quarter', '반반차(2시간)'], ['sick', '병가'], ['overtime', '야근'], ['holiday', '특근(휴일 근무)'], ['other', '기타(공가·경조 등)']];
const hrKind = k => tr((HR_KINDS.find(x => x[0] === k) || [k, k])[1]);
const HR_ST = { pending: ['⏳ 결재 중', '#f59e0b'], approved: ['✅ 승인', '#22c55e'], rejected: ['⛔ 반려', '#ef4444'], cancelled: ['↩ 취소', '#94a3b8'] };
const hrHours = k => k === 'overtime' || k === 'holiday';
const hrFixed = k => k === 'half_am' || k === 'half_pm' ? 0.5 : k === 'quarter' ? 0.25 : null;
const hrName = (uid, ppl, email) => { const p = (ppl || []).find(x => x.user_id === uid); return (p && (p.name || String(p.email || '').split('@')[0])) || String(email || '').split('@')[0] || '?'; };
const hrWho = (s, ppl) => s.who === 'dept' ? tr('부서 관리자') : s.who === 'hr' ? tr('인사담당') : s.who === 'owner' ? tr('대표') : String(s.who || '').startsWith('user:') ? hrName(String(s.who).slice(5), ppl) : String(s.who || '');
const hrErr = e => { const m = String((e && (e.message || e.error)) || e || ''); return /NO_PERM|row-level|policy|permission/i.test(m) ? tr('권한이 없어요') : /NOT_PENDING/.test(m) ? tr('이미 처리된 건이에요') : /does not exist|schema cache|Could not find the function|relation/i.test(m) ? tr('서버 설정이 아직이에요 (관리자 PC에서 설정 필요)') : m; };
const hrAmt = l => hrHours(l.kind) ? (Number(l.hours) || 0) + 'h' : (Number(l.days) || 0) + tr('일');
const hrDates = l => l.end_date && l.end_date !== l.start_date ? l.start_date.slice(5) + ' ~ ' + l.end_date.slice(5) : l.start_date.slice(5);
function hrWorkDays(a, b) { if (!a || !b || b < a) return 0; let n = 0; const d = new Date(a + 'T00:00:00'), e = new Date(b + 'T00:00:00'); for (let i = 0; d <= e && i < 400; i++) { const w = d.getDay(); if (w !== 0 && w !== 6) n++; d.setDate(d.getDate() + 1); } return n; }
function HrPhone() {
  const [teams, setTeams] = useState(null); const [tid, setTid] = useState(null); const [uid, setUid] = useState(null); const [sub, setSub] = useState('req');
  const [me, setMe] = useState(null); const [ppl, setPpl] = useState([]); const [leaves, setLeaves] = useState([]); const [todo, setTodo] = useState([]); const [msgs, setMsgs] = useState([]); const [forms, setForms] = useState([]); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const td = new Date(); const tds = td.getFullYear() + '-' + String(td.getMonth() + 1).padStart(2, '0') + '-' + String(td.getDate()).padStart(2, '0');
  const [f, setF] = useState({ kind: 'annual', start: tds, end: tds, days: 1, hours: 2, reason: '' }); const [memo, setMemo] = useState({}); const [rep, setRep] = useState({}); const [open1, setOpen1] = useState(null);
  const load = async (t0) => { setErr(''); try { const u = await currentUser(); setUid(u && u.id); const ts = await myTeams(); setTeams(ts); if (!ts.length) return; const t = t0 || (tid && ts.some(x => x.team_id === tid) ? tid : ts[0].team_id); if (t !== tid) setTid(t); const [m, p, l, tdo, ms, fo] = await Promise.all([hrRpc('hr_me', { p_team: t }), hrRpc('hr_people', { p_team: t }), hrLeaves(t), hrRpc('hr_todo', { p_team: t }), hrMsgs(t), teamItems(t, 'hrform').catch(() => [])]); setMe(m); setPpl(Array.isArray(p) ? p : []); setLeaves(l); setTodo(Array.isArray(tdo) ? tdo : []); setMsgs(ms); setForms(fo); } catch (e) { setErr(hrErr(e)); } };
  useEffect(() => { load(); }, []);
  useEffect(() => { if (!tid) return; return subscribeHr(tid, () => load(tid)); }, [tid]);
  useEffect(() => { const fx = hrFixed(f.kind); if (fx != null) setF(x => ({ ...x, days: fx, end: x.start })); else if (!hrHours(f.kind)) setF(x => ({ ...x, days: hrWorkDays(x.start, x.end) })); }, [f.kind, f.start, f.end]);
  useEffect(() => { if (sub !== 'msg' || !me || !me.unread || !tid) return; hrRpc('hr_read_msgs', { p_team: tid }).then(() => load(tid), () => {}); }, [sub, me && me.unread]);
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) alert(ok); await load(tid); } catch (e) { alert(hrErr(e)); } setBusy(false); };
  const box = { background: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: '10px 12px', marginBottom: 8 };
  const small = { fontSize: 12, color: 'rgba(255,255,255,0.8)' };
  const inS = { fontSize: 15, padding: '8px 9px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.3)', background: '#151a22', color: '#fff', colorScheme: 'dark' };
  const bS = (on, c) => ({ padding: '9px 12px', borderRadius: 9, border: '1px solid ' + (c || (on ? '#38bdf8' : 'rgba(255,255,255,0.25)')), background: on ? 'rgba(56,189,248,0.22)' : 'rgba(255,255,255,0.06)', color: '#fff', fontSize: 14 });
  const chip = st => { const s = HR_ST[st] || [st, '#94a3b8']; return <span style={{ fontSize: 12, padding: '1px 7px', borderRadius: 10, border: '1px solid ' + s[1], color: s[1], whiteSpace: 'nowrap' }}>{tr(s[0])}</span>; };
  const chain = l => <div style={small}>{(l.steps || []).map((s, i) => (i ? ' → ' : '') + hrWho(s, ppl) + ' ' + (s.ok === true ? '✅' : s.ok === false ? '⛔' + (s.memo ? ' “' + s.memo + '”' : '') : (l.status === 'pending' && i === l.step ? '⏳' : '·'))).join('')}</div>;
  if (teams && !teams.length) return <div style={{ padding: 16, ...small }}>{tr('아직 팀이 없어요 — 관리자에게 이메일 초대를 받고, 그 이메일로 로그인하세요')}</div>;
  if (err) return <div style={{ padding: 16, fontSize: 14, color: '#fde68a' }}>🗓 {err}</div>;
  if (!me) return <div style={{ padding: 16, ...small }}>{tr('불러오는 중…')}</div>;
  const myP = ppl.find(p => p.user_id === uid); const bal = myP && myP.bal; const canStaff = me.is_admin || me.dept_admin;
  const tabs = [['req', tr('✍ 신청')], ['todo', tr('✅ 결재') + (todo.length ? ' ' + todo.length : '')], ['msg', tr('💬 메시지') + (me.unread ? ' ' + me.unread : '')], ['forms', tr('📄 양식')]].concat(canStaff ? [['staff', tr('👥 직원')]] : []);
  let body = null;
  if (sub === 'req') {
    const mine = leaves.filter(l => l.user_id === uid);
    const submit = () => { const h = hrHours(f.kind); if (h ? !(Number(f.hours) > 0) : !(Number(f.days) > 0)) { alert(tr('일수·시간을 확인해 주세요')); return; } run(() => hrRpc('hr_request', { p_team: tid, p_kind: f.kind, p_start: f.start, p_end: h || hrFixed(f.kind) != null ? f.start : (f.end < f.start ? f.start : f.end), p_days: h ? 0 : Number(f.days), p_hours: h ? Number(f.hours) : 0, p_reason: f.reason.trim() }), tr('📨 신청했어요')).then(() => setF(x => ({ ...x, reason: '' }))); };
    body = <>
      <div data-hrbal="1" style={{ ...box, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.4)' }}>
        {!bal || bal.total == null ? <div style={{ fontSize: 14 }}>{tr('🌴 입사일이 아직 등록되지 않았어요 — 인사담당에게 요청하세요')}</div> : <>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}><b style={{ fontSize: 15 }}>{tr('🌴 남은 연차')}</b><b style={{ fontSize: 26, color: '#4ade80' }}>{bal.remain}</b><span>{tr('일')}</span></div>
          <div style={small}>{tr('발생') + ' ' + bal.granted + (Number(bal.adjust) ? ' (' + (bal.adjust > 0 ? '+' : '') + bal.adjust + ')' : '') + ' · ' + tr('사용') + ' ' + bal.used + ' · ' + tr('결재 중') + ' ' + bal.pending + ' · ' + bal.from + ' ~ ' + bal.to}</div>
        </>}
      </div>
      <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <select data-hrkind="1" value={f.kind} onChange={e => setF(x => ({ ...x, kind: e.target.value }))} style={inS}>{HR_KINDS.map(k => <option key={k[0]} value={k[0]}>{tr(k[1])}</option>)}</select>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input data-hrstart="1" type="date" value={f.start} onChange={e => setF(x => ({ ...x, start: e.target.value, end: x.end < e.target.value ? e.target.value : x.end }))} style={{ ...inS, flex: 1, minWidth: 0 }} />{hrHours(f.kind) || hrFixed(f.kind) != null ? null : <>~<input data-hrend="1" type="date" value={f.end} onChange={e => setF(x => ({ ...x, end: e.target.value }))} style={{ ...inS, flex: 1, minWidth: 0 }} /></>}</div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>{hrHours(f.kind) ? <><input type="number" step="0.5" value={f.hours} onChange={e => setF(x => ({ ...x, hours: e.target.value }))} style={{ ...inS, width: 80 }} />{tr('시간')}</> : <><input data-hrdays="1" type="number" step="0.25" value={f.days} disabled={hrFixed(f.kind) != null} onChange={e => setF(x => ({ ...x, days: e.target.value }))} style={{ ...inS, width: 80 }} />{tr('일')} <span style={small}>{tr('(주말 빼고 자동 — 공휴일은 직접 빼 주세요)')}</span></>}</div>
        <input data-hrreason="1" value={f.reason} onChange={e => setF(x => ({ ...x, reason: e.target.value }))} placeholder={tr('사유 (예: 가족 행사, 납기 대응)')} style={inS} />
        <button data-hrsubmit="1" disabled={busy} onClick={submit} style={{ ...bS(true), fontWeight: 700 }}>{busy ? tr('보내는 중…') : tr('📨 신청하기')}</button>
        <div style={small}>{tr('결재 순서') + ': ' + ((me.config || {}).steps || []).map(s => hrWho({ who: s }, ppl)).join(' → ')}</div>
      </div>
      {mine.map(l => <div key={l.id} data-hrmine="1" style={box}><div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>{chip(l.status)}<b>{hrKind(l.kind)}</b><span>{hrDates(l) + ' · ' + hrAmt(l)}</span><span style={{ flex: 1 }} />{l.status === 'pending' ? <button onClick={() => window.confirm(tr('이 신청을 취소할까요?')) && run(() => hrRpc('hr_cancel', { p_id: l.id }))} style={bS(false)}>{tr('↩ 취소')}</button> : null}</div>{l.reason ? <div style={small}>“{l.reason}”</div> : null}{chain(l)}</div>)}
    </>;
  } else if (sub === 'todo') {
    const list = leaves.filter(l => todo.includes(l.id));
    body = list.length ? list.map(l => { const p = ppl.find(x => x.user_id === l.user_id); const b = p && p.bal; return <div key={l.id} data-hrtodo="1" style={{ ...box, border: '1px solid rgba(245,158,11,0.5)' }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'baseline', flexWrap: 'wrap' }}><b style={{ fontSize: 15 }}>{hrName(l.user_id, ppl)}</b>{p && p.dept ? <span style={small}>{p.dept}</span> : null}<b style={{ color: '#fde68a' }}>{hrKind(l.kind)}</b><span>{hrDates(l) + ' · ' + hrAmt(l)}</span></div>
      {b && b.remain != null ? <div style={small}>{tr('남은 연차') + ' ' + b.remain + tr('일') + ' · ' + tr('결재 중') + ' ' + b.pending}</div> : null}
      {l.reason ? <div style={{ fontSize: 13.5, margin: '3px 0' }}>“{l.reason}”</div> : null}{chain(l)}
      <input value={memo[l.id] || ''} onChange={e => setMemo(m => ({ ...m, [l.id]: e.target.value }))} placeholder={tr('의견 (반려 사유 등, 선택)')} style={{ ...inS, width: '100%', boxSizing: 'border-box', margin: '6px 0' }} />
      <div style={{ display: 'flex', gap: 6 }}><button data-hrok="1" disabled={busy} onClick={() => run(() => hrRpc('hr_decide', { p_id: l.id, p_ok: true, p_memo: memo[l.id] || '' }), tr('승인했어요'))} style={{ ...bS(false, '#22c55e'), flex: 1, background: 'rgba(34,197,94,0.2)' }}>{tr('✅ 승인')}</button><button disabled={busy} onClick={() => run(() => hrRpc('hr_decide', { p_id: l.id, p_ok: false, p_memo: memo[l.id] || '' }), tr('반려했어요'))} style={{ ...bS(false, '#ef4444'), flex: 1 }}>{tr('⛔ 반려')}</button></div>
    </div>; }) : <div style={{ padding: 20, textAlign: 'center', ...small }}>{tr('결재할 신청이 없어요 ✓')}</div>;
  } else if (sub === 'msg') {
    const th = {}; msgs.forEach(m => { const o2 = m.from_user === uid ? m.to_user : m.from_user; (th[o2] = th[o2] || []).push(m); });
    const ks = Object.keys(th).sort((a, b) => String(th[b][th[b].length - 1].created_at).localeCompare(String(th[a][th[a].length - 1].created_at)));
    const send = k => (rep[k] || '').trim() && run(() => hrRpc('hr_send_msg', { p_team: tid, p_to: k, p_leave: null, p_body: rep[k].trim() }).then(() => setRep(r => ({ ...r, [k]: '' }))));
    body = ks.length ? ks.map(k => { const ms = th[k]; return <div key={k} data-hrthread="1" style={box}><b>💬 {hrName(k, ppl, (ms.find(m => m.from_user === k) || {}).from_email || (ms.find(m => m.to_user === k) || {}).to_email)}</b>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, margin: '6px 0' }}>{ms.map(m => { const mine = m.from_user === uid; return <div key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '85%', padding: '6px 10px', borderRadius: 10, fontSize: 14, background: mine ? 'rgba(96,165,250,0.25)' : 'rgba(255,255,255,0.08)' }}>{m.body}<span style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.7)', marginLeft: 6 }}>{String(m.created_at).replace('T', ' ').slice(5, 16)}</span></div>; })}</div>
      <div style={{ display: 'flex', gap: 6 }}><input value={rep[k] || ''} onChange={e => setRep(r => ({ ...r, [k]: e.target.value }))} placeholder={tr('답장')} style={{ ...inS, flex: 1, minWidth: 0 }} /><button onClick={() => send(k)} style={bS(true)}>{tr('보내기')}</button></div></div>; }) : <div style={{ padding: 20, textAlign: 'center', ...small }}>{tr('메시지가 없어요')}</div>;
  } else if (sub === 'forms') {
    body = <><div style={{ ...small, marginBottom: 8 }}>{tr('회사 공용 양식 — 누구나 내려받을 수 있어요 (올리기는 PC에서)')}</div>{forms.length ? forms.sort((a, b) => a.name.localeCompare(b.name, 'ko')).map(r => <div key={r.id} onClick={async () => { const u = await teamSignedUrl((r.data || {}).file, r.name); if (u) openInApp(u); else alert(tr('파일을 못 받았어요')); }} style={{ ...box, display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}><span style={{ fontSize: 22 }}>📄</span><span style={{ flex: 1 }}>{r.name}</span><span style={small}>⬇</span></div>) : <div style={{ padding: 20, textAlign: 'center', ...small }}>{tr('아직 공용 양식이 없어요')}</div>}</>;
  } else if (sub === 'staff') {
    body = <><div style={{ ...small, marginBottom: 8 }}>{tr('누르면 신청 기록 · 직원 정보 고치기·설정은 PC에서')}</div>{ppl.map(p => { const b = p.bal || {}; const op = open1 === p.user_id; const pl = leaves.filter(l => l.user_id === p.user_id); return <div key={p.user_id} data-hrstaff="1" style={box} onClick={() => setOpen1(op ? null : p.user_id)}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}><b>{p.name || String(p.email || '').split('@')[0]}</b><span style={small}>{(p.dept || '') + (p.position ? ' · ' + p.position : '')}</span><span style={{ flex: 1 }} /><span style={{ fontSize: 13 }}>{b.remain == null ? tr('입사일 미등록') : tr('남음') + ' '}</span>{b.remain == null ? null : <b style={{ color: b.remain < 0 ? '#f87171' : '#4ade80' }}>{b.remain}</b>}</div>
      {op ? <div style={{ marginTop: 6 }} onClick={e => e.stopPropagation()}>{pl.length ? pl.slice(0, 20).map(l => <div key={l.id} style={{ display: 'flex', gap: 6, fontSize: 13, padding: '2px 0', flexWrap: 'wrap' }}>{chip(l.status)}<b>{hrKind(l.kind)}</b>{hrDates(l) + ' · ' + hrAmt(l)}</div>) : <div style={small}>{tr('신청 기록 없음')}</div>}
        {p.user_id !== uid ? <div style={{ display: 'flex', gap: 6, marginTop: 6 }}><input value={rep[p.user_id] || ''} onChange={e => setRep(r => ({ ...r, [p.user_id]: e.target.value }))} placeholder={tr('이 직원에게 메시지')} style={{ ...inS, flex: 1, minWidth: 0 }} /><button onClick={() => (rep[p.user_id] || '').trim() && run(() => hrRpc('hr_send_msg', { p_team: tid, p_to: p.user_id, p_leave: null, p_body: rep[p.user_id].trim() }).then(() => setRep(r => ({ ...r, [p.user_id]: '' }))), tr('보냈어요'))} style={bS(true)}>{tr('보내기')}</button></div> : null}</div> : null}
    </div>; })}</>;
  }
  return <div style={{ padding: '10px 12px' }}>
    {(teams || []).length > 1 ? <select value={tid || ''} onChange={e => { setTid(e.target.value); setMe(null); load(e.target.value); }} style={{ ...inS, marginBottom: 8 }}>{teams.map(t => <option key={t.team_id} value={t.team_id}>{t.name}</option>)}</select> : null}
    <div style={{ display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' }}>{tabs.map(([k, l]) => <button key={k} data-hrsub={k} onClick={() => setSub(k)} style={{ ...bS(sub === k), padding: '7px 10px', fontSize: 13.5, ...((k === 'todo' && todo.length) || (k === 'msg' && me.unread) ? { border: '1px solid #ef4444' } : {}) }}>{l}</button>)}</div>
    {body}
  </div>;
}
function TeamShare({ kind }) {
  const [teams, setTeams] = useState(null); const [tid, setTid] = useState(null); const [rows, setRows] = useState(null); const [err, setErr] = useState(''); const [q, setQ] = useState(''); const [cap, setCap] = useState(''); const [busy, setBusy] = useState(''); const [ver, setVer] = useState({});
  const load = async () => { setErr(''); await acceptInvites(); const ts = await myTeams(); setTeams(ts); if (!ts.length) { setRows([]); return; } const t = tid && ts.some(x => x.team_id === tid) ? tid : ts[0].team_id; if (t !== tid) setTid(t); try { setRows(await teamItems(t, kind)); } catch (e) { setErr(/relation|does not exist|schema/i.test(String(e && e.message)) ? tr('서버 설정이 아직이에요 (관리자 PC에서 설정 필요)') : tr('불러오지 못했어요')); setRows([]); } };
  useEffect(() => { load(); const off = subscribeTeam(() => load()); return off; }, [tid, kind]);
  const tm = (teams || []).find(x => x.team_id === tid); const accK = accOf(tm, kind); const can = accK >= 4; const lowK = accK < 3;
  const open = async (path, name) => { setBusy(tr('여는 중…')); const u = await teamSignedUrl(path, name); setBusy(''); if (u) openInApp(u); else alert(tr('파일을 못 받았어요')); };
  const shoot = async fl => { const f = fl && fl[0]; if (!f) return; setBusy(tr('올리는 중…')); try { await uploadTeamPhoto(tid, f, cap.trim()); setCap(''); await load(); } catch (e) { alert(tr('올리지 못했어요 (권한 확인)')); } setBusy(''); };
  const qq = q.trim().toLowerCase(); const vis = (rows || []).filter(r => !qq || (r.name + ' ' + ((r.data || {}).caption || '') + ' ' + ((r.data || {}).folder || '')).toLowerCase().includes(qq));
  const box = { background: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: '9px 11px', marginBottom: 8 };
  const small = { fontSize: 11.5, color: 'rgba(255,255,255,0.8)' };
  let body = null;
  if (kind === 'doc') { const byF = {}; vis.forEach(r => { const f = (r.data || {}).folder || '공용 양식'; (byF[f] = byF[f] || []).push(r); });
    body = Object.keys(byF).sort().map(f => <div key={f} style={{ marginBottom: 10 }}><div style={{ fontWeight: 700, fontSize: 14, margin: '4px 2px 6px' }}>📁 {f} <span style={small}>{byF[f].length}</span></div>{byF[f].sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true })).map(r => { const d = r.data || {}; const vs = d.versions || []; return <div key={r.id} data-notr="1" style={box}><div onClick={() => { if (lowK) { alert(tr('보기 권한만 있어 파일을 열 수 없어요')); return; } d.file && open(d.file, r.name); }} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}><span style={{ fontSize: 24 }}>{/\.(xlsx?|csv)$/i.test(r.name) ? '📊' : /\.hwpx?$/i.test(r.name) ? '📝' : /\.pdf$/i.test(r.name) ? '📕' : /\.docx?$/i.test(r.name) ? '📄' : '📎'}</span><div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14, fontWeight: 600, wordBreak: 'break-all' }}>{r.name}</div><div style={small}>{String(d.at || r.created_at || '').replace('T', ' ').slice(0, 16)}{d.by ? ' · 👤 ' + d.by : ''}</div></div><span style={{ fontSize: 12, color: '#93c5fd' }}>⬇</span></div>{vs.length ? <div style={{ marginTop: 4 }}><span onClick={() => setVer(m => ({ ...m, [r.id]: !m[r.id] }))} style={{ fontSize: 12, color: '#fde68a', cursor: 'pointer' }}>🕘 {vs.length}</span>{ver[r.id] ? vs.map((v, i) => <div key={i} onClick={() => open(v.file, r.name)} style={{ fontSize: 12, padding: '4px 0 0 30px', color: 'rgba(255,255,255,0.85)' }}>{i + 1}. {String(v.at || '').replace('T', ' ').slice(0, 16)} ⬇</div>) : null}</div> : null}</div>; })}</div>); }
  else { const byD = {}; vis.forEach(r => { const d = (r.data || {}).day || String(r.created_at || '').slice(0, 10); (byD[d] = byD[d] || []).push(r); });
    body = Object.keys(byD).sort().reverse().map(d => <div key={d} style={{ marginBottom: 10 }}><div style={{ fontWeight: 700, fontSize: 14, margin: '4px 2px 6px' }}>📅 {d} <span style={small}>{byD[d].length}</span></div><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>{byD[d].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map(r => { const x = r.data || {}; return <div key={r.id} data-notr="1" style={{ ...box, padding: 5, marginBottom: 0 }}>{x.thumb ? <div style={{ background: '#fff', borderRadius: 5, overflow: 'hidden' }}><TeamImg path={x.thumb} full={x.file} wm={lowK} mark={accK >= 2 ? { item: { id: r.id, name: r.name, thumb: x.file }, kind: 'photo', teamId: tid } : null} /></div> : null}{x.caption ? <div style={{ fontSize: 12, marginTop: 3, wordBreak: 'break-all' }}>{x.caption}</div> : null}<div style={small}>{String(x.at || '').replace('T', ' ').slice(11, 16)}{x.by ? ' · ' + x.by.split('@')[0] : ''}</div></div>; })}</div></div>); }
  return <div style={{ padding: '10px 12px 80px' }}>
    {(teams || []).length > 1 ? <select value={tid || ''} onChange={e => setTid(e.target.value)} style={{ width: '100%', marginBottom: 8, padding: 8, borderRadius: 8, background: '#151a22', color: '#fff', border: '1px solid rgba(255,255,255,0.25)' }}>{teams.map(t => <option key={t.team_id} value={t.team_id}>🏢 {t.name}</option>)}</select> : tm ? <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>🏢 {tm.name}</div> : null}
    {kind === 'photo' && tm && can ? <div style={{ ...box, display: 'flex', flexDirection: 'column', gap: 6 }}><input value={cap} onChange={e => setCap(e.target.value)} placeholder={tr('사진 설명 (선택)')} style={{ padding: 8, borderRadius: 8, border: '1px solid rgba(255,255,255,0.25)', background: '#151a22', color: '#fff', fontSize: 14 }} /><label style={{ textAlign: 'center', padding: '11px 0', borderRadius: 9, background: 'rgba(251,191,36,0.25)', border: '1px solid #fbbf24', fontWeight: 700, fontSize: 15 }}>{tr('📷 찍어서 팀에 올리기')}<input type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={e => { shoot(e.target.files); e.target.value = ''; }} /></label><label style={{ textAlign: 'center', padding: '8px 0', borderRadius: 9, border: '1px solid rgba(255,255,255,0.25)', fontSize: 13 }}>{tr('🖼 앨범에서 골라 올리기')}<input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => { shoot(e.target.files); e.target.value = ''; }} /></label></div> : null}
    {busy ? <div style={{ fontSize: 13, color: '#fde68a', marginBottom: 8 }}>{busy}</div> : null}
    {err ? <div style={{ fontSize: 13, color: '#fca5a5', marginBottom: 8 }}>{err}</div> : null}
    {teams && !teams.length ? <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.85)', padding: 16, textAlign: 'center' }}>{tr('아직 팀이 없어요 — 관리자에게 이메일 초대를 받고, 그 이메일로 로그인하세요')}</div> : null}
    {rows === null ? <div style={{ fontSize: 13, padding: 16, textAlign: 'center' }}>{tr('불러오는 중…')}</div> : null}
    {(rows || []).length ? <input value={q} onChange={e => setQ(e.target.value)} placeholder={tr('🔍 찾기')} style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: 14, marginBottom: 10 }} /> : null}
    {rows && !rows.length && tm ? <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.85)', padding: 16, textAlign: 'center' }}>{kind === 'doc' ? tr('팀 문서함이 비어 있어요 (PC에서 올려요)') : tr('팀 사진이 없어요')}</div> : null}
    {tm ? <div style={{ fontSize: 12, color: lowK ? '#fde68a' : 'rgba(255,255,255,0.8)', marginBottom: 8 }}>{(lowK ? '🔒 ' : '') + tr('내 권한') + ': ' + tr(ACC_NAMES[accK])}</div> : null}
    <SecureGate low={!!tm && lowK}>{body}</SecureGate>
  </div>;
}
/* v603: 보기만 권한 — 워터마크(내 이메일·시각), 캡처 막기, 🖍 표시하기 */
function Wm() { const [em, setEm] = useState(''); useEffect(() => { currentUser().then(u => setEm((u && u.email) || '')); }, []); const t = (em || 'MomentPlan') + ' · ' + new Date().toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='260' height='130'><text x='6' y='78' transform='rotate(-22 130 65)' font-family='sans-serif' font-size='13' fill='rgba(220,38,38,0.3)'>" + t.replace(/[<&']/g, '') + "</text></svg>"; return <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', backgroundImage: 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '")', backgroundRepeat: 'repeat' }} />; }
function SecureGate({ low, children }) { const [ok, setOk] = useState(!low ? true : null); useEffect(() => { if (!low) return; let on = true; setSecure(true).then(r => on && setOk(r)); return () => { on = false; setSecure(false); }; }, [low]); if (!low) return children; if (ok === null) return <div style={{ padding: 16, textAlign: 'center', fontSize: 13 }}>{tr('불러오는 중…')}</div>; if (!ok) return null; /* v604: 캡처를 못 막는 옛 앱·웹이면 보기만 등급 내용은 조용히 숨김 */ return children; }
function MarkPad({ url, item, kind, teamId, onClose }) {
  const [strokes, setStrokes] = useState([]); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false); const box = React.useRef(null); const cur = React.useRef(null); const [, force] = useState(0);
  const pt = e => { const r = box.current.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
  const down = e => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} cur.current = [pt(e)]; force(x => x + 1); };
  const move = e => { if (!cur.current) return; cur.current.push(pt(e)); force(x => x + 1); };
  const up = () => { const pts = cur.current; cur.current = null; if (pts && pts.length > 1) { const st = pts.map(p => [+p[0].toFixed(4), +p[1].toFixed(4)]); setStrokes(s => s.concat([st])); } force(x => x + 1); };
  const all = strokes.concat(cur.current ? [cur.current] : []);
  const send = async () => { setBusy(true); try { await sendMark(teamId, item, kind, strokes, note.trim()); alert(tr('관리자에게 보냈어요')); onClose(); } catch { alert(tr('못 보냈어요 (권한 확인)')); } setBusy(false); };
  return <div style={{ position: 'fixed', inset: 0, zIndex: 10000, background: '#000', display: 'flex', flexDirection: 'column', padding: 8, gap: 8 }}>
    <div style={{ color: '#fff', fontSize: 14, fontWeight: 700 }}>{tr('🖍 손가락으로 문제 위치를 그리고 메모')}</div>
    <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ position: 'relative', maxWidth: '100%', maxHeight: '100%', touchAction: 'none', background: '#fff' }}><img src={url} draggable={false} style={{ display: 'block', maxWidth: '96vw', maxHeight: '62vh' }} /><Wm /><svg viewBox="0 0 1000 1000" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>{all.map((s, i) => <polyline key={i} points={s.map(p => (p[0] * 1000).toFixed(1) + ',' + (p[1] * 1000).toFixed(1)).join(' ')} fill="none" stroke="#ef4444" strokeWidth={6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}</svg></div></div>
    <input value={note} onChange={e => setNote(e.target.value)} placeholder={tr('무엇이 문제인지 적어 주세요')} style={{ padding: 10, borderRadius: 8, border: '1px solid rgba(255,255,255,0.3)', background: '#151a22', color: '#fff', fontSize: 15 }} />
    <div style={{ display: 'flex', gap: 8 }}><button onClick={() => setStrokes(s => s.slice(0, -1))} style={{ flex: 1, padding: 11, borderRadius: 9, border: '1px solid rgba(255,255,255,0.3)', background: 'transparent', color: '#fff' }}>{tr('↶ 되돌리기')}</button><button disabled={busy || (!strokes.length && !note.trim())} onClick={send} style={{ flex: 2, padding: 11, borderRadius: 9, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 700 }}>{busy ? tr('보내는 중…') : tr('📨 관리자에게 보내기')}</button><button onClick={onClose} style={{ flex: 1, padding: 11, borderRadius: 9, border: '1px solid rgba(255,255,255,0.3)', background: 'transparent', color: '#fff' }}>{tr('취소')}</button></div>
  </div>;
}
function TeamImg({ path, full, wm, mark }) {
  const [url, setUrl] = useState(null); const [err, setErr] = useState(false); const [big, setBig] = useState(false);
  useEffect(() => { let on = true; teamFileUrl(path).then(u => { if (!on) return; if (u) setUrl(u); else setErr(true); }).catch(() => on && setErr(true)); return () => { on = false; }; }, [path]);
  const [bigU, setBigU] = useState(null); useEffect(() => { if (!big || !full) return; let on = true; teamFileUrl(full).then(u => on && u && setBigU(u)); return () => { on = false; }; }, [big, full]);
  const [marking, setMarking] = useState(false);
  if (!url) return <div style={{ height: 70, fontSize: 11.5, color: '#333', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{err ? '그림을 못 받았어요' : '불러오는 중…'}</div>;
  return <><div style={{ position: 'relative' }} onContextMenu={wm ? (e => e.preventDefault()) : undefined}><img src={url} draggable={false} onClick={() => setBig(true)} style={{ display: 'block', width: '100%', height: 'auto' }} />{wm ? <Wm /> : null}</div>{big ? <ZoomView src={bigU || url} wm={wm ? <Wm /> : null} onClose={() => setBig(false)} extra={mark ? <button onClick={e => { e.stopPropagation(); setBig(false); setMarking(true); }} style={{ padding: '9px 16px', borderRadius: 9, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 700, fontSize: 15 }}>{tr('🖍 표시하기')}</button> : null} /> : null}{marking && mark ? <MarkPad url={bigU || url} item={mark.item} kind={mark.kind} teamId={mark.teamId} onClose={() => setMarking(false)} /> : null}</>;
}
function DwgList({ items: mine }) {
  /* v598: 🏢 팀 도면집 — 팀원 모두 같은 목록 */
  const [scope, setScope0] = useState(() => localStorage.getItem('mp_dwg_scope') || 'mine'); const setScope = v => { setScope0(v); try { localStorage.setItem('mp_dwg_scope', v); } catch {} };
  const [teams, setTeams] = useState(null); const [tid, setTid] = useState(null); const [titems, setTitems] = useState(null); const [terr, setTerr] = useState('');
  useEffect(() => { if (scope !== 'team') return; let on = true; (async () => { setTerr(''); await acceptInvites(); const ts = await myTeams(); if (!on) return; setTeams(ts); if (!ts.length) { setTitems([]); return; } const t = tid && ts.some(x => x.team_id === tid) ? tid : ts[0].team_id; if (t !== tid) setTid(t); try { const l = await teamDwg(t); if (on) setTitems(l); } catch (e) { if (on) { setTerr(/relation|does not exist|schema/i.test(String(e && e.message)) ? '서버 설정이 아직이에요 (관리자 PC에서 설정 필요)' : '팀 도면을 못 가져왔어요'); setTitems([]); } } })(); return () => { on = false; }; }, [scope, tid]);
  const tmD = (teams || []).find(t => t.team_id === tid); const accD = scope === 'team' ? accOf(tmD, 'dwg') : 4; const lowD = accD < 3;
  const items = scope === 'team' ? (titems || []).map(x => ({ ...x, th: '' })) : mine;
  const [q, setQ] = useState(''); const [sort, setSort] = useState('name'); const [desc, setDesc] = useState(false); const [openG, setOpenG] = useState({});
  const dt = ms => { if (!ms) return '-'; const d = new Date(ms), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); };
  const cmp = (a, b) => { let r = 0; if (sort === 'm') r = (a.m || 0) - (b.m || 0); else if (sort === 'a') r = String(a.a).localeCompare(String(b.a)); if (!r) r = String(a.n).localeCompare(String(b.n), 'ko', { numeric: true }); return desc ? -r : r; };
  const qq = q.trim().toLowerCase(); const vis = (items || []).filter(x => !qq || String(x.n).toLowerCase().includes(qq)).sort(cmp);
  const groups = dwgGroups(vis).map(g => ({ ...g, items: g.items.slice().sort(cmp) }));
  const sb2 = (k, l) => <button key={k} onClick={() => { if (sort === k) setDesc(d => !d); else { setSort(k); setDesc(k !== 'name'); } }} style={{ flex: 1, padding: '7px 0', borderRadius: 8, border: '1px solid ' + (sort === k ? '#60a5fa' : 'rgba(255,255,255,0.2)'), background: sort === k ? 'rgba(96,165,250,0.22)' : 'transparent', color: '#fff', fontSize: 12.5 }}>{l}{sort === k ? (desc ? ' ↓' : ' ↑') : ''}</button>;
  return <div style={{ padding: '10px 12px 80px' }}>
    <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>{[['mine', '🗂 내 도면집'], ['team', '🏢 팀 도면집']].map(([k, l]) => <button key={k} onClick={() => setScope(k)} style={{ flex: 1, padding: '8px 0', borderRadius: 8, border: '1px solid ' + (scope === k ? '#fbbf24' : 'rgba(255,255,255,0.2)'), background: scope === k ? 'rgba(251,191,36,0.2)' : 'transparent', color: '#fff', fontSize: 13.5, fontWeight: scope === k ? 700 : 400 }}>{l}</button>)}</div>
    {scope === 'team' && (teams || []).length > 1 ? <select value={tid || ''} onChange={e => setTid(e.target.value)} style={{ width: '100%', marginBottom: 8, padding: 8, borderRadius: 8, background: '#151a22', color: '#fff', border: '1px solid rgba(255,255,255,0.25)' }}>{teams.map(t => <option key={t.team_id} value={t.team_id}>{t.name}</option>)}</select> : null}
    {scope === 'team' && terr ? <div style={{ fontSize: 13, color: '#fca5a5', marginBottom: 8 }}>{terr}</div> : null}
    {scope === 'team' && teams && !teams.length ? <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.85)', padding: 16, textAlign: 'center' }}>아직 팀이 없어요 — 관리자에게 이메일 초대를 받고, 그 이메일로 로그인하세요</div> : null}
    {scope === 'team' && titems === null ? <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.85)', padding: 16, textAlign: 'center' }}>불러오는 중…</div> : null}
    <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 도면 이름 찾기" style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: 14, marginBottom: 8 }} />
    <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>{sb2('name', '파일명')}{sb2('m', '파일 날짜')}{sb2('a', '넣은 날짜')}</div>
    {scope === 'mine' && !(items || []).length ? <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.8)', padding: 20, textAlign: 'center' }}>PC의 📐 도면집에 넣은 도면이 여기에 보여요</div> : null}
    {scope === 'team' && tmD ? <div style={{ fontSize: 12, color: lowD ? '#fde68a' : 'rgba(255,255,255,0.8)', marginBottom: 8 }}>{(lowD ? '🔒 ' : '') + tr('내 권한') + ': ' + tr(ACC_NAMES[accD])}</div> : null}
    <SecureGate low={scope === 'team' && lowD}>{groups.map(g => { const op = qq ? true : !!openG[g.key]; return <div key={g.key} style={{ marginBottom: 8, background: 'rgba(255,255,255,0.05)', borderRadius: 10, overflow: 'hidden' }}>
      <div onClick={() => setOpenG(m => ({ ...m, [g.key]: !op }))} style={{ padding: '11px 12px', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}><b style={{ flex: 1, fontSize: 15 }}>{op ? '▾' : '▸'} 📁 {g.key}</b><span style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.8)' }}>{g.items.length}개</span></div>
      {op ? <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, padding: '0 8px 10px' }}>{g.items.map((x, i) => <div key={i} style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: 5, border: '1px solid rgba(255,255,255,0.1)' }}>
        {x.tth ? <div style={{ background: '#fff', borderRadius: 5, overflow: 'hidden' }}><TeamImg path={x.tth} wm={lowD} mark={accD >= 2 ? { item: { id: x.id, name: x.n, thumb: x.tth }, kind: 'dwg', teamId: tid } : null} /></div> : x.th ? <div style={{ background: '#fff', borderRadius: 5, overflow: 'hidden' }}><PhoneImg k={x.th} /></div> : <div style={{ height: 70, fontSize: 11.5, color: 'rgba(255,255,255,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>미리보기 없음</div>}
        <div style={{ fontSize: 12, fontWeight: 600, marginTop: 4, wordBreak: 'break-all', lineHeight: 1.3 }}>{x.n}</div>
        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.78)' }}>파일 {dt(x.m)}</div>
        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.78)' }}>{x.by !== undefined ? '올림' : '넣음'} {x.a || '-'}</div>
        {x.by ? <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.78)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>👤 {x.by}</div> : null}
      </div>)}</div> : null}
    </div>; })}</SecureGate>
  </div>;
}
/* v573: PC 업무 양식(건) 보기 — 진행 중/마감, 단계별 완료·체크한 것·해결 안 된 문제 */
function WorkList({ jobs }) {
  const [f, setF] = useState('open'); const [q, setQ] = useState(''); const [openJ, setOpenJ] = useState({});
  const list = (jobs || []).filter(j => (f === 'all' || (f === 'open' ? !j.closed : !!j.closed)) && (!q.trim() || (j.name + ' ' + j.no + ' ' + j.tpl).toLowerCase().includes(q.trim().toLowerCase())));
  const chip = (k, l) => <button key={k} onClick={() => setF(k)} style={{ flex: 1, padding: '8px 0', borderRadius: 8, border: '1px solid ' + (f === k ? '#60a5fa' : 'rgba(255,255,255,0.2)'), background: f === k ? 'rgba(96,165,250,0.22)' : 'transparent', color: '#fff', fontSize: 13 }}>{l}</button>;
  return <div style={{ padding: '12px 12px 80px' }}>
    <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>📋 업무 양식 <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', fontWeight: 400 }}>PC에서 기록 · 폰은 보기</span></div>
    <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>{chip('open', '진행 중 ' + (jobs || []).filter(j => !j.closed).length)}{chip('closed', '마감 ' + (jobs || []).filter(j => j.closed).length)}{chip('all', '전체')}</div>
    <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 건 이름·도면번호" style={{ width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: 14, marginBottom: 10 }} />
    {list.length ? list.map(j => { const dn = j.steps.filter(s => s.done).length; const open = j.steps.reduce((a, s) => a + s.issues.filter(x => !x.solved).length, 0); return <details key={j.id} onToggle={e => { const o2 = e.currentTarget.open; setOpenJ(m => ({ ...m, [j.id]: o2 })); }} style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 10, marginBottom: 8, padding: '10px 12px', borderLeft: '3px solid ' + (j.closed ? '#22c55e' : '#60a5fa') }}>
      <summary style={{ listStyle: 'none', cursor: 'pointer' }}><div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b style={{ flex: 1, fontSize: 15 }}>{j.team ? '🏢 ' : ''}{j.name || '(이름 없음)'}</b><span style={{ fontSize: 12, color: j.closed ? '#bbf7d0' : 'rgba(255,255,255,0.8)' }}>{j.closed ? '마감' : dn + '/' + j.steps.length}</span></div><div style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 2 }}>{j.tpl}{j.no ? ' · ' + j.no : ''} · {String(j.created).slice(0, 10)}{open ? <span style={{ color: '#fca5a5' }}> · 미해결 문제 {open}</span> : null}</div></summary>
      {openJ[j.id] ? <div style={{ marginTop: 8 }}>{j.steps.map((s, i) => <div key={i} style={{ padding: '6px 0', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
        <div style={{ fontSize: 14, color: s.done ? '#bbf7d0' : '#fff' }}>{s.done ? '☑' : '☐'} {i + 1}. {s.name} {s.done ? <span style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.7)' }}>({String(s.done).slice(5)})</span> : null}</div>
        {s.info.length ? <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2, paddingLeft: 18 }}>{s.info.join(' · ')}</div> : null}
        {s.issues.map((x, k) => <div key={k} style={{ fontSize: 12, color: x.solved ? '#bbf7d0' : '#fecaca', marginTop: 2, paddingLeft: 18 }}>▲ {x.types || '문제'} — {x.text || '(내용 없음)'} {x.solved ? '(해결)' : '(미해결)'}</div>)}
        {(s.notes || []).map((t, k) => <div key={'n' + k} data-notr="1" style={{ fontSize: 12.5, color: '#e2e8f0', marginTop: 3, marginLeft: 18, padding: '4px 8px', background: 'rgba(255,255,255,0.05)', borderRadius: 6, whiteSpace: 'pre-wrap' }}>📝 {t}</div>)}
        {(s.files || []).map((x, k) => <div key={'f' + k} data-notr="1" style={{ fontSize: 12.5, marginTop: 3, marginLeft: 18, padding: '4px 8px', borderRadius: 6, background: x.flag ? 'rgba(248,113,113,0.12)' : 'rgba(255,255,255,0.04)', border: '1px solid ' + (x.flag ? 'rgba(248,113,113,0.5)' : 'rgba(255,255,255,0.1)') }}><div style={{ color: '#fff', wordBreak: 'break-all' }}>{x.flag ? '⚑ ' : '📄 '}{x.n}</div>{x.th ? <div style={{ background: '#fff', borderRadius: 6, marginTop: 4, overflow: 'hidden' }}>{String(x.th).indexOf('tf:') === 0 ? <TeamImg path={String(x.th).slice(3)} /> : <PhoneImg k={x.th} />}</div> : null}{x.tags.length ? <div style={{ color: '#fca5a5', marginTop: 1 }}>{x.tags.join(' · ')}</div> : null}{x.note ? <div style={{ color: '#fde68a', marginTop: 1 }}>💬 {x.note}</div> : null}</div>)}
      </div>)}</div> : null}
    </details>; }) : <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.75)', padding: 20, textAlign: 'center' }}>{(jobs || []).length ? '조건에 맞는 건이 없어요' : 'PC의 업무 양식에서 만든 건이 여기에 보여요'}</div>}
  </div>;
}
