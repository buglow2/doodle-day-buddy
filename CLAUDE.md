# CLAUDE.md — MomentPlan(Doodle Day Buddy) 작업 메모 (요약판)

## 사용자·답변 규칙
- 사용자: buglow. **한국어로 답변.** 코딩 지식 적음 → 용어는 쉬운 말로 풀어서.
- 기술 제약이 있으면 착수 전에 먼저 물어볼 것. 큰 신규 기능은 구현 전에 문제점·대안 먼저 제시.
- 보고 형식(매 보고 끝, 1~2줄 요약 금지): **①이번에 한 것 ②아직 못 한 요청 ③사용자가 문제라고 한 것의 처리 상태 ④답이 필요한 질문.** 미완료는 매번 다시 보여준다.
- 버그 제보 시 먼저 어느 버전(v5XX)을 보는지 확인(구버전 캐시·미배포인 경우 많음).
- 코드만 보고 "고쳤다" 하지 말 것 — 화면/동작으로 확인.
- **사용자가 준 구체 요구·예시는 예시 데이터만이 아니라 사용자가 이미 쓰고 있는 데이터(양식·설정 등)에도 바로 반영**. "직접 추가하세요"로 넘기지 말 것(같은 말 두 번 하게 하지 않기).

## 제품 방향
- 올인원 업무 다이어리: 이미지편집(PPT급)·표(엑셀/한글급)·메모·가계부·D-Day·캘린더.
- 목표: 폰 연동(알림·가계부 조회), 회사 공동사용(팀 공유·권한 분리). 엑셀·한글·PPT 동작을 세밀히 재현, UX 직관성 우선.

## ★★ 창·팝업 규칙 (설명 없이 항상 기본 적용)
- 창(설정창·대화상자·도구창·목록창)은 반드시 `DDBFloatWin`(id,title,init,onClose): 제목줄 끌어 이동 · 가장자리 8방향 크기조절 · 화면 밖/툴바 뒤로 안 숨음 · 누르면 맨 앞 · **위치·크기 기억**(`ddb_fw_<id>`) · **Esc로 닫기**.
- 툴팁·드롭다운·색 선택 등 떠 있는 것은 패널 안에 갇히면 안 됨 → `document.body`로 포털(`Rr.createPortal`) + `position:fixed` + 화면 안 보정. 작은 메뉴는 `DDBPortalPop`(up/matchW) 또는 `ddbFloatPos(anchorEl,w,minH)`. `absolute top-full` 팝업 새로 만들지 말 것.
- 기존 창은 손댈 때 같이 전환(일괄 전환 작업은 안 함).
- 새 창/패널 기본 크기는 넉넉하게, 바꾼 크기는 항상 기억(사용자가 매우 싫어함).
- 마우스 올리면 나타나는 버튼은 글 사이에 끼우지 말 것 → absolute로 겹쳐 띄우고 읽기전용에선 숨김.
- **Esc = 취소(사용자 규칙)**: 확인창·대화상자·메뉴는 모두 Esc로 닫혀야 함(취소 단추 직접 찾게 하지 말 것). 새 확인창을 만들면 취소 단추에 `data-ddb-esc="1"`을 붙이고 글자에 "· Esc" 표시. 공통 처리기(app.js `v556: 공통 규칙` 블록)가 가장 위 창의 표시된 단추→없으면 덮개 위 "취소/닫기" 단추를 눌러 줌. DDBFloatWin은 자체 Esc.
- 커스텀 메뉴/대화상자 배경은 불투명. 엑셀식 메뉴는 흰 배경·어두운 글씨.
- **대비 규칙**: 어두운 패널에서 `text-white/45~55` 금지. 라벨 최소 `/80`, 본문 `/85` 이상.

## ★ 위치 바꾸기 공통 규칙
- 순서/위치 바꾸기 = **1초 누르기 → 끌면 놓일 자리 점선 미리보기 → 놓으면 이동**. 짧게 누르면 클릭. 창 이동은 제목줄 바로 끌기(1초 누르기는 단추·항목 자리 바꿀 때만).
- 목록·단추 순서는 `DDBHoldSort`(items/render/onChange/horizontal), 자유 위치는 같은 흐름 직접 구현(예: DDBTimerClock).
- 설정은 그 단추/물건 위 오른쪽 클릭으로 연다.

