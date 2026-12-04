// MomentPlan 아침 브리핑 — 설치형 앱(안드로이드)에서 15분마다 깨어나 정한 시간이 지났으면 1번 알림
// (Capacitor Background Runner 전용 파일: import 없이 단독 실행됨)
function kvGet(k) { try { const r = CapacitorKV.get(k); return r && typeof r === 'object' ? r.value : r; } catch (e) { return null; } }
function kvSet(k, v) { try { CapacitorKV.set(k, String(v)); } catch (e) {} }
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const IDX = { KOSPI: '^KS11', KOSDAQ: '^KQ11', 'S&P500': '^GSPC', NASDAQ: '^IXIC', DOW: '^DJI', NIKKEI: '^N225' };
const NEWS = { '종합': 'https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko', '국내': 'https://news.google.com/rss/headlines/section/topic/NATION?hl=ko&gl=KR&ceid=KR:ko', '경제': 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=ko&gl=KR&ceid=KR:ko', 'IT': 'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=ko&gl=KR&ceid=KR:ko', '과학': 'https://news.google.com/rss/headlines/section/topic/SCIENCE?hl=ko&gl=KR&ceid=KR:ko', '세계': 'https://news.google.com/rss/headlines/section/topic/WORLD?hl=ko&gl=KR&ceid=KR:ko', '건강': 'https://news.google.com/rss/headlines/section/topic/HEALTH?hl=ko&gl=KR&ceid=KR:ko', '연예': 'https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=ko&gl=KR&ceid=KR:ko', '스포츠': 'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=ko&gl=KR&ceid=KR:ko' };
// v592: 앱에서 고른 언어(cfg.lang)로 알림 글·뉴스 지역을 맞춤. 기본 한국어
const GN_LOC = { ko: 'hl=ko&gl=KR&ceid=KR:ko', en: 'hl=en-US&gl=US&ceid=US:en', ja: 'hl=ja&gl=JP&ceid=JP:ja', zh: 'hl=zh-CN&gl=CN&ceid=CN:zh-Hans', 'zh-TW': 'hl=zh-TW&gl=TW&ceid=TW:zh-Hant', de: 'hl=de&gl=DE&ceid=DE:de', es: 'hl=es&gl=ES&ceid=ES:es' };
const TX = {
  ko: { brief: '☀️ 아침 브리핑', todo: n => ' · 챙길 일 ' + n + '개', none: '오늘 자료를 가져오지 못했어요.', won: '원', cats: {} },
  en: { brief: '☀️ Morning briefing', todo: n => ' · ' + n + ' to-do', none: "Couldn't load today's data.", won: ' KRW', cats: { '종합': 'Top stories', '국내': 'National', '경제': 'Economy', '과학': 'Science', '세계': 'World', '건강': 'Health', '연예': 'Entertainment', '스포츠': 'Sports' } },
  ja: { brief: '☀️ 朝のブリーフィング', todo: n => ' · やること' + n + '件', none: '今日のデータを取得できませんでした。', won: 'ウォン', cats: { '종합': '総合', '국내': '国内', '경제': '経済', '과학': '科学', '세계': '国際', '건강': '健康', '연예': '芸能', '스포츠': 'スポーツ' } },
  zh: { brief: '☀️ 晨间简报', todo: n => ' · 待办' + n + '个', none: '未能获取今天的数据。', won: '韩元', cats: { '종합': '综合', '국내': '国内', '경제': '经济', '과학': '科学', '세계': '国际', '건강': '健康', '연예': '娱乐', '스포츠': '体育' } },
  'zh-TW': { brief: '☀️ 晨間簡報', todo: n => ' · 待辦' + n + '個', none: '未能取得今天的資料。', won: '韓元', cats: { '종합': '綜合', '국내': '國內', '경제': '經濟', '과학': '科學', '세계': '國際', '건강': '健康', '연예': '娛樂', '스포츠': '體育' } },
  de: { brief: '☀️ Morgenbriefing', todo: n => ' · ' + n + ' Aufgaben', none: 'Heutige Daten konnten nicht geladen werden.', won: ' KRW', cats: { '종합': 'Top-Meldungen', '국내': 'Inland', '경제': 'Wirtschaft', '과학': 'Wissenschaft', '세계': 'Welt', '건강': 'Gesundheit', '연예': 'Unterhaltung', '스포츠': 'Sport' } },
  es: { brief: '☀️ Resumen matutino', todo: n => ' · ' + n + ' pendientes', none: 'No se pudieron cargar los datos de hoy.', won: ' KRW', cats: { '종합': 'Portada', '국내': 'Nacional', '경제': 'Economía', '과학': 'Ciencia', '세계': 'Mundo', '건강': 'Salud', '연예': 'Espectáculos', '스포츠': 'Deportes' } }
};
let LG = 'ko'; const tx = () => TX[LG] || TX.ko;
const locFix = u => LG === 'ko' ? u : u.replace('hl=ko&gl=KR&ceid=KR:ko', GN_LOC[LG] || GN_LOC.en);
const newsUrl = c => locFix(NEWS[c] || ('https://news.google.com/rss/search?q=' + encodeURIComponent(String(c).replace(/^#/, '')) + '&hl=ko&gl=KR&ceid=KR:ko'));
function newsCatsOf(c) { const base = Array.isArray(c.newsCats) ? c.newsCats : (c.news ? [c.news] : []); const kw = String(c.keywords || '').split(/[,，]/).map(x => x.trim()).filter(Boolean).map(x => '#' + x); return base.concat(kw); }
async function getIdx(name) { const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(IDX[name]) + '?range=5d&interval=1d'); const j = await r.json(); const R0 = j.chart.result[0], m = R0.meta; const cl = ((((R0.indicators || {}).quote || [])[0] || {}).close || []).filter(x => x != null); const p = m.regularMarketPrice != null ? m.regularMarketPrice : cl[cl.length - 1]; const pc = cl.length >= 2 ? (Math.abs(cl[cl.length - 1] - p) < 1e-9 ? cl[cl.length - 2] : cl[cl.length - 1]) : (m.previousClose || m.chartPreviousClose); return { name, p, ch: pc ? (p - pc) / pc * 100 : null }; }
async function getFx(list) { const r = await fetch('https://open.er-api.com/v6/latest/USD'); const j = await r.json(); const k = j.rates.KRW; const map = { USD: k, JPY: k / j.rates.JPY * 100, EUR: k / j.rates.EUR, CNY: k / j.rates.CNY }; return list.map(c => ({ c, v: map[c] })); }
async function getNews(cat, n) { n = n || 3; const r = await fetch(newsUrl(cat)); const t = await r.text(); const out = []; const re = /<item>[\s\S]*?<title>([\s\S]*?)<\/title>/g; let m; while ((m = re.exec(t)) && out.length < n) out.push(m[1].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/ - [^-]+$/, '')); return out; }
const fmt = n => n == null || isNaN(n) ? '-' : Number(n).toLocaleString(({ en: 'en-US', ja: 'ja-JP', zh: 'zh-CN', 'zh-TW': 'zh-TW', de: 'de-DE', es: 'es-ES' })[LG] || 'ko-KR', { maximumFractionDigits: n >= 100 ? 1 : 2 });
async function buildBrief(cfg) {
  const lines = [];
  try { const ix = await Promise.all((cfg.idx || []).map(n => getIdx(n).catch(() => null))); const s = ix.filter(Boolean).map(x => x.name + ' ' + fmt(x.p) + (x.ch == null ? '' : (x.ch >= 0 ? ' ▲' : ' ▼') + Math.abs(x.ch).toFixed(1) + '%')); if (s.length) lines.push('📈 ' + s.join(' · ')); } catch (e) {}
  try { if ((cfg.fx || []).length) { const fx = await getFx(cfg.fx); lines.push('💱 ' + fx.map(x => ({ USD: '$', JPY: '¥100', EUR: '€', CNY: '元' })[x.c] + ' ' + fmt(x.v) + tx().won).join(' · ')); } } catch (e) {}
  // 알림에는 분야별 상위 3개만 (전체 목록은 앱 '오늘' 탭 브리핑 카드에서)
  for (const c of newsCatsOf(cfg)) { try { const n = await getNews(c, 3); if (n.length) lines.push('📰 ' + (tx().cats[c] || c.replace(/^#/, '')) + ': ' + n.join(' / ')); } catch (e) {} }
  return lines;
}
addEventListener('config', (resolve, reject, args) => { try { kvSet('brief_cfg', JSON.stringify(args || {})); resolve(); } catch (e) { reject(e); } });
addEventListener('status', (resolve) => { resolve({ lastCheckin: kvGet('last_checkin'), sent: kvGet('brief_sent'), last: kvGet('brief_last'), hasCfg: !!kvGet('brief_cfg') }); });
addEventListener('checkIn', async (resolve, reject) => {
  try {
    kvSet('last_checkin', new Date().toISOString());
    let cfg = {}; try { cfg = JSON.parse(kvGet('brief_cfg') || '{}'); } catch (e) {}
    if (!cfg.on) { resolve(); return; }
    LG = TX[cfg.lang] ? cfg.lang : 'ko';
    const now = new Date(); const [h, mi] = String(cfg.time || '06:30').split(':').map(Number); const at = new Date(now); at.setHours(isNaN(h) ? 6 : h, isNaN(mi) ? 30 : mi, 0, 0);
    const today = ymd(now);
    if (kvGet('brief_sent') === today || now < at || now - at > 3 * 3600 * 1000) { resolve(); return; }
    const rem = ((cfg.rem || {})[today] || []).map(x => x.icon + ' ' + x.text);
    const lines = rem.concat(await buildBrief(cfg));
    kvSet('brief_sent', today);
    kvSet('brief_last', JSON.stringify({ at: now.toISOString(), lines }));
    CapacitorNotifications.schedule([{ id: 880000 + now.getDate(), title: tx().brief + ' ' + (now.getMonth() + 1) + '/' + now.getDate() + (rem.length ? tx().todo(rem.length) : ''), body: lines.slice(0, 24).join('\n') || tx().none, scheduleAt: new Date(Date.now() + 1000) }]);
    resolve();
  } catch (e) { reject(e); }
});
