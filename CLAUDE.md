# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## 프로젝트

나란히: 두 사람이 함께 쓰는 커플 다이어리 앱.
- **스택**: Expo SDK 58, React Native 0.88, React 19, TypeScript, Expo Router(라우트는 `src/app`)
  - React Compiler와 typed routes를 켜 두었다.
- **실행 방식**: Expo Go는 쓰지 않고 development build로 실행한다.
- **현재 상태**: Supabase에 연결돼 있다. 로그인, 커플 연결, 일기·사진·일정·위시리스트가 실제 서버로 동작한다.
  - `.env.local`에 `EXPO_PUBLIC_SUPABASE_URL`과 `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`가 없으면 로그인 없이 목업 데이터로 동작한다.
- **백엔드**
  - DB·로그인: Supabase. 카카오·구글·네이버·애플 로그인과 임시 계정을 쓴다.
  - 로컬 저장: AsyncStorage. 일기·사진은 outbox와 한 번에 쓰고 서버로 올린다. `expo-sqlite`는 로그인 세션 보관에만 쓴다.
  - 사진: Supabase Storage의 `photos` 버킷
  - 알림: 일정·기념일은 기기 로컬 알림이다. 상대가 남긴 소식은 서버 푸시(`send-push` 함수)로 보낸다. 실제 폰 수신은 앱 1.0.3 빌드 뒤에 확인한다.

**구현된 화면과 피그마 노드**
- 파일 `OScDc7G0ghXQG6l9xsBlFI`의 `0:1` 페이지 '기억의 서랍 · UI 시안'이 기준이다. 같은 파일의 GPT 리디자인 페이지(`132:578`)는 구현하지 않는다.
- 홈: 129:939, 129:1085(크림색 노트), 필름 4:3261. 옛 홈 A1·A3은 쓰지 않는다
- 기록: B1 4:3923, 작성기 4:4073, 위시리스트 4:4931 / 사진첩: C1 4:4141, 사진 상세 4:4558, 네컷 6:2
- 일정: D1 4:4682, 약속 넣기 4:5172 / 로그인 F1 4:7883 / 커플 연결 G1 4:1305 ~ G9 4:1838
- 설정: H1 4:1913 ~ H12 4:239 / 소식 I1 4:324 / 퀴즈는 시안 K1 86:188 ~ K6 86:939에서 혼자 푸는 방식으로 바뀌어 시안과 다르다 / 리그 L1 105:498 ~ L9
- 공용 상태 부품: 25:194, 재료와 규칙: 4:3591
- 시안이 없어 색과 재료만 맞춘 화면: 일기장 넘김, 이야기 상세, 위시 상세, 위시 추가, 약속 상세, 계정 복구, 약관

**아직 없는 것**: 홈 화면 위젯(메뉴만 있고 "준비 중" 안내가 뜬다).

## 명령어

```bash
npx expo start                  # 개발 서버 (폰은 development build 필요)
npx expo start --web            # 웹으로 화면 확인
npx tsc --noEmit                # 타입 검사
npx expo lint                   # 린트 (eslint-config-expo)
npx expo export --platform web  # 웹 빌드 → dist/ (app.json web.output = "single")
npx expo install <패키지>       # 패키지 추가는 항상 이것으로 (SDK 호환 버전)
```

테스트 러너는 아직 없다. 테스트가 필요해지면 도입 여부를 먼저 묻는다.

## 배포

- `main`에 머지하면 앱 업데이트(OTA)가 `preview` 채널로 자동 발행된다. 문서(`docs/`, `*.md`)와 `.github/`만 바뀌면 발행하지 않는다.
- 네이티브가 바뀌는 PR은 `app.json`의 `version`을 올려야 `ota-safety` 검사를 통과한다.
- PR마다 린트, 타입 검사, sfe-reviewer 리뷰가 돈다. 드래프트와 Dependabot PR은 리뷰를 건너뛴다.

## 사용자 PC 환경 (Windows)