## 결정된 사항
- 표 닫기 시 수정분은 항상 새 탭(덮어쓰기 안 함). Ctrl+S도 새 탭. 닫기 확인창 유지.
- 일반 메모창(AI메모 외)은 작성 내용 통째로 메모 1개.
- 디자인 관련 설정은 전부 설정창 '🎨 디자인' 탭에.
- 가계부 색: 입금(+)=파랑, 출금(-)=빨강. 통화 서식 `₩#,##0`.
- **메모 규칙(사용자 확정, 여러 번 말함 — 바꾸지 말 것)**: 목록에서 Enter·더블클릭 = 메모창(위 작성칸)으로 열어 고치기 · ←/→ = 접기/펼치기 · Ctrl+← 또는 Esc = 목록으로(저장) · 메모 탭 열거나 바꾸면 항상 목록부터.
- 폰 알림은 아침 6:30 한 번(브리핑 알림 본문에 D-Day·일정·피드백 합침).
- 폰 가계부는 조회 전용(입력·수정은 PC).
- Ctrl+V 그림: 아무것도 안 할 때 → 이미지 편집창, 표·메모 작성 중 → 그 표/메모에 넣기.
- PC 설치 고정 링크 `releases/latest/download/MomentPlan-PC-Setup.exe` 사용(사용자 요청).

## 구조
- 렌더러: `src/legacy/app.js` 단일 파일(~1.8만 줄, 압축코드 역추출 → 변수명 한 글자). 빌드 `vite`. 전역 톤 CSS는 `src/legacy/app.css` 끝 `DDB-UX-TUNE`·`DDB-SKINS` 블록.
- React=`O`, jsx=`o.jsx/o.jsxs`, createPortal=`Rr`.
- 표: `@fortune-sheet/react`(FortuneSheet). 이미지편집: `fabric.js`(전역 `window.fabric`, 코드상 `fab`).
- 모바일: `mobile/`(Capacitor, 일반 React `app.jsx`). 빌드체크 `esbuild src/app.jsx --loader:.jsx=jsx` → `vite build`. 웹 배포는 사용자가 `mobile/deploy.bat`. APK는 CI(build.yml android 잡).
- 클라우드: Supabase(`user_data` upsert 동기화 + 팀/RLS, 사진은 Storage `photos` 버킷). 배포: GitHub Actions `build.yml` → 릴리스(prerelease로 만들고 첨부 후 publish 잡이 공개).

## 빌드·배포 절차
1. `src/legacy/app.js` 수정 → `node --check` **그리고 반드시 `esbuild` 파싱 체크**(node는 통과해도 vite가 거부하는 구문 있음).
2. `/tmp/bp`에서 `vite build`(세션마다 초기화됨 → src/config 복사 후 `npm install`). /tmp/bp 존재 먼저 확인, 복사는 `cp … && rm … && cp …`로 묶기(dist 지워진 적 있음).
3. dist를 `$R/dist` **와** `$R/electron-app/dist` 양쪽에 복사.
4. 버전 **3곳 동시** 갱신: `const DDB_VERSION`("1.00.XX"), 마커 `children: "v5XX"`, `electron-app/package.json` version("1.0.XX", 앞자리 0 금지).
5. git commit. push는 사용자 PC 작업 스케줄러가 5분마다 자동(`자동올리기_켜기.bat`, tools/autopush.bat) — 켜기 전엔 GitHub Desktop에서. CI 실패(Server Error)는 대개 일시적 → Re-run.
6. 폰 기능(플러그인·권한·capacitor.config)을 바꾸면 `mobile/native-since.txt`를 그 릴리스 버전으로 올릴 것(선택 기능이면 대체 동작 두고 안 올림).

## 검증 방법
- 미리보기 창이 가려지면 setTimeout 멈춤 → 시험 스크립트는 MessageChannel 반복 대기로.
- 팀 기능 시험: pre.js 앞에 /tmp/bp/fakesb.js(가짜 Supabase — `window.__ddbTestSb`) 붙이면 로그인·팀 상태로 화면 시험 가능.
- 화면 직접 검증: /tmp/bp `vite.iife.mjs`로 한 파일 빌드 → `mk.py pre.js post.js out.html` → 미리보기 스크린샷. `getAllSheets()`는 늦게 반영될 수 있음 → 판정은 화면/DOM으로.
- 실동작: 사용자가 run.bat 실행 → 내장 브라우저로 http://localhost:8080 (비로그인이라 실데이터 안전). 입력은 네이티브 setter+input 이벤트.
- 재시작 흉내 시 localStorage `restore_once_v1`='1' 필요(비로그인이면 기본값으로 시작하는 설계).
- 이미지 편집기 시험: fabric은 실행 중 CDN에서 받으므로 미리보기에선 안 뜸 → `npm pack fabric@5.3.0`의 dist/fabric.min.js를 테스트 HTML에 직접 넣기.
- Tailwind CDN은 미리보기에서 차단됨 → 목업은 인라인 CSS. `cursor-*-resize` 등 클래스는 빌드 CSS에 없을 수 있음 → 인라인 style.

