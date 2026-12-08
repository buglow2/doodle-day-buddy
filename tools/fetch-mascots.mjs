// v611: 설치파일 만들 때(CI) 서버에 올린 "기본" 동물 GLB를 받아 electron-app/dist/mascot/ 에 넣음.
// - 저장소(공개)에는 GLB를 올리지 않고, 설치파일 안에만 들어감. 실패해도 빌드는 계속(앱이 서버에서 받음).
// 사용: node tools/fetch-mascots.mjs electron-app/dist
import fs from 'fs'; import path from 'path';
const out = path.join(process.argv[2] || 'electron-app/dist', 'mascot');
try {
  if (fs.existsSync(path.join(out, 'list.json'))) { console.log('이미 넣음(암호 풀기) — 서버 받기 건너뜀'); process.exit(0); }
  const src = fs.readFileSync('src/legacy/app.js', 'utf8');
  const url = (src.match(/https:\/\/[a-z0-9]{16,}\.supabase\.co/) || [])[0];
  const key = (src.match(/eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/) || [])[0];
  if (!url || !key) throw new Error('supabase 주소/키를 못 찾음');
  const H = { apikey: key, Authorization: 'Bearer ' + key };
  const r = await fetch(url + '/rest/v1/mascot_animals?is_default=eq.true&select=id,name,sort,updated_at&order=sort', { headers: H });
  if (!r.ok) throw new Error('목록 ' + r.status);
  const list = await r.json(); fs.mkdirSync(out, { recursive: true }); const ok = [];
  for (const a of list) {
    const f = await fetch(url + '/storage/v1/object/mascot-pub/animals/' + a.id + '.glb', { headers: H });
    if (!f.ok) { console.log('건너뜀', a.id, f.status); continue; }
    const buf = Buffer.from(await f.arrayBuffer()); if (buf.slice(0, 4).toString() !== 'glTF') { console.log('GLB 아님', a.id); continue; }
    fs.writeFileSync(path.join(out, a.id + '.glb'), buf); ok.push(a); console.log('넣음', a.id, buf.length);
  }
  fs.writeFileSync(path.join(out, 'list.json'), JSON.stringify(ok));
} catch (e) { console.log('기본 동물 넣기 건너뜀:', e.message); }
