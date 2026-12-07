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
const nameOf = (id, rec) => NAMES[id] || (rec && rec.name ? String(rec.name).replace(/\.glb$/i, '') : id);
const Z = 2147483000; // 앱 창(DDBFloatWin 2147483500~)보다 아래
const IDLE_MS = 3 * 60 * 1000;

// ── 설정 ──
const SK = 'ddb_mascot';
const cfg = Object.assign({ on: true, animal: 'redpanda', size: 1, right: 18, bottom: 6, jokes: true, acc: {} }, (() => { try { return JSON.parse(localStorage.getItem(SK) || '{}'); } catch (e) { return {}; } })());
const saveCfg = () => { try { localStorage.setItem(SK, JSON.stringify(cfg)); } catch (e) {} };

// ── 이 PC 보관(IndexedDB) ──
let _dbP = null;
function db() { if (_dbP) return _dbP; _dbP = new Promise((res, rej) => { try { const r = indexedDB.open('ddb_mascot', 1); r.onupgradeneeded = () => { try { r.result.createObjectStore('glb', { keyPath: 'id' }); } catch (e) {} }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); _dbP.catch(() => { _dbP = null; }); return _dbP; }
async function idbList() { try { const d = await db(); return await new Promise(res => { const out = []; const rq = d.transaction('glb').objectStore('glb').openCursor(); rq.onsuccess = e => { const c = e.target.result; if (!c) return res(out); out.push({ id: c.value.id, name: c.value.name, size: c.value.size }); c.continue(); }; rq.onerror = () => res(out); }); } catch (e) { return []; } }
async function idbGet(id) { try { const d = await db(); return await new Promise(res => { const rq = d.transaction('glb').objectStore('glb').get(id); rq.onsuccess = () => res(rq.result ? rq.result.buf : null); rq.onerror = () => res(null); }); } catch (e) { return null; } }
async function idbPut(rec) { const d = await db(); await new Promise((res, rej) => { const tx = d.transaction('glb', 'readwrite'); tx.objectStore('glb').put(rec); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
async function idbDel(id) { try { const d = await db(); await new Promise(res => { const tx = d.transaction('glb', 'readwrite'); tx.objectStore('glb').delete(id); tx.oncomplete = res; tx.onerror = res; }); } catch (e) {} }

// ── 내 계정 클라우드(Storage 'mascot' 버킷: <내 사용자번호>/<id>.glb) ──
let API = null;
async function cloudUser() { try { const c = API && API.client && API.client(); if (!c) return null; const { data } = await c.auth.getSession(); const u = data && data.session && data.session.user; return u ? { c, u } : null; } catch (e) { return null; } }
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
function mkAcc() {
    const g = {}; const M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, metalness: .1, ...(o || {}) });
    const glasses = new THREE.Group(); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 12, 32), M(0x222222)); r.position.set(s * 0.2, 0, 0); glasses.add(r); const l = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), M(0xaaddff, { transparent: true, opacity: .25 })); l.position.set(s * 0.2, 0, 0); glasses.add(l); }
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 8), M(0x222222)); br.rotation.z = Math.PI / 2; glasses.add(br); g.glasses = glasses;
    const sun = new THREE.Group(); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.17, 32), M(0x111111, { metalness: .6, roughness: .15 })); l.scale.y = 0.75; l.position.set(s * 0.21, 0, 0); sun.add(l); const r = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 10, 32), M(0x111111)); r.scale.y = .75; r.position.set(s * 0.21, 0, 0); sun.add(r); }
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.02), M(0x111111)); sun.add(b2); g.sun = sun;
    const mask = new THREE.Group(); const mb = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 20), M(0xf5f7fa, { roughness: .9 })); mb.scale.set(0.62, 0.36, 0.3); mask.add(mb); for (const y of [-0.06, 0.06]) { const ln = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.008, 0.02), M(0xd7dde5)); ln.position.set(0, y, 0.15); mask.add(ln); } g.mask = mask;
    const beanie = new THREE.Group(); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.56, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), M(0xe05a7a, { roughness: .95 })); beanie.add(cap); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.08, 12, 40), M(0xf3d36b, { roughness: .95 })); rim.rotation.x = Math.PI / 2; beanie.add(rim); const pom = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), M(0xffffff, { roughness: 1 })); pom.position.y = 0.58; beanie.add(pom); g.beanie = beanie;
    return g;
}
// 소품 위치(머리 기준, 모델 키 비율) — 레서판다 기본, 웜뱃은 시험에서 맞춘 값, 그 밖은 눈 위치로 자동
const ACCP = { redpanda: { glasses: [0, 0.13, 0.23, 0.36], sun: [0, 0.13, 0.23, 0.36], mask: [0, 0.035, 0.215, 0.52], beanie: [0, 0.22, -0.01, 0.38] }, wombat: { glasses: [0, .088, .33, .5], sun: [0, .088, .33, .5], mask: [0, 0, .36, .62], beanie: [0, .2, 0, .48] } };
const ACC_NAMES = { glasses: '👓 안경', sun: '🕶 선글라스', mask: '😷 마스크', beanie: '🧢 비니' };