## ⚠️ 반복 금지 핵심 주의사항 (한 줄씩)
- app.js 편집 후 node --check만 믿지 말고 `esbuild.transformSync`로도 파싱 확인.
- state 전체가 localStorage(`Ef`)에 저장·클라우드에 올라감 → state에 사진·큰 글 무한정 쌓지 말 것(10MB 넘으면 로그인 풀림·빈 화면). 새 기능이 state를 키우면 보관·한도 설계 같이.
- localStorage에 큰 데이터 금지 → 큰 그림·원본은 IndexedDB(`ddbSaveFullImg`/`ddbGetFullImg`). `aiDaily`엔 썸네일만.
- 클라우드 업로드는 반드시 pull 후에만, 빈 상태로 클라우드 덮어쓰기 금지(`pulledRef`/`cloudNRef`).
- localStorage 전용 데이터(`ddb_tables` 등)는 Supabase upsert data에 넣어야 다른 기기에 보임.
- 폰은 PC의 memoTabs·feedbackMemos를 보기 전용으로 받음 → push 때 덮어쓰지 말 것(폰 push는 합치기).
- 도킹 창 높이는 동기화되는 `panel.slotH` 말고 기기 로컬 `ddb_slot_h` 우선.
- FortuneSheet: `setCellValuesByRange`에 칸 수 다른 2차원 배열 넘기면 **앱 전체 멈춤** → 항상 직사각형.
- FortuneSheet: `getSelection()` 한 칸 선택 시 끝값 null 가능 → 서식 코드는 반드시 `sel()`(=`ddbNormSel`) 경유.
- FortuneSheet ref엔 setContext 없음 → `applyOp([{op:"add",id,path,value}])`. 테두리는 `setCellFormat(...,"bd",…)`. 저장 전 `document.activeElement.blur()`.
- 표 창 안에 띄우는 덮개·안내·대화상자는 z-index 100105 이상(FortuneSheet 그림 200, 자체 대화상자 최대 100003 → 낮으면 그림 아래 깔림).
- FortuneSheet는 window resize 신호에만 다시 그림 → 표 창 크기 바뀌면 resize 이벤트 보냄. mergeCells는 범위 '배열'.
- installer.nsh에서 `taskkill /T` 금지 — 앱 안 업데이트 설치파일이 MomentPlan.exe의 자식이라 자기 자신이 죽음(v576~577 무한 업데이트).
- Electron 기본 메뉴줄이 Alt를 가로챔 → main.js `Menu.setApplicationMenu(null)` 유지(지우지 말 것).
- 표 단축키는 FortuneSheet가 document 단계에서 먼저 받음 → **window 캡처 단계**에서 가로채고 Alt 단독 keydown도 막기. 편집 중 판정 = `.luckysheet-input-box` zIndex "19".
- 표 기본 우클릭 메뉴는 `cellContextMenu:[]`,`headerContextMenu:[]`로 끄고 커스텀 메뉴.
- textarea→contentEditable 바꿀 땐 조상 draggable(크롬은 클릭 커서 안 들어감)·조상 키 처리기(tagName으로 입력칸 판정) 같이 고칠 것(v585).
- 윈7 설치본은 32비트 → 큰 메모리 한 번에 못 잡음. libredwg-web.wasm은 처음 메모리 32MB로 고친 판 사용(라이브러리 갱신 시 다시 고치고 README 고지 유지).
- dwghelper(GPL-3.0 libredwg-web)는 반드시 별도 프로세스로만 사용 — 렌더러/메인 코드에 import·번들 금지(앱 전체 GPL 의무). COPYING·README(소스 위치) 같이 배포.
- 폰 runners/background.js는 APK 안 파일(웹 업데이트로 안 바뀜) → 고치면 native-since 올리기. 알림 글은 cfg.lang으로 TX 사전 사용.
- 폰 화면 글을 새로 넣을 땐 `mobile/i18n-table.txt` 표에 6개 언어 번역도 같이 추가(→ i18n.js 다시 생성). 숫자 붙는 문구는 i18n.js 함수로.
- 팀 업무 양식 저장은 반드시 setJob 경유(팀 건이면 칸 단위 save_wf_cell) — save()로 jobs를 직접 쓰면 팀 건이 개인 저장에 섞임(개인 목록은 wfRef.current.jobs만).
- 팀공유문서 파일은 team-files 버킷 `<팀ID>/<종류>/<ID>/` (키는 ASCII만 — 한글 이름은 data.name에), 권한은 SQL team_cap(team, kind). 미리보기 키 `tf:경로`, 원본 f.tfile.
- 업무 양식 미리보기 그림은 사진 클라우드(photos 버킷, 날짜|t해시 키)로 PC·폰 공유 — 파일 원본은 안 올림. 원본 읽기는 ddbWfRead(path+paths).
- 사용자 회사 도면(DWG/DXF) 파일은 저장소에 절대 커밋 금지(.gitignore 등록됨). 시험용 HTML에 넣었으면 끝나고 지울 것.
- 메모 서식 줄 형식 `<p style="text-align:…">허용 태그</p>`(한 줄 통째) — 제목·미리보기·검색에 쓸 땐 `ddbLinePlain`/`ddbTextPlain`으로 글만. 화면에 넣을 땐 반드시 `ddbSanHtml`(허용 목록) 거칠 것.
- 메모 그림 줄 형식 `![이미지|폭](ddbimg:키)` — 폭은 선택. 그림 줄을 파싱할 땐 `DDB_IMG_RE`(폭 포함 허용) + `ddbImgW`로 폭.
- DDBFloatWin z-index는 2147483500~590 → 창 위에 띄우는 포털 메뉴는 2147483600 이상(v579 메뉴가 창 밑에 숨었음).
- DDBFloatWin 안에 띄우는 메뉴·확인창은 Esc를 먼저 처리해야 함 → 창 Esc는 `defaultPrevented`/`[data-ddb-escfirst]`면 무시(v572). 새 떠 있는 메뉴엔 `data-ddb-escfirst` 붙이기.
- 업무 양식 블록에 새 필드를 넣으면 `ddbWfNormStep`의 블록 복사(id·type·label·opts)에도 추가할 것 — 안 하면 저장돼도 화면에서 사라짐(v605 optT).
- 리본 아이콘은 엑셀 그림 복제 금지 → 직접 그린 SVG(`ddbIco`).
- 상단 툴바·TileBar는 사용자가 순서 바꿈 → 고정 구분선·강제 정렬 금지.
- 폰 플러그인은 반드시 `import`로 사용(`window.Capacitor.Plugins.X`로 찾으면 비어 있음 → 알림 0건이었던 치명 버그).
- 폰 터치 끌기: 터치 시작한 요소를 DOM에서 빼면 touchmove/end가 안 옴 → 숨기기만(높이 0) + 요소에도 리스너.
- 폰 업데이트(@capgo) `notifyAppReady()`를 즉시 호출(안 하면 10초 뒤 되돌림).
- APK: setup-android 액션 쓰지 말 것, flatDir에 background-runner libs 추가, 서명은 gradle `-Pandroid.injected.signing.store.file`로 직접 지정(지문 E6:AF:26…).
- `aitimer.js`(outputs)는 임시 사본 — app.js가 원본, 덮어쓰지 말 것.
- AI메모 삽입: DDBDocEditor가 줄 끝 공백을 지움 → 기호 뒤에 자리표시 글을 넣고 선택 상태로.

