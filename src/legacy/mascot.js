/* ============================================================
   v608 캐릭터 비서(마스코트) — app.js가 앱 시작 후 동적으로 불러옴(import('./mascot.js'))
   - 캐릭터 파일(GLB)은 공개 저장소에 넣지 않음(유료 모델) → 사용자가 오른쪽 클릭 "캐릭터 파일 넣기"로 1회 넣음
     → 이 PC(IndexedDB 'ddb_mascot') + 내 계정 클라우드(Storage 'mascot' 버킷, mascot-setup.sql)에 보관 → 다른 PC는 로그인하면 자동
   - 평소엔 오른쪽 아래에 서 있음 · 3분 동안 마우스/키보드 안 쓰면 화면 아래를 왼쪽으로 산책(덤블링·춤) 후 돌아옴
   - 팀 모드면 팀 새 일정·새 문서·결재 대기·메시지를 말풍선으로 알림 · 가끔 시간대/동물별 농담
   - 동작별 표정 스티커(눈 자동 찾기·그려진 눈썹이면 이마 효과) — docs/mascot-demo2.js에서 옮김
   - 설정은 localStorage 'ddb_mascot' (on, animal, size, right, bottom, jokes, acc)
============================================================ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const NAMES = { redpanda: '레서판다', wombat: '웜뱃', gopher: '고퍼' };
const ORDER = ['redpanda', 'wombat', 'gopher'];
const idOf = fn => { const s = String(fn || '').toLowerCase(); if (/panda|레서/.test(s)) return 'redpanda'; if (/wombat|웜뱃/.test(s)) return 'wombat'; if (/gopher|고퍼/.test(s)) return 'gopher'; const k = s.replace(/\.glb$/, '').replace(/[^a-z0-9]/g, '').slice(0, 24); return 'c_' + (k || Date.now()); };
const nameOf = (id, rec) => { const a = CAT.find(x => x.id === id); return a ? a.name : (NAMES[id] || (rec && rec.name ? String(rec.name).replace(/\.glb$/i, '') : id)); };
// v610: 관리자가 올린 동물 목록(서버 mascot_animals) — 이 PC에 캐시
let CAT = (() => { try { return JSON.parse(localStorage.getItem('ddb_mascot_cat') || '[]'); } catch (e) { return []; } })(); let adminSt = { is_admin: false, has_admin: true };
const Z = 2147483000; // 앱 창(DDBFloatWin 2147483500~)보다 아래
const IDLE_MS = 3 * 60 * 1000;

// ── 설정 ──
const SK = 'ddb_mascot';
const cfg = Object.assign({ on: true, animal: 'redpanda', size: 1, right: 18, bottom: 6, jokes: true, stay: false, equip: {}, notify: { dday: 'anniv', fb: true, sched: true } }, (() => { try { return JSON.parse(localStorage.getItem(SK) || '{}'); } catch (e) { return {}; } })());
const saveCfg = () => { try { localStorage.setItem(SK, JSON.stringify(cfg)); } catch (e) {} };

// ── 이 PC 보관(IndexedDB) ──
let _dbP = null;
function db() { if (_dbP) return _dbP; const open = v => new Promise((res, rej) => { try { const r = v ? indexedDB.open('ddb_mascot', v) : indexedDB.open('ddb_mascot'); r.onupgradeneeded = () => { try { if (!r.result.objectStoreNames.contains('glb')) r.result.createObjectStore('glb', { keyPath: 'id' }); } catch (e) {} }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); _dbP = open(0).then(d => { if (d.objectStoreNames.contains('glb')) return d; const v = d.version + 1; d.close(); return open(v); }); _dbP.catch(() => { _dbP = null; }); return _dbP; } // 보관함(glb)이 없는 DB면 버전 올려 만듦
async function idbList() { try { const d = await db(); return await new Promise(res => { const out = []; const rq = d.transaction('glb').objectStore('glb').openCursor(); rq.onsuccess = e => { const c = e.target.result; if (!c) return res(out); out.push({ id: c.value.id, name: c.value.name, size: c.value.size }); c.continue(); }; rq.onerror = () => res(out); }); } catch (e) { return []; } }
async function idbRec(id) { try { const d = await db(); return await new Promise(res => { const rq = d.transaction('glb').objectStore('glb').get(id); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => res(null); }); } catch (e) { return null; } }
async function idbGet(id) { try { const d = await db(); return await new Promise(res => { const rq = d.transaction('glb').objectStore('glb').get(id); rq.onsuccess = () => res(rq.result ? rq.result.buf : null); rq.onerror = () => res(null); }); } catch (e) { return null; } }
async function idbPut(rec) { const d = await db(); await new Promise((res, rej) => { const tx = d.transaction('glb', 'readwrite'); tx.objectStore('glb').put(rec); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
async function idbDel(id) { try { const d = await db(); await new Promise(res => { const tx = d.transaction('glb', 'readwrite'); tx.objectStore('glb').delete(id); tx.oncomplete = res; tx.onerror = res; }); } catch (e) {} }

// ── 내 계정 클라우드(Storage 'mascot' 버킷: <내 사용자번호>/<id>.glb) ──
let API = null;
async function cloudUser() { try { const c = API && API.client && API.client(); if (!c) return null; const { data } = await Promise.race([c.auth.getSession(), new Promise(r => setTimeout(() => r({ data: null }), 4000))]); if (!data) return null; const u = data && data.session && data.session.user; return u ? { c, u } : null; } catch (e) { return null; } }
async function cloudUp(id, buf) { const x = await cloudUser(); if (!x) return 'nologin'; try { const { error } = await x.c.storage.from('mascot').upload(x.u.id + '/' + id + '.glb', new Blob([buf], { type: 'model/gltf-binary' }), { upsert: true, contentType: 'model/gltf-binary' }); return error ? String(error.message || error) : ''; } catch (e) { return String(e && e.message || e); } }
async function cloudDel(id) { const x = await cloudUser(); if (!x) return; try { await x.c.storage.from('mascot').remove([x.u.id + '/' + id + '.glb']); } catch (e) {} }
async function cloudSync() { // 클라우드에 있고 이 PC에 없는 캐릭터 → 받아서 보관
    const x = await cloudUser(); if (!x) return 0; let n = 0;
    try { const { data, error } = await x.c.storage.from('mascot').list(x.u.id, { limit: 50 }); if (error || !data) return 0; const have = new Set((await idbList()).map(r => r.id));
        for (const f of data) { const m = /^(.+)\.glb$/.exec(f.name || ''); if (!m || have.has(m[1])) continue; const r = await x.c.storage.from('mascot').download(x.u.id + '/' + f.name); if (r.error || !r.data) continue; const buf = await r.data.arrayBuffer(); await idbPut({ id: m[1], name: m[1] + '.glb', buf, size: buf.byteLength, t: Date.now(), cloud: 1 }); n++; } } catch (e) {}
    return n;
}

// ── 대사 ──
const pick = a => a[Math.floor(Math.random() * a.length)];
const JOKE = {
    common: ['세상에서 가장 착한 사자는? …자원봉사자! 🦁', '왕이 넘어지면? 킹콩! 👑', '바나나가 웃으면? 바나나킥 🍌', '소금의 유통기한은? 천일염이라 천 일이래요 🧂', '아몬드가 죽으면? 다이아몬드… 💎', '세상에서 가장 뜨거운 과일은? 천도복숭아! 🍑', '오리가 얼면? 언덕(언 duck) 🦆', '가장 무서운 비는? 사이비… 🌧', '할아버지가 좋아하는 돈은? 할머니 🙈', '물고기의 반대말은? 불고기! 🐟🔥', '눈이 녹으면? 눈물이요… ☃️', '자동차를 톡 치면? 카톡! 🚗', '딸기가 직장을 잃으면? 딸기시럽(실업) 🍓', '전화로 세운 건물은? 콜로세움 📞', '“쉬어 가세요”라고 써 두면 일이 줄어들까요? …제가 해 봤는데 안 줄어요 😅'],
    morning: ['좋은 아침이에요, 주인님! 오늘도 같이 힘내요 🐾', '아침은 드셨어요? 저는 벌써 두 번 먹었어요 😋', '오늘 일정 한 번 훑어보고 시작할까요? 📅', '커피 한 잔의 여유… 저는 우유로 할게요 🥛'],
    lunch: ['점심시간이에요! 맛있는 거 드세요 🍚', '오늘 점심 뭐 드세요? 저는 벌써 고민 중이에요 🤔', '배꼽시계가 울렸어요… 꼬르륵 🕛'],
    afternoon: ['졸릴 땐 기지개 한 번! 저도 같이 쭉~ 🙆', '오후 세 시의 고비… 물 한 잔 어떠세요? 💧', '눈이 침침하면 먼 곳을 20초만 봐 주세요 👀'],
    evening: ['퇴근까지 조금만 더! 화이팅 💪', '오늘 한 일 메모해 두면 내일의 내가 고마워해요 📝', '퇴근 준비~ 내일 할 일은 달력에 적어 둘까요? 🗓'],
    late: ['이 시간까지 일하세요? 무리하지 마세요… 🌙', '밤이 깊었어요. 저는 슬슬 졸려요 😪', '야근엔 따뜻한 차 한 잔 어떠세요? 🍵'],
    monday: ['월요일이에요… 우리 천천히 시동 걸어요 🚗', '월요병엔 달콤한 간식이 약이래요 🍫'],
    friday: ['불금이에요! 조금만 더 버티면 주말 🎉', '금요일 오후는 시간이 두 배로 느리게 가요… ⏳'],
    weekend: ['주말에도 일하세요? 대단해요… 저는 누워 있을게요 🛋', '주말엔 쉬는 게 일이에요, 주인님 😌'],
    redpanda: ['저 너구리 아니에요! 레서판다예요 🦝❌', '제 꼬리 줄무늬 몇 개인지 세어 보실래요? 🐾', '대나무는 하루에 몇 시간씩 먹어도 질리지 않아요 🎋', '나무 위 낮잠이 최고인데… 여긴 나무가 없네요 🌳', '추우면 꼬리로 얼굴을 감싸요. 천연 목도리! 🧣', '판다보다 제가 먼저 “판다”라는 이름을 받았대요 😎'],
    wombat: ['저는 땅굴 파기 전문가예요. 일도 깊이 파고들어요 ⛏', '웜뱃은 엉덩이가 단단해요. 제 자랑이에요 🍑', '제 특기는 네모 만들기예요… 뭔지는 비밀! 🟫', '천천히 가도 결국 도착해요. 웜뱃처럼요 🐢', '배 속 주머니가 뒤쪽으로 열려요. 흙 안 들어가게! 👜'],
    gopher: ['땅속에선 와이파이가 잘 안 터져요 📶', '볼주머니에 간식 숨겨 놨어요. 하나 드릴까요? 🥜', '저 굴 파는 속도 엄청 빨라요. 일 처리도요! ⛏', '고개만 쏙 내밀고 상황 파악 중… 👀', '오늘의 할 일, 제가 땅 파듯이 하나씩 처리해 볼게요 🕳']
};
const AWAY_BACK = ['앗, 오셨어요? 잠깐 산책 다녀왔어요 🐾', '다시 오셨네요! 보고 싶었어요 💕', '쉬는 동안 화면 지키고 있었어요! 😎'];
const CLICK = ['헤헤, 간지러워요 😆', '부르셨어요, 주인님? 🐾', '오늘도 제가 옆에 있을게요 💕', '쓰담쓰담 감사합니다 😊'];
function jokeNow(animal) {
    const d = new Date(), h = d.getHours() + d.getMinutes() / 60, wd = d.getDay(); const pool = [];
    const add = (k, w) => { for (let i = 0; i < w; i++) pool.push(k); };
    add('common', 3); add(animal in JOKE ? animal : 'common', 3);
    if (wd === 0 || wd === 6) add('weekend', 3); else { if (wd === 1 && h < 13) add('monday', 2); if (wd === 5 && h >= 13) add('friday', 3); }
    if (h >= 6 && h < 10) add('morning', 3); else if (h >= 11.5 && h < 13.5) add('lunch', 3); else if (h >= 14 && h < 16.5) add('afternoon', 2); else if (h >= 17 && h < 19.5) add('evening', 3); else if (h >= 21 || h < 4) add('late', 3);
    return pick(JOKE[pick(pool)]);
}
function greetNow(animal) { const h = new Date().getHours(); const n = NAMES[animal] || '캐릭터'; if (h >= 5 && h < 11) return '좋은 아침이에요, 주인님! 오늘도 ' + n + '가 함께할게요 🐾'; if (h >= 11 && h < 17) return '안녕하세요, 주인님! 오후도 힘내요 ☀️'; if (h >= 17 && h < 21) return '저녁이에요! 오늘 하루도 수고 많으셨어요 🌇'; return '늦은 시간이네요… 무리하지 마세요 🌙'; }

// ── 3D 그리기·표정(docs/mascot-demo2.js에서 옮김) ──
let SURF = null, SURFP = null, FC = null;
function cvTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function plane(tex, w, h) { const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.renderOrder = 5; return p; }
function sprite(ch, sz) { const t = cvTex(128, 128, (x) => { x.font = '100px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70); }); const m = new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0, depthTest: false }); const s = new THREE.Sprite(m); s.scale.set(sz, sz, sz); s.renderOrder = 6; return s; }
function brow1(ang, col, side) { return cvTex(128, 64, (x, w, h) => { x.strokeStyle = col; x.lineWidth = 19; x.lineCap = 'round'; const cy = h / 2; const dy = -side * ang * 20; x.beginPath(); x.moveTo(w / 2 - 40, cy - dy); x.quadraticCurveTo(w / 2, cy - dy * 0.2 - 6, w / 2 + 40, cy + dy); x.stroke(); }); }
function onFace(o, x, y, zFallback, K, off) { const r = SURF && SURF(x, y); if (r) { o.position.copy(r.p).addScaledVector(r.n, (off || 0.012) * K); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), r.n); } else o.position.set(x * K, y * K, zFallback * K); o.material.depthTest = true; o.material.polygonOffset = true; o.material.polygonOffsetFactor = -4; return o; }
function forehead(kind, K) {
    const tex = cvTex(256, 128, (x, w, h) => {
        let sd = 7; const rnd = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
        if (kind === 'red') { for (let i = 0; i < 14; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()); const cx = w / 2 + Math.cos(a) * r * w * 0.2, cy = h * 0.5 + Math.sin(a) * r * h * 0.22, rr = w * (0.16 + rnd() * 0.16), al = 0.1 + rnd() * 0.08;[cx, w - cx].forEach(px => { const g = x.createRadialGradient(px, cy, 0, px, cy, rr); g.addColorStop(0, 'rgba(255,50,50,' + al + ')'); g.addColorStop(0.5, 'rgba(255,60,60,' + (al * 0.45) + ')'); g.addColorStop(1, 'rgba(255,70,70,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, cy, rr, 0, Math.PI * 2); x.fill(); }); } }
        else { x.lineCap = 'round'; for (let i = 0; i < 5; i++) { const xx = w * 0.3 + i * w * 0.1 + (rnd() - 0.5) * 6; const g = x.createLinearGradient(0, h * 0.1, 0, h * 0.8); g.addColorStop(0, 'rgba(35,50,160,1)'); g.addColorStop(1, 'rgba(35,50,160,0)'); x.strokeStyle = g; x.lineWidth = 6 + rnd() * 2; x.beginPath(); x.moveTo(xx, h * (0.2 + rnd() * 0.08)); x.lineTo(xx, h * (0.7 + rnd() * 0.15)); x.stroke(); }
            for (let i = 0; i < 10; i++) { const cx = w * (0.32 + rnd() * 0.36), cy = h * (0.2 + rnd() * 0.3), rr = w * (0.07 + rnd() * 0.08); const g = x.createRadialGradient(cx, cy, 0, cx, cy, rr); g.addColorStop(0, 'rgba(80,100,210,.3)'); g.addColorStop(1, 'rgba(80,100,210,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.fill(); } }
        x.globalCompositeOperation = 'destination-in'; x.save(); x.translate(w / 2, h / 2); x.scale(1, h / w); const m = x.createRadialGradient(0, 0, 0, 0, 0, w / 2); (kind === 'red' ? [[0, 1], [0.2, 0.9], [0.4, 0.65], [0.6, 0.36], [0.8, 0.12], [1, 0]] : [[0, 1], [0.62, 0.95], [1, 0]]).forEach(([t, v]) => m.addColorStop(t, 'rgba(0,0,0,' + v + ')')); x.fillStyle = m; x.fillRect(-w / 2, -w / 2, w, w); x.restore(); x.globalCompositeOperation = 'source-over';
    });
    const E2 = FC.eyes; const ex = E2 ? (Math.abs(E2.L.x) + Math.abs(E2.R.x)) / 2 : FC.ex; const W = kind === 'red' ? ex * 5.2 : ex * 2.9, H = kind === 'red' ? ex * 2.8 : ex * 1.35, cy0 = FC.by + ex * 0.12; const NX = 14, NY = 8;
    const geo = new THREE.PlaneGeometry(W * K, H * K, NX, NY); const pos = geo.attributes.position; const col = new Float32Array(pos.count * 4); let zmin = null; const miss = [];
    for (let i = 0; i < pos.count; i++) { const vx = pos.getX(i) / K, vy = pos.getY(i) / K; const r = SURFP && SURFP(vx, cy0 + vy); col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1; if (r) { const q = r.clone(); q.z += 0.025 * K; pos.setXYZ(i, q.x, q.y, q.z); col[i * 4 + 3] = 1; zmin = zmin === null ? q.z : Math.min(zmin, q.z); } else { miss.push(i); pos.setXYZ(i, vx * K, (cy0 + vy) * K, 0); col[i * 4 + 3] = 0; } }
    miss.forEach(i => pos.setZ(i, zmin === null ? FC.bz * K : zmin));
    const ok = i => col[i * 4 + 3] > 0, Zg = i => pos.getZ(i), dx = W * K / NX, dy = H * K / NY, al = new Float32Array(pos.count);
    for (let r = 0; r <= NY; r++) for (let c = 0; c <= NX; c++) { const i = r * (NX + 1) + c; if (!ok(i)) continue; const L = c > 0 && ok(i - 1) ? i - 1 : i, R = c < NX && ok(i + 1) ? i + 1 : i, U = r > 0 && ok(i - NX - 1) ? i - NX - 1 : i, D = r < NY && ok(i + NX + 1) ? i + NX + 1 : i; const sx = (R !== L) ? (Zg(R) - Zg(L)) / (dx * (R - L)) : 0, sy = (D !== U) ? (Zg(D) - Zg(U)) / (dy * ((D - U) / (NX + 1))) : 0; const nz = 1 / Math.sqrt(1 + sx * sx + sy * sy); let t = (nz - 0.3) / 0.45; t = Math.max(0, Math.min(1, t)); const edge = (L === i || R === i || U === i || D === i) ? 0 : 1; al[i] = t * t * (3 - 2 * t) * edge; }
    for (let i = 0; i < pos.count; i++) col[i * 4 + 3] = al[i];
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); pos.needsUpdate = true;
    const p = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, vertexColors: true, depthTest: true, polygonOffset: true, polygonOffsetFactor: -4 })); p.renderOrder = 5; const g = new THREE.Group(); g.add(p); return g;
}
function browPair(ang, col, K) { if (FC.noBrow) { if (ang >= 0.5) return forehead('red', K); if (ang < 0) return forehead('blue', K); return new THREE.Group(); } const g = new THREE.Group(); for (const sd of [-1, 1]) { const ey = FC.eyes ? (sd < 0 ? FC.eyes.L : FC.eyes.R) : null; const p = plane(brow1(ang, col, sd), 0.12 * K * FC.bs, 0.06 * K * FC.bs); onFace(p, ey ? ey.x : sd * FC.ex, FC.by, FC.bz, K, 0.022); g.add(p); } return g; }
function blush1() { return cvTex(128, 64, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, 30); g.addColorStop(0, 'rgba(255,90,120,.85)'); g.addColorStop(1, 'rgba(255,90,120,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(w / 2, h / 2, 34, 20, 0, 0, 7); x.fill(); }); }
function blushPair(K, red) { const g = new THREE.Group(); for (const sd of [-1, 1]) { const p = plane(blush1(), 0.12 * K * FC.bs, 0.06 * K * FC.bs); if (red) p.material.color = new THREE.Color(1, 0.3, 0.25); const ey = FC.eyes ? (sd < 0 ? FC.eyes.L : FC.eyes.R) : null; onFace(p, ey ? ey.x * 1.2 : sd * FC.ex * 1.15, FC.cy, FC.cz, K); g.add(p); } return g; }
function mkExpr(K) {
    const E = {}; const mk = () => new THREE.Group();
    const ang = mk(); ang.add(browPair(1, '#3a1d12', K)); const v = sprite('💢', 0.1 * K); v.position.set(0.15 * K, FC.top * K, 0.12 * K); ang.add(v); ang.add(blushPair(K, true)); ang.userData.pulse = v; E.angry = ang;
    const sad = mk(); sad.add(browPair(-1, '#4a2a1a', K)); const tears = []; for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) { const t = sprite('💧', 0.05 * K); t.userData = { sx, ph: i * 0.5 }; sad.add(t); tears.push(t); } sad.userData.tears = tears; const TZ = {}; for (const sx of [-1, 1]) for (let i = 0; i <= 12; i++) { const yy = FC.ty - i * 0.01; const ey = FC.eyes ? (sx < 0 ? FC.eyes.L : FC.eyes.R) : null; const r = SURF && SURF(ey ? ey.x : sx * FC.ex, yy); TZ[sx + ':' + i] = r ? r.p.z / K + 0.015 : FC.tz; } sad.userData.TZ = TZ; const gl = sprite('💦', 0.08 * K); gl.position.set(-0.17 * K, FC.top * K, 0.1 * K); sad.add(gl); E.sad = sad;
    const hap = mk(); hap.add(blushPair(K, false)); const hs = []; for (let i = 0; i < 3; i++) { const h = sprite(i % 2 ? '✨' : '💕', 0.07 * K); h.userData = { ph: i / 3 }; hap.add(h); hs.push(h); } hap.userData.fl = hs; E.happy = hap;
    const dz = mk(); dz.add(browPair(-0.6, '#4a2a1a', K)); const st = []; for (let i = 0; i < 3; i++) { const t = sprite(i % 2 ? '💫' : '⭐', 0.07 * K); t.userData = { ph: i / 3 }; dz.add(t); st.push(t); } dz.userData.st = st; E.dizzy = dz;
    const ef = mk(); ef.add(browPair(0.6, '#3a1d12', K)); const sw = []; for (let i = 0; i < 3; i++) { const t = sprite('💦', 0.06 * K); t.userData = { ph: i / 3, sx: i % 2 ? 1 : -1 }; ef.add(t); sw.push(t); } ef.userData.sw = sw; E.effort = ef;
    const gm = mk(); gm.add(browPair(-1, '#4a2a1a', K)); const cl = sprite('🌧️', 0.13 * K); cl.position.set(0, (FC.top + 0.08) * K, 0.02 * K); gm.add(cl); gm.userData.cloud = cl; E.gloom = gm;
    const sc = mk(); sc.add(browPair(-1.2, '#4a2a1a', K)); const sw2 = []; for (let i = 0; i < 3; i++) { const t = sprite('💦', 0.06 * K); t.userData = { ph: i / 3, sx: i % 2 ? 1 : -1 }; sc.add(t); sw2.push(t); } sc.userData.sw = sw2; E.scared = sc;
    const sm = mk(); sm.add(browPair(0.25, '#3a1d12', K)); sm.add(blushPair(K, false)); const sp = sprite('😎', 0.09 * K); sp.position.set(0.17 * K, (FC.top - 0.02) * K, 0.12 * K); sm.add(sp); const tw = sprite('✨', 0.06 * K); tw.position.set(-0.16 * K, (FC.top - 0.05) * K, 0.14 * K); sm.add(tw); sm.userData.tw = tw; E.smug = sm;
    return E;
}
const EXPR_OF = { defeat_02: 'gloom', depressed: 'gloom', flee_01: 'scared', afraid: 'scared', fire: 'effort', cheer: 'happy', jump: 'happy', flip: 'happy', dribble: 'happy', crossover_dribble: 'happy', dance_01: 'happy', dance_02: 'happy', dance_03: 'happy', dance_04: 'happy', dance_05: 'happy', dance_06: 'happy', swagger: 'smug', complain_01: 'angry', cry: 'sad', fall: 'dizzy', basketball_shot: 'happy', play_video_game: 'happy', 'press-up': 'effort', angry_01: 'angry', angry_02: 'angry', angry_03: 'angry', box_01: 'angry', box_02: 'angry', box_03: 'angry', defeat_03: 'sad', clap: 'happy', agree: '' };
// ── 기념샵 소품(코드로 만든 3D) — 위치는 캐릭터마다 얼굴을 직접 재서(광선) 맞춤: measureAnchors ──
const ITEMS = [
    // 일반 25~100
    { id: 'glasses', slot: 'eyes', price: 0, tier: 'c', icon: '👓', name: '동그란 안경' },
    { id: 'goggles', slot: 'eyes', price: 80, tier: 'c', icon: '🥽', name: '물안경' },
    { id: 'swimring', slot: 'waist', price: 1200, tier: 'r', icon: '🛟', name: '수영 튜브 (물에 둥둥)' },
    { id: 'ribbon', slot: 'head', price: 25, tier: 'c', icon: '🎀', name: '리본' },
    { id: 'flower', slot: 'head', price: 25, tier: 'c', icon: '🌸', name: '꽃핀' },
    { id: 'mask', slot: 'face', price: 30, tier: 'c', icon: '😷', name: '마스크' },
    { id: 'beanie', slot: 'head', price: 40, tier: 'c', icon: '🧶', name: '비니' },
    { id: 'party', slot: 'head', price: 50, tier: 'c', icon: '🥳', name: '파티 모자' },
    { id: 'sun', slot: 'eyes', price: 60, tier: 'c', icon: '🕶', name: '선글라스' },
    { id: 'bowtie', slot: 'neck', price: 60, tier: 'c', icon: '🤵', name: '나비넥타이' },
    { id: 'mustache', slot: 'face', price: 70, tier: 'c', icon: '🧔', name: '콧수염' },
    { id: 'heartgl', slot: 'eyes', price: 80, tier: 'c', icon: '💗', name: '하트 안경' },
    { id: 'stargl', slot: 'eyes', price: 90, tier: 'c', icon: '⭐', name: '별 안경' },
    { id: 'scarf', slot: 'neck', price: 100, tier: 'c', icon: '🧣', name: '목도리' },
    // 고급 150~800
    { id: 'headband', slot: 'head', price: 150, tier: 'r', icon: '💪', name: '운동 머리띠' },
    { id: 'chef', slot: 'head', price: 200, tier: 'r', icon: '🍳', name: '셰프 모자' },
    { id: 'straw', slot: 'head', price: 250, tier: 'r', icon: '👒', name: '밀짚모자' },
    { id: 'bunny', slot: 'head', price: 300, tier: 'r', icon: '🐰', name: '토끼 귀' },
    { id: 'catears', slot: 'head', price: 300, tier: 'r', icon: '🐱', name: '고양이 귀' },
    { id: 'santa', slot: 'head', price: 350, tier: 'r', icon: '🎅', name: '산타 모자' },
    { id: 'headset', slot: 'head', price: 400, tier: 'r', icon: '🎧', name: '헤드셋' },
    { id: 'monocle', slot: 'eyes', price: 450, tier: 'r', icon: '🧐', name: '외눈 안경' },
    { id: 'tophat', slot: 'head', price: 500, tier: 'r', icon: '🎩', name: '실크햇' },
    { id: 'gradcap', slot: 'head', price: 600, tier: 'r', icon: '🎓', name: '학사모' },
    { id: 'medal', slot: 'neck', price: 700, tier: 'r', icon: '🏅', name: '금메달' },
    { id: 'necklace', slot: 'neck', price: 800, tier: 'r', icon: '📿', name: '진주 목걸이' },
    // 희귀 1000~3000
    { id: 'crown', slot: 'head', price: 1000, tier: 'e', icon: '👑', name: '왕관' },
    { id: 'devil', slot: 'head', price: 1500, tier: 'e', icon: '😈', name: '악마 뿔' },
    { id: 'halo', slot: 'head', price: 1500, tier: 'e', icon: '😇', name: '천사 고리' },
    { id: 'viking', slot: 'head', price: 2000, tier: 'e', icon: '⚔️', name: '바이킹 투구' },
    { id: 'wizard', slot: 'head', price: 2500, tier: 'e', icon: '🧙', name: '마법사 모자' },
    { id: 'wings', slot: 'back', price: 3000, tier: 'e', icon: '🕊', name: '천사 날개' },
    // 전설 5000~10000
    { id: 'diasun', slot: 'eyes', price: 5000, tier: 'l', icon: '💎', name: '다이아 선글라스' },
    { id: 'cape', slot: 'back', price: 6000, tier: 'l', icon: '🦸', name: '왕의 망토' },
    { id: 'rainbowhalo', slot: 'head', price: 7000, tier: 'l', icon: '🌈', name: '무지개 고리' },
    { id: 'goldwings', slot: 'back', price: 8000, tier: 'l', icon: '✨', name: '황금 날개' },
    { id: 'royalcrown', slot: 'head', price: 10000, tier: 'l', icon: '🏆', name: '전설의 왕관' }
];
const TIERS = { c: { name: '일반', col: '#94a3b8' }, r: { name: '고급', col: '#60a5fa' }, e: { name: '희귀', col: '#c084fc' }, l: { name: '전설', col: '#fbbf24' } };
const ITEM = {}; ITEMS.forEach(i => ITEM[i.id] = i);
const SLOT_NAMES = { eyes: '눈', head: '머리', face: '얼굴', neck: '목', back: '등', waist: '허리' };
// 동물별 미세 조정(단위 = 그 동물 머리 반폭 기준) — 화면으로 확인하며 맞춘 값
const ADJ = { redpanda: {}, wombat: {}, gopher: {} };
const MAT = (c, o) => { const p = { color: c, roughness: .55, metalness: .05, ...(o || {}) }; if (p.metalness > 0.4) { p.metalness = 0.4; p.roughness = Math.max(p.roughness, 0.35); } return new THREE.MeshStandardMaterial(p); }; // 주변 반사 없으면 금속이 검게 보여서 금속성 낮춤
const MS = (g, m, p, r, s) => { const x = new THREE.Mesh(g, m); if (p) x.position.set(p[0], p[1], p[2]); if (r) x.rotation.set(r[0], r[1], r[2]); if (s) x.scale.set(s[0], s[1], s[2]); return x; };
function heartShape(k) { const s = new THREE.Shape(); const P = (a, b) => [a * k, b * k]; s.moveTo(...P(0, -0.12)); s.bezierCurveTo(...P(-0.03, -0.08), ...P(-0.17, -0.03), ...P(-0.15, 0.06)); s.bezierCurveTo(...P(-0.13, 0.14), ...P(-0.03, 0.14), ...P(0, 0.07)); s.bezierCurveTo(...P(0.03, 0.14), ...P(0.13, 0.14), ...P(0.15, 0.06)); s.bezierCurveTo(...P(0.17, -0.03), ...P(0.03, -0.08), ...P(0, -0.12)); return s; }
function starShape(r1, r2) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? r2 : r1; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) s.lineTo(x, y); else s.moveTo(x, y); } s.closePath(); return s; }
function eyeArms(g, col, z0) { for (const s of [-1, 1]) g.add(MS(new THREE.BoxGeometry(0.022, 0.022, 0.42), MAT(col), [s * 0.37, 0.02, z0 - 0.21])); }
// 눈 단위: 두 눈 중심이 x=±0.2 / 머리 단위: 원점=눈썹 바로 위·머리 가운데 깊이, 반폭 0.56, 정수리 높이 P.T / 얼굴 단위: 원점=코끝 / 목 단위: 원점=목 가운데, 앞면 P.f
function ellTube(ax, az, r, flat) { const pts = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * ax, 0, Math.sin(a) * az)); } const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, r, 10, true); if (flat && flat !== 1) geo.scale(1, 1 / flat, 1); return geo; }
function buildItem(id, P) {
    const g = new THREE.Group(); const T = P.T || 0.45, f = P.f || 0.4, ER = P.er || 0.16, kz = (P.D || 0.56) / 0.56, fm = Math.max(P.fm || 0, f);
    if (id === 'glasses' || id === 'sun') { const dark = id === 'sun'; for (const s of [-1, 1]) { g.add(MS(new THREE.TorusGeometry(ER, 0.024, 12, 36), MAT(dark ? 0x111111 : 0x2b2b2b), [s * 0.2, 0, 0], null, dark ? [1, 0.8, 1] : null)); g.add(MS(new THREE.CircleGeometry(ER, 36), MAT(dark ? 0x0b0b0b : 0xbfe6ff, { transparent: true, opacity: dark ? 0.92 : 0.22, metalness: dark ? 0.6 : 0, roughness: dark ? 0.15 : 0.5 }), [s * 0.2, 0, 0.004], null, dark ? [1, 0.8, 1] : null)); }
        g.add(MS(new THREE.TorusGeometry(0.2 - ER, 0.018, 8, 16, Math.PI), MAT(0x2b2b2b), [0, 0.02, 0])); eyeArms(g, 0x2b2b2b, 0); }
    else if (id === 'heartgl' || id === 'stargl') { const heart = id === 'heartgl'; const k = ER / 0.13; for (const s of [-1, 1]) { const sh = heart ? heartShape(k * 1.05) : starShape(ER * 1.25, ER * 0.6); g.add(MS(new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false }), MAT(heart ? 0xe11d74 : 0xf59e0b), [s * 0.2, 0, -0.02])); const sh2 = heart ? heartShape(k * 0.85) : starShape(ER * 1.0, ER * 0.48); g.add(MS(new THREE.ShapeGeometry(sh2), MAT(heart ? 0xff7ab8 : 0xfde047, { transparent: true, opacity: 0.6 }), [s * 0.2, 0, 0.01])); }
        g.add(MS(new THREE.BoxGeometry(0.1, 0.022, 0.02), MAT(heart ? 0xe11d74 : 0xf59e0b), [0, 0.03, 0])); eyeArms(g, heart ? 0xe11d74 : 0xf59e0b, 0); }
    else if (id === 'ribbon') { const r = new THREE.Group(); const m = MAT(0xf472b6); for (const s of [-1, 1]) r.add(MS(new THREE.SphereGeometry(0.14, 20, 14), m, [s * 0.13, 0, 0], [0, 0, s * 0.45], [1, 0.62, 0.38])); r.add(MS(new THREE.SphereGeometry(0.06, 14, 10), MAT(0xdb2777))); r.position.set(0.3, T - 0.08, 0.14); r.rotation.set(0, 0.3, -0.35); g.add(r); }
    else if (id === 'flower') { const r = new THREE.Group(); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; r.add(MS(new THREE.SphereGeometry(0.075, 14, 10), MAT(0xfda4af), [Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0], null, [1, 1, 0.45])); } r.add(MS(new THREE.SphereGeometry(0.05, 12, 10), MAT(0xfacc15), [0, 0, 0.02])); r.position.set(0.32, T - 0.1, 0.2); r.rotation.set(0, 0.45, 0); g.add(r); }
    else if (id === 'beanie') { const h = Math.max(0.35, T + 0.08); g.add(MS(new THREE.SphereGeometry(0.6, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), MAT(0xe05a7a, { roughness: .95 }), [0, 0, 0], null, [1, h / 0.6, kz])); g.add(MS(new THREE.TorusGeometry(0.6, 0.075, 12, 40), MAT(0xf3d36b, { roughness: .95 }), [0, 0.03, 0], [Math.PI / 2, 0, 0], [1, kz, 1])); g.add(MS(new THREE.SphereGeometry(0.13, 16, 12), MAT(0xffffff, { roughness: 1 }), [0, h + 0.07, 0])); }
    else if (id === 'party') { const c = new THREE.Group(); c.add(MS(new THREE.ConeGeometry(0.22, 0.58, 28), MAT(0x60a5fa), [0, 0.29, 0])); c.add(MS(new THREE.TorusGeometry(0.17, 0.03, 8, 24), MAT(0xfde047), [0, 0.13, 0], [Math.PI / 2, 0, 0])); c.add(MS(new THREE.TorusGeometry(0.09, 0.025, 8, 20), MAT(0xf472b6), [0, 0.36, 0], [Math.PI / 2, 0, 0])); c.add(MS(new THREE.SphereGeometry(0.07, 12, 10), MAT(0xfde047), [0, 0.6, 0])); c.position.set(0.1, T - 0.08, -0.02); c.rotation.z = -0.25; g.add(c); }
    else if (id === 'chef') { g.add(MS(new THREE.CylinderGeometry(0.46, 0.5, 0.36, 28), MAT(0xffffff, { roughness: 1 }), [0, T - 0.04, 0], null, [1, 1, kz])); g.add(MS(new THREE.SphereGeometry(0.54, 28, 16), MAT(0xffffff, { roughness: 1 }), [0, T + 0.24, 0], null, [1, 0.6, kz])); }
    else if (id === 'straw') { const st = MAT(0xe8c872, { roughness: 1 }); const by = T * 0.45, ch = T + 0.12 - by; g.add(MS(new THREE.CylinderGeometry(0.88, 0.88, 0.03, 40), st, [0, by, 0], null, [1, 1, kz])); g.add(MS(new THREE.CylinderGeometry(0.47, 0.54, ch, 32), st, [0, by + ch / 2, 0], null, [1, 1, kz])); g.add(MS(new THREE.TorusGeometry(0.53, 0.035, 8, 36), MAT(0xdc2626), [0, by + 0.05, 0], [Math.PI / 2, 0, 0], [1, kz, 1])); }
    else if (id === 'santa') { const ry = T * 0.3; g.add(MS(new THREE.TorusGeometry(0.58, 0.1, 12, 40), MAT(0xffffff, { roughness: 1 }), [0, ry, 0], [Math.PI / 2, 0, 0], [1, kz, 1])); g.add(MS(new THREE.ConeGeometry(0.58, 0.95, 28), MAT(0xdc2626, { roughness: .9 }), [0, ry + 0.42, -0.08], [-0.4, 0, 0], [1, 1, kz])); g.add(MS(new THREE.SphereGeometry(0.12, 14, 10), MAT(0xffffff, { roughness: 1 }), [0, ry + 0.85, -0.3])); }
    else if (id === 'headset') { const R2 = 0.64, cy = T - R2 + 0.08; const m = MAT(0x1f2937, { metalness: .3, roughness: .4 }); g.add(MS(new THREE.TorusGeometry(R2, 0.045, 10, 40, Math.PI), m, [0, cy, 0])); for (const s of [-1, 1]) { g.add(MS(new THREE.CylinderGeometry(0.18, 0.18, 0.13, 24), MAT(0x3b82f6), [s * R2, cy - 0.02, 0], [0, 0, Math.PI / 2])); g.add(MS(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 24), MAT(0x111827), [s * (R2 - 0.02), cy - 0.02, 0], [0, 0, Math.PI / 2])); }
        g.add(MS(new THREE.CylinderGeometry(0.018, 0.018, 0.45, 8), m, [-R2 + 0.06, cy - 0.2, 0.22], [0.9, 0, 0.2])); g.add(MS(new THREE.SphereGeometry(0.045, 10, 8), MAT(0x111827), [-R2 + 0.14, cy - 0.33, 0.39])); }
    else if (id === 'crown') { const gold = MAT(0xffc83d, { metalness: .85, roughness: .28 }); g.add(MS(new THREE.CylinderGeometry(0.33, 0.33, 0.16, 32, 1, true), gold, [0, T + 0.02, 0])); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + Math.PI / 2; g.add(MS(new THREE.ConeGeometry(0.06, 0.16, 12), gold, [Math.cos(a) * 0.33, T + 0.17, Math.sin(a) * 0.33])); g.add(MS(new THREE.SphereGeometry(0.03, 10, 8), MAT(0xffffff, { metalness: .5 }), [Math.cos(a) * 0.33, T + 0.26, Math.sin(a) * 0.33])); }
        g.add(MS(new THREE.SphereGeometry(0.045, 12, 10), MAT(0xe11d48, { metalness: .3, roughness: .2 }), [0, T + 0.02, 0.335])); }
    else if (id === 'mask') { g.add(MS(new THREE.SphereGeometry(0.5, 32, 20), MAT(0xf5f7fa, { roughness: .9 }), [0, -0.04, -0.13], null, [0.6, 0.38, 0.3])); for (const yy of [-0.1, -0.03]) g.add(MS(new THREE.BoxGeometry(0.34, 0.008, 0.02), MAT(0xd7dde5), [0, yy, 0.012])); for (const s of [-1, 1]) g.add(MS(new THREE.BoxGeometry(0.02, 0.012, 0.32), MAT(0xe5e7eb), [s * 0.29, -0.05, -0.27])); }
    else if (id === 'mustache') { const m = MAT(0x3b2416, { roughness: .9 }); for (const s of [-1, 1]) g.add(MS(new THREE.SphereGeometry(0.5, 16, 12), m, [s * 0.11, -0.05, -0.01], [0, s * 0.3, s * 0.28], [0.24, 0.085, 0.08])); }
    else if (id === 'bowtie') { const m = MAT(0xdc2626); for (const s of [-1, 1]) g.add(MS(new THREE.ConeGeometry(0.085, 0.16, 16), m, [s * 0.085, 0, f + 0.03], [0, 0, s * Math.PI / 2])); g.add(MS(new THREE.SphereGeometry(0.045, 12, 10), MAT(0xb91c1c), [0, 0, f + 0.04])); }
    else if (id === 'scarf') { const m = MAT(0x2563eb, { roughness: .95 }); const ax = (P.rx || f * 1.15) + 0.06, az = (P.rz || f) + 0.06; g.add(new THREE.Mesh(ellTube(ax, az, 0.085, 0.75), m)); g.add(MS(new THREE.BoxGeometry(0.13, 0.32, 0.05), m, [0.16, -0.17, f + 0.04], [0.1, 0, 0.12])); for (const yy of [-0.1, -0.24]) g.add(MS(new THREE.BoxGeometry(0.135, 0.03, 0.055), MAT(0xffffff), [0.16 + (yy + 0.17) * -0.12, yy, f + 0.045], [0.1, 0, 0.12])); }
    else if (id === 'medal') { const rib = MAT(0x2563eb); const mz = fm + 0.11; for (const s of [-1, 1]) g.add(MS(new THREE.BoxGeometry(0.05, 0.24, 0.012), rib, [s * 0.07, -0.08, (f + mz) / 2 + 0.03], [-Math.atan2(mz - f, 0.22), 0, s * 0.45])); g.add(MS(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 28), MAT(0xffc83d, { metalness: .85, roughness: .25 }), [0, -0.21, mz], [Math.PI / 2, 0, 0])); g.add(MS(new THREE.ShapeGeometry(starShape(0.06, 0.028)), MAT(0xfff3b0, { metalness: .5 }), [0, -0.21, mz + 0.016])); }
    else buildItem2(id, P, g);
    g.traverse(o => { if (o.isMesh) { o.frustumCulled = false; } });
    return g;
}
// v610 새 소품(고급·희귀·전설) — 단위는 buildItem과 같음. 'back'(등) 단위: 원점=등 위쪽 겉면, 몸 반깊이 P.bd
function spr(ch, sz) { const s = sprite(ch, sz); s.material.opacity = 1; s.material.depthTest = true; return s; }
function sparkles(g, n, r, y, sz) { const ss = []; for (let i = 0; i < n; i++) { const s = spr(i % 2 ? '✨' : '⭐', sz); s.userData.ph = i / n; g.add(s); ss.push(s); } const prev = g.userData.tick; g.userData.tick = T => { prev && prev(T); ss.forEach((s, i) => { const a = T * 1.2 + s.userData.ph * Math.PI * 2; s.position.set(Math.cos(a) * r, y + Math.sin(T * 2 + i) * 0.04, Math.sin(a) * r); const k = 0.6 + 0.4 * Math.abs(Math.sin(T * 3 + i)); s.scale.setScalar(sz * k); }); }; }
function wingShape() { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.15, 0.25, 0.45, 0.45, 0.75, 0.42); s.bezierCurveTo(0.7, 0.3, 0.72, 0.22, 0.62, 0.16); s.bezierCurveTo(0.6, 0.06, 0.5, 0.02, 0.45, -0.05); s.bezierCurveTo(0.38, -0.12, 0.3, -0.18, 0.2, -0.2); s.bezierCurveTo(0.12, -0.15, 0.05, -0.08, 0, 0); return s; }
function buildItem2(id, P, g) {
    const T = P.T || 0.45, kz = (P.D || 0.56) / 0.56, f = P.f || 0.4, ER = P.er || 0.16, bd = P.bd || 0.4;
    const band = (col, R2) => MS(new THREE.TorusGeometry(R2 || 0.62, 0.035, 8, 36, Math.PI), MAT(col), [0, T - (R2 || 0.62) + 0.05, 0]);
    if (id === 'headband') { g.add(MS(new THREE.TorusGeometry(0.6, 0.06, 10, 40), MAT(0xef4444, { roughness: .9 }), [0, -0.01, 0], [Math.PI / 2, 0, 0], [1, kz, 1])); g.add(MS(new THREE.BoxGeometry(0.05, 0.2, 0.04), MAT(0xef4444), [0.5, -0.02, -0.3 * kz], [0, 0.6, 0.3])); g.add(MS(new THREE.BoxGeometry(0.05, 0.2, 0.04), MAT(0xef4444), [0.55, -0.05, -0.25 * kz], [0, 0.6, -0.3])); }
    else if (id === 'bunny') { g.add(band(0xf9a8d4)); for (const s of [-1, 1]) { const e = new THREE.Group(); e.add(MS(new THREE.SphereGeometry(0.5, 20, 14), MAT(0xffffff, { roughness: .9 }), [0, 0.22, 0], null, [0.12, 0.3, 0.06])); e.add(MS(new THREE.SphereGeometry(0.5, 20, 14), MAT(0xf9a8d4), [0, 0.22, 0.02], null, [0.07, 0.24, 0.04])); e.position.set(s * 0.2, T + 0.02, 0); e.rotation.z = -s * 0.18; g.add(e); } }
    else if (id === 'catears') { g.add(band(0x1f2937)); for (const s of [-1, 1]) { const e = new THREE.Group(); e.add(MS(new THREE.ConeGeometry(0.15, 0.26, 4), MAT(0x1f2937), [0, 0.13, 0], [0, Math.PI / 4, 0], [1, 1, 0.45])); e.add(MS(new THREE.ConeGeometry(0.09, 0.17, 4), MAT(0xf9a8d4), [0, 0.11, 0.03], [0, Math.PI / 4, 0], [1, 1, 0.3])); e.position.set(s * 0.3, T - 0.04, 0.02); e.rotation.z = -s * 0.35; g.add(e); } }
    else if (id === 'monocle') { const gold = MAT(0xd4a72c, { metalness: .8, roughness: .3 }); g.add(MS(new THREE.TorusGeometry(ER, 0.024, 12, 36), gold, [0.2, 0, 0])); g.add(MS(new THREE.CircleGeometry(ER, 36), MAT(0xe0f2fe, { transparent: true, opacity: 0.25 }), [0.2, 0, 0.004])); for (let i = 0; i < 10; i++) { const t = i / 9; g.add(MS(new THREE.SphereGeometry(0.012, 6, 5), gold, [0.2 + ER * 0.8 + t * 0.1, -ER * 0.6 - t * 0.35 + Math.sin(t * Math.PI) * 0.05, -t * 0.06])); } }
    else if (id === 'tophat') { const b = MAT(0x111827, { roughness: .6 }); g.add(MS(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 36), b, [0, T - 0.04, 0], null, [1, 1, kz])); g.add(MS(new THREE.CylinderGeometry(0.38, 0.36, 0.55, 32), b, [0, T + 0.24, 0], null, [1, 1, kz])); g.add(MS(new THREE.CylinderGeometry(0.385, 0.385, 0.09, 32), MAT(0xb91c1c), [0, T + 0.03, 0], null, [1, 1, kz])); }
    else if (id === 'gradcap') { const b = MAT(0x111827, { roughness: .7 }); g.add(MS(new THREE.CylinderGeometry(0.46, 0.5, 0.2, 32), b, [0, T - 0.02, 0], null, [1, 1, kz])); g.add(MS(new THREE.BoxGeometry(1.0, 0.04, 1.0), b, [0, T + 0.1, 0], [0, Math.PI / 4, 0])); g.add(MS(new THREE.SphereGeometry(0.04, 10, 8), MAT(0xfacc15), [0, T + 0.13, 0])); g.add(MS(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), MAT(0xfacc15), [0.38, T - 0.04, 0.38])); g.add(MS(new THREE.ConeGeometry(0.04, 0.1, 8), MAT(0xfacc15), [0.38, T - 0.22, 0.38])); }
    else if (id === 'necklace') { const pm = MAT(0xfdf6ec, { metalness: .3, roughness: .15 }); const ax = (P.rx || f * 1.1) + 0.035, az = Math.max(P.rz || f, P.fm || 0) + 0.04; for (let i = 0; i <= 26; i++) { const a = Math.PI + (i / 26) * Math.PI; const x = Math.cos(a) * ax, z = -Math.sin(a) * az; const fr = Math.max(0, z / az); g.add(MS(new THREE.SphereGeometry(i === 13 ? 0.05 : 0.032, 10, 8), pm, [x, -0.08 * fr * fr, z])); } }
    else if (id === 'devil') { const m = MAT(0xb91c1c, { roughness: .4 }); for (const s of [-1, 1]) { const h = new THREE.Group(); h.add(MS(new THREE.ConeGeometry(0.08, 0.28, 16), m, [0, 0.14, 0])); h.position.set(s * 0.26, T - 0.06, 0.12); h.rotation.set(-0.25, 0, -s * 0.45); g.add(h); } }
    else if (id === 'halo') { const h = MS(new THREE.TorusGeometry(0.36, 0.035, 12, 48), MAT(0xffe27a, { emissive: 0xffd34d, emissiveIntensity: 0.9, metalness: .4 }), [0, T + 0.28, 0], [Math.PI / 2, 0, 0]); g.add(h); g.userData.tick = T2 => { h.position.y = T + 0.28 + Math.sin(T2 * 2) * 0.03; h.rotation.z = T2 * 0.6; }; }
    else if (id === 'viking') { const met = MAT(0xcbd5e1, { metalness: .3, roughness: .4 }); const h = Math.max(0.35, T + 0.06); g.add(MS(new THREE.SphereGeometry(0.62, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), met, [0, 0, 0], null, [1, h / 0.62, kz])); g.add(MS(new THREE.TorusGeometry(0.62, 0.06, 10, 40), MAT(0x78350f), [0, 0.02, 0], [Math.PI / 2, 0, 0], [1, kz, 1])); g.add(MS(new THREE.BoxGeometry(0.06, 0.02, 0.62 * kz * 2), MAT(0x78350f), [0, h * 0.98, 0], [0.0, 0, 0])); const hm = MAT(0xfef3c7, { roughness: .5 }); for (const s of [-1, 1]) { const c = new THREE.Group(); c.add(MS(new THREE.ConeGeometry(0.09, 0.42, 16), hm, [0, 0.21, 0])); c.position.set(s * 0.6, h * 0.45, 0); c.rotation.z = -s * 0.9; g.add(c); } }
    else if (id === 'wizard') { const m = MAT(0x4c1d95, { roughness: .8 }); g.add(MS(new THREE.CylinderGeometry(0.85, 0.85, 0.03, 40), m, [0, T * 0.4, 0], null, [1, 1, kz])); const c = MS(new THREE.ConeGeometry(0.52, 1.05, 32), m, [0, T * 0.4 + 0.5, -0.05], [-0.25, 0, 0.12], [1, 1, kz]); g.add(c); for (let i = 0; i < 5; i++) { const st = MS(new THREE.ShapeGeometry(starShape(0.07, 0.03)), MAT(0xfde047, { emissive: 0xfde047, emissiveIntensity: .6, side: THREE.DoubleSide }), [Math.sin(i * 1.3) * 0.25, T * 0.4 + 0.2 + i * 0.15, 0.34 - i * 0.05]); g.add(st); } }
    else if (id === 'wings' || id === 'goldwings') { const gold = id === 'goldwings'; const m = MAT(gold ? 0xffc83d : 0xffffff, { roughness: gold ? .3 : .9, metalness: gold ? .7 : 0, emissive: gold ? 0x7a5200 : 0x000000, side: THREE.DoubleSide }); const ws = []; for (const s of [-1, 1]) { const w = new THREE.Group(); const sh = MS(new THREE.ExtrudeGeometry(wingShape(), { depth: 0.03, bevelEnabled: false }), m, [0, 0, 0]); sh.scale.set(s * 1.1, 1.1, 1); w.add(sh); w.position.set(s * 0.1, 0.1, -0.04); w.rotation.y = s * 0.55; g.add(w); ws.push([w, s]); } g.userData.tick = T2 => ws.forEach(([w, s]) => { w.rotation.y = s * (0.55 + Math.sin(T2 * (gold ? 3 : 2.2)) * 0.18); }); if (gold) sparkles(g, 4, 0.7, 0.3, 0.14); }
    else if (id === 'cape') { const m = MAT(0xb91c1c, { roughness: .85, side: THREE.DoubleSide }); const L = 1.05; const cp = MS(new THREE.CylinderGeometry(bd * 1.15, bd * 1.6, L, 24, 6, true, Math.PI / 2, Math.PI), m, [0, -L / 2 + 0.08, bd]); g.add(cp); g.add(MS(new THREE.TorusGeometry(bd * 1.15, 0.045, 8, 30, Math.PI), MAT(0xffc83d, { metalness: .8, roughness: .3 }), [0, 0.08, bd], [Math.PI / 2, 0, Math.PI])); g.add(MS(new THREE.SphereGeometry(0.06, 12, 10), MAT(0xffc83d, { metalness: .8 }), [-bd * 1.1, 0.08, bd + 0.15])); g.add(MS(new THREE.SphereGeometry(0.06, 12, 10), MAT(0xffc83d, { metalness: .8 }), [bd * 1.1, 0.08, bd + 0.15])); g.userData.tick = T2 => { cp.rotation.x = Math.sin(T2 * 1.6) * 0.04; }; }
    else if (id === 'diasun') { const fr = MAT(0xdbeafe, { metalness: .9, roughness: .1, emissive: 0x3b82f6, emissiveIntensity: .25 }); for (const s of [-1, 1]) { g.add(MS(new THREE.CircleGeometry(ER, 36), MAT(0x3b0764, { metalness: .6, roughness: .1, transparent: true, opacity: .92 }), [s * 0.2, 0, 0.004], null, [1, 0.8, 1])); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; g.add(MS(new THREE.OctahedronGeometry(0.03), fr, [s * 0.2 + Math.cos(a) * ER, Math.sin(a) * ER * 0.8, 0.01])); } } g.add(MS(new THREE.BoxGeometry(0.1, 0.025, 0.02), fr, [0, 0.03, 0])); eyeArms(g, 0xdbeafe, 0); sparkles(g, 3, 0.42, 0.1, 0.1); }
    else if (id === 'rainbowhalo') { const ring = new THREE.Group(); const cols = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0x6366f1, 0xa855f7]; cols.forEach((c, i) => ring.add(MS(new THREE.TorusGeometry(0.3 + i * 0.022, 0.012, 8, 48), MAT(c, { emissive: c, emissiveIntensity: .7 }), [0, 0, 0]))); ring.position.set(0, T + 0.3, 0); ring.rotation.x = Math.PI / 2; g.add(ring); sparkles(g, 5, 0.45, T + 0.3, 0.1); const pt = g.userData.tick; g.userData.tick = T2 => { pt && pt(T2); ring.rotation.z = T2 * 0.8; ring.position.y = T + 0.3 + Math.sin(T2 * 2) * 0.03; }; }
    else if (id === 'royalcrown') { const gold = MAT(0xffc83d, { metalness: .9, roughness: .2, emissive: 0x6b4a00, emissiveIntensity: .4 }); g.add(MS(new THREE.SphereGeometry(0.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT(0x7f1d1d, { roughness: .9 }), [0, T, 0], null, [1, 0.55, 1])); g.add(MS(new THREE.CylinderGeometry(0.42, 0.4, 0.22, 36, 1, true), gold, [0, T + 0.05, 0])); g.add(MS(new THREE.TorusGeometry(0.41, 0.03, 8, 40), gold, [0, T - 0.06, 0], [Math.PI / 2, 0, 0])); const gems = [0xe11d48, 0x2563eb, 0x16a34a, 0xa855f7]; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 2; g.add(MS(new THREE.ConeGeometry(0.07, 0.22, 12), gold, [Math.cos(a) * 0.42, T + 0.27, Math.sin(a) * 0.42])); g.add(MS(new THREE.SphereGeometry(0.035, 10, 8), MAT(gems[i % 4], { emissive: gems[i % 4], emissiveIntensity: .6 }), [Math.cos(a) * 0.43, T + 0.05, Math.sin(a) * 0.43])); } g.add(MS(new THREE.OctahedronGeometry(0.075), MAT(0x93c5fd, { emissive: 0x60a5fa, emissiveIntensity: .8, metalness: .5 }), [0, T + 0.07, 0.44])); g.add(MS(new THREE.SphereGeometry(0.06, 12, 10), gold, [0, T + 0.3, 0])); sparkles(g, 6, 0.55, T + 0.25, 0.12); }
    else if (id === 'goggles') { const fr = MAT(0x0ea5e9, { roughness: .4 }); for (const s of [-1, 1]) { g.add(MS(new THREE.TorusGeometry(ER, 0.028, 12, 36), fr, [s * 0.2, 0, 0.004], null, [1.1, 0.85, 1])); g.add(MS(new THREE.CircleGeometry(ER, 36), MAT(0x7dd3fc, { transparent: true, opacity: 0.4, metalness: .3, roughness: .1 }), [s * 0.2, 0, 0.008], null, [1.1, 0.85, 1])); g.add(MS(new THREE.SphereGeometry(0.018, 8, 6), MAT(0xffffff, { emissive: 0xffffff, emissiveIntensity: .6 }), [s * 0.2 - 0.04, 0.04, 0.014])); } g.add(MS(new THREE.BoxGeometry(0.09, 0.022, 0.022), fr, [0, 0, 0.004])); for (const s of [-1, 1]) g.add(MS(new THREE.BoxGeometry(0.06, 0.035, 0.03), MAT(0x1e293b), [s * (0.2 + ER * 1.1 + 0.02), 0, -0.005])); }
    else if (id === 'swimring') { const ax = (P.rx || 0.5) + 0.12, az = (P.rz || 0.4) + 0.12; g.add(new THREE.Mesh(ellTube(ax, az, 0.12, 1), MAT(0xffffff, { roughness: .5 }))); const red = MAT(0xef4444, { roughness: .5 }); for (let i = 0; i < 4; i++) { const a0 = i * Math.PI / 2 + Math.PI / 4; const pts = []; for (let k = 0; k <= 8; k++) { const a = a0 - 0.32 + k * 0.08; pts.push(new THREE.Vector3(Math.cos(a) * ax, 0, Math.sin(a) * az)); } g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.123, 10, false), red)); } }
    else return false;
    return true;
}


// 얼굴 위치 재기(쉬는 자세에서 광선으로): 눈 앞면·머리 정수리·머리 폭·코끝·목(턱 아래 가장 들어간 곳)
let ANCH = {}, worn = {};
function measureAnchors(hp, K) {
    const V = (a, b, c) => new THREE.Vector3(a, b, c);
    const hitP = (o, d) => { rc.set(o, d); const h = rc.intersectObjects(meshes, false)[0]; return h ? h.point.clone() : null; };
    const fz = (x0, y0) => { const p = hitP(V(x0, y0, hp.z + 5 * K), V(0, 0, -1)); return p ? p.z : null; };
    const bz = (x0, y0) => { const p = hitP(V(x0, y0, hp.z - 5 * K), V(0, 0, 1)); return p ? p.z : null; };
    const topY = (x0, z0) => { const p = hitP(V(x0, hp.y + 5 * K, z0), V(0, -1, 0)); return p ? p.y : null; };
    const sideX = (y0, z0, s) => { const p = hitP(V(hp.x + s * 5 * K, y0, z0), V(-s, 0, 0)); return p ? p.x : null; };
    const E = FC.eyes; const eyeY = hp.y + (E ? (E.L.y + E.R.y) / 2 : FC.by - 0.04) * K;
    const eyeTop = hp.y + (E ? Math.max(E.L.top, E.R.top) : FC.by - 0.02) * K, eyeBot = hp.y + (E ? Math.min(E.L.bot, E.R.bot) : FC.ty) * K;
    const eyeH = E ? ((E.L.h + E.R.h) / 2) * K : 0.05 * K, eyeW = E ? ((E.L.w + E.R.w) / 2) * K : 0.05 * K;
    const exK = FC.ex * K; const cx = hp.x + (E ? (E.L.x + E.R.x) / 2 : 0) * K;
    const zf0 = fz(hp.x, eyeTop) ?? hp.z + 0.2 * K, zb0 = bz(hp.x, eyeTop) ?? hp.z - 0.2 * K, zc = (zf0 + zb0) / 2;
    const yTop = topY(hp.x, zc) ?? (hp.y + 0.35 * K);
    const xr = sideX(eyeTop, zc, 1), xl = sideX(eyeTop, zc, -1); const halfW = (xr != null && xl != null) ? (xr - xl) / 2 : 0.22 * K;
    const s = halfW / 0.56;
    // 눈: 두 눈 앞면 중 더 튀어나온 곳 + 조금 앞
    const ezL = fz(hp.x + (E ? E.L.x : -FC.ex) * K, eyeY), ezR = fz(hp.x + (E ? E.R.x : FC.ex) * K, eyeY);
    const ez = Math.max(ezL ?? zf0, ezR ?? zf0);
    const se = exK / 0.2; const er = Math.max(0.13, Math.min(0.19, (Math.max(eyeW, eyeH) * 0.62) / se)); // 테 반지름(눈 크기에 맞춤)
    // 코끝: 눈 아래로 내려가며 가장 앞으로 나온 곳
    let nose = null; for (let yy = eyeBot; yy > eyeBot - 0.22 * K; yy -= 0.004 * K) { const z = fz(cx, yy); if (z != null && (!nose || z > nose.z)) nose = { y: yy, z }; }
    if (!nose) nose = { y: eyeBot - 0.05 * K, z: zf0 };
    const mk = (slot, p, sc, bone, info) => { const a = (ADJ[loadedId] || {})[slot] || {}; p = p.clone().add(V((a.dx || 0) * sc, (a.dy || 0) * sc, (a.dz || 0) * sc)); sc *= (a.ds || 1); bone.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(bone.matrixWorld).invert(); const L = new THREE.Matrix4().multiplyMatrices(inv, new THREE.Matrix4().compose(p, new THREE.Quaternion(), V(sc, sc, sc))); return { bone, L, info }; };
    const hy = eyeTop + Math.max(0.02 * K, eyeH * 0.5);
    ANCH = {
        eyes: mk('eyes', V(cx, eyeY, ez + 0.014 * K), se, head, { er }),
        head: mk('head', V(hp.x, hy, zc), s, head, { T: (yTop - hy) / s, D: Math.max(0.4, Math.min(0.9, ((zf0 - zb0) / 2) / s)) }),
        face: mk('face', V(cx, nose.y, nose.z + 0.004 * K), s, head, {}),
    };
    _mk = mk; _hs = s; _noseL = head.worldToLocal(V(cx, nose.y, nose.z));
    window.__ddbMascotAnch = { K, s, se, er, T: (yTop - hy) / s, nose: (nose.y - hp.y) / K, halfW: halfW / K, cx: (cx - hp.x) / K };
}
let _mk = null, _hs = 1, _noseL = null, WATER = null, waterG = null;
// v624: 수영 튜브를 차면 집(제자리)에서 물에 반쯤 잠긴 모습 — 몸 아래쪽은 파란 물 너머로 비침, 물결 동그라미
function waterTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(56,189,248,0.85)'); gr.addColorStop(0.55, 'rgba(56,189,248,0.7)'); gr.addColorStop(0.85, 'rgba(125,211,252,0.35)'); gr.addColorStop(1, 'rgba(125,211,252,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
let CLIP = null, clipOn = false;
function waterBuild() { if (waterG) { try { S.remove(waterG); } catch (e) {} waterG = null; } if (!WATER) return; const W = WATER; const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CircleGeometry(W.r, 48), new THREE.MeshBasicMaterial({ map: waterTex(), transparent: true, depthWrite: false })); top.rotation.x = -Math.PI / 2; top.position.set(W.cx, W.y, W.cz); top.renderOrder = 4; g.add(top);
    const rings = []; for (let i = 0; i < 3; i++) { const rg = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide })); rg.rotation.x = -Math.PI / 2; rg.position.set(W.cx, W.y + 0.002, W.cz); rg.renderOrder = 5; rg.userData.ph = i / 3; g.add(rg); rings.push(rg); }
    g.userData.tick = T => { rings.forEach(rg => { const t = (T * 0.35 + rg.userData.ph) % 1; const sc = W.r * (0.3 + t * 0.6); rg.scale.set(sc, sc, 1); rg.material.opacity = 0.6 * (1 - t); }); top.position.y = W.y + Math.sin(T * 1.6) * 0.004; };
    CLIP = new THREE.Plane(new THREE.Vector3(0, 1, 0), -W.y + 0.004);
    g.visible = false; S.add(g); waterG = g; }
function waterClip(on) { if (on === clipOn || !model) return; clipOn = on; try { R.localClippingEnabled = true; } catch (e) {} model.traverse(o => { if (!o.isMesh || !o.material) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.clippingPlanes = on && CLIP ? [CLIP] : null; m.needsUpdate = true; }); }); }
function measureNeck(K) { // 평소 자세에서: 코끝 아래로 내려가며 앞면이 가장 들어간 곳(턱 밑) = 목
    if (!_mk || !_noseL || !head) return; const V = (a, b, c) => new THREE.Vector3(a, b, c); const s = _hs;
    const hitP = (o, d) => { rc.set(o, d); const h = rc.intersectObjects(meshes, false)[0]; return h ? h.point.clone() : null; };
    const nw = head.localToWorld(_noseL.clone()); const fz = y0 => { const p = hitP(V(nw.x, y0, nw.z + 5 * K), V(0, 0, -1)); return p ? p.z : null; }; const bz = y0 => { const p = hitP(V(nw.x, y0, nw.z - 5 * K), V(0, 0, 1)); return p ? p.z : null; };
    let neck = null, prev = null, rising = 0; for (let yy = nw.y - 0.02 * K; yy > nw.y - 0.45 * K; yy -= 0.005 * K) { const z = fz(yy); if (z == null) continue; if (!neck || z < neck.z) { neck = { y: yy, z }; rising = 0; } else if (prev != null && z > prev + 0.0005 * K) { rising++; if (rising > 6) break; } prev = z; }
    if (!neck) neck = { y: nw.y - 0.15 * K, z: nw.z - 0.05 * K };
    const nb = bz(neck.y) ?? (neck.z - 0.3 * K); const nzc = (neck.z + nb) / 2; const chestZ = fz(neck.y - 0.21 * s) ?? neck.z;
    let neckB = null; model.traverse(o => { if (o.isBone && /Neck$/.test(o.name) && !neckB) neckB = o; });
    // v624: 목 둘레를 타원으로 잼(좌우 폭 rx·앞뒤 rz) — 몸통 뼈(Spine2)에 붙여 몸이 움직일 때 같이 따라가게(목뼈는 머리 따라 너무 흔들림)
    const sideX = (y0, z0, sg) => { const p = hitP(V(nw.x + sg * 5 * K, y0, z0), V(-sg, 0, 0)); return p ? p.x : null; };
    const ny = neck.y - 0.02 * s; const xr = sideX(ny, nzc, 1), xl = sideX(ny, nzc, -1); const ncx = (xr != null && xl != null) ? (xr + xl) / 2 : nw.x; const rz0 = (neck.z - nb) / 2 / s; let rx = (xr != null && xl != null) ? (xr - xl) / 2 / s : rz0 * 1.15; rx = Math.max(rz0 * 0.9, Math.min(rz0 * 1.25, rx)); // 옆으로 잰 폭엔 팔이 같이 걸릴 수 있어 앞뒤 두께 기준으로 제한
    let spineB = null; model.traverse(o => { if (o.isBone && /Spine2$/.test(o.name) && !spineB) spineB = o; });
    ANCH.neck = _mk('neck', V(ncx, ny, nzc), s, spineB || neckB || head, { f: (neck.z - nzc) / s, fm: (chestZ - nzc) / s, rx, rz: rz0 });
    // 등: 목 조금 아래 높이에서 뒤쪽 겉면(날개·망토)
    let spine = null; model.traverse(o => { if (o.isBone && /Spine2$/.test(o.name) && !spine) spine = o; });
    const by = neck.y - 0.12 * s; const bkz = bz(by), fkz = fz(by);
    if (bkz != null) { const bdd = fkz != null ? (fkz - bkz) / 2 / s : 0.4; ANCH.back = _mk('back', V(nw.x, by, bkz), s, spine || neckB || head, { bd: Math.max(0.2, Math.min(0.9, bdd)) }); }
    Object.assign(window.__ddbMascotAnch || {}, { neck: neck.y, f: (neck.z - nzc) / s });
    // v624: 허리(수영 튜브·물 높이) — 발에서 키의 40% 높이 몸통 단면
    try { const bb = new THREE.Box3().setFromObject(model, true); const wy = bb.min.y + (bb.max.y - bb.min.y) * 0.40; const cxm = (bb.min.x + bb.max.x) / 2, czm = (bb.min.z + bb.max.z) / 2;
        const sx = sg => { const p = hitP(V(cxm + sg * 5 * K, wy, czm), V(-sg, 0, 0)); return p ? p.x : null; }; const fp = hitP(V(cxm, wy, czm + 5 * K), V(0, 0, -1)), bp = hitP(V(cxm, wy, czm - 5 * K), V(0, 0, 1)); const xr = sx(1), xl = sx(-1);
        if (xr != null && xl != null && fp && bp) { const wc = V((xr + xl) / 2, wy, (fp.z + bp.z) / 2); let hips = null; model.traverse(o => { if (o.isBone && /Hips$/.test(o.name) && !hips) hips = o; }); ANCH.waist = _mk('waist', wc, s, hips || spine || head, { rx: (xr - xl) / 2 / s, rz: (fp.z - bp.z) / 2 / s }); WATER = { y: wy, foot: bb.min.y, r: Math.max(xr - xl, fp.z - bp.z) * 1.05, cx: wc.x, cz: wc.z }; } } catch (e) {}
}
/* v646: 소품마다 위치·크기 손보기(동물별) — {동물:{소품:{dx,dy,dz,ds,rz}}} dx 좌우·dy 위아래·dz 앞뒤(소품 크기 기준 비율), ds 크기 배율, rz 기울기(도). 관리자가 저장하면 서버(mascot_adj)로 모두에게, 아니면 이 PC에만 */
let IADJ = {}; let IADJ_L = (() => { try { return JSON.parse(localStorage.getItem('ddb_mascot_adj') || '{}'); } catch (e) { return {}; } })();
const adjOf = (an, id) => { const L = (IADJ_L[an] || {})[id], Sv = (IADJ[an] || {})[id]; return L || Sv || null; };
function applyAdj(o, id) { const j = adjOf(loadedId, id); if (!j) return; const k = o.scale.x || 1; if (j.dx) o.translateX(j.dx * k); if (j.dy) o.translateY(j.dy * k); if (j.dz) o.translateZ(j.dz * k); if (j.rz) o.rotateZ(j.rz * Math.PI / 180); if (j.ds && j.ds !== 1) o.scale.multiplyScalar(j.ds); }
async function loadAdj() { try { const x2 = API && API.client ? API.client() : null; if (!x2) return; const { data, error } = await x2.from('mascot_adj').select('animal,item,dx,dy,dz,ds,rz'); if (error || !data) return; const m = {}; data.forEach(r => { (m[r.animal] = m[r.animal] || {})[r.item] = { dx: +r.dx || 0, dy: +r.dy || 0, dz: +r.dz || 0, ds: +r.ds || 1, rz: +r.rz || 0 }; }); IADJ = m; try { wearAll(); } catch (e) {} } catch (e) {} }
function wear(slot, id) { // 소품 착용(없애려면 id=null)
    if (worn[slot]) { try { worn[slot].parent && worn[slot].parent.remove(worn[slot]); } catch (e) {} worn[slot] = null; }
    const a = ANCH[slot]; if (!id || !a || !ITEM[id] || ITEM[id].slot !== slot) return;
    const o = buildItem(id, a.info); a.L.decompose(o.position, o.quaternion, o.scale); applyAdj(o, id); a.bone.add(o); worn[slot] = o;
    if (slot === 'waist' && !waterG) waterBuild();
}
function wornIds() { return (cfg.equip && cfg.equip[loadedId]) || {}; }
function wearAll() { const w = wornIds(); for (const sl of Object.keys(SLOT_NAMES)) wear(sl, w[sl] || null); }