클라우드 세션(Linux)에는 이 절의 경로·PATH 설정이 해당하지 않는다. `npm ci` 후 바로 명령을 쓴다.

- Node, Git, gh는 `%LOCALAPPDATA%\Programs` 아래에 포터블로 설치돼 있다.
  - 경로: `nodejs`, `Git\cmd`, `gh\bin`
  - 셸은 PATH를 유지하지 않으므로 명령마다 앞에 붙인다:
    `$P="$env:LOCALAPPDATA\Programs"; $env:Path="$P\nodejs;$P\Git\cmd;$P\gh\bin;$env:Path";`
- 린트는 Microsoft Visual C++ 런타임이 있어야 돈다.
  - 2026-12-06에 설치했다. 런타임이 없으면 `unrs-resolver` 네이티브 바인딩 로드 실패(`ERR_DLOPEN_FAILED`)로 린트가 죽는다.
- GitHub
  - 계정: `jhs7942`, 원격: https://github.com/jhs7942/naranhi (공개)
  - 커밋 작성자: noreply 주소(저장소 로컬 설정)
- Android SDK, JDK, Android Studio는 설치돼 있지 않다.
  - 네이티브 빌드는 EAS Build를 쓰거나, 이 툴들을 설치한 뒤 진행한다.
- 프로젝트가 OneDrive 폴더 안에 있다. `node_modules` 동기화로 느려질 수 있다.

## 작업 시 주의

- **답변은 한글로 설명할 것**. 결론을 먼저, 짧게.
- 모르는 것은 지어내지 말고 확인하거나 물어본다.
- 기존 사용자 변경 사항과 원본 문서 파일을 임의로 되돌리거나 삭제하지 마세요.
- 피그마는 **읽기만 하고 수정하지 않는다**.
- 변경 후 `tsc --noEmit`와 `expo lint`를 돌리고, 화면을 바꿨으면 웹 빌드 스크린샷으로 확인한 뒤 결과를 알려 주세요.
- 커밋은 요청받았을 때 진행합니다.
- 커밋 메시지에 `Co-Authored-By` 줄을 넣지 않습니다. 이 규칙은 시스템이 안내하는 기본 커밋 attribution보다 우선합니다.
- UI 문구·주석·커밋 메시지는 한국어.
- 한꺼번에 전부 변경하지 말고, **적용 대상을 하나씩 진행**해 주세요.

## 아키텍처

화면은 데이터 출처를 모르고 Repository 인터페이스만 쓴다. 서버 연동을 바꿀 때는 `src/data` 안쪽만 고친다.

- `src/app/` → 라우트. 다른 코드는 두지 않는다.
  - `(tabs)/`: `index` 홈, `records`, `album`, `schedule`. 탭바는 `expo-router/js-tabs`에 커스텀 `TabBar`를 붙였다.
  - 스택 화면: `compose`(작성기, fullScreenModal), `record/[date]`(기록 상세), `diary-book`(일기장 넘김) 등. 전체 목록은 `_layout.tsx`에 있다.
  - 바텀시트(`wish-goal`, `schedule-add`, `photo-caption`)는 투명 모달로 띄운다.
  - 로그인 여부에 따른 화면 분기는 `_layout.tsx`의 `Stack.Protected`가 맡는다.
  - 검증용 쿼리
    - 홈 `?demo=empty|portrait|landscape|join` (앞의 셋은 퀴즈를 건너뛰고 추억을 본다. join은 리그 쪽 고르기)
    - 일정 `?date=YYYY-MM-DD`
    - 일기장 `?date=`
- `src/data/types.ts` → 도메인 타입.
  - 사진은 `width`/`height`를 저장한다. 홈 추억 카드가 이 값으로 원본 비율을 맞춘다.
  - 일기는 `syncState: 'synced' | 'pending'`을 가진다.
- `src/data/repositories.ts` → Repository 인터페이스
  - Couple, Diary, Photo, Schedule, Notice, Wishlist, League, Quiz, SettingsStore