// ── 화면 요소 ──
let root, cvs, bub, ph, menu, R, S, cam, rig, flipG, model, mixer, acts = {}, cur = null, curName = '', onceAct = null, onceCb = null, head, EX = {}, exT = {}, exT0 = 0, K0 = 1, acc = {}, meshes = [], loadedId = '';
let CW = 220, CH = 200, x = 0, y = 0, state = 'home', face = 0, faceT = 0, lastAct = Date.now(), awayFrom = 0, restUntil = 0, stops = [], flipT = -1, flipCb = null, bubbleUntil = 0, bubblePrio = 0, nextJoke = Date.now() + (20 + Math.random() * 15) * 60000, lastFrame = 0, lastT = performance.now(), glOk = true;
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
    bub.addEventListener('click', e => { e.stopPropagation(); hideBubble(); });
    bub.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); openMenu(e.clientX, e.clientY); });
    ph = document.createElement('div'); ph.className = 'ph'; ph.textContent = '🐾'; ph.style.display = 'none'; root.appendChild(ph);
    ph.addEventListener('click', e => { e.stopPropagation(); if (!cfg.on) { cfg.on = true; saveCfg(); applyOn(); return; } pickFiles(); });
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
    bub.textContent = text; bub.className = 'mb' + (o.news ? ' news' : ''); bub.style.display = 'block';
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
function happyClip() { const a = HAPPY.filter(k => acts[k]); return a.length ? pick(a) : 'agree'; }
function tumble(then) { if (acts.flip && Math.random() < 0.8) return playOnce('flip', then); if (acts.jump && Math.random() < 0.3) return playOnce('jump', then); flipT = 0; flipCb = then; setExpr('happy'); }