// ── 성격(동물마다) ──
const PERS = {
    redpanda: { title: '겁 많고 조심스럽지만 허세 부리는 성격', poke: { seq: ['afraid', 'angry_02'], lines: ['ㅁ…뭘 봐! 혼난다!', '가, 가까이 오지 마! 나 무서운 레서판다야!', '두 발로 섰다! 나 이제 엄청 크지?! …크지?', '으르릉…! (사실 조금 무서워요)', '경계 태세! 꼬리 빵빵! 🐾'] }, startle: { clip: 'afraid', lines: ['히익! 깜짝이야…', '누, 누구세요…?', '(움찔) …아, 주인님이었구나'] }, fidget: { every: [7, 12], clips: ['agree'], lines: ['(두리번두리번…) 아무도 없죠?', '저… 주인님 거기 계시죠?', '조용한 게 좋아요… 소곤소곤'] }, happy: ['clap', 'dance_02', 'dance_03', 'dance_05'] },
    wombat: { title: '느긋한 먹보 고집쟁이', poke: { seq: ['complain_01', 'box_01'], lines: ['뭐야! 나 지금 쉬는 중이라고!', '웜뱃 엉덩이 박치기 맛 좀 볼래?', '자꾸 건드리면… 땅굴 파고 들어간다?', '흥, 나 단단하거든! 💪'] }, startle: { clip: 'afraid', lines: ['으음? 밥 시간이에요?', '깜짝이야… 간식인 줄 알았잖아요'] }, fidget: { every: [5, 9], clips: ['press-up', 'play_video_game', 'swim'], lines: ['운동은 꾸준히~ 하나, 둘! 💪', '잠깐만요, 이 판만 깨고요 🎮', '느긋하게~ 천천히 해도 괜찮아요'] }, happy: ['clap', 'dance_01', 'dance_02', 'dance_03', 'dance_05', 'basketball_shot'] },
    gopher: { title: '수다쟁이 호기심 대장', poke: { seq: ['swagger', 'fire'], lines: ['후후, 제 볼주머니 근육 보셨어요? 😎', '건드리면 땅굴로 쏙 도망간다~!', '어이쿠! 놀랐잖아요! 그래도 안 무서워요!', '저 오늘 컨디션 최고예요! 🔥'] }, startle: { clip: 'flee_01', lines: ['으악! 도망가자~!', '앗! 깜짝이야! 굴 어디 갔지?!'] }, fidget: { every: [4, 7], clips: ['dribble', 'crossover_dribble', 'basketball_shot', 'jump', 'swagger'], lines: ['주인님! 제 드리블 좀 보세요! 🏀', '있잖아요 있잖아요! …까먹었어요 😅', '오늘도 바쁘다 바빠~ 🏃'] }, happy: ['cheer', 'jump', 'clap', 'dance_01', 'dance_04', 'dance_06'] }
};
const PERS0 = { poke: { seq: ['agree'], lines: ['헤헤, 간지러워요!'] }, startle: null, fidget: { every: [8, 14], clips: ['agree'], lines: [] }, happy: null };
const pers = () => PERS[loadedId] || PERS0;
// ── 상식·넌센스 ──
const TRIVIA = ['문어는 심장이 3개래요 🐙', '바나나는 식물학적으로 베리(장과)예요. 딸기는 아니고요 🍌', '번개는 태양 표면보다 몇 배나 뜨거워요 ⚡', '낙타 혹에는 물이 아니라 지방이 들어 있어요 🐫', '금붕어 기억력이 3초라는 건 사실이 아니래요. 몇 달도 기억해요 🐠', '펭귄도 무릎이 있어요! 털 속에 숨어 있을 뿐 🐧', '코알라는 하루에 18~22시간을 자요 🐨', '얼룩말 줄무늬는 지문처럼 모두 달라요 🦓', '달은 해마다 약 3.8cm씩 지구에서 멀어지고 있어요 🌙', '북극곰 털 아래 피부는 검은색이에요 🐻‍❄️', '상어는 공룡보다 먼저 지구에 살았어요 🦈', '사람은 하루에 약 2만 번 숨을 쉬어요 🫁', '어른 몸의 뼈는 206개예요 🦴', '커피콩은 사실 커피나무 열매의 씨앗이에요 ☕', '한글은 1443년에 만들어지고 1446년에 반포됐어요 📜', '꿀은 잘 밀봉하면 아주 오랫동안 상하지 않아요 🍯', '하품은 보기만 해도 옮는 경우가 많대요 🥱', '레서판다는 손목뼈가 튀어나와 엄지처럼 대나무를 잡아요 🎋', '웜뱃 똥은 네모 모양이에요. 진짜예요! 🟫', '고퍼(뒤쥐)는 털로 된 볼주머니가 있고 뒤집어서 청소도 해요 🐹', '눈을 뜨고 재채기하기는 거의 불가능해요 🤧', '사람 코는 약 1조 가지 냄새를 구별할 수 있다는 연구도 있어요 👃'];
const NONSENSE = [['세상에서 가장 빠른 닭은?', '후다닥'], ['왕이 궁에 들어가기 싫을 때 하는 말은?', '궁시렁궁시렁'], ['진짜 새의 이름은?', '참새'], ['미국에서 비가 오면?', 'USB(유에스비)'], ['새우가 주인공인 드라마는?', '대하드라마'], ['모든 사람을 일어나게 하는 숫자는?', '다섯(다 서!)'], ['가장 지루한 중학교는?', '로딩중'], ['소가 웃으면?', '우하하'], ['개가 사람을 가르치면?', '개인지도'], ['깨가 죽으면?', '주근깨'], ['차가 놀라면?', '카놀라유'], ['사과가 웃으면?', '풋사과'], ['가장 억울한 도형은?', '원통'], ['세상에서 가장 쉬운 숫자는?', '190,000 (십구만 → 쉽구만)'], ['화장실에서 방금 나온 사람은?', '일본 사람(볼일 본 사람)'], ['다리미가 좋아하는 음식은?', '피자(펴자!)'], ['물고기 중 가장 학벌이 좋은 물고기는?', '고등어'], ['반성문을 영어로 하면?', '글로벌(글로 벌)'], ['신사가 자기소개할 때 하는 말은?', '신사임당'], ['자동차가 가장 무서워하는 귀신은?', '차사고… 아니 처녀귀신 말고 “차귀신”이요 🚗'], ['딸기가 회사에서 잘리면?', '딸기시럽(실업)'], ['오리가 얼면?', '언덕(언 duck)']];
function ctx() { try { return window.__ddbMascotCtx || {}; } catch (e) { return {}; } }
// v622: 알려 줄 것 설정 — D-Day: anniv(기념일만)·dday(기념일+D-Day, 반복 빼고)·all(반복 일정까지)·off
const NT = () => Object.assign({ dday: 'anniv', fb: true, sched: true }, cfg.notify || {});
const DD_MODES = [['anniv', '기념일만'], ['dday', '기념일 + D-Day (반복 일정 빼고)'], ['all', '반복 일정까지 전부'], ['off', '알리지 않기']];
function ddList() { const m = NT().dday; if (m === 'off') return []; const days = ctx().ddDays || 14; return (ctx().ddays || []).filter(d => d.left <= days && (m === 'all' || (m === 'anniv' ? d.kind === 'anniversary' : d.kind !== 'repeat'))); }
function schedList() { return NT().sched ? (ctx().events || []) : []; }
function fbList() { return NT().fb ? (ctx().feedback || []) : []; }
const DAYW = ['오늘', '내일', '모레'];
function talkSched() { const ev = schedList(); if (!ev.length) return false; const lines = ev.slice(0, 4).map(e => '· ' + (DAYW[e.in] || '') + ' ' + (e.time ? e.time + ' ' : '') + e.title); say('🗓 다가오는 일정이에요\n' + lines.join('\n') + (ev.length > 4 ? '\n… 외 ' + (ev.length - 4) + '건' : ''), { prio: 1, ms: 14000 }); return true; }
// 켤 때 한 번(3시간에 한 번까지): 설정한 것들을 모아 말풍선으로 알려 줌
function brief(force) { try { const last = +localStorage.getItem('ddb_mascot_brief') || 0; if (!force && Date.now() - last < 3 * 3600000) return false; const L = []; const dd = ddList(); dd.slice(0, 3).forEach(d => { L.push((d.left === 0 ? '🎉 오늘 ' : d.left === 1 ? '⏰ 내일 ' : '📅 ' + d.left + '일 뒤 ') + d.t); ddMark(d.t); }); if (dd.length > 3) L.push('   … 외 ' + (dd.length - 3) + '건');
    const ev = schedList(); if (ev.length) L.push('🗓 ' + ev.slice(0, 2).map(e => (DAYW[e.in] || '') + ' ' + (e.time ? e.time + ' ' : '') + e.title).join(' · ') + (ev.length > 2 ? ' 외 ' + (ev.length - 2) + '건' : ''));
    const fb = fbList(); if (fb.length) L.push('📝 피드백 메모 ' + fb.length + '개 남아 있어요');
    if (!L.length) { if (force) say('지금은 알려 드릴 게 없어요! 여유로운 하루 되세요 😊', { prio: 2 }); return false; }
    localStorage.setItem('ddb_mascot_brief', String(Date.now())); say('📣 주인님, 알려 드릴 게 있어요!\n' + L.join('\n') + (fb.length ? '\n(누르면 피드백 열기)' : ''), { prio: 2, ms: 20000, anim: dd.some(d => d.left === 0) ? happyClip() : undefined, onClick: fb.length ? () => { try { window.dispatchEvent(new CustomEvent('ddb-open-feedback')); } catch (e) {} } : null }); return true; } catch (e) { return false; } }