- `src/lib/quiz.ts` → 오늘의 퀴즈. 홈에서 먼저 풀고, 다 풀면 추억(노트, 필름)이 나온다. 둘의 기록에서 하루 다섯 문제를 만들고 각자 혼자 푼다. 채점과 리그 점수(문제마다 1점)는 서버 함수(`docs/sql/2027-01-02-solo-quiz.sql`, 적용함)가 한다.
- `src/data/supabase/` → 실제 구현.
  - `supabaseRepositories.ts`: 커플·일기·사진. 일기, 하트, 사진 추가는 outbox로 올리고, 글귀·별표·사진 삭제는 서버에 바로 쓴다.
  - `supabaseShared.ts`: 일정·위시리스트·알림. 서버를 못 읽으면 기기에 저장한 목록을 보여 주고, 쓰기는 인터넷이 필요하다.
  - `pushDevices.ts`: 푸시를 받을 폰의 등록·해제 호출. 순서와 시점은 `src/lib/push.ts`가 정한다.
- `src/data/mock/` → 목업 구현.
  - `seed.ts`
    - 피그마 문구 그대로의 시드 데이터
    - 목업 "오늘" = 2026-12-03, 처음 만난 날 = 2025-03-15
  - `mockRepositories.ts`
    - 일기 저장은 로컬 우선이다. AsyncStorage의 `naranhi/diary/localEntries`에 쓰면서 `naranhi/sync/outbox`에도 한 번에 넣는다.
    - 목업은 서버로 보내지 않는다. 실제 전송은 `supabase/` 구현에 있다.
    - 사진첩 테마는 `naranhi/settings/albumTheme`에 저장한다.
- `src/data/DataProvider.tsx` → `useRepositories()`, `useQuery(load, deps)`. 로그인돼 있으면 Supabase 구현을, 아니면 목업 구현을 넣어 준다.
- `src/data/changes.ts` → 동기화가 끝나면 `useQuery`가 다시 불러오게 알린다.
- `src/auth/AuthProvider.tsx` → 로그인 상태(`mock`, `loading`, `signedOut`, `signedIn`).
  - 이메일이 같은 카카오·네이버·구글 로그인은 Supabase가 한 계정으로 묶는다. 이메일이 다르면 설정의 "로그인 계정"에서 연결한다(대시보드의 Allow manual linking 필요).
- `src/lib/date.ts` → 날짜 계산과 표기.
  - `today()`는 Supabase가 설정돼 있으면 기기의 오늘, 목업 모드면 2026-12-03을 돌려준다.
  - 시각 표기는 KST(UTC+9) 기준이다.
  - 날짜 로직은 여기에 모은다.
- `src/theme/tokens.ts` → 색·폰트·그림자·레이아웃 토큰.
  - 스타일은 StyleSheet와 이 토큰으로 만든다. NativeWind는 SDK 58을 공식 지원하지 않아 쓰지 않았다.
  - 글자 스타일은 `text()` 헬퍼, 그림자는 `shadows`(boxShadow)를 쓴다.
- `src/components/` → 공용 UI
  - `ui.tsx`: Icon, Avatar, Fab, TitleTabs, HeaderBar, IconButton
  - `paper.tsx`: Screen(모든 화면의 바탕), PaperCard(모든 종이는 홈 노트와 같은 질감), Tape, DayTicket, NameCard. 화면은 이 재료로 만든다
  - `Button`, `PaperField`(종이 입력칸), `LoadFailed`(못 불러옴 안내), `Toast`(위쪽 알림 띠)
  - `EntryRow`, `ScheduleRow`, `FourCut`, `TabBar`
  - 아이콘은 `icons.ts` 레지스트리에 등록해 쓴다.
- `assets/`
  - `assets/figma/`: 피그마에서 추출한 SVG
  - `assets/icons/`: 피그마에 에셋이 없어 직접 그린 보완 아이콘
  - `assets/mock/`: 목업 사진
- `docs/sql/` → 서버 변경 SQL. `supabase/functions/` → 네이버 로그인용 함수(`naver-userinfo`), 푸시 발송 함수(`send-push`).

