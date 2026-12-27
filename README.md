# 나란히

커플 다이어리 앱. Expo(SDK 58) + Expo Router로 만들고, 서버는 Supabase를 씁니다.

## 실행

Expo Go는 쓰지 않고 development build로 실행합니다.

```bash
npm install
npx expo run:android   # 또는 run:ios
npx expo start --web   # 화면 확인용
```

서버에 연결하려면 `.env.example`을 `.env.local`로 복사해 Supabase 값을 채웁니다. 비워 두면 로그인 없이 목업 데이터로 동작합니다.

## 구조

- `src/app` — 라우트
  - `(tabs)`: 홈 · 기록 · 사진첩 · 일정
  - `compose`, `record/[date]`, `diary-book`, 사진·이야기·일정·위시 상세
  - `login`, `connect/`(커플 연결), `settings/`
- `src/auth` — 로그인 상태
- `src/data` — Repository 인터페이스(`repositories.ts`)와 실제 구현(`supabase/`), 목업 구현(`mock/`)
  - 일기와 사진은 기기(AsyncStorage)에 먼저 저장하고 outbox로 서버에 올립니다.
- `src/theme/tokens.ts` — 색, 폰트, 그림자 토큰
- `docs/figma-notes.md` — 피그마 화면별 스펙

## 결정 사항

- **스타일**: NativeWind는 SDK 58을 공식 지원하지 않아 StyleSheet와 토큰을 씁니다.
- **폰트**: 피그마 폰트가 모두 Google Fonts에 있어 대체 폰트 없이 그대로 씁니다.
  - Noto Sans KR
  - Gowun Batang
  - Nanum Pen Script
  - IBM Plex Mono
- **아이콘**:
  - `assets/figma/`는 피그마에서 추출한 아이콘입니다.
  - `assets/icons/`는 피그마에 에셋이 없어 직접 그린 보완 아이콘입니다.
- **목업 사진**: 피그마 렌더를 씁니다. 네컷은 사진 4장을 코드로 합성합니다.
- **피그마 디자인이 없는 부분**은 최소한의 스타일로만 만들었습니다.
  - 사진첩 테마 선택 메뉴
- **시간 표시**: KST를 기준으로 합니다.

## TODO

- 일기장에서 볼륨키로 장 넘기기 (네이티브 모듈 필요)
- 서버 푸시: 앱 1.0.3을 빌드해 두 폰에서 수신 확인 (서버와 등록 코드는 완료)
- 홈 화면 위젯
- 프로필 사진
- 보관함에서 네컷 찾기