function activeFlag() { try { window.__ddbMascotActive = !!(cfg.on && model); window.dispatchEvent(new CustomEvent('ddb-mascot-state')); } catch (e) {} }
function ddPhrase(d) { const nm = d.t; const ny = d.countUp ? ' ' + (d.nth + d.left) + '일' : (d.yearly && d.nth > 0 ? ' ' + d.nth + '주년' : ''); if (d.left === 0) return '🎉 오늘은 ' + nm + ny + '이에요! 축하 메시지 잊지 마세요~'; if (d.left === 1) return '⏰ 내일이 ' + nm + ny + '이에요! 준비 다 되셨어요?'; if (d.left <= 7) return '📌 ' + nm + ny + '까지 ' + d.left + '일 남았어요. 선물 미리 챙겨 볼까요? 🎁'; return '📅 ' + nm + ny + '까지 ' + d.left + '일 남았어요. 잊지 않게 제가 기억해 둘게요!'; }
function ddSaidToday(t) { try { const m = JSON.parse(localStorage.getItem('ddb_mascot_dd') || '{}'); return m[t] === new Date().toDateString(); } catch (e) { return false; } }
function ddMark(t) { try { const m = JSON.parse(localStorage.getItem('ddb_mascot_dd') || '{}'); m[t] = new Date().toDateString(); localStorage.setItem('ddb_mascot_dd', JSON.stringify(m)); } catch (e) {} }
function talkDday(force) { const list = ddList().filter(d => force || !ddSaidToday(d.t)); if (!list.length) return false; const d = list[0]; ddMark(d.t); say(ddPhrase(d), { prio: 1, ms: 12000, anim: d.left === 0 ? happyClip() : undefined, expr: d.left === 0 ? 'happy' : undefined }); return true; }
let lastFb = 0;
function talkFeedback() { const fb = fbList(); if (!fb.length) return false; lastFb = Date.now(); const m = pick(fb); const tx = String(m.content || '').replace(/\s+/g, ' ').slice(0, 70); say('피드백 메모 하나 꺼내 볼게요 📝\n“' + tx + '”\n시간 되면 마무리 지어 봐요! (누르면 피드백 열기)', { prio: 1, ms: 15000, onClick: () => { try { window.dispatchEvent(new CustomEvent('ddb-open-feedback')); } catch (e) {} } }); return true; }
function talkQuiz() { const q = pick(NONSENSE); let shown = false; const reveal = () => { if (shown) return; shown = true; if (bub.dataset.qz === q[0]) { bub.textContent = '🧩 넌센스 퀴즈!\n' + q[0] + '\n👉 정답은… ' + q[1] + '! 😆'; bubbleUntil = Date.now() + 7000; bubOnClick = null; } }; say('🧩 넌센스 퀴즈!\n' + q[0] + '\n(조금 있다 정답 공개~ 누르면 바로)', { ms: 22000, onClick: () => { reveal(); return true; } }); bub.dataset.qz = q[0]; setTimeout(reveal, 9000); return true; }
// v624: 재롱 — 복싱·춤·수영(동물마다 있는 동작만)
let swimNow = false;
const SHOW_LINES = {
    box: ['누가 주인님한테 뭐라고 했어?! 내가 가만히 안 둔다!! 🥊', '쉭쉭! 원투! 주인님 괴롭히는 녀석 다 나와!', '마감일 덤벼라! 한 방이면 끝이다! 🥊', '오늘의 스트레스, 제가 대신 때려 드릴게요! 퍽퍽!'],
    dance: ['음악 없어도 춤은 출 수 있죠~ 🎶', '주인님도 같이 춰요! 어깨 들썩들썩~ 💃', '일 잘 풀리라고 기분 좋아지는 춤! 🕺', '쉬는 시간엔 역시 댄스 타임~ 🎵'],
    swim: ['어푸어푸~ 시원하다~ 🏊', '자유형! 배영! 개헤엄! 🌊', '물살을 가르며~ 슈우웅~ 🏊'],
    swimEnd: ['…아 맞다, 여긴 물이 아니지; 😳', '어? 물이 어디 갔지…? 머쓱… 😅', '(허우적…) 아, 여기 책상 위였구나; 💦'],
    swimRing: ['튜브 있으니까 하나도 안 무서워요~ 둥둥 🛟', '물놀이 최고! 주인님도 들어오실래요? 🌊']
};
function talkShow(kind) {
    if (!model || state !== 'home' || onceAct) return false; const has = k => !!acts[k];
    if (!kind) { const ks = []; if (['box_01', 'box_02', 'box_03'].some(has)) ks.push('box'); if (Object.keys(acts).some(k => /^dance_/.test(k))) ks.push('dance'); if (has('swim')) ks.push('swim'); if (!ks.length) return false; kind = pick(ks); }
    if (kind === 'box') { const seq = ['box_01', 'box_02', 'box_03'].filter(has); if (!seq.length) return false; say(pick(SHOW_LINES.box), { prio: 1, ms: 9000, expr: 'angry' }); const run = i => { if (i >= seq.length) { playIdle(); return; } playOnce(seq[i], () => run(i + 1), 'angry'); }; run(0); return true; }
    if (kind === 'dance') { const ds = Object.keys(acts).filter(k => /^dance_/.test(k)); if (!ds.length) return false; const d1 = pick(ds); say(pick(SHOW_LINES.dance), { prio: 1, ms: 9000, expr: 'happy' }); playOnce(d1, () => { const d2 = pick(ds); playOnce(d2, () => playIdle(), 'happy'); }, 'happy'); return true; }
    if (kind === 'swim') { if (!has('swim')) return false; const ring = !!worn.swimring || !!(worn.waist); swimNow = true; say(pick(ring ? SHOW_LINES.swimRing : SHOW_LINES.swim), { prio: 1, ms: 7000, expr: 'happy' }); const end = () => { swimNow = false; if (ring) { playIdle(); return; } say(pick(SHOW_LINES.swimEnd), { prio: 1, ms: 7000 }); if (acts.afraid) playOnce('afraid', () => playIdle()); else playIdle(); }; playOnce('swim', () => playOnce('swim', () => playOnce('swim', end, 'happy'), 'happy'), 'happy'); return true; }
    return false;
}
function talkTrivia() { say('💡 알고 계셨어요?\n' + pick(TRIVIA)); return true; }
function talkAny() {
    const h = new Date().getHours(); const pool = [['joke', 3], ['trivia', 2], ['quiz', 2], ['show', 3]];
    if (fbList().length && Date.now() - lastFb > 80 * 60000) pool.push(['fb', h >= 15 && h < 18 ? 4 : 2]);
    if (ddList().some(d => !ddSaidToday(d.t))) pool.push(['dd', 4]);
    const tot = pool.reduce((a, b) => a + b[1], 0); let r = Math.random() * tot, k = 'joke'; for (const [n, w] of pool) { if ((r -= w) < 0) { k = n; break; } }
    if (k === 'show' && talkShow()) return; if (k === 'fb' && talkFeedback()) return; if (k === 'dd' && talkDday()) return; if (k === 'trivia') return talkTrivia(); if (k === 'quiz') return talkQuiz();
    say(jokeNow(loadedId));
}

