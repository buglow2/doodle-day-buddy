MomentPlan DWG 미리보기 도우미 (dwghelper)
==========================================
이 폴더는 MomentPlan 본 프로그램과 "따로 실행되는" 별도 프로그램입니다.
MomentPlan은 이 도우미에 DWG 파일 경로만 넘기고, 도우미가 돌려준 선·글자 목록(JSON)만 받아 그림을 그립니다.

포함된 부품
- libredwg-web 0.9.7 (https://github.com/mlightcad/libredwg-web) — GNU LibreDWG를 WebAssembly로 만든 것
- GNU LibreDWG (https://www.gnu.org/software/libredwg/)
라이선스: GNU General Public License v3.0 (COPYING-GPL-3.0.txt)

소스 코드
- 이 도우미에 들어 있는 부품은 위 주소의 해당 버전 소스를 고치지 않고 그대로 사용했습니다.
- helper.mjs(이 도우미의 실행 코드)는 이 폴더에 그대로 들어 있습니다.
- 소스가 필요하면 위 주소에서 받거나, MomentPlan 배포자에게 요청하면 같은 버전의 소스를 제공합니다.

This folder is a separate program run by MomentPlan as an independent process (communication by file path in / JSON out only).
It contains libredwg-web 0.9.7 (GNU LibreDWG compiled to WebAssembly), licensed under GPL-3.0. Corresponding source:
https://github.com/mlightcad/libredwg-web (tag 0.9.7) and https://www.gnu.org/software/libredwg/ — available on request from the distributor.

[수정 사항 / Modification notice — GPL-3.0 §5]
2026-12-02 MomentPlan: lib/libredwg-web/wasm/libredwg-web.wasm 의 메모리 설정만 바꿈.
 - 처음 잡는 메모리(initial) 1024MB → 32MB, 최대(maximum) 4096MB → 2048MB (필요하면 자동으로 늘어남).
 - 이유: 윈도우7용 32비트 프로그램은 처음에 1GB를 한 번에 못 잡아 도면을 못 읽었음.
 - Only the memory section (initial 16384→512 pages, max 65536→32768 pages) of the original
   libredwg-web 0.9.7 wasm was changed; no code was modified. Original source: see above.
