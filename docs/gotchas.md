# Gotcha 로그

Claude가 실수하고 바로잡은 사례를 모은 기록이다. CLAUDE.md나 스킬에 반영할 후보다. 항목은 최신순이 아니라 추가순이다.
- `.claude/hooks/gotcha-*.mjs`가 사용자의 교정 표현을 감지하면 기록을 요구한다.
- 직접 추가하려면 `node .claude/hooks/gotcha-add.mjs --title … --situation … --cause … --fix …`를 쓴다.

## 2026-12-06 · 다른 프로젝트에서 옮겨 온 일반 교훈

FMS 리포트 프로젝트의 gotcha 중 프로젝트와 무관하게 적용되는 것만 요약해 옮겼다.

- **피그마 페이지 루트(node-id=0-1)에 get_metadata를 쓰지 않는다.**
  - 결과가 수 MB라 읽을 수 없다.
  - 화면(프레임) 단위 노드를 먼저 고르고, 큰 화면은 하위 레이어 단위로 읽는다.
- **원본 값은 가공하지 않고 그대로 옮긴다.**
  - 색상은 피그마·SVG 원본 값을 그대로 적는다.
  - 오타를 문자열 연산으로 땜질하지 않는다.
- **짧고 모호한 지시는 대상을 먼저 확인한다.**
  - 예: "나눠", "옮겨"
  - 확인하지 못하면 가장 작은 해석부터 적용한다.
  - 기존 요소를 삭제하는 해석은 하지 않는다.
- **사용자가 수단을 지정하면 그 수단으로만 해결한다.**
  - 예: "간격을 넓혀"라고 했는데 요소 크기를 바꾸면 안 된다.
- **커밋 직전에 확인한다.**
  - 현재 브랜치와 작업 주제가 맞는지 본다(`git branch --show-current`).
  - 스테이징 목록을 본다(`git diff --cached --name-only`).
  - 커밋 후에는 의도한 파일만 들어갔는지 본다(`git show --stat`).
- **완료 보고는 사용자가 확인할 수 있는 산출물과 함께 한다.**
  - 산출물 예: 스크린샷, 명령 출력
  - 동작이 조건별로 갈리면 모든 조건에서 확인한 뒤 "적용됨"이라고 말한다.
- **성능 문제는 측정으로 원인을 확정한 뒤 고친다.** 데이터 양 같은 짐작으로 대책을 내지 않는다.

## 2026-12-06 · 피그마 get_screenshot이 스크롤 밖 노드를 1x1 이미지로 준다

- **실패 상황:** 사진첩 목업 사진을 얻으려고 사진 노드마다 get_screenshot을 호출했다. 그런데 화면 프레임의 클립(스크롤) 영역 밖에 있는 노드는 1x1 PNG로 왔다.
- **원인:** get_screenshot은 화면에 보이는(클립된) 영역만 렌더링하고, 확대도 하지 않는다.
- **해결책:** 클립 안에 보이는 노드만 사용한다. 렌더 결과는 크기를 먼저 확인한 뒤 에셋으로 쓴다.

## 2026-12-06 · 헤드리스 Chrome `--window-size=390,844`가 390px로 렌더링되지 않음

- **실패 상황:** 390×844 스크린샷을 `chrome --headless --window-size=390,844`로 찍었다. 그런데 화면이 더 넓게 렌더링돼 오른쪽이 잘렸다.
- **원인:** 헤드리스 Chrome 창에는 최소 폭이 있어서 뷰포트가 요청한 폭으로 줄지 않는다.
- **해결책:** Playwright(`playwright-core` + 설치된 Chrome)에서 `viewport: { width: 390, height: 844 }`로 고정해 찍는다.

## 2026-12-06 · 가로 FlatList 항목에 `flex: 1`을 줘도 높이가 0

- **실패 상황:** 일기장 넘김 화면에서 가로 `FlatList` 항목을 `{ width, flex: 1 }`로 두었더니 종이가 보이지 않았다.
- **원인:** 가로 목록의 항목은 세로 방향으로 늘어나지 않는다.
- **해결책:** 감싸는 View의 `onLayout`으로 높이를 재서 항목에 `height`로 직접 넘긴다.

## 2026-12-06 · lint가 `unrs-resolver` 네이티브 바인딩 로드 실패로 죽음

- **실패 상황:** `npx expo lint`가 `Cannot find native binding` 오류로 멈췄다. npm 선택적 의존성 버그로 보고 바인딩 재설치와 `node_modules` 재설치를 했지만 해결되지 않았다.
- **원인:** Microsoft Visual C++ 런타임(`vcruntime140.dll` 등)이 없었다. `.node` 파일은 있는데 `ERR_DLOPEN_FAILED: The specified module could not be found`가 났는데, 이는 의존 DLL이 없다는 뜻이었다.
- **해결책:** 재설치를 반복하기 전에 `node -e "require('<바인딩>')"`으로 실제 로드 오류를 본다. DLL 누락이면 `C:\Windows\System32`에 VC++ 런타임 DLL이 있는지 확인한다.

## 2026-12-06 · PowerShell로 소스 파일을 쓰면 BOM이 붙거나 ANSI로 저장됨

- **실패 상황:** lint에서 `seed.ts`, `types.ts`에 `Unexpected Unicode BOM` 경고가 났다.
- **원인:** Windows PowerShell 5.1은 `Out-File`/`>`/`-Encoding utf8`로 쓰면 BOM을 붙인다. `Set-Content`는 기본값이 ANSI라 한글이 깨진다.
- **해결책:** 소스·문서는 Write/Edit 도구나 Node(`fs.writeFileSync`)로 쓴다. PowerShell 콘솔에 한글이 깨져 보이는 것은 출력 인코딩 문제일 수 있으니, 파일 내용은 Read 도구로 확인한다.