// ── 화면 요소 ──
let root, cvs, bub, ph, menu, R, S, cam, rig, flipG, model, mixer, acts = {}, cur = null, curName = '', onceAct = null, onceCb = null, head, EX = {}, exT = {}, exT0 = 0, K0 = 1, meshes = [], loadedId = '', bubOnClick = null, pokes = [], nextFidget = Date.now() + 6 * 60000, wallet = null, hoverOn = false, startleAt = 0;
let CW = 220, CH = 200, x = 0, y = 0, state = 'home', face = 0, faceT = 0, lastAct = Date.now(), awayFrom = 0, restUntil = 0, stops = [], flipT = -1, flipCb = null, bubbleUntil = 0, bubblePrio = 0, nextJoke = Date.now() + (15 + Math.random() * 10) * 60000, lastFrame = 0, lastT = performance.now(), glOk = true;
const rc = new THREE.Raycaster();

function injectCss() {
    if (document.getElementById('ddb-mascot-css')) return; const st = document.createElement('style'); st.id = 'ddb-mascot-css';
    st.textContent = `#ddb-mascot{position:fixed;z-index:${Z};pointer-events:none;user-select:none}
#ddb-mascot canvas{display:block;pointer-events:none}
#ddb-mascot .mb{position:absolute;max-width:260px;min-width:120px;background:#fff;color:#1e293b;border:2px solid #fbbf24;border-radius:14px;padding:8px 12px;font-size:13px;line-height:1.45;box-shadow:0 8px 24px rgba(0,0,0,.35);pointer-events:auto;cursor:pointer;white-space:pre-line;word-break:keep-all;opacity:0;transform:translateY(6px);transition:opacity .25s,transform .25s}
#ddb-mascot .mb.on{opacity:1;transform:none}
#ddb-mascot .mb.news{border-color:#60a5fa}
#ddb-mascot .mb:after{content:"";position:absolute;bottom:-9px;width:14px;height:14px;background:#fff;transform:rotate(45deg);border-color:inherit;border-style:solid;border-width:0 2px 2px 0}
#ddb-mascot .mb.r:after{right:34px}#ddb-mascot .mb.l:after{left:34px}
#ddb-mascot .ph{position:absolute;right:6px;bottom:6px;width:46px;height:46px;border-radius:50%;background:#fff7ed;border:2px solid #fb923c;font-size:24px;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3)}
#ddb-mascot .ph.mini{width:22px;height:22px;font-size:12px;opacity:.55;border-width:1px}
#ddb-mascot .ph.mini:hover{opacity:1}
#ddb-mascot-menu{position:fixed;z-index:2147483620;background:#fff;color:#1f2937;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.35);padding:4px;min-width:200px;font-size:13px}
#ddb-mascot-menu .mi{padding:6px 10px;border-radius:5px;cursor:pointer;display:flex;gap:8px;align-items:center;white-space:nowrap}
#ddb-mascot-menu .mi:hover{background:#e0f2fe}
#ddb-mascot-menu .mi.dis{color:#94a3b8;cursor:default}#ddb-mascot-menu .mi.dis:hover{background:none}
#ddb-mascot-menu .sep{height:1px;background:#e2e8f0;margin:4px 2px}
#ddb-mascot-menu .hd{padding:4px 10px 2px;font-size:11px;color:#64748b;font-weight:700}`;
    document.head.appendChild(st);
}
function homeX() { return Math.max(0, window.innerWidth - cfg.right - CW); }
function homeY() { return Math.max(0, window.innerHeight - cfg.bottom - CH); }
function place() { root.style.left = Math.round(x) + 'px'; root.style.top = Math.round(y) + 'px'; }
function sizeBox() { CW = Math.round(220 * cfg.size); CH = Math.round(200 * cfg.size); root.style.width = CW + 'px'; root.style.height = CH + 'px'; if (R) { R.setSize(CW, CH); cam.aspect = CW / CH; cam.updateProjectionMatrix(); } }

