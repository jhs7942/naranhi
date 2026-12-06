# 나란히

커플 다이어리 앱. 지금은 Expo(SDK 58) + Expo Router 기반에 목업 데이터로 핵심 탭 화면만 옮겨 둔 상태입니다.

## 실행

Expo Go는 쓰지 않고 development build로 실행합니다.

```bash
npm install
npx expo run:android   # 또는 run:ios
npx expo start --web   # 화면 확인용
```

## 구조

- `src/app` — 라우트
  - `(tabs)`: 홈 · 기록 · 사진첩 · 일정
  - `compose`, `record/[date]`, `diary-book`
- `src/data` — Repository 인터페이스(`repositories.ts`)와 목업 구현(`mock/`)
  - 일기는 로컬에 먼저 저장하고 outbox에 넣습니다. 지금은 AsyncStorage이고 나중에 SQLite 트랜잭션으로 바꿀 예정입니다.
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
  - 위시리스트 목록
  - 사진첩 테마 선택 메뉴
- **시간 표시**: KST를 기준으로 합니다.

## TODO

- 일기장에서 볼륨키로 장 넘기기 (네이티브 모듈 필요)
- 사진 첨부·업로드 (expo-image-picker, S3 + CloudFront)
- outbox 동기화
- "보고 싶어" 푸시 (Expo Push)
- 실제 백엔드 Repository 구현 (Supabase 검토 중)