## 현재 미완료·확인 필요·보류
- **사용자 조치 필요**: 폰이 옛 APK(1.0.98 이전) → 기존 앱 삭제 후 고정 링크(`releases/latest/download/MomentPlan-Android.apk`)로 1회 설치. 그 뒤 자동 갱신.
- **실기(실제 사용) 확인 필요 — PC**: 앱 안 업데이트 설치(SmartScreen 회피, v512~519) · 표 탭 끌어 버리기(v515) · 작업일지 스킨 전체 창 적용(v521) · 셀 서식 대화상자(v522) · 표 리본 1~3단계(v523~525) · AI메모 문단 보내기·구석 타이머 시계·퀵커맨드·타이머/알람 창(v530~533) · D-Day 음력/양력 표기(v534) · 이미지 내보내기 줄바꿈(v533) · 타이머 여러 PC 중복 울림 방지(v538) · AI메모 고화질 원본·편집 화면 선명도(v543~544) · 데이터 유실 안전장치(v545~546) · 표 점선/최대화/Esc(v547) · 캡처 자동 복사(v555, main.js에서 복사 — 새 설치본 필요) · Alt 단축키·기본 행열 크기·우클릭 메뉴 구분(v555) · D-Day 목록 단추·사진 확대(v548) · 사진 클라우드 보관(v549) · 표 v554 일부(대부분 화면 검증됨).
- **실기 확인 필요 — 폰**: 아침 브리핑·알림(v527·v536) · PC 타이머 폰 알림(APK 재빌드 필요) · 앱 업데이트 A+B(v535) · 자동 로그인·D-Day 필터·오늘 탭 순서(v538·v542·v548) · 뉴스 맞춤 탭(APK 1.0.104).
- **배포 필요**: 폰 웹 D-Day 알림 등(v526) → `mobile/deploy.bat`.
- **실기 확인 필요 — 폰(v573)**: 메모 그림 표시(로그인 후 클라우드 사진), '업무' 탭 → `mobile/deploy.bat` 필요.
- **업무 양식(v569)**: 사용자 사용 후 피드백 대기. 경로 기록·폴더 열기는 새 설치본(main.js·preload.js v565~)에서만. zip·rar·7z 안쪽 목록 됨(v574, alz·egg·tar 미지원). 폰은 보기 전용(v573). 공용 양식은 내 계정+파일 전달까지 — 팀 자동 공유는 팀 기능 단계에서.
- **실기 확인 필요(v578)**: 업데이트 무한 반복(v576~577 설치파일이 자기 자신을 종료) 수정 + 오류 2 우회 — push·CI 빌드 후 확인. v577이 깔린 적 없으면 고정 링크로 수동 설치 1회.
- **확인 대기(v579~582)**: 메모 서식 줄(굵게·색·크기·정렬·목록), 메모·표 메모 글·그림 섞어 쓰기(DDBRichText)·그림 크기 조절·✏ 수정 단추, 업무 양식 분류·정렬·필터·BOM·한눈에 보기, 미리보기 2배·넘겨 보기. BOM 양식은 사용자가 나중에 올림.
- **실기 확인 필요(v584)**: DWG 선명 미리보기(dwghelper 별도 프로그램) — 새 설치본(main.js·preload.js·resources/dwghelper)에서만. 크게 보기 확대·축소·회전.
- **실기 확인 필요(v588)**: 메모 표+글+그림 한 메모, 업무 양식 ＋추가·＋칸·파일 어디서나, BOM 인벤터 붙여넣기(인벤터 클립보드 형식 미확인)·엑셀 파일 끌어 놓기, 윈도우7 판 '🔧 도면 도우미 확인' 결과(새 설치본 필요).
- **팀공유문서(v598~)**: 1단계 완료(권한 4종·이메일 초대·팀 도면집 PC/폰). **사용자 조치: `team-shared-docs.sql`을 Supabase SQL Editor에서 1회 실행**, 계정 2개로 초대→로그인→보내기→폰 확인. v599: 폰 팀 달력·팀 문서함(이전 판 5)·팀 사진(폰 촬영)·개인→팀 보내기. v600: 업무 양식 팀 공유(B, 칸 단위·자동 합치기·선택창). **SQL 다시 Run 필요(7번 추가)**. 실제 2계정 동시 수정 확인 필요. v601: 폰 아침 알림에 팀 일정(🏢).
- **실기 확인 필요(v603)**: 권한 5단계(숨김·보기만·보기+표시·받기·관리)·워터마크·캡처 막기·🖍 표시하기→관리자 🖍 피드백 탭. (SQL 실행 완료 — 사용자 12/9). PC 캡처 막기는 새 설치본(main.js·preload.js), 폰 캡처 막기는 새 APK 1.0.166(옛 APK는 보기만 등급 내용 숨김+업데이트 안내).
- **실기 확인 필요(v607)**: 달력 상단 단추 우클릭 줄 수·크기, 1초 눌러 편집 때 위에 뜨는 −/＋·줄 수 막대, 👤개인/🏢팀 단추(개인이면 팀공유·근태 단추 숨김). (SQL 실행 완료 — 사용자 12/9) → 결재 안 건너뜀·직원 등록(이메일 미리 등록·초대)·부서/직급 드롭다운.
- **실기 확인 필요(v606)**: 업데이트 알림(창에 가려지던 것·켜 둔 채 놓치던 것) — 상단 버전 표시 눌러 즉시 확인.
- **실기 확인 필요(v608) 캐릭터 비서**: `src/legacy/mascot.js`(three.js, app.js 끝에서 2.5초 뒤 동적 import → 별도 파일 mascot-*.js). **사용자 조치: ① 캐릭터 오른쪽 클릭(처음엔 오른쪽 아래 🐾) → '캐릭터 파일 넣기'로 GLB 3개 넣기 (mascot-setup.sql 실행 완료 — 사용자 12/9)**. 기본 레서판다, 오른쪽 클릭으로 동물·소품·크기·농담 켜고 끄기·산책·숨기기. 3분 안 쓰면 왼쪽으로 산책(중간 덤블링=고퍼 flip 클립/나머지는 손으로 공중제비, 끝에서 춤) → 마우스 움직이면 뛰어 돌아옴. 1초 누르고 끌면 자리 옮김. 팀 모드에서만 팀 새 일정·새 자료·근태 결재 대기·메시지 말풍선(realtime). 농담은 미리 쓴 대사(시간대·요일·동물별) 25~45분마다. 웜뱃은 walk 없음→run 느리게, 고퍼·웜뱃은 wait 없음→agree 첫 장면 멈춤+숨쉬기. 표정은 데모 코드 이식. 유료 배포 땐 동물 선택 설정 다시 정하기(사용자).
  - 데모 기록: docs/mascot-demo2.js(표정·눈 찾기·이마 효과), 동물별 정보는 docs/작업기록 v607~v608 메모.