function buildDom() {
    injectCss();
    root = document.createElement('div'); root.id = 'ddb-mascot'; document.body.appendChild(root);
    bub = document.createElement('div'); bub.className = 'mb'; bub.style.display = 'none'; root.appendChild(bub);
    bub.addEventListener('click', e => { e.stopPropagation(); const f = bubOnClick; bubOnClick = null; let keep = false; if (f) { try { keep = f() === true; } catch (er) {} } if (!keep) hideBubble(); });
    bub.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); openMenu(e.clientX, e.clientY); });
    ph = document.createElement('div'); ph.className = 'ph'; ph.textContent = '🐾'; ph.style.display = 'none'; root.appendChild(ph);
    ph.addEventListener('click', e => { e.stopPropagation(); if (!cfg.on) { cfg.on = true; saveCfg(); applyOn(); return; } if (!CAT.length && !adminSt.is_admin && adminSt.has_admin === false) { openShop('admin'); return; } if (!CAT.length) pickFiles(); else openShop(adminSt.is_admin ? 'admin' : 'animal'); });
    ph.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); openMenu(e.clientX, e.clientY); });
    sizeBox(); x = homeX(); y = homeY(); place();
    try { R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.setSize(CW, CH); R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor(0x000000, 0); cvs = R.domElement; root.insertBefore(cvs, bub); }
    catch (e) { glOk = false; }
    S = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, CW / CH, 0.01, 50); cam.position.set(0.45, 0.62, 2.7); cam.lookAt(0, 0.6, 0);
    S.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.0)); const dl = new THREE.DirectionalLight(0xffffff, 1.8); dl.position.set(1, 2, 3); S.add(dl);
    rig = new THREE.Group(); flipG = new THREE.Group(); flipG.position.y = 0.5; rig.add(flipG); S.add(rig);
    window.addEventListener('resize', () => { if (state === 'home' || state === 'drag') { x = homeX(); y = homeY(); } else y = homeY(); clampX(); place(); });
}
function clampX() { x = Math.max(0, Math.min(window.innerWidth - CW, x)); }

