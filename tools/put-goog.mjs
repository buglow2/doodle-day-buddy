// v665: GitHub Secret GOOGLE_PC_JSON(구글 클라우드에서 받은 'MomentPlan PC' JSON 내용 통째로) → electron-app/goog-client.json
// 설치파일 안에만 들어가고 저장소엔 안 올라감. 시크릿이 없으면 건너뜀(그 설치본은 예전처럼 JSON 파일을 직접 넣어야 함).
import fs from 'fs';
const t = (process.env.GOOGLE_PC_JSON || '').trim();
if (!t) { console.log('::warning::GOOGLE_PC_JSON 시크릿이 없어 구글 연결 정보를 넣지 않습니다'); process.exit(0); }
let j; try { j = JSON.parse(t); } catch (e) { console.log('::warning::GOOGLE_PC_JSON이 JSON이 아닙니다'); process.exit(0); }
const x = j.installed || j.web || j;
if (!x.client_id) { console.log('::warning::client_id가 없습니다'); process.exit(0); }
fs.writeFileSync(process.argv[2] || 'electron-app/goog-client.json', JSON.stringify({ installed: { client_id: x.client_id, client_secret: x.client_secret || '' } }));
console.log('구글 연결 정보 넣음:', x.client_id.slice(0, 12) + '…');
