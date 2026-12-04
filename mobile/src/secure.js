// v603: 팀 '보기만·표시' 권한 화면 — 캡처 막기(안드로이드 FLAG_SECURE, 새 APK의 SecureScreen 플러그인) + 워터마크
import { registerPlugin, Capacitor } from '@capacitor/core';
const SS = registerPlugin('SecureScreen');
let n = 0;
export async function setSecure(on) { n = Math.max(0, n + (on ? 1 : -1)); if (!Capacitor.isNativePlatform()) return false; try { await SS.set({ on: n > 0 }); return true; } catch { return false; } }
export const accOf = (tm, k) => !tm ? 0 : tm.is_owner ? 4 : (tm.acc && tm.acc[k] != null) ? Number(tm.acc[k]) : (tm.caps && (tm.caps[k] !== undefined ? tm.caps[k] : tm.caps.share)) ? 4 : 3;
export const ACC_NAMES = ['숨김', '보기만', '보기+표시', '내려받기', '올리기·관리'];