// ── 말풍선 ──
function say(text, o = {}) {
    if (!root || !cfg.on) return; const prio = o.prio || 0; const now = Date.now();
    if (bub.style.display !== 'none' && now < bubbleUntil && prio < bubblePrio) return;
    bub.textContent = text; bub.className = 'mb' + (o.news ? ' news' : ''); bub.style.display = 'block'; bub.dataset.qz = ''; bubOnClick = o.onClick || null;
    const left = x < 200; bub.classList.add(left ? 'l' : 'r'); bub.style.left = left ? '6px' : ''; bub.style.right = left ? '' : '6px'; bub.style.bottom = Math.round(CH * 0.84) + 'px';
    requestAnimationFrame(() => bub.classList.add('on'));
    bubblePrio = prio; bubbleUntil = now + (o.ms || (o.news ? 14000 : 8000));
    if (model && state === 'home' && !onceAct) { const g = o.anim || (o.news ? (acts.clap ? 'clap' : 'agree') : 'agree'); playOnce(g, () => playIdle(), o.expr !== undefined ? o.expr : (o.news ? 'happy' : '')); }
}
function hideBubble() { bub.classList.remove('on'); setTimeout(() => { if (!bub.classList.contains('on')) bub.style.display = 'none'; }, 260); bubbleUntil = 0; bubblePrio = 0; }

// ── 동작 ──
function setExpr(e) { for (const k in EX) { const o = EX[k]; o.userData.from = o.userData.v || 0; exT[k] = k === e ? 1 : 0; } exT0 = performance.now(); }
function play(name, o = {}) {
    const a = acts[name]; if (!a) return false;
    a.reset(); a.enabled = true; a.setEffectiveTimeScale(o.ts || 1); a.setEffectiveWeight(1); a.paused = false;
    if (o.once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(THREE.LoopRepeat, Infinity);
    a.play(); if (cur && cur !== a) cur.crossFadeTo(a, 0.3, false); cur = a; curName = name;
    if (o.freeze) { a.time = 0; a.paused = true; }
    setExpr(o.expr !== undefined ? o.expr : (EXPR_OF[name] || '')); return true;
}
function playOnce(name, then, expr) { onceAct = null; onceCb = null; if (!play(name, { once: true, expr })) { then && then(); return; } onceAct = acts[name]; onceCb = then || null; }
function playIdle() { onceAct = null; onceCb = null; if (acts.wait) play('wait'); else if (acts.agree) play('agree', { freeze: true }); else { const k = Object.keys(acts)[0]; if (k) play(k, { freeze: true }); } }
function playWalk(fast) { onceAct = null; onceCb = null; if (fast && acts.run) return play('run', { ts: 1, expr: '' }); if (acts.walk) return play('walk', { ts: fast ? 1.7 : 1, expr: '' }); if (acts.run) return play('run', { ts: fast ? 1 : 0.65, expr: '' }); playIdle(); }
const HAPPY = ['clap', 'dance_02', 'dance_03', 'dance_05', 'cheer', 'jump', 'dance_01', 'dance_04', 'swagger'];
function happyClip() { const p = pers().happy; let a = (p || HAPPY).filter(k => acts[k]); if (!a.length) a = HAPPY.filter(k => acts[k]); return a.length ? pick(a) : 'agree'; }
function tumble(then) { if (acts.flip && Math.random() < 0.8) return playOnce('flip', then); if (acts.jump && Math.random() < 0.3) return playOnce('jump', then); flipT = 0; flipCb = then; setExpr('happy'); }

// ── 캐릭터 불러오기 ──
function disposeModel() { if (waterG) { try { S.remove(waterG); } catch (e) {} waterG = null; } WATER = null; clipOn = false; if (!model) return; try { flipG.remove(model); model.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); } catch (e) {} for (const k in EX) { try { EX[k].parent && EX[k].parent.remove(EX[k]); } catch (e) {} } model = null; mixer = null; acts = {}; cur = null; EX = {}; exT = {}; worn = {}; ANCH = {}; meshes = []; head = null; }
function parseGlb(buf) { return new Promise((res, rej) => { try { new GLTFLoader().parse(buf, '', res, rej); } catch (e) { rej(e); } }); }
async function loadAnimal(id) {
    if (!glOk) { showPh('이 PC에서는 3D 캐릭터를 띄울 수 없어요(그래픽 기능 꺼짐)'); return false; }
    let buf = null; const ca = CAT.find(a => a.id === id); const rec = await idbRec(id);
    if (rec && (!ca || !rec.pub || rec.v === ca.updated_at)) buf = rec.buf; // 이 PC에 있고 최신이면 그대로
    if (!buf) buf = await fetchBundled(id, ca); // 설치파일에 같이 들어 있는 기본 동물(dist/mascot/)
    if (!buf && ca && animalOwned(id)) { if (cvs && cvs.style.display === 'block') say('새 친구를 데려오는 중이에요… 🐾', { prio: 1, ms: 6000 }); buf = await fetchAnimal(id); }
    if (!buf && rec) buf = rec.buf;
    if (!buf) { await cloudSync(); buf = await idbGet(id); } if (!buf) return false;
    let g; try { g = await parseGlb(buf.slice(0)); } catch (e) { say('캐릭터 파일을 읽지 못했어요: ' + (e && e.message || e), { prio: 2 }); return false; }
    disposeModel(); loadedId = id; model = g.scene; setTimeout(activeFlag, 0); flipG.rotation.set(0, 0, 0); flipG.position.set(0, 0.5, 0); flipG.scale.set(1, 1, 1); rig.rotation.set(0, 0, 0);
    model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; meshes.push(o); } if (o.isBone && /Head$/.test(o.name) && !head) head = o; });
    // 키 1로 맞추고 바닥에 세움
    model.updateMatrixWorld(true); let box = new THREE.Box3().setFromObject(model, true); let sz = box.getSize(new THREE.Vector3()); model.scale.multiplyScalar(1 / (sz.y || 1));
    model.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(model, true); const c = box.getCenter(new THREE.Vector3()); sz = box.getSize(new THREE.Vector3());
    model.position.x -= c.x; model.position.z -= c.z; model.position.y += -box.min.y - 0.5; flipG.add(model); model.updateMatrixWorld(true);
    mixer = new THREE.AnimationMixer(model);
    g.animations.forEach(a => { // 걷기 등에서 몸이 앞으로 나가 버리는 이동값(엉덩이 x·z)은 지움 → 제자리 동작
        a.tracks.forEach(t => { if (/Hips\.position$/.test(t.name) && t.values.length >= 3) { const x0 = t.values[0], z0 = t.values[2]; for (let i = 0; i < t.values.length; i += 3) { t.values[i] = x0; t.values[i + 2] = z0; } } });
        acts[a.name.replace(/\.\d+$/, '')] = mixer.clipAction(a);
    });
    mixer.addEventListener('finished', e => { if (e.action === onceAct) { const cb = onceCb; onceAct = null; onceCb = null; cb ? cb() : playIdle(); } });
    const K = sz.y; K0 = K;
    if (head) {
        const hp = head.getWorldPosition(new THREE.Vector3());
        const hit = (hx, hy) => { rc.set(new THREE.Vector3(hp.x + hx * K, hp.y + hy * K, hp.z + 5 * K), new THREE.Vector3(0, 0, -1)); const h = rc.intersectObjects(meshes, false)[0]; return h ? h.point.clone() : null; };
        SURFP = (hx, hy) => { const p = hit(hx, hy); return p ? p.sub(hp) : null; };
        SURF = (hx, hy) => { const p = hit(hx, hy); if (!p) return null; const d = 0.01; const a = hit(hx + d, hy), b = hit(hx - d, hy), cc = hit(hx, hy + d), e = hit(hx, hy - d); let n = new THREE.Vector3(0, 0, 1); if (a && b && cc && e) { const tx = a.sub(b), ty = cc.sub(e); n = new THREE.Vector3().crossVectors(tx, ty).normalize(); if (n.z < 0) n.negate(); } return { p: p.sub(hp), n }; };
        FC = { by: 0.178, bz: 0.236, cy: 0.085, cz: 0.235, ex: 0.082, ty: 0.1, tz: 0.25, bs: 0.9, top: 0.3 };
        detectEyes(hp, K);
        try { EX = mkExpr(K); for (const k in EX) { const o = EX[k]; o.position.copy(hp); S.add(o); o.updateMatrixWorld(true); head.attach(o); exT[k] = 0; } } catch (e) { EX = {}; }
        try { measureAnchors(hp, K); } catch (e) { try { console.warn('mascot anchors', e); } catch (e2) {} }
        try { playIdle(); mixer.update(0.016); model.updateMatrixWorld(true); measureNeck(K); } catch (e) { try { console.warn('mascot neck', e); } catch (e2) {} } // 목·가슴은 평소 자세에서 잼(팔·몸 기울기)
        wearAll();
    }
    state = 'home'; x = homeX(); y = homeY(); place(); face = 0; playIdle(); ph.style.display = 'none'; if (cvs) cvs.style.display = 'block';
    return true;
}
function detectEyes(hp, K) {
    try {
        const N = 256, x0 = hp.x - 0.32 * K, x1 = hp.x + 0.32 * K, y0 = hp.y - 0.12 * K, y1 = hp.y + 0.52 * K; const ocx = (x0 + x1) / 2, ocy = (y0 + y1) / 2;
        const oc = new THREE.OrthographicCamera(x0 - ocx, x1 - ocx, y1 - ocy, y0 - ocy, 0.001, 20 * K); oc.position.set(ocx, ocy, hp.z + 5 * K); oc.lookAt(ocx, ocy, hp.z); oc.updateProjectionMatrix();
        const rt = new THREE.WebGLRenderTarget(N, N); R.setRenderTarget(rt); R.setClearColor(0xffffff, 1); R.clear(); R.render(S, oc); const px = new Uint8Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px); R.setRenderTarget(null); R.setClearColor(0x000000, 0); rt.dispose();
        const cxp = N * (hp.x - x0) / (x1 - x0); const pxK = N / (x1 - x0) * K; const cyp = N * (hp.y - y0) / (y1 - y0);
        const detect = TH => {
            const dark = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { const l = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]; dark[i] = l < TH ? 1 : 0; }
            const seen = new Uint8Array(N * N), comps = []; for (let i = 0; i < N * N; i++) { if (!dark[i] || seen[i]) continue; const st = [i]; let n = 0, sx = 0, sy = 0, mnx = N, mxx = 0, mny = N, mxy = 0; seen[i] = 1; while (st.length) { const j = st.pop(); const xx = j % N, yy = (j / N) | 0; n++; sx += xx; sy += yy; if (xx < mnx) mnx = xx; if (xx > mxx) mxx = xx; if (yy < mny) mny = yy; if (yy > mxy) mxy = yy; for (const d of [1, -1, N, -N]) { const k = j + d; if (k >= 0 && k < N * N && dark[k] && !seen[k] && Math.abs((k % N) - xx) <= 1) { seen[k] = 1; st.push(k); } } } if (n > 12) comps.push({ n, cx: sx / n, cy: sy / n, mnx, mxx, mny, mxy }); }
            const side = s => comps.filter(c => { const w = c.mxx - c.mnx + 1, h = c.mxy - c.mny + 1; return (s < 0 ? c.cx < cxp - pxK * 0.02 : c.cx > cxp + pxK * 0.02) && Math.abs(c.cx - cxp) < pxK * 0.22 && c.cy > cyp - pxK * 0.02 && c.cy < cyp + pxK * 0.34 && w / h > 0.45 && w / h < 2.2 && c.n > 20 && w < pxK * 0.16; }).sort((a, b) => b.n - a.n)[0];
            return [side(-1), side(1)];
        };
        let L = null, Rr2 = null; for (const TH of [30, 40, 25, 50, 20, 60]) { const r = detect(TH); if (r[0] && r[1] && Math.abs(r[0].cy - r[1].cy) < N * 0.05 && Math.abs(r[0].n - r[1].n) < Math.max(r[0].n, r[1].n) * 0.6) { L = r[0]; Rr2 = r[1]; break; } }
        const toW = (pX, pY) => [(x0 + (pX / N) * (x1 - x0) - hp.x) / K, (y0 + (pY / N) * (y1 - y0) - hp.y) / K];
        if (L && Rr2) {
            const band = c => { const h = c.mxy - c.mny + 1, w = c.mxx - c.mnx + 1; const v = []; for (let yy = Math.round(c.mxy + 0.3 * h); yy <= Math.min(N - 1, Math.round(c.mxy + 1.8 * h)); yy++) for (let xx = Math.max(0, Math.round(c.mnx - 0.3 * w)); xx <= Math.min(N - 1, Math.round(c.mxx + 0.3 * w)); xx++) { const i = (yy * N + xx) * 4; v.push(0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]); } if (!v.length) return 0; const sv = v.slice().sort((p, q) => p - q); const med = sv[sv.length >> 1]; return v.filter(l => l < med * 0.7).length / v.length; };
            FC.noBrow = band(L) > 0.2 && band(Rr2) > 0.2;
            const e = c => { const [cx, cy] = toW(c.cx, c.cy); const [ax, ay] = toW(c.mnx, c.mny), [bx, by] = toW(c.mxx + 1, c.mxy + 1); return { x: cx, y: cy, w: bx - ax, h: by - ay, top: by, bot: ay }; };
            FC.eyes = { L: e(L), R: e(Rr2) }; const E2 = FC.eyes; const eh = (E2.L.h + E2.R.h) / 2, ew = (E2.L.w + E2.R.w) / 2;
            FC.ex = (Math.abs(E2.L.x) + Math.abs(E2.R.x)) / 2; FC.by = (E2.L.top + E2.R.top) / 2 + eh * 0.38; FC.ty = (E2.L.bot + E2.R.bot) / 2 - eh * 0.15; FC.bs = Math.max(0.85, ew * 1.25 / 0.12); FC.cy = (E2.L.bot + E2.R.bot) / 2 - eh * 0.35;
        }
    } catch (e) {}
}
function setOp(o, v) { o.traverse(c => { if (c.material) { c.material.opacity = v * (c.userData.op ?? 1); c.visible = v > 0.01; } }); }

// ── 화면 그리기 + 산책 ──
function loop() {
    requestAnimationFrame(loop);
    const now = performance.now(); const dtAll = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    if (!cfg.on || !model || document.hidden) return;
    stepWalk(dtAll);
    if (now - lastFrame < 32) return; const dt = Math.min(0.1, (now - lastFrame) / 1000); lastFrame = now;
    if (mixer) mixer.update(dt); const T = now / 1000;
    // 방향 돌리기
    rig.rotation.y += (face - rig.rotation.y) * Math.min(1, dt * 8);
    // 숨쉬기(제자리일 때만)
    if (state === 'home' && !onceAct && flipT < 0) { const b = Math.sin(T * 2.2); flipG.scale.set(1 - b * 0.006, 1 + b * 0.012, 1 - b * 0.006); } else flipG.scale.set(1, 1, 1);
    // 손으로 하는 덤블링(공중제비)
    if (flipT >= 0) { flipT += dt / 1.0; const t = Math.min(1, flipT); const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; flipG.rotation.x = Math.PI * 2 * e; flipG.position.y = 0.5 + 4 * t * (1 - t) * 0.22; if (t >= 1) { flipT = -1; flipG.rotation.x = 0; flipG.position.y = 0.5; const cb = flipCb; flipCb = null; setExpr(''); cb && cb(); } }
    for (const k in EX) { const o = EX[k]; const f = Math.min(1, (now - exT0) / 300); o.userData.v = (o.userData.from || 0) + ((exT[k] || 0) - (o.userData.from || 0)) * f; setOp(o, o.userData.v); if (o.userData.v < 0.01) continue; animExpr(k, o, T); }
    for (const k in worn) { const w = worn[k]; if (w && w.userData.tick) { try { w.userData.tick(T); } catch (e) {} } }
    if (waterG) { const on = !!worn.waist && flipT < 0 && (state === 'home' || swimNow); waterG.visible = on; waterClip(on); if (on) waterG.userData.tick(T); } else if (clipOn) waterClip(false);
    if (bub.style.display !== 'none' && bubbleUntil && Date.now() > bubbleUntil) hideBubble();
    R.render(S, cam);
}
function animExpr(k, o, T) {
    const K = K0;
    if (k === 'angry') { const p = o.userData.pulse; const s = 0.1 * K * (1 + Math.max(0, Math.sin(T * 8)) * 0.35); p.scale.set(s, s, s); }
    if (k === 'dizzy') o.userData.st.forEach((t, i) => { const a = T * 3 + i * 2.09; t.position.set(Math.cos(a) * 0.16 * K, (FC.top + 0.02) * K + Math.sin(a * 2) * 0.01 * K, Math.sin(a) * 0.16 * K); });
    if (k === 'gloom') o.userData.cloud.position.x = Math.sin(T * 1.2) * 0.03 * K;
    if (k === 'scared' || k === 'effort') o.userData.sw.forEach(t => { const f = ((T * (k === 'scared' ? 1.3 : 0.9) + t.userData.ph) % 1); t.position.set(t.userData.sx * (0.17 + f * 0.08) * K, (FC.top - (k === 'scared' ? 0.02 : 0.04) + f * 0.04) * K, 0.12 * K); t.material.opacity = o.userData.v * (1 - f); });
    if (k === 'smug') { const t = o.userData.tw; const s2 = 0.06 * K * (0.7 + Math.abs(Math.sin(T * 3)) * 0.6); t.scale.set(s2, s2, s2); }
    if (k === 'sad') o.userData.tears.forEach(t => { const f = ((T * 0.7 + t.userData.ph) % 1); const yy = FC.ty - f * 0.12; const zz = o.userData.TZ[t.userData.sx + ':' + Math.min(12, Math.round(f * 12))]; const ey = FC.eyes ? (t.userData.sx < 0 ? FC.eyes.L : FC.eyes.R) : null; t.position.set((ey ? ey.x : t.userData.sx * FC.ex) * K, yy * K, zz * K); t.material.opacity = o.userData.v * (f < 0.85 ? 1 : (1 - f) / 0.15); });
    if (k === 'happy') o.userData.fl.forEach((h, i) => { const f = ((T * 0.45 + h.userData.ph) % 1); const a = i * 2.1 + T * 0.6; h.position.set(Math.cos(a) * 0.2 * K, (0.18 + f * 0.25) * K, 0.1 * K + Math.sin(a) * 0.05 * K); h.material.opacity = o.userData.v * (f < 0.7 ? 1 : (1 - f) / 0.3); });
}
function startStroll() {
    state = 'walkL'; face = -Math.PI / 2; hideBubble(); playWalk(false);
    const hx = homeX(), span = Math.max(0, hx - 20); stops = []; const n = span > 500 ? 2 : (span > 200 ? 1 : 0); for (let i = 0; i < n; i++) stops.push(20 + span * (0.25 + Math.random() * 0.5)); stops.sort((a, b) => b - a);
}
function stepWalk(dt) {
    const sp = 55 * cfg.size, fast = 150 * cfg.size;
    if (state === 'home') { const now = Date.now(); const quiet = !onceAct && flipT < 0 && !(bubbleUntil && now < bubbleUntil);
        if (!cfg.stay && now - lastAct > (window.__ddbMascotIdleMs || IDLE_MS) && now > restUntil && quiet) { startStroll(); return; }
        if (quiet && now > nextFidget && now - lastAct < 5 * 60000) { const f = pers().fidget; nextFidget = now + (f.every[0] + Math.random() * (f.every[1] - f.every[0])) * 60000; const cl = f.clips.filter(k => acts[k]); if (cl.length) { if (f.lines.length && Math.random() < 0.45) say(pick(f.lines), { anim: pick(cl) }); else playOnce(pick(cl), () => playIdle()); } }
        return; }
    if (state === 'walkL') { x -= sp * dt; if (stops.length && x <= stops[0]) { stops.shift(); state = 'act'; tumble(() => { if (state === 'act') { state = 'walkL'; playWalk(false); } }); }
        else if (x <= 20) { x = 20; state = 'act'; face = 0; playOnce(happyClip(), () => { if (state === 'act') { state = 'walkR'; face = Math.PI / 2; playWalk(false); } }); } place(); return; }
    if (state === 'walkR' || state === 'back') { const hx = homeX(); const v = state === 'back' ? fast : sp; if (Math.abs(x - hx) <= v * dt + 1) { x = hx; place(); arriveHome(); return; } x += Math.sign(hx - x) * v * dt; face = Math.sign(hx - x) * Math.PI / 2; place(); return; }
}
function arriveHome() {
    const wasBack = state === 'back'; state = 'home'; face = 0; restUntil = Date.now() + (40 + Math.random() * 40) * 1000; playIdle();
    if (wasBack && cfg.jokes && Math.random() < 0.7) setTimeout(() => say(pick(AWAY_BACK)), 400);
}
function onActivity() {
    const now = Date.now(); const away = now - lastAct; lastAct = now;
    if (state === 'walkL' || state === 'walkR' || state === 'act') { state = 'back'; flipT = -1; flipG.rotation.x = 0; flipG.position.y = 0.5; onceAct = null; onceCb = null; playWalk(true); }
    else if (state === 'home' && away > 30 * 60000 && cfg.jokes && model) setTimeout(() => say(pick(AWAY_BACK)), 600);
}