- **실기 확인 필요(v609) 캐릭터 성격·기념샵**: 성격(레서판다=겁 많은 허세: 두 번 연속 누르면 afraid→angry_02 두 발 위협 "ㅁ…뭘 봐! 혼난다!", 마우스 올리면 가끔 깜짝 / 웜뱃=느긋 먹보 고집: complain→box, 가끔 press-up·게임 / 고퍼=수다 호기심: swagger→fire, 드리블·점프 자주), 상식·넌센스 퀴즈(정답 9초 뒤 또는 누르면), 피드백 메모 꺼내기(누르면 피드백 창), D-Day 14일 안 기념일(하루 한 번씩, 시작 25초 뒤), 오른쪽 클릭 '🛍 기념샵 가기'·'📍 제자리에 서 있기'. 기념샵 = app.js DDBMascotShop(DDBFloatWin id mascotshop) — 소품 18종(눈·머리·얼굴·목, 안경 무료), 입어 보기 6초·사기·착용/벗기. (SQL 실행 완료 — 값표 mascot_price는 mascot.js ITEMS와 같게 유지). 포인트는 지난 1시간 안에 마우스·키보드 쓴 경우 1시간마다 1pt(서버가 59분 확인). 소품 위치는 동물마다 광선으로 눈·정수리·머리폭·코끝·턱밑·가슴을 재서 자동(measureAnchors/measureNeck) — 3종 화면 확인함.
- **실기 확인 필요(v610) 동물 목록·잠금·소품 35종**: 관리자가 기념샵 🛠 관리 탭에서 GLB 올림(서버 mascot-pub 버킷 animals/<id>.glb + mascot_animals 표: 이름·가격·기본·순서) → 기본 동물은 누구나 받고, 유료 동물은 산 사람만 서버가 받게 허락(mascot_can_get). 받은 파일은 이 PC IndexedDB에 보관(updated_at 바뀌면 다시 받음). 소품 35종 4등급(일반 25~100·고급 150~800·희귀 1000~3000·전설 5000~10000, 안경 무료), 새 칸 '등'(날개·망토, Spine2 뼈). 보너스: 하루 이상 된 할 일 완료 +1·피드백 마무리 +2(같은 항목 1번, 하루 최대 20) — app.js 리듀서 TOGGLE_TODO·COMPLETE_FEEDBACK_MEMO·자동삭제 체크에서 'ddb-mascot-bonus'. **사용자 조치(SQL은 완료): 앱 로그인 → 기념샵 🛠 관리 탭 '이 계정을 관리자로 등록'(처음 1명만) → 레서판다·웜뱃·고퍼 GLB를 영문 ID redpanda/wombat/gopher·기본 체크로 올리기**. 값표 mascot_price는 mascot.js ITEMS에서 자동 생성해 SQL에 넣음(값 바꾸면 SQL도 다시). 출석 보너스 v611에 추가.
- **실기 확인 필요(v611) 출석 보너스·기본 동물 설치파일 포함**: 출석 하루 첫 접속 +5pt, 7일 연속마다 +30 더(한국 날짜, mascot_attend). 기본 동물(서버 mascot_animals is_default)은 CI가 `tools/fetch-mascots.mjs`로 서버에서 받아 electron-app/dist/mascot/<id>.glb + list.json에 넣음 → 설치파일 안에만 들어가고 공개 저장소엔 안 올라감. 앱은 IndexedDB에 없으면 설치파일 것→서버 순서로 찾음(서버 목록 없어도 list.json으로 기본 동물 사용). (SQL 완료. v613부터는 암호화 포함 방식이 우선 — MASCOT_KEY 넣으면 서버 올리기 없이도 설치파일에 포함)(그 전 빌드는 '기본 캐릭터 넣기' 단계가 건너뜀 — 빌드는 실패 안 함). 유료 동물 가격은 사용자가 나중에 알려줌(추후 아바타).
- **실기 확인 필요(v612) 도면집**: 보기 방식 📁폴더별·🛠장비별(파일명 속 MX100 같은 영문2+숫자2, 없으면 '_' 앞 이름, 선택 후 '장비 지정'으로 직접)·📅날짜별(쓴 날 기록/넣은 날/파일 날짜)·📋전체(폴더 없이)·🕘최근 기록(표), 폴더와 상관없는 거르기(장비·종류·기간·쓴 기록), 📂 폴더 만들기(이름 바꾸기·지우기, 선택→폴더로 옮기기), 사용 기록(item.log 최대 40: 크게 봄 10분 1번·출력·내려받음·업무 양식(도면집에서 고르기/업무 양식에 끌어 놓기)·팀에 보냄), ⬇ 선택/보이는 것 모두 ZIP(원본 읽을 수 있는 것만). DWG 미리보기 범위에 틀 밖 글자 포함(ddbDwgFullBB, 원래 범위 25%까지) → 인벤터 원본 경로 글자 안 잘림, 원본 경로(.ipt)는 item.src로 저장(찾기에도 걸림). 예전 선명 미리보기는 원본 있는 PC에서 도면집 열면 한 번 다시 만듦(tb2). 날짜별·최근 기록·장비별 화면은 미리보기 창이 가려져 화면 확인 못 함(폴더별·선택 줄은 확인). 카드에 ipt 경로 표시는 v613에서 기본 켬.
- **실기 확인 필요(v613)**: 도면집 — 📦 발주 기록 따로(업무 양식 건·단계·고른 칸 이름에 '발주' 들어가면 order, 업무 양식 '도면 출력'도 기록), 파일명 아래 🔗 원본(ipt) 경로 3줄까지(오른쪽 클릭 '원본 경로 표시 끄기/켜기', localStorage ddb_dwg_src), 폴더별 보기에서 자동 묶음 중 첫 낱말이 같은 것 2개 이상이면 🗄 상위 폴더로 한 번 더 묶음(ddbDwgNest, 내 폴더·기타 제외 — 하위 이름 줄이기는 안 함: 사용자가 직접 분류). 캐릭터 — **기본 3마리 GLB를 AES-256-GCM으로 암호화해 tools/mascot-enc/에 커밋, CI가 GitHub Secret MASCOT_KEY로 풀어 설치파일 안 dist/mascot/에 넣음(tools/decrypt-mascots.mjs, 열쇠는 사용자 PC의 mascot-key.txt — 커밋 금지). 사용자 조치: GitHub 저장소 Settings → Secrets and variables → Actions → New repository secret, 이름 MASCOT_KEY, 값 = mascot-key.txt 내용**. 처음 시작하면 '🐾 캐릭터 친구 고르기' 창(DDBMascotPick, 미리 보기=오른쪽 아래 바로 바뀜, cfg.picked) — 앱 창이 보일 때만 띄움, 메뉴 '기본 친구 다시 고르기'. 고르기 창 안쪽 화면은 미리보기 창이 가려져 끝까지 확인 못 함(창 뜨는 것·캐릭터 뜨는 것은 확인). 메모 — 탭 줄에 📊 표 / 🖼 앨범 단추 → DDBMemoCollect 창: 모든 메모 탭(AI메모 포함)의 표·그림을 월별로 모아 보기(찾기·탭 거르기·표 복사·크게 보기·내려받기·메모로 가기). 원본 메모는 그대로.
- **실기 확인 필요(v614) 📒 야근·특근 일지**: 달력 상단 단추(k:'otlog', 시계+달 아이콘) → DDBOtLog 창. 내 기록 settings.otLog{items[{date,start,end,breakMin,kind:auto|night|weekend|holiday|early,memo}], endTime(정시 퇴근 기본 18:00)} — 시작·끝 입력(끝<시작이면 다음 날), 휴게 빼기, 구분 자동(평일 🌙 야근·토일 🗓 주말 특근·공휴일 🎌 휴일 특근, 직접 바꾸기·🌅 조기 출근), 🌃 심야(22~06시) 따로 셈, 달 이동·종류별 합계 카드·한 해 달별 막대·CSV 내려받기·✏ 고치기·🗑 지우기. 팀 모드면 근태에서 결재 끝난 연장·휴일근무(team_leaves overtime/holiday approved, 내 것)도 '🏢 근태 결재' 줄로 같이(읽기 전용). 공휴일은 ddbLoadHolidays('kr')(인터넷·캐시) + 못 받아도 고정 공휴일(신정·삼일절·어린이날·현충일·광복절·개천절·한글날·성탄절). jsdom으로 계산·표시 확인(미리보기 창 가려져 화면은 못 봄). 출근(출퇴근 기록) 시스템은 사용자가 나중에 정함. 폰 표시는 아직.
- **실기 확인 필요(v605)**: BOM 입력 열 오른쪽 클릭(이름·체크박스↔수량·순서·지우기), 이미지 편집 Ctrl+C 복사(효과 넣은 뒤) — 이미지 Ctrl+C는 화면 확인 못 함.
- **실기 확인 필요(v604)**: 🗓 근태(PC 팀공유문서 탭·상단 단추, 폰 업무 탭) — (SQL 실행 완료 — 사용자 12/9) → 근태 설정에서 (가)/(나)·결재 순서, 직원 현황 ✏로 부서·입사일·부서장·인사 지정. 실제 2계정 신청→결재→달력 확인 필요. 폰 설정 맨 밑 앱 주소 → `mobile/deploy.bat`/업데이트 후. 폰 아침 알림에 결재 대기 넣기는 아직(APK 필요).
- **실기 확인 필요(v602)**: DXF 선명 미리보기·선 출력(새 설치본 필요 — 도우미 helper.mjs 바뀜). 레이저 DXF 2개는 도우미로 정상 확인.
- **실기 확인 필요(v597)**: 도면 출력 미리보기·체크한 장만 출력, 떠 있는 📐 아이콘(끌기·오른쪽 가장자리 모드·끄기). 자동 push: 사용자가 `자동올리기_켜기.bat` 1회 실행 필요(Git for Windows 설치·GitHub 로그인).
- **실기 확인 필요(v596)**: 도면 A4 꽉 차게·A3 1:1(프린터 A3 지원 여부), 폰 업무 탭 📐 도면집(로그인·사진 클라우드 필요). DWF 견본은 사용자가 내일 줌.
- **실기 확인 필요(v595)**: 📐 도면집(분류·정렬·찾기·A4/A3 위치 맞춤 출력 — 실제 프린터로 위치 확인), 업무 양식 '도면집에서'·그림→사진 칸·🖌 편집, 크게 보기 틀 고정. DWF 미리보기(견본 없음 — 사용자 DWF로 확인 필요).
- **실기 확인 필요(v594)**: BOM 엑셀 끌어 놓기→BOM 표(단계 어디든)·"BOM으로 불러오기". 도면 미리보기 PC 간·폰 공유(로그인+사진 클라우드 켜짐 필요, 원본 있는 PC가 건을 한 번 열어야 선명본 생성), 같은 파일 다시 끌어 놓기=다시 연결. 폰 업무 양식 도면 그림.
- **실기 확인 필요(v593)**: 메모 표 테두리 선택→Delete 확인창·엑셀 창 편집(서식 유지). 폰 업무 양식 분류·메모·단계 메모 보기.
- **실기 확인 필요(v592)**: 메모 표 커서 자리 넣기. 폰: 아침 브리핑 알림 언어(새 APK 1.0.155 필요)·기사 A−/A＋·기사 한 화면만 보이던 문제(오래 누르기 막음 — 원인 추정, 폰에서 확인 필요) → `mobile/deploy.bat`.
- **실기 확인 필요(v591)**: 윈도우7(32비트) 도면 선명 — 새 윈7 설치본 필요, 기존 흐린 도면은 크게 보기 열면 자동 다시 만듦. 메모 표 Backspace/Delete 2번으로 지우기·오른쪽 클릭 표 지우기.
- **실기 확인 필요(v590)**: 도면 크게 보기 흐림 안내·자동 선명화(새 설치본+경로 기록 필요), 메모창 한글식(이동 단추·리본 숨김).
- **실기 확인 필요(v589)**: BOM 시판품 발주·가공품 투입 열(인벤터 엑셀 붙여넣기/끌어 놓기), ＋ 열.
- **실기 확인 필요(v587)**: 판금 발주 도면 출력(인쇄 창), 6단계 삭제 후 기존 건 데이터.
- **실기 확인 필요(v585~586)**: 메모 규칙(Enter·더블클릭→메모창, ←→ 접기/펼치기, Ctrl+←/Esc→목록), Aa 서식 접기, 돌린 그림 저장, 미리보기 다시 만들기(새 설치본), D-Day 기념일 한 탭.
- **배포 필요(v582·폰 v587)**: 폰 메모 서식 표시, 폰 설정 ⚙(화면 크기) → `mobile/deploy.bat`. 폰 설정 화면 확인 못 함.
- **배포·실기 확인 필요(폰 v588)**: 뉴스 연합뉴스 RSS 실제 응답(주소 미확인 — 실패 시 구글로 대체), 본문 펼치기(설치형 앱에서만), 설정 ⚙(언어·알림·동기화). 폰 v589: 7개 언어(DOM 번역 i18n.js).
- **실기 확인 필요(v575)**: 표 엑셀 내보내기 그림·도형을 실제 Excel로 열어 확인.
- **점검 후보**: 1342xxx `vm` 호버 목록(bottom-full 애니메이션형) 포털 전환.
- **알려진 한계**: PC는 user_data 실시간 구독 없음(두 PC 동시 켜면 알람 둘 다 울림) · 폰 실시간 푸시는 FCM 필요.
- **보류**: 보안 단계(공개 저장소의 APK 서명 키 → GitHub Secret, PAT·CI 전환·난독화·법적 문서·Private 전환), Microsoft Store(MSIX), 폰 푸시(FCM), 팀 권한, 코드서명 인증서.

## 기록 규칙
- 작업 하나가 끝나면: CLAUDE.md에는 **미완료 항목만** 갱신(완료되면 여기서 지움), 상세 기록(무엇을·왜·어떻게, 함수명·키 이름)은 `docs/작업기록.md` 끝에 추가.
- 새로 알게 된 '반복 금지' 주의사항은 위 ⚠️ 목록에 한 줄로 추가하고 상세는 작업기록에.

자세한 과거 기록·기능별 구현 메모는 docs/작업기록.md 참고(필요할 때만 읽기).