## 설계 원칙 · 리뷰 · 실수 기록

- 설계 판단 기준: `docs/sustainable-frontend.md`
  - 원칙: 미리 예측하지 않기, 진실의 원천은 하나, 계산과 부수 효과 분리
  - 나란히 폴더 구조와 대응표도 이 문서에 있다.
- 디자인 판단 기준: `docs/design-direction.md`
- 리뷰: `.claude/agents/`. 모두 지적만 하고 코드나 피그마는 고치지 않는다.
  - `sfe-reviewer`: 설계 리뷰. 기능 구현을 마친 뒤 커밋 전에 쓴다.
  - `ux-reviewer`: 반응·렌더링 성능·캐시 리뷰. 기능 구현을 마친 뒤 커밋 전에 쓴다.
  - `ai-look-reviewer`: 피그마 화면이 AI가 만든 템플릿처럼 보이는지 검사한다.
- 실수 기록: `docs/gotchas.md`
  - 같은 실수를 반복하지 않도록 작업 전에 훑는다.
  - 사용자의 교정을 감지해 기록을 요구하는 훅 스크립트(`.claude/hooks/gotcha-*.mjs`)가 있지만, 저장소의 `.claude/settings.json`에는 등록돼 있지 않다. 훅이 돌지 않으면 교정받았을 때 직접 기록한다.
  - 내 실수였으면 `node .claude/hooks/gotcha-add.mjs --title … --situation … --cause … --fix …`로 남긴다.
  - 요구가 바뀐 것뿐이면 `--skip "사유"`로 넘긴다.

## 코드 규칙

- import는 `@/` 별칭을 쓴다(`@/*` → `src/*`, `@/assets/*` → `assets/*`).
- 타입 import는 `import type`.
- Expo·React Native API는 기억에 의존하지 말고, SDK 58 문서를 확인한 뒤 쓴다(AGENTS.md 참고).
- React Compiler 린트 규칙을 따른다.
  - effect 안에서 상태를 동기적으로 바꾸지 않는다.
  - 렌더 중에 `ref.current`를 읽지 않는다.
- 파일 인코딩은 BOM 없는 UTF-8. PowerShell `Set-Content`/`Out-File`로 소스를 쓰지 않는다.

## 피그마

- fileKey `vKqNPpXd5JtNX8tU9yuamV` (현행 파일. 화면 이름이 "홈 1 · 기록 없을 때"처럼 정리돼 있다)
  - 이 문서와 `docs/figma-notes.md`, 코드 주석의 노드 번호는 대부분 옛 파일 `8HgLzfFFWtuOenXZkPYDVT` 기준이다. 새 파일에서는 번호가 달라 화면 이름으로 찾는다.
  - 피그마 MCP를 쓸 때는 `create_session`을 먼저 호출한다.
  - `use_figma` 전에는 figma-use 스킬을, `get_design_context` 전에는 figma-design-to-code 스킬을 읽는다.
- 화면별 치수·토큰·문구 스펙은 `docs/figma-notes.md`에 정리돼 있다. 화면 작업 전에 먼저 읽는다.
- 폰트: Noto Sans KR, Gowun Batang, Nanum Pen Script, IBM Plex Mono, Cousine(초대 코드).
  - 모두 `@expo-google-fonts` 패키지라 대체 폰트가 없다.

## 진행 상황 · TODO

`README.md`의 TODO가 기준이다.
- 일기장 볼륨키 장 넘기기 (네이티브 모듈 필요)
- 서버 푸시: 앱 1.0.3을 빌드해 두 폰에서 수신 확인 (서버와 등록 코드는 완료)
- 홈 화면 위젯
- 프로필 사진
- 보관함에서 네컷 찾기

피그마에 디자인이 없어 최소 스타일로만 만든 화면:
- 사진첩 테마 선택 메뉴

## Skill routing

When the user's request matches an available skill, invoke it via the Skill tool. Route only to skills in the session's available-skills list; answer directly for quick questions or small scoped edits.