// ── 마우스: 캐릭터 몸 위에서만 반응(빈 곳은 아래 앱이 그대로 눌림) ──
function inBox(e) { if (!cvs || !model || !cfg.on) return false; const r = cvs.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }
function coveredByWindow(t) { // 앱 창·메뉴가 캐릭터 위에 떠 있으면 그쪽이 우선
    for (let el = t; el && el !== document.body; el = el.parentElement) { try { const cs = getComputedStyle(el); if (cs.position === 'fixed' || cs.position === 'absolute') { const z = parseInt(cs.zIndex, 10); if (z >= Z) return true; } } catch (e) {} } return false;
}
function hitModel(e) {
    if (!inBox(e) || coveredByWindow(e.target)) return false; const r = cvs.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); rc.setFromCamera(v, cam);
    meshes.forEach(m => { if (m.isSkinnedMesh) m.boundingSphere = null; }); try { return rc.intersectObjects(meshes, false).length > 0; } catch (e2) { return false; }
}
function swallowClick() { const f = ev => { ev.stopPropagation(); ev.preventDefault(); window.removeEventListener('click', f, true); }; window.addEventListener('click', f, true); setTimeout(() => window.removeEventListener('click', f, true), 800); }
function startPress(e) {
    const sx = e.clientX, sy = e.clientY, ox = x, oy = y; let drag = false, moved = false;
    const t = setTimeout(() => { if (moved) return; drag = true; state = 'drag'; root.style.outline = '2px dashed #60a5fa'; root.style.outlineOffset = '-2px'; playIdle(); }, 1000); // 1초 누르기 → 끌어서 자리 옮기기
    const mv = ev => { if (drag) { x = Math.max(0, Math.min(window.innerWidth - CW, ox + ev.clientX - sx)); y = Math.max(0, Math.min(window.innerHeight - CH, oy + ev.clientY - sy)); place(); } else if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) { moved = true; clearTimeout(t); } };
    const up = ev => { clearTimeout(t); window.removeEventListener('pointermove', mv, true); window.removeEventListener('pointerup', up, true);
        if (drag) { root.style.outline = ''; cfg.right = Math.max(0, Math.round(window.innerWidth - x - CW)); cfg.bottom = Math.max(0, Math.round(window.innerHeight - y - CH)); saveCfg(); state = 'home'; restUntil = Date.now() + 60000; }
        else if (!moved) onClickChar(); };
    window.addEventListener('pointermove', mv, true); window.addEventListener('pointerup', up, true);
}
function onClickChar() {
    if (state !== 'home') { onActivity(); return; }
    const now = Date.now(); pokes = pokes.filter(t => now - t < 3500); pokes.push(now);
    if (pokes.length >= 2) { pokes = []; const p = pers().poke; const seq = p.seq.filter(k => acts[k]); say(pick(p.lines), { prio: 1, anim: seq[0] || 'agree' }); if (seq[1]) { onceCb = () => playOnce(seq[1], () => playIdle()); } return; } // 자꾸 건드리면 성격대로 반응
    if (cfg.jokes && Math.random() < 0.5) talkAny(); else say(pick(CLICK), { anim: happyClip(), expr: 'happy' });
}
function onHover(e) { // 몸 위에 마우스가 처음 올라오면 가끔 깜짝(성격)
    const now = Date.now(); if (state !== 'home' || onceAct || !model) return; const on = hitModel(e); if (on && !hoverOn) { const st = pers().startle; if (st && now - startleAt > 120000 && Math.random() < 0.35 && !(bubbleUntil && now < bubbleUntil)) { startleAt = now; say(pick(st.lines), { anim: acts[st.clip] ? st.clip : 'agree' }); } } hoverOn = on;
}

// ── 오른쪽 클릭 메뉴 ──
function closeMenu() { if (menu) { try { menu.remove(); } catch (e) {} menu = null; } }
async function openMenu(cx, cy) {
    closeMenu(); const list = await idbList(); const m = document.createElement('div'); m.id = 'ddb-mascot-menu'; m.setAttribute('data-ddb-escfirst', '1'); menu = m;
    const item = (txt, fn, dis) => { const d = document.createElement('div'); d.className = 'mi' + (dis ? ' dis' : ''); d.textContent = txt; if (!dis) d.addEventListener('click', ev => { ev.stopPropagation(); closeMenu(); fn(); }); m.appendChild(d); };
    const sep = () => { const d = document.createElement('div'); d.className = 'sep'; m.appendChild(d); };
    const hd = t => { const d = document.createElement('div'); d.className = 'hd'; d.textContent = t; m.appendChild(d); };
    hd('캐릭터 바꾸기');
    const ids = CAT.map(a => a.id).concat(list.map(r => r.id).filter(id => !CAT.some(a => a.id === id)).sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99)));
    if (!ids.length) item('(아직 캐릭터 없음)', () => {}, true);
    ids.forEach(id => { const ok = animalOwned(id); const ca = CAT.find(a => a.id === id); if (ok) item((id === loadedId && model ? '✔ ' : '　 ') + nameOf(id, list.find(r => r.id === id)), () => selectAnimal(id)); else item('🔒 ' + nameOf(id) + '  · 💰' + (ca ? ca.price : '?') + 'pt (기념샵)', () => openShop('animal')); });
    if (pickList().length > 1) item('🐾 기본 친구 다시 고르기', openPick);
    if (adminSt.is_admin || (!CAT.length && !(BUNDLE && BUNDLE.length))) item('📂 이 PC에 캐릭터 파일(.glb) 넣기…', pickFiles);
    if (model) { sep(); item('🛍 기념샵 가기' + (wallet ? '  (💰 ' + wallet.points + 'pt)' : ''), openShop); const w = wornIds(); if (Object.values(w).some(Boolean)) item('🧺 소품 모두 벗기', () => { cfg.equip[loadedId] = {}; saveCfg(); wearAll(); fireWallet(); }); }
    sep(); hd('크기'); [[0.8, '작게'], [1, '보통'], [1.3, '크게']].forEach(([v, t]) => item((cfg.size === v ? '✔ ' : '　 ') + t, () => { cfg.size = v; saveCfg(); sizeBox(); x = homeX(); y = homeY(); place(); }));
    sep();
    item((cfg.jokes ? '✔ ' : '　 ') + '💬 가끔 농담하기', () => { cfg.jokes = !cfg.jokes; saveCfg(); });
    if (model) item('😄 지금 한마디(농담·상식·퀴즈)', () => talkAny());
    if (model) item('🧩 넌센스 퀴즈 하나', () => talkQuiz());
    if (model && ['box_01', 'box_02', 'box_03'].some(k => acts[k])) item('🥊 복싱 보여 줘', () => talkShow('box'));
    if (model && Object.keys(acts).some(k => /^dance_/.test(k))) item('💃 춤 춰 줘', () => talkShow('dance'));
    if (model && acts.swim) item('🏊 수영해 봐', () => talkShow('swim'));
    if (model) item('📣 지금 알려 줘 (D-Day·일정·피드백)', () => brief(true));
    if (model && ddList().length) item('📅 다가오는 D-Day 하나 알려줘', () => talkDday(true));
    if (model && schedList().length) item('🗓 다가오는 일정 알려줘', () => talkSched());
    if (model && fbList().length) item('📝 피드백 메모 하나 꺼내 줘', () => talkFeedback());
    sep(); hd('📣 알려 줄 것 (켤 때·가끔)');
    DD_MODES.forEach(([k, t]) => item((NT().dday === k ? '✔ ' : '　 ') + '📅 D-Day: ' + t, () => { cfg.notify = Object.assign(NT(), { dday: k }); saveCfg(); }));
    item((NT().sched ? '✔ ' : '　 ') + '🗓 다가오는 일정 (오늘·내일·모레)', () => { cfg.notify = Object.assign(NT(), { sched: !NT().sched }); saveCfg(); });
    item((NT().fb ? '✔ ' : '　 ') + '📝 피드백 메모', () => { cfg.notify = Object.assign(NT(), { fb: !NT().fb }); saveCfg(); });
    sep();
    item((cfg.stay ? '✔ ' : '　 ') + '📍 제자리에 서 있기(산책 안 함)', () => { cfg.stay = !cfg.stay; saveCfg(); if (cfg.stay && state !== 'home') { state = 'back'; flipT = -1; flipG.rotation.x = 0; flipG.position.y = 0.5; playWalk(true); } });
    if (model && !cfg.stay) item('🚶 지금 산책 보내기', () => { if (state === 'home') startStroll(); });
    item('↩ 원래 자리(오른쪽 아래)로', () => { cfg.right = 18; cfg.bottom = 6; saveCfg(); if (state === 'home') { x = homeX(); y = homeY(); place(); } });
    if (model && loadedId && !CAT.some(c => c.id === loadedId)) item('🗑 이 캐릭터 파일 지우기', async () => { if (!confirm(nameOf(loadedId) + ' 캐릭터 파일을 이 PC와 내 클라우드에서 지울까요?')) return; const id = loadedId; await idbDel(id); await cloudDel(id); disposeModel(); const rest = (await idbList()).map(r => r.id); cfg.animal = rest[0] || 'redpanda'; saveCfg(); if (!rest.length || !(await loadAnimal(cfg.animal))) showPh(); });
    item('🙈 캐릭터 숨기기 (오른쪽 아래 🐾 누르면 다시)', () => { cfg.on = false; saveCfg(); applyOn(); });
    document.body.appendChild(m);
    const r = m.getBoundingClientRect(); let lx = cx, ly = cy; if (lx + r.width > window.innerWidth - 4) lx = window.innerWidth - r.width - 4; if (ly + r.height > window.innerHeight - 4) ly = window.innerHeight - r.height - 4; m.style.left = Math.max(4, lx) + 'px'; m.style.top = Math.max(4, ly) + 'px';
}
function pickFiles() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.glb'; inp.multiple = true; inp.style.display = 'none'; document.body.appendChild(inp);
    inp.onchange = async () => { const fs = Array.from(inp.files || []); inp.remove(); if (!fs.length) return; const done = [], bad = []; let cloudErr = '';
        for (const f of fs) { try { const buf = await f.arrayBuffer(); const h = new Uint8Array(buf, 0, 4); if (String.fromCharCode(h[0], h[1], h[2], h[3]) !== 'glTF') { bad.push(f.name); continue; } const id = idOf(f.name); await idbPut({ id, name: f.name, buf, size: buf.byteLength, t: Date.now() }); done.push(id); const er = await cloudUp(id, buf); if (er && er !== 'nologin') cloudErr = er; else if (er === 'nologin') cloudErr = cloudErr || 'nologin'; } catch (e) { bad.push(f.name); } }
        if (!done.length) { say('GLB 파일이 아니에요: ' + bad.join(', '), { prio: 2 }); return; }
        if (!model || done.indexOf(cfg.animal) < 0 && !(await idbGet(cfg.animal))) cfg.animal = done.indexOf('redpanda') >= 0 ? 'redpanda' : done[0];
        saveCfg(); if (!model || done.indexOf(loadedId) >= 0) await loadAnimal(cfg.animal);
        const nm = done.map(id => nameOf(id)).join('·');
        say(nm + ' 들어왔어요! ' + (cloudErr === 'nologin' ? '(로그인하면 내 클라우드에도 보관돼요)' : cloudErr ? '\n(클라우드 보관은 실패: 관리자가 mascot-setup.sql을 실행해야 해요)' : '내 클라우드에도 보관했어요 ☁️'), { anim: happyClip(), expr: 'happy', prio: 2, ms: 10000 });
    };
    inp.click();
}
function showPh(msg) { ph.style.display = 'flex'; ph.className = 'ph'; if (cvs) cvs.style.display = 'none'; if (msg) say(msg, { prio: 1 }); }
function applyOn() {
    if (!cfg.on) { if (cvs) cvs.style.display = 'none'; hideBubble(); ph.style.display = 'flex'; ph.className = 'ph mini'; ph.title = '캐릭터 다시 보이기'; activeFlag(); return; }
    ph.className = 'ph'; ph.title = '캐릭터 파일 넣기';
    if (model) { ph.style.display = 'none'; if (cvs) cvs.style.display = 'block'; } else boot();
    activeFlag();
}

// ── 팀 소식(팀 모드일 때만) ──
let chans = [], hrLast = {}, watchKey = '';
const KIND = { dwg: '도면', doc: '문서', photo: '사진', wf: '업무 양식', hrform: '근태 양식' };
async function teamWatch() {
    const mode = (() => { try { return localStorage.getItem('ddb_cal_mode'); } catch (e) { return ''; } })();
    const x2 = mode === 'team' ? await cloudUser() : null; const key = x2 ? x2.u.id + ':team' : '';
    if (key === watchKey) return; watchKey = key;
    chans.forEach(ch => { try { ch.c.removeChannel(ch.ch); } catch (e) {} }); chans = [];
    if (!x2) return; let teams = []; try { teams = (await API.myTeams(true)) || []; } catch (e) {} const uid = x2.u.id;
    for (const t of teams.slice(0, 3)) {
        const tid = t.team_id, tn = t.name || '팀'; let hrT = null;
        try {
            const ch = x2.c.channel('mascot-' + tid + '-' + Math.random().toString(36).slice(2))
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'team_events', filter: 'team_id=eq.' + tid }, p => { const n = p.new || {}; if (n.created_by === uid) return; const d = n.data || {}; say('주인님! ' + tn + ' 팀 달력에 새 일정이 올라왔어요 📅\n' + ((d.date || '') + ' ' + (d.title || '')).trim(), { news: true, prio: 3 }); })
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'team_items', filter: 'team_id=eq.' + tid }, p => { const n = p.new || {}; if (n.created_by === uid) return; say(tn + ' 팀에 새 ' + (KIND[n.kind] || '자료') + '이(가) 올라왔어요 📂\n“' + (n.name || '') + '”', { news: true, prio: 3 }); })
                .on('postgres_changes', { event: '*', schema: 'public', table: 'team_leaves', filter: 'team_id=eq.' + tid }, () => { clearTimeout(hrT); hrT = setTimeout(() => hrCheck(x2.c, tid, tn, false), 1500); })
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'team_hr_msgs', filter: 'team_id=eq.' + tid }, p => { const n = p.new || {}; if (n.to_user !== uid) return; const who = String(n.from_email || '누군가').split('@')[0]; say(who + '님이 메시지를 보냈어요 ✉️\n“' + String(n.body || '').slice(0, 60) + '”', { news: true, prio: 3 }); })
                .subscribe();
            chans.push({ c: x2.c, ch });
        } catch (e) {}
        hrCheck(x2.c, tid, tn, true);
    }
}
async function hrCheck(c, tid, tn, first) {
    try { const { data, error } = await c.rpc('hr_todo', { p_team: tid }); if (error) return; const arr = Array.isArray(data) ? data : JSON.parse(data || '[]'); const n = arr.length; const prev = hrLast[tid] || 0; hrLast[tid] = n;
        if (n > 0 && (first || n > prev)) setTimeout(() => say('주인님, ' + tn + ' 팀 근태 결재가 ' + n + '건 기다리고 있어요 🗂', { news: true, prio: 3 }), first ? 6000 : 0); } catch (e) {}
}

