// 아침 브리핑(지수·환율·뉴스 제목) — 앱 화면 카드용 + 백그라운드 알림 설정 전달
// 설치형 앱: CapacitorHttp가 켜져 있어 모든 자료를 가져옴 / 웹: 브라우저 보안(CORS) 때문에 환율만 가져올 수 있음
import { Capacitor } from '@capacitor/core';
import { BackgroundRunner } from '@capacitor/background-runner';
export const IDX_ALL = ['KOSPI', 'KOSDAQ', 'S&P500', 'NASDAQ', 'DOW', 'NIKKEI'];
export const FX_ALL = ['USD', 'JPY', 'EUR', 'CNY'];
export const NEWS_ALL = ['종합', '국내', '경제', 'IT', '과학', '세계', '건강', '연예', '스포츠'];
const IDX = { KOSPI: '^KS11', KOSDAQ: '^KQ11', 'S&P500': '^GSPC', NASDAQ: '^IXIC', DOW: '^DJI', NIKKEI: '^N225' };
const NEWS = { '종합': 'https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko', '국내': 'https://news.google.com/rss/headlines/section/topic/NATION?hl=ko&gl=KR&ceid=KR:ko', '경제': 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=ko&gl=KR&ceid=KR:ko', 'IT': 'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=ko&gl=KR&ceid=KR:ko', '과학': 'https://news.google.com/rss/headlines/section/topic/SCIENCE?hl=ko&gl=KR&ceid=KR:ko', '세계': 'https://news.google.com/rss/headlines/section/topic/WORLD?hl=ko&gl=KR&ceid=KR:ko', '건강': 'https://news.google.com/rss/headlines/section/topic/HEALTH?hl=ko&gl=KR&ceid=KR:ko', '연예': 'https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=ko&gl=KR&ceid=KR:ko', '스포츠': 'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=ko&gl=KR&ceid=KR:ko' };
import { getLang } from './i18n.js';
const GN_LOC = { ko: 'hl=ko&gl=KR&ceid=KR:ko', en: 'hl=en-US&gl=US&ceid=US:en', ja: 'hl=ja&gl=JP&ceid=JP:ja', zh: 'hl=zh-CN&gl=CN&ceid=CN:zh-Hans', 'zh-TW': 'hl=zh-TW&gl=TW&ceid=TW:zh-Hant', de: 'hl=de&gl=DE&ceid=DE:de', es: 'hl=es&gl=ES&ceid=ES:es' };
const locFix = u => { const lg = getLang(); return lg === 'ko' ? u : u.replace('hl=ko&gl=KR&ceid=KR:ko', GN_LOC[lg] || GN_LOC.en); };
export const newsUrl = c => locFix(NEWS[c] || ('https://news.google.com/rss/search?q=' + encodeURIComponent(String(c).replace(/^#/, '')) + '&hl=ko&gl=KR&ceid=KR:ko'));
export const FX_SYM = { USD: '$', JPY: '¥100', EUR: '€', CNY: '元' };
const KEY = 'mp_brief_cfg';
export const DEF_CFG = { on: true, time: '06:30', idx: ['KOSPI', 'KOSDAQ', 'S&P500', 'NASDAQ'], fx: ['USD', 'JPY', 'EUR'], newsCats: ['경제'], newsN: 10, keywords: '' };
// 예전 설정(news: '경제') 호환 + 관심 키워드(쉼표로 구분)를 '#키워드' 분야로 추가
export function newsCatsOf(c) { const base = Array.isArray(c.newsCats) ? c.newsCats : (c.news ? [c.news] : []); const kw = String(c.keywords || '').split(/[,，]/).map(x => x.trim()).filter(Boolean).map(x => '#' + x); return base.concat(kw); }
export function loadBriefCfg() { try { return { ...DEF_CFG, ...(JSON.parse(localStorage.getItem(KEY) || 'null') || {}) }; } catch { return { ...DEF_CFG }; } }
export function saveBriefCfg(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} pushBriefCfg(c); try { window.dispatchEvent(new Event('mp-brief-cfg')); } catch {} }
// ⚠️ 예전엔 window.Capacitor.Plugins.BackgroundRunner 로 찾았는데 (등록 이름도 CapacitorBackgroundRunner라) 항상 비어 있어 백그라운드 설정이 전달 안 됨 → 직접 import
function getBR() { try { return Capacitor.isNativePlatform() ? BackgroundRunner : null; } catch { return null; } }
// 백그라운드 실행 상태(진단용): 마지막으로 깨어난 시각·마지막 브리핑 발송
export async function briefStatus() { const br = getBR(); if (!br) return null; try { return await br.dispatchEvent({ label: 'com.momentplan.brief', event: 'status', details: {} }); } catch (e) { return { err: String((e && e.message) || e) }; } }
export function setRemCache(map) { try { localStorage.setItem('mp_rem_cache', JSON.stringify(map || {})); } catch {} }
function remCache() { try { return JSON.parse(localStorage.getItem('mp_rem_cache') || '{}'); } catch { return {}; } }
export async function pushBriefCfg(c) { const br = getBR(); if (!br) return false; c = { ...c, rem: remCache(), lang: getLang() }; try { try { if (c && c.on && br.requestPermissions) await br.requestPermissions({ apis: ['notifications'] }); } catch {} await br.dispatchEvent({ label: 'com.momentplan.brief', event: 'config', details: c }); return true; } catch { return false; } }
export async function fetchIdx(name) { const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(IDX[name]) + '?range=5d&interval=1d'); const j = await r.json(); const R0 = j.chart.result[0], m = R0.meta; const cl = ((((R0.indicators || {}).quote || [])[0] || {}).close || []).filter(x => x != null); const p = m.regularMarketPrice != null ? m.regularMarketPrice : cl[cl.length - 1]; const pc = cl.length >= 2 ? (Math.abs(cl[cl.length - 1] - p) < 1e-9 ? cl[cl.length - 2] : cl[cl.length - 1]) : (m.previousClose || m.chartPreviousClose); return { name, p, ch: pc ? (p - pc) / pc * 100 : null, t: m.regularMarketTime ? new Date(m.regularMarketTime * 1000) : null }; }
export async function fetchFx(list) { const r = await fetch('https://open.er-api.com/v6/latest/USD'); const j = await r.json(); const k = j.rates.KRW; const map = { USD: k, JPY: k / j.rates.JPY * 100, EUR: k / j.rates.EUR, CNY: k / j.rates.CNY }; return { at: j.time_last_update_utc, list: list.map(c => ({ c, v: map[c] })) }; }
// v588: 뉴스 출처 — 기본은 연합뉴스(국가 기간 통신사, 사실 위주 단신) RSS: 요약·직접 기사 주소가 들어 있어 앱 안에서 펼쳐 읽기 좋음
//        분야가 없거나 못 가져오면 구글 뉴스로 자동 대체. 관심 키워드(#)는 구글 뉴스 검색.
export const NEWS_SRC = { yna: '연합뉴스', google: '구글 뉴스' };
const YNA = { '종합': 'news', '국내': 'society', '경제': 'economy', 'IT': 'industry', '세계': 'international', '건강': 'health', '연예': 'entertainment', '스포츠': 'sports' };
export const newsSrcOf = c => (c && NEWS_SRC[c.newsSrc]) ? c.newsSrc : 'yna';
const decodeEnt = s => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d)).replace(/&amp;/g, '&');
const stripTags = s => decodeEnt(String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
function parseRss(t, n, srcName) {
  const out = []; const items = String(t).split(/<item[\s>]/i).slice(1);
  for (const raw of items) { if (out.length >= n) break; const it = raw.split(/<\/item>/i)[0];
    const g = tag => { const m = it.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/' + tag + '>', 'i')); return m ? m[1] : ''; };
    const title = stripTags(g('title')); let link = decodeEnt(g('link')).trim(); if (!link) { const m = it.match(/<link[^>]*href="([^"]+)"/i); if (m) link = m[1]; }
    const img = ((it.match(/<(?:media:content|media:thumbnail|enclosure)[^>]*url="([^"]+)"/i) || [])[1]) || '';
    const at = g('pubDate') || g('dc:date'); const src = stripTags(g('source')) || srcName || '';
    let d = stripTags(g('description')); if (d && title && d.indexOf(title) === 0 && d.length - title.length < 40) d = '';
    if (title) out.push({ t: title, u: link, d, img: decodeEnt(img), at: at ? new Date(at) : null, src });
  }
  return out;
}
export async function fetchNews(cat, n, src) {
  n = n || 10; src = src || 'yna';
  /* v589: 한국어가 아니면 그 언어의 구글 뉴스 */ if (getLang() !== 'ko') src = 'google';
  if (src === 'yna' && YNA[cat]) { try { const r = await fetch('https://www.yna.co.kr/rss/' + YNA[cat] + '.xml'); const l = parseRss(await r.text(), n, '연합뉴스'); if (l.length) return l; } catch (e) {} }
  const r = await fetch(newsUrl(cat)); return parseRss(await r.text(), n, '');
}
// 기사 본문만 추리기(광고·메뉴 빼고 문단만). 볼 때만 가져오고 저장하지 않음.
export async function fetchArticle(url) {
  const r = await fetch(url); const html = await r.text(); const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,noscript,iframe,nav,header,footer,aside,form,button,figure figcaption,.ad,.ads,[class*="banner"],[class*="share"],[class*="related"],[id*="comment"]').forEach(e => e.remove());
  const SEL = ['[itemprop="articleBody"]', 'article.story-news', '.story-news', '#articleBodyContents', '#dic_area', '#articleWrap', '#article-view-content-div', '.article_body', '.article-body', '#article_body', '.news_body', '#newsct_article', 'article'];
  let el = null; for (const s of SEL) { const e = doc.querySelector(s); if (e && (e.textContent || '').trim().length > 80) { el = e; break; } }
  if (!el) { let best = null, bs = 0; doc.querySelectorAll('div,section,article').forEach(e => { let sc = 0; e.querySelectorAll(':scope > p').forEach(p => { sc += (p.textContent || '').trim().length; }); if (sc > bs) { bs = sc; best = e; } }); if (bs > 80) el = best; }
  if (!el) throw new Error('본문을 찾지 못했어요');
  let paras = Array.from(el.querySelectorAll('p')).map(p => (p.textContent || '').replace(/\s+/g, ' ').trim()).filter(x => x.length > 1);
  if (paras.length < 2) paras = String(el.innerText || el.textContent || '').split(/\n+/).map(x => x.replace(/\s+/g, ' ').trim()).filter(x => x.length > 1);
  paras = paras.filter(x => !/무단\s*전재|재배포\s*금지|Copyright|ⓒ|저작권자/.test(x)).slice(0, 80);
  if (!paras.join('').length) throw new Error('본문을 찾지 못했어요');
  const img = (el.querySelector('img[src^="http"]') || {}).src || '';
  return { paras, img };
}
export async function fetchBrief(cfg) {
  const res = { idx: [], fx: null, news: [], errs: [] };
  await Promise.all([
    Promise.all((cfg.idx || []).map(n => fetchIdx(n).catch(() => null))).then(a => { res.idx = a.filter(Boolean); if ((cfg.idx || []).length && !res.idx.length) res.errs.push('지수'); }),
    (cfg.fx || []).length ? fetchFx(cfg.fx).then(f => { res.fx = f; }).catch(() => res.errs.push('환율')) : null,
    Promise.all(newsCatsOf(cfg).map(c => fetchNews(c, cfg.newsN || 10, newsSrcOf(cfg)).then(list => ({ cat: c, list })).catch(() => null))).then(a => { res.news = a.filter(Boolean); if (newsCatsOf(cfg).length && !res.news.length) res.errs.push('뉴스'); })
  ]);
  return res;
}
export const fmtN = n => n == null || isNaN(n) ? '-' : Number(n).toLocaleString('ko-KR', { maximumFractionDigits: n >= 100 ? 1 : 2 });