// ── 캐릭터 불러오기 ──
function disposeModel() { if (!model) return; try { flipG.remove(model); model.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); } catch (e) {} for (const k in EX) { try { EX[k].parent && EX[k].parent.remove(EX[k]); } catch (e) {} } model = null; mixer = null; acts = {}; cur = null; EX = {}; exT = {}; acc = {}; meshes = []; head = null; }
function parseGlb(buf) { return new Promise((res, rej) => { try { new GLTFLoader().parse(buf, '', res, rej); } catch (e) { rej(e); } }); }
async function loadAnimal(id) {
    if (!glOk) { showPh('이 PC에서는 3D 캐릭터를 띄울 수 없어요(그래픽 기능 꺼짐)'); return false; }
    let buf = await idbGet(id); if (!buf) { await cloudSync(); buf = await idbGet(id); } if (!buf) return false;
    let g; try { g = await parseGlb(buf.slice(0)); } catch (e) { say('캐릭터 파일을 읽지 못했어요: ' + (e && e.message || e), { prio: 2 }); return false; }
    disposeModel(); loadedId = id; model = g.scene; flipG.rotation.set(0, 0, 0); flipG.position.set(0, 0.5, 0); flipG.scale.set(1, 1, 1); rig.rotation.set(0, 0, 0);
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
        try { acc = mkAcc(); const P = Object.assign({}, ACCP.redpanda, ACCP[id] || autoAccP()); for (const k in acc) { const o = acc[k]; const p = P[k]; o.position.set(hp.x + p[0] * K, hp.y + p[1] * K, hp.z + p[2] * K); o.scale.setScalar(p[3] * K); o.visible = !!(cfg.acc[id] || {})[k]; S.add(o); o.updateMatrixWorld(true); head.attach(o); } } catch (e) { acc = {}; }
    }
    state = 'home'; x = homeX(); y = homeY(); place(); face = 0; playIdle(); ph.style.display = 'none'; if (cvs) cvs.style.display = 'block';
    return true;
}
function autoAccP() { // 눈 위치로 소품 자리 추정(시험 안 한 동물)
    if (!FC || !FC.eyes) return {}; const ey = (FC.eyes.L.y + FC.eyes.R.y) / 2, ex = FC.ex; const fz = y0 => { const p = SURFP && SURFP(0, y0); return p ? p.z / K0 : 0.25; };
    const s = ex * 4.4; return { glasses: [0, ey, fz(ey) + 0.02, s], sun: [0, ey, fz(ey) + 0.02, s], mask: [0, FC.ty - 0.08, fz(FC.ty - 0.08) - 0.06, ex * 7], beanie: [0, ey + 0.1, 0, ex * 5.2] };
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
    if (state === 'home') { if (Date.now() - lastAct > (window.__ddbMascotIdleMs || IDLE_MS) && Date.now() > restUntil && !onceAct && flipT < 0 && !(bubbleUntil && Date.now() < bubbleUntil)) startStroll(); return; }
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
    const line = cfg.jokes && Math.random() < 0.6 ? jokeNow(loadedId) : pick(CLICK);
    say(line, { anim: happyClip(), expr: 'happy' });
}

