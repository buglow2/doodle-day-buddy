// v613: 설치파일 만들 때(CI) 저장소의 암호화된 캐릭터(tools/mascot-enc/*.bin)를 풀어 electron-app/dist/mascot/ 에 넣음.
// 열쇠는 GitHub Secret MASCOT_KEY(사용자만 앎) — 공개 저장소엔 암호화된 파일만 있어 열쇠 없이는 못 씀. 열쇠 없으면 건너뜀.
// 사용: MASCOT_KEY=... node tools/decrypt-mascots.mjs electron-app/dist
import crypto from 'crypto'; import fs from 'fs'; import path from 'path';
const out = path.join(process.argv[2] || 'electron-app/dist', 'mascot'); const k = process.env.MASCOT_KEY || '';
try {
  if (!k) throw new Error('MASCOT_KEY 없음');
  const key = Buffer.from(k.trim(), 'base64'); if (key.length !== 32) throw new Error('열쇠 길이 틀림');
  const list = JSON.parse(fs.readFileSync('tools/mascot-enc/list.json', 'utf8')); fs.mkdirSync(out, { recursive: true }); const ok = [];
  for (const a of list) { try { const b = fs.readFileSync('tools/mascot-enc/' + a.id + '.bin'); const iv = b.subarray(0, 12), tag = b.subarray(12, 28), enc = b.subarray(28); const d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag); const buf = Buffer.concat([d.update(enc), d.final()]); fs.writeFileSync(path.join(out, a.id + '.glb'), buf); ok.push(a); console.log('넣음', a.id, buf.length); } catch (e) { console.log('못 풂', a.id, e.message); } }
  if (ok.length) fs.writeFileSync(path.join(out, 'list.json'), JSON.stringify(ok));
} catch (e) { console.log('기본 캐릭터(암호) 건너뜀:', e.message); }