// ── 시작 ──
let booted = false, booting = false;
async function boot() {
    if (booting) return; booting = true;
    try {
        await Promise.race([Promise.all([loadCatalog(), loadWallet()]), new Promise(r => setTimeout(r, 6000))]);
        if (!CAT.length) { const L = await bundleList(); if (L.length) CAT = L.map((b, i) => ({ id: b.id, name: b.name || b.id, price: 0, is_default: true, sort: b.sort || i + 1, updated_at: b.updated_at || 'bundle' })); }
        let list = await idbList(); if (!list.length && !CAT.length) { await cloudSync(); list = await idbList(); }
        const can = id => list.some(r => r.id === id) || (CAT.some(a => a.id === id) && animalOwned(id));
        if (!list.length && !CAT.some(a => animalOwned(a.id))) { showPh(); say(adminSt.is_admin || !adminSt.has_admin ? '안녕하세요, 주인님! 기념샵 🛠 관리 탭에서 동물 캐릭터(.glb)를 올려 주세요 🐾' : '안녕하세요! 캐릭터 친구들을 준비하고 있어요 🐾 (🐾 누르면 기념샵)', { prio: 1, ms: 12000 }); return; }
        const firstDef = (CAT.find(a => a.is_default) || {}).id;
        const id = can(cfg.animal) ? cfg.animal : (can('redpanda') ? 'redpanda' : (firstDef && can(firstDef) ? firstDef : (list[0] || CAT.find(a => animalOwned(a.id))).id));
        if (id !== cfg.animal) { cfg.animal = id; saveCfg(); }
        if (await loadAnimal(id) && !booted) { booted = true; if (!cfg.picked) setTimeout(openPick, 2500); else setTimeout(() => say(greetNow(id)), 1200); setTimeout(() => { if (state === 'home' && !brief()) talkDday(); }, 7000); }
    } finally { booting = false; }
}
export function startMascot(api) {
    if (window.__ddbMascotOn) return; window.__ddbMascotOn = true; API = api || {}; setTimeout(() => loadAdj(), 4000);
    buildDom(); requestAnimationFrame(loop);
    const act = () => onActivity(); ['mousemove', 'keydown', 'wheel', 'pointerdown', 'touchstart'].forEach(ev => window.addEventListener(ev, act, { passive: true, capture: true }));
    window.addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target)) closeMenu(); if (e.button !== 0 || !hitModel(e)) return; e.preventDefault(); e.stopPropagation(); swallowClick(); startPress(e); }, true);
    window.addEventListener('contextmenu', e => { if (!hitModel(e)) return; e.preventDefault(); e.stopPropagation(); openMenu(e.clientX, e.clientY); }, true);
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && menu) { e.preventDefault(); e.stopPropagation(); closeMenu(); } }, true);
    window.addEventListener('ddb-toast', e => { const m = String(e.detail || ''); if (/업데이트|새 버전/.test(m)) say(m, { news: true, prio: 2 }); });
    window.addEventListener('ddb-mascot-say', e => { const d = e.detail || {}; say(typeof d === 'string' ? d : d.text || '', typeof d === 'string' ? {} : d); });
    window.addEventListener('ddb-cal-mode', () => setTimeout(teamWatch, 300));
    setInterval(() => { // 농담 시계(1분마다 확인) · 로그인/팀 모드 바뀜 확인
        teamWatch(); const now = Date.now();
        if (cfg.on && cfg.jokes && model && state === 'home' && !document.hidden && now - lastAct < 10 * 60000 && now > nextJoke) { nextJoke = now + (20 + Math.random() * 15) * 60000; talkAny(); }
    }, 60000);
    setInterval(async () => { if (await cloudSync()) { if (!model) boot(); } }, 10 * 60000);
    if (cfg.on) boot(); else applyOn();
    setTimeout(teamWatch, 5000);
    window.addEventListener('mousemove', e => { if (!cvs || !model || !inBox(e)) { hoverOn = false; return; } const n = performance.now(); if (n - (window.__ddbMhv || 0) < 150) return; window.__ddbMhv = n; onHover(e); }, { passive: true });
    setInterval(() => { earnTick(); attendTick(); }, 5 * 60000); setTimeout(() => { loadWallet(); earnTick(); attendTick(); }, 8000);
    window.__ddbMascot = { say, startStroll: () => startStroll(), state: () => state, load: loadAnimal, cfg, talkAny, talkQuiz, talkDday, talkFeedback, talkShow, wear, poke: () => { pokes = [Date.now()]; onClickChar(); }, _d: () => ({ R, S, cam, model, ANCH, rig, flipG, head }),
        shop: { items: ITEMS, slots: SLOT_NAMES, tiers: TIERS, status: shopStatus, buy: shopBuy, equip: shopEquip, preview: shopPreview, refresh: () => { loadWallet(); loadCatalog(); }, animals: animalList, buyAnimal, selectAnimal, pickList, pickPreview, pickDone, loaded: () => loadedId,
            /* v646: 🧪 맞춤 점검 — 소품마다 이 동물에 입혀 그림으로 찍기(한눈에 보기), 위치·크기 손보기 */
            snap: ids => { const out = []; if (!model || !R) return out; const keep = wornIds(); const pr = R.getPixelRatio(); try { R.setPixelRatio(Math.max(2, pr)); R.setSize(CW, CH); } catch (e) {} for (const id of ids) { const it = ITEM[id]; if (!it) continue; try { for (const sl of Object.keys(SLOT_NAMES)) wear(sl, null); wear(it.slot, id); R.render(S, cam); out.push({ id, url: R.domElement.toDataURL('image/png'), ok: !!worn[it.slot] }); } catch (e) { out.push({ id, url: '', ok: false }); } } try { R.setPixelRatio(pr); R.setSize(CW, CH); } catch (e) {} try { for (const sl of Object.keys(SLOT_NAMES)) wear(sl, keep[sl] || null); } catch (e) {} return out; },
            adj: id => adjOf(loadedId, id) || { dx: 0, dy: 0, dz: 0, ds: 1, rz: 0 },
            adjSrc: id => (IADJ_L[loadedId] || {})[id] ? 'local' : (IADJ[loadedId] || {})[id] ? 'server' : '',
            setAdj: (id, j) => { const an = loadedId; IADJ_L[an] = IADJ_L[an] || {}; if (j) IADJ_L[an][id] = j; else delete IADJ_L[an][id]; try { localStorage.setItem('ddb_mascot_adj', JSON.stringify(IADJ_L)); } catch (e) {} const it = ITEM[id]; if (it && model) wear(it.slot, id); },
            saveAdjServer: async id => { const an = loadedId; const j = (IADJ_L[an] || {})[id]; const x2 = API && API.client ? API.client() : null; if (!x2) return { ok: false, err: '로그인이 필요해요' }; const { error } = await x2.rpc('mascot_adj_save', { p_animal: an, p_item: id, p_dx: j ? j.dx || 0 : 0, p_dy: j ? j.dy || 0 : 0, p_dz: j ? j.dz || 0 : 0, p_ds: j ? j.ds || 1 : 1, p_rz: j ? j.rz || 0 : 0, p_del: !j }); if (error) return { ok: false, err: /function|does not exist|schema/i.test(String(error.message)) ? '관리자가 mascot-adj.sql을 Supabase에서 실행해야 해요' : String(error.message) }; IADJ[an] = IADJ[an] || {}; if (j) IADJ[an][id] = j; else delete IADJ[an][id]; delete IADJ_L[an][id]; try { localStorage.setItem('ddb_mascot_adj', JSON.stringify(IADJ_L)); } catch (e) {} return { ok: true }; },
            hold: id => { const it = ITEM[id]; if (!it || !model) return; clearTimeout(prevT); wear(it.slot, id); }, release: () => { try { wearAll(); } catch (e) {} },
            admin: { state: () => adminSt, claim: adminClaim, save: adminSave, del: adminDel } } };
    window.addEventListener('ddb-mascot-bonus', onBonus);
}
// ── 기념샵: 포인트(서버 지갑 mascot_wallet) ──
function fireWallet() { try { window.dispatchEvent(new CustomEvent('ddb-mascot-wallet')); } catch (e) {} }
async function loadWallet() { const x2 = await cloudUser(); if (!x2) { wallet = null; fireWallet(); return null; } try { const { data, error } = await x2.c.rpc('mascot_wallet_get'); if (error) { wallet = { points: 0, owned: [], err: String(error.message || error) }; } else { const d = typeof data === 'string' ? JSON.parse(data) : data; wallet = { points: d.points || 0, owned: d.owned || [] }; } } catch (e) { wallet = null; } fireWallet(); return wallet; }
let lastEarnTry = 0;
async function earnTick() { // 지난 1시간 안에 마우스·키보드를 썼으면 1시간마다 1pt (서버가 59분 간격 확인)
    const now = Date.now(); if (now - lastAct > 60 * 60000 || now - lastEarnTry < 59 * 60000) return; const x2 = await cloudUser(); if (!x2) return; lastEarnTry = now;
    try { const { data, error } = await x2.c.rpc('mascot_earn'); if (error) return; const d = typeof data === 'string' ? JSON.parse(data) : data; wallet = { points: d.points || 0, owned: d.owned || [] }; fireWallet(); if (d.earned && model && Math.random() < 0.5) say('💰 1pt 받았어요! (지금 ' + d.points + 'pt) 기념샵에서 꾸며 주세요~', { ms: 5000 }); else if (!d.earned && d.last_earn) lastEarnTry = Math.max(now - 59 * 60000, new Date(d.last_earn).getTime()); } catch (e) {}
}
function ownedSet() { const o = new Set(ITEMS.filter(i => i.price === 0).map(i => i.id)); ((wallet && wallet.owned) || []).forEach(i => o.add(i)); Object.values(cfg.equip || {}).forEach(w => Object.values(w || {}).forEach(i => i && o.add(i))); return o; }
function shopStatus() { return { isAdmin: !!adminSt.is_admin, hasAdmin: adminSt.has_admin !== false, points: wallet ? wallet.points : null, err: wallet && wallet.err || '', loggedIn: !!wallet, owned: Array.from(ownedSet()), equipped: Object.assign({}, wornIds()), animal: loadedId, animalName: nameOf(loadedId), hasModel: !!model }; }
async function shopBuy(id) { const it = ITEM[id]; if (!it) return { ok: false, err: '없는 물건' }; const x2 = await cloudUser(); if (!x2) return { ok: false, err: '로그인이 필요해요' };
    try { const { data, error } = await x2.c.rpc('mascot_buy', { p_item: id }); if (error) { const m = String(error.message || error); return { ok: false, err: /not enough/.test(m) ? '포인트가 모자라요' : /already/.test(m) ? '이미 가지고 있어요' : /function|does not exist|schema cache/.test(m) ? '관리자가 mascot-setup.sql을 다시 실행해야 해요' : m }; } const d = typeof data === 'string' ? JSON.parse(data) : data; wallet = { points: d.points || 0, owned: d.owned || [] }; shopEquip(it.slot, id); if (model) say(it.icon + ' ' + it.name + ' 고마워요! 어울려요? 😊', { anim: happyClip(), expr: 'happy', prio: 2 }); return { ok: true }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } }
function shopEquip(slot, id) { if (id && !ownedSet().has(id)) return false; cfg.equip = cfg.equip || {}; const w = Object.assign({}, cfg.equip[loadedId] || {}); w[slot] = id || null; cfg.equip[loadedId] = w; saveCfg(); wear(slot, id || null); fireWallet(); return true; }
let prevT = null;
function shopPreview(id) { const it = ITEM[id]; if (!it || !model) return; clearTimeout(prevT); wear(it.slot, id); if (state === 'home' && !onceAct) playOnce(happyClip(), () => playIdle(), 'happy'); prevT = setTimeout(() => { wear(it.slot, wornIds()[it.slot] || null); }, 6000); }
// v613: 처음 시작할 때 기본 친구 고르기(app.js DDBMascotPick 창)
const EMO = { redpanda: '🦊', wombat: '🐨', gopher: '🐹' };
function pickList() { let L = CAT.filter(a => a.is_default); if (!L.length && BUNDLE) L = BUNDLE; return L.map(a => ({ id: a.id, name: a.name || nameOf(a.id), emoji: EMO[a.id] || '🐾', title: (PERS[a.id] || {}).title || '', using: a.id === loadedId })); }
function openPick() { if (document.hidden || window.innerWidth < 500 || window.innerHeight < 400) { const h = () => { if (!document.hidden && window.innerWidth >= 500) { document.removeEventListener('visibilitychange', h); window.removeEventListener('resize', h); setTimeout(openPick, 800); } }; document.addEventListener('visibilitychange', h); window.addEventListener('resize', h); return; } try { window.dispatchEvent(new CustomEvent('ddb-mascot-pick')); } catch (e) {} } // 앱 창이 보일 때만 띄움(숨긴 채 열면 창 크기가 작게 기억됨)
async function pickPreview(id) { if (id === loadedId) return true; cfg.animal = id; saveCfg(); const ok = await loadAnimal(id); if (ok) say('안녕하세요! 저는 ' + nameOf(id) + '예요 ' + (EMO[id] || '🐾') + (PERS[id] ? '\n(' + PERS[id].title + ')' : ''), { anim: happyClip(), expr: 'happy', prio: 2 }); fireWallet(); return ok; }
async function pickDone(id) { cfg.picked = true; saveCfg(); if (id && id !== loadedId) await pickPreview(id); setTimeout(() => say(greetNow(loadedId)), 600); fireWallet(); }
function openShop(tab) { loadWallet(); loadCatalog(); try { window.dispatchEvent(new CustomEvent('ddb-mascot-shop', { detail: { tab: typeof tab === 'string' ? tab : '' } })); } catch (e) {} }
// ── v610: 동물 목록·구매·관리자 ──
// v611: 설치파일에 같이 넣은 기본 동물(CI가 서버에서 받아 dist/mascot/<id>.glb + list.json으로 넣음) — 인터넷·서버 없이도 바로
let BUNDLE = null;
async function bundleList() { if (BUNDLE) return BUNDLE; try { const r = await fetch('./mascot/list.json', { cache: 'no-cache' }); BUNDLE = r.ok ? await r.json() : []; } catch (e) { BUNDLE = []; } if (!Array.isArray(BUNDLE)) BUNDLE = []; return BUNDLE; }
async function fetchBundled(id, ca) { const L = await bundleList(); const b = L.find(x => x.id === id); if (!b) return null; if (ca && b.updated_at && ca.updated_at && b.updated_at !== ca.updated_at) return null; try { const r = await fetch('./mascot/' + id + '.glb'); if (!r.ok) return null; const buf = await r.arrayBuffer(); const h = new Uint8Array(buf, 0, 4); if (String.fromCharCode(h[0], h[1], h[2], h[3]) !== 'glTF') return null; await idbPut({ id, name: b.name || id, buf: buf.slice(0), size: buf.byteLength, t: Date.now(), v: (ca && ca.updated_at) || b.updated_at || 'bundle', pub: 1 }); return buf; } catch (e) { return null; } }
async function attendTick() { const x2 = await cloudUser(); if (!x2) return; const today = new Date().toDateString(); if (window.__ddbAttendDay === today) return; try { const { data, error } = await x2.c.rpc('mascot_attend'); if (error) return; window.__ddbAttendDay = today; const r = typeof data === 'string' ? JSON.parse(data) : data; wallet = Object.assign(wallet || {}, { points: r.points || 0, owned: r.owned || [] }); fireWallet(); if (r.earned > 0) setTimeout(() => say(r.earned > 5 ? '🎉 ' + r.streak + '일 연속 출석! 보너스 +' + r.earned + 'pt 💰' : '📅 출석 체크 완료! +5pt (연속 ' + r.streak + '일째)' + (r.streak % 7 ? ' · 7일 연속이면 +30pt 더!' : ''), { anim: happyClip(), expr: 'happy', prio: 1, ms: 9000 }), 9000); } catch (e) {} }
async function loadCatalog() { const c = API && API.client && API.client(); if (!c) return CAT; try { const { data, error } = await c.from('mascot_animals').select('id,name,price,is_default,sort,size,updated_at').order('sort').order('id'); if (!error && Array.isArray(data)) { CAT = data; try { localStorage.setItem('ddb_mascot_cat', JSON.stringify(CAT)); } catch (e) {} } } catch (e) {} try { const { data, error } = await c.rpc('mascot_admin_state'); if (!error && data) adminSt = typeof data === 'string' ? JSON.parse(data) : data; } catch (e) {} fireWallet(); return CAT; }
function animalOwned(id) { const a = CAT.find(x => x.id === id); if (!a) return true; return a.is_default || adminSt.is_admin || (((wallet && wallet.owned) || []).indexOf('animal:' + id) >= 0); }
async function fetchAnimal(id) { const a = CAT.find(x => x.id === id); const c = API && API.client && API.client(); if (!a || !c) return null; try { const r = await c.storage.from('mascot-pub').download('animals/' + id + '.glb'); if (r.error || !r.data) return null; const buf = await r.data.arrayBuffer(); await idbPut({ id, name: a.name, buf: buf.slice(0), size: buf.byteLength, t: Date.now(), v: a.updated_at, pub: 1 }); return buf; } catch (e) { return null; } }
async function selectAnimal(id) { if (!animalOwned(id)) { openShop('animal'); return false; } cfg.animal = id; saveCfg(); const ok = await loadAnimal(id); if (ok) say('짜잔! ' + nameOf(id) + '(으)로 바꿨어요 🐾', { anim: happyClip(), expr: 'happy' }); else say(nameOf(id) + ' 파일을 못 받았어요(인터넷·로그인 확인) 😢', { prio: 2 }); fireWallet(); return ok; }
async function buyAnimal(id) { const a = CAT.find(x => x.id === id); if (!a) return { ok: false, err: '없는 동물' }; const x2 = await cloudUser(); if (!x2) return { ok: false, err: '로그인이 필요해요' };
    try { const { data, error } = await x2.c.rpc('mascot_buy_animal', { p_id: id }); if (error) { const m = String(error.message || error); return { ok: false, err: /not enough/.test(m) ? '포인트가 모자라요' : /already/.test(m) ? '이미 가지고 있어요' : /function|does not exist|schema cache/.test(m) ? '관리자가 mascot-setup.sql을 다시 실행해야 해요' : m }; } const d = typeof data === 'string' ? JSON.parse(data) : data; wallet = { points: d.points || 0, owned: d.owned || [] }; fireWallet(); await selectAnimal(id); return { ok: true }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } }
function animalList() { return CAT.map(a => ({ ...a, owned: animalOwned(a.id), using: loadedId === a.id })); }
async function adminClaim() { const x2 = await cloudUser(); if (!x2) return { ok: false, err: '로그인이 필요해요' }; try { const { data, error } = await x2.c.rpc('mascot_claim_admin'); if (error) return { ok: false, err: String(error.message || error) }; await loadCatalog(); return { ok: !!data, err: data ? '' : '이미 다른 관리자가 있어요' }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } }
async function adminSave(o) { // o = { id, name, price, isDefault, sort, file(File) }
    const x2 = await cloudUser(); if (!x2) return { ok: false, err: '로그인이 필요해요' }; const id = String(o.id || '').trim().toLowerCase(); if (!/^[a-z0-9_]{2,24}$/.test(id)) return { ok: false, err: '영문 ID는 영어 소문자·숫자·_ 2~24자' };
    let size = null;
    try { if (o.file) { const buf = await o.file.arrayBuffer(); const h = new Uint8Array(buf, 0, 4); if (String.fromCharCode(h[0], h[1], h[2], h[3]) !== 'glTF') return { ok: false, err: 'GLB 파일이 아니에요' }; const { error } = await x2.c.storage.from('mascot-pub').upload('animals/' + id + '.glb', new Blob([buf], { type: 'model/gltf-binary' }), { upsert: true, contentType: 'model/gltf-binary' }); if (error) return { ok: false, err: '파일 올리기 실패: ' + (error.message || error) }; size = buf.byteLength; await idbDel(id); }
        const { error } = await x2.c.rpc('mascot_animal_save', { p_id: id, p_name: String(o.name || id), p_price: Math.max(0, parseInt(o.price, 10) || 0), p_default: !!o.isDefault, p_sort: parseInt(o.sort, 10) || 0, p_size: size }); if (error) return { ok: false, err: String(error.message || error) };
        await loadCatalog(); if (size && id === loadedId) await loadAnimal(id); return { ok: true }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } }
async function adminDel(id) { const x2 = await cloudUser(); if (!x2) return { ok: false, err: '로그인이 필요해요' }; try { await x2.c.storage.from('mascot-pub').remove(['animals/' + id + '.glb']); const { error } = await x2.c.rpc('mascot_animal_del', { p_id: id }); if (error) return { ok: false, err: String(error.message || error) }; await loadCatalog(); return { ok: true }; } catch (e) { return { ok: false, err: String(e && e.message || e) }; } }
async function onBonus(e) { const d = (e && e.detail) || {}; if (!d.kind || !d.ref) return; const x2 = await cloudUser(); if (!x2) return; try { const { data, error } = await x2.c.rpc('mascot_bonus', { p_kind: d.kind, p_ref: String(d.ref).slice(0, 60) }); if (error) return; const r = typeof data === 'string' ? JSON.parse(data) : data; wallet = { points: r.points || 0, owned: r.owned || [] }; fireWallet(); if (r.earned > 0 && model) say(d.kind === 'todo' ? '👏 오래 걸린 일 마무리하셨네요! 보너스 +' + r.earned + 'pt 💰' : '📝 피드백 마무리 고마워요! 보너스 +' + r.earned + 'pt 💰', { anim: happyClip(), expr: 'happy', prio: 1 }); } catch (er) {} }