// ── 오른쪽 클릭 메뉴 ──
function closeMenu() { if (menu) { try { menu.remove(); } catch (e) {} menu = null; } }
async function openMenu(cx, cy) {
    closeMenu(); const list = await idbList(); const m = document.createElement('div'); m.id = 'ddb-mascot-menu'; m.setAttribute('data-ddb-escfirst', '1'); menu = m;
    const item = (txt, fn, dis) => { const d = document.createElement('div'); d.className = 'mi' + (dis ? ' dis' : ''); d.textContent = txt; if (!dis) d.addEventListener('click', ev => { ev.stopPropagation(); closeMenu(); fn(); }); m.appendChild(d); };
    const sep = () => { const d = document.createElement('div'); d.className = 'sep'; m.appendChild(d); };
    const hd = t => { const d = document.createElement('div'); d.className = 'hd'; d.textContent = t; m.appendChild(d); };
    hd('캐릭터 바꾸기');
    const ids = list.map(r => r.id).sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
    if (!ids.length) item('(아직 넣은 캐릭터 없음)', () => {}, true);
    ids.forEach(id => item((id === cfg.animal && model ? '✔ ' : '　 ') + nameOf(id, list.find(r => r.id === id)), async () => { cfg.animal = id; saveCfg(); if (await loadAnimal(id)) say('짜잔! ' + nameOf(id) + '(으)로 바꿨어요 🐾', { anim: happyClip(), expr: 'happy' }); }));
    item('📂 캐릭터 파일(.glb) 넣기…', pickFiles);
    if (model) { sep(); hd('소품'); Object.keys(ACC_NAMES).forEach(k => { const on = acc[k] && acc[k].visible; item((on ? '✔ ' : '　 ') + ACC_NAMES[k], () => toggleAcc(k)); }); }
    sep(); hd('크기'); [[0.8, '작게'], [1, '보통'], [1.3, '크게']].forEach(([v, t]) => item((cfg.size === v ? '✔ ' : '　 ') + t, () => { cfg.size = v; saveCfg(); sizeBox(); x = homeX(); y = homeY(); place(); }));
    sep();
    item((cfg.jokes ? '✔ ' : '　 ') + '💬 가끔 농담하기', () => { cfg.jokes = !cfg.jokes; saveCfg(); });
    if (model) item('😄 지금 농담 하나', () => say(jokeNow(loadedId), { anim: happyClip(), expr: 'happy' }));
    if (model) item('🚶 산책 보내기', () => { if (state === 'home') startStroll(); });
    item('↩ 원래 자리(오른쪽 아래)로', () => { cfg.right = 18; cfg.bottom = 6; saveCfg(); if (state === 'home') { x = homeX(); y = homeY(); place(); } });
    if (model && loadedId) item('🗑 이 캐릭터 파일 지우기', async () => { if (!confirm(nameOf(loadedId) + ' 캐릭터 파일을 이 PC와 내 클라우드에서 지울까요?')) return; const id = loadedId; await idbDel(id); await cloudDel(id); disposeModel(); const rest = (await idbList()).map(r => r.id); cfg.animal = rest[0] || 'redpanda'; saveCfg(); if (!rest.length || !(await loadAnimal(cfg.animal))) showPh(); });
    item('🙈 캐릭터 숨기기 (오른쪽 아래 🐾 누르면 다시)', () => { cfg.on = false; saveCfg(); applyOn(); });
    document.body.appendChild(m);
    const r = m.getBoundingClientRect(); let lx = cx, ly = cy; if (lx + r.width > window.innerWidth - 4) lx = window.innerWidth - r.width - 4; if (ly + r.height > window.innerHeight - 4) ly = window.innerHeight - r.height - 4; m.style.left = Math.max(4, lx) + 'px'; m.style.top = Math.max(4, ly) + 'px';
}
function toggleAcc(k) { const o = acc[k]; if (!o) return; o.visible = !o.visible; if (k === 'sun' && o.visible && acc.glasses) acc.glasses.visible = false; if (k === 'glasses' && o.visible && acc.sun) acc.sun.visible = false; const a = {}; for (const kk in acc) a[kk] = acc[kk].visible; cfg.acc[loadedId] = a; saveCfg(); }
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
    if (!cfg.on) { if (cvs) cvs.style.display = 'none'; hideBubble(); ph.style.display = 'flex'; ph.className = 'ph mini'; ph.title = '캐릭터 다시 보이기'; return; }
    ph.className = 'ph'; ph.title = '캐릭터 파일 넣기';
    if (model) { ph.style.display = 'none'; if (cvs) cvs.style.display = 'block'; } else boot();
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
        let list = await idbList(); if (!list.length) { await cloudSync(); list = await idbList(); }
        if (!list.length) { showPh(); say('안녕하세요, 주인님! 저를 데려오려면 캐릭터 파일(.glb)을 넣어 주세요 🐾\n(🐾 누르기 또는 오른쪽 클릭)', { prio: 1, ms: 12000 }); return; }
        const id = list.some(r => r.id === cfg.animal) ? cfg.animal : (list.some(r => r.id === 'redpanda') ? 'redpanda' : list[0].id);
        if (id !== cfg.animal) { cfg.animal = id; saveCfg(); }
        if (await loadAnimal(id) && !booted) { booted = true; setTimeout(() => say(greetNow(id)), 1200); }
    } finally { booting = false; }
}
export function startMascot(api) {
    if (window.__ddbMascotOn) return; window.__ddbMascotOn = true; API = api || {};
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
        if (cfg.on && cfg.jokes && model && state === 'home' && !document.hidden && now - lastAct < 10 * 60000 && now > nextJoke) { nextJoke = now + (25 + Math.random() * 20) * 60000; say(jokeNow(loadedId)); }
    }, 60000);
    setInterval(async () => { if (await cloudSync()) { if (!model) boot(); } }, 10 * 60000);
    if (cfg.on) boot(); else applyOn();
    setTimeout(teamWatch, 5000);
    window.__ddbMascot = { say, startStroll: () => startStroll(), state: () => state, load: loadAnimal, cfg };
}
