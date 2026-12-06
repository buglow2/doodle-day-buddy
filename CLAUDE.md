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
- **실기 확인 필요(v603)**: 권한 5단계(숨김·보기만·보기+표시·받기·관리)·워터마크·캡처 막기·🖍 표시하기→관리자 🖍 피드백 탭. **사용자 조치: `team-shared-docs.sql` 전체 다시 Run(9·10번 추가)**. PC 캡처 막기는 새 설치본(main.js·preload.js), 폰 캡처 막기는 새 APK 1.0.166(옛 APK는 보기만 등급 내용 숨김+업데이트 안내).
- **실기 확인 필요(v607)**: 달력 상단 단추 우클릭 줄 수·크기, 1초 눌러 편집 때 위에 뜨는 −/＋·줄 수 막대, 👤개인/🏢팀 단추(개인이면 팀공유·근태 단추 숨김). **사용자 조치: `team-hr.sql` 전체 다시 Run(8번 추가)** → 결재 안 건너뜀·직원 등록(이메일 미리 등록·초대)·부서/직급 드롭다운.
- **실기 확인 필요(v606)**: 업데이트 알림(창에 가려지던 것·켜 둔 채 놓치던 것) — 상단 버전 표시 눌러 즉시 확인.
- **보류(캐릭터 비서, 사용자 지시로 대기)**: 사용자가 새 GLB를 주면 진행. 결정: ① 모델은 공개 저장소에 못 올림(유료) → 캐릭터 오른쪽 클릭 "GLB 넣기"로 한 번 넣고 내 계정 클라우드에 보관해 다른 PC에서도 자동(방식 1). ② 오른쪽 아래 구석에서 숨쉬기·두리번, 가끔 화면 아래를 걸어다님(Tripo 걷기 클립), 끌어서 위치 변경. ③ 동작: 기본·걷기·기쁨A 콩콩·기쁨B 두 발 조르기·슬픔 축 처짐·화남A 부르르·화남B 바닥 할퀴기(슬픔B 눈 가리기는 뺌 — 눈이 보임). 뼈를 직접 돌리는 방식(three.js, 세계 축 회전 rotW·뒷발 고정), 효과 ✨💕💧💢💨. 시험 코드는 docs/작업기록 v607 뒤 메모 참고. ④ 말풍선 알림(팀 일정·결재·메시지·업데이트)과 개인/팀 모드 연동. 레벨·포인트·상점은 2단계. Tripo 설정: GLB·텍스처 1k·Export Skeleton 켜기·애니메이션 걷기 1개·면 9천~1.2만·리깅 "기타"(뼈 이름 같게).
  - (갱신) 사용자가 귀여운 2족 레서판다로 교체(red panda 3d model.glb: Tripo+Mixamo 뼈 65개 `mixamorig:*`, 면 5,969, 3.1MB, 동작 19개 agree·walk·clap·run_upstairs·afraid·defeat_03·wait·dance_02·swim·dance_05·dance_03·run·angry_01~03·box_01~03·shoot). 소품(안경·선글라스·마스크·비니)은 머리뼈(mixamorigHead)에 attach — 시험 코드 docs/mascot-demo2.js(위치=머리뼈+모델 키 비율, 세계 좌표로 놓고 head.attach). 다른 동물 추가 전 확인 대기.
  - (갱신) 표정 "장착": 동작별로 얼굴 스티커(캔버스 그림 판·이모지 스프라이트)를 머리뼈에 붙여 서서히(0.25초) 켜고 끔 — angry·box=화난 눈썹+💢(맥박)+붉은 볼, defeat·afraid=걱정 눈썹+흐르는 눈물+💦, clap·dance·agree=볼 터치+떠오르는 ✨💕 (EXPR_OF 표, docs/mascot-demo2.js). 사용자 확인 대기.
  - (갱신) 웜뱃(cute wombat 3d model.glb, 면 2만·5.8MB, 동작 21개 — 이름 끝 ".001"은 떼고 씀, wait·walk 없음 → 평소 동작 필요). 표정 추가: cry=슬픔, complain_01=화남, fall=😵 어질어질(별 돌기), press-up=💪 힘주기(땀), basketball_shot·play_video_game·dance_01=기쁨. 동물별 얼굴 위치값 FACE{ex(눈 간격),by/bz(눈썹),cy/cz(볼),ty/tz(눈물),bs(크기),top}·소품 ACCP2 — 레서판다=기본값, 웜뱃={ex:.12,by:.155,bz:.31,cy:.03,cz:.345,ty:.065,tz:.35,bs:1.1,top:.31}, 소품 glasses/sun[0,.088,.33,.5] mask[0,0,.36,.62] beanie[0,.2,0,.48].
  - (갱신) 눈썹·볼·눈물을 얼굴 표면에 붙임: 쉬는 자세에서 앞→뒤 광선(raycast)으로 그 자리 얼굴 표면 점·기울기(법선)를 구해 그 위 0.022K(볼 0.012K)에 표면 방향대로 눕힘(onFace/SURF), 눈물 길도 미리 표면 깊이 계산. 크기 0.12K, 눈썹은 눈 바로 위. 위치값 갱신: 레서판다 기본 FACE{by:.178,ex:.082,ty:.1,bs:.9}, 웜뱃 by:.165·ty:.095.
  - (갱신) 눈 자동 찾기: 쉬는 자세에서 머리 앞을 정사영(OrthographicCamera)으로 256px 렌더 → 어두운 덩어리(밝기 30→40→25→50… 차례로) 중 머리 중심 좌우·크기·높이 조건에 맞는 가장 큰 것을 두 눈으로 → 눈썹=눈 윗변+눈높이×0.38, 눈물=눈 아랫변, 크기=눈 너비 기준. 동물마다 위치값 손으로 안 넣어도 됨(FACE로 덮어쓰기 가능). 눈썹 기울기 방향 버그 수정(화남=안쪽 내려감). 표정 나타나기는 시간 기준 0.3초.
  - (갱신) 고퍼(cute gopher 3d model.glb, 면 9천·6.1MB, 동작 31개, walk 있음·wait 없음). 표정 추가: 🌧 우울(defeat_02·depressed: 걱정 눈썹+비구름), 😨 겁먹음(afraid·flee_01: 크게 걱정 눈썹+땀), 😎 으쓱(swagger: 살짝 올린 눈썹+볼터치+😎·반짝), fire=힘주기, cheer·jump·flip·dribble·crossover_dribble·dance_04·06=기쁨. 눈 자동 찾기로 위치 자동(눈이 작아 눈썹 최소 크기 bs≥0.85).
  - (갱신) 그림에 눈썹이 이미 있는 동물(고퍼)은 스티커 눈썹 안 씀: 눈 자동 찾기 때 눈 위 띠의 어두운 점 비율이 양쪽 0.2 넘으면 FC.noBrow(고퍼 0.25/0.28, 웜뱃 0.17/0.08, 레서판다 0.00/0.04) → 화남·힘주기=이마 붉어짐, 슬픔·우울·겁먹음·어질=이마 파란 세로줄(forehead()). FACE.noBrow로 직접 지정 가능. 이마 효과는 사각형 테두리 안 보이게 작은 번짐 여러 개(좌우 대칭)+타원 가장자리 지우개(destination-in)로 불규칙하게 사라짐. 이마 효과는 평평한 판이 아니라 얼굴 표면을 따라 휘는 그물(14×8칸, 칸마다 앞→뒤 광선 SURFP로 표면 깊이)에 붙임 → 머리 밖으로 안 튀어나오고, 표면이 뒤로 꺾이는 곳(정수리·옆)은 기울기로 서서히 투명(꼭짓점 알파). 붉어짐 넓이 눈 간격×5.2·높이×2.8, 6단계 부드러운 지우개.
- **실기 확인 필요(v605)**: BOM 입력 열 오른쪽 클릭(이름·체크박스↔수량·순서·지우기), 이미지 편집 Ctrl+C 복사(효과 넣은 뒤) — 이미지 Ctrl+C는 화면 확인 못 함.
- **실기 확인 필요(v604)**: 🗓 근태(PC 팀공유문서 탭·상단 단추, 폰 업무 탭) — **사용자 조치: `team-hr.sql`을 Supabase SQL Editor에서 Run(team-shared-docs.sql 다음)** → 근태 설정에서 (가)/(나)·결재 순서, 직원 현황 ✏로 부서·입사일·부서장·인사 지정. 실제 2계정 신청→결재→달력 확인 필요. 폰 설정 맨 밑 앱 주소 → `mobile/deploy.bat`/업데이트 후. 폰 아침 알림에 결재 대기 넣기는 아직(APK 필요).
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
