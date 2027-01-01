# Figma 이식 노트

- 현행 파일: `vKqNPpXd5JtNX8tU9yuamV`. 새 작업은 이 파일을 기준으로 한다.
- 아래 노드 번호와 치수는 옛 파일 `8HgLzfFFWtuOenXZkPYDVT`에서 뽑은 것이다. 새 파일에서는 번호가 다르고 디자인이 바뀐 화면도 있으니, 화면 이름으로 찾아 다시 확인한다.

폰 목업 412x866 (테두리 11) → 실제 화면 폭 390. 상태바/홈 인디케이터는 목업 크롬이라 구현하지 않음.

## 공통 토큰
- ink #191a18, text2 #5a5c57, gray #7b7d77, muted #999991, handInk #3a3834
- surface #f4f4f1, border #e7e7e2, dashed #d6d4cc, paper #f7f6f2
- 서: bg #faeedd / fg #c9741f, 도: bg #e6ecf8 / fg #3e63b8
- 폰트: Noto Sans KR (Regular/Medium/Bold), 손글씨 Nanum Pen Script ("Nanum_Pen"), Gowun Batang
- 카드 그림자: 0 8 10 rgba(41,36,31,.16), 0 1 1 rgba(41,36,31,.06)

## 하단 탭 (36:312)
- 높이 58, border-top #e7e7e2, 아이콘 25, gap 2, 라벨 10.5/14.7, 활성 Bold ink, 비활성 Medium gray
- 에셋: tab-home-active / tab-record / tab-album / tab-schedule (비활성 아이콘은 gray stroke, 활성 시 tint)

## 홈 (현재 구현: 파일 `OScDc7G0ghXQG6l9xsBlFI`의 129:939, 129:1085)
- 어두운 종이 바탕 위 크림색 속지 한 장(341x477). 색은 `colors.note`, 질감은 `assets/home/`
- 날짜는 연도를 함께 쓰고 숫자는 Gowun Batang (사용자 결정. 피그마의 Instrument Serif보다 우선)
- 사진은 자르지 않고 원본 비율로 넣는다. 글이 없는 사진은 글귀, 글귀도 없으면 '글쓰기'
- 떠 있는 어두운 탭 바는 홈에서만 쓴다. 다른 탭은 흰 탭 바 그대로

## 이전 홈 (36:2, 58:2, 42:2, 68:5) — 지금은 쓰지 않음
- Header h50 pl20 pr12: 날짜 "12월 3일 목요일" Medium 15/21 text2; 우측 아이콘 bell, settings 24 gap14
  - 42:2(기록 없음)은 우측에 서/도 겹친 아바타 30(겹침 -8, ring 2.5 white)
- D-day Section px20 pt4 pb18, items-end justify-between
  - "629" Bold 54/54 ls -1.89 + "일째" 19/26.6 (숫자 오른쪽 아래, top 28)
  - 우측: "다음 만남" 12.5 gray / "D-2" Bold 24/30 ls -.48 / "12월 5일 토 · 붕어빵 먹으러 가기" 13/16.25 text2
  - 기록 없음: "13일째", 우측 "정하기" Bold 18/28.8 text2
- 추억 Section px20 pt6: 우측 "다른 추억" pill (bg surface, px10 py6, refresh 15, Medium 12.5 text2)
  - 폴라로이드 카드 350 폭, radius 4, 흰색, 그림자; 사진 322 폭, left/top 14, radius 1
    - 가로: 카드 h328, 사진 h242 / 세로: 카드 h515, 사진 h429 (cover)
    - 사진 위 손글씨 "223일째 · 11월 8일 일" 22 handInk, left14 top12
    - 하단: pencil 아이콘 + "글쓰기" 손글씨 19 muted (left 44.5, 사진 아래 ~24)
  - 기록 없음: 제목 "그때 우리" Bold 13 text2, pill opacity .6; 빈 카드 bg surface dashed #d6d4cc r18 h236
    - 겹친 카드 3장(46x56, -12°/11°), "아직 떠올릴 추억이 없어요" Bold 15.5, 설명 13/20.15 gray 2줄,
    - 버튼 ink r12 h40 px16 "첫 사진 남기기" Bold 14 white + image 아이콘 18
- 2:2 홈(아바타 헤더) 아래: "지난 기록" 섹션 + "다가오는 일정" 섹션 + 하단 빠른 작성 바
  - 섹션 제목 Bold 13/18.2 gray, h26 px20
  - 기록 행: px20 py12 gap14, 위 구분선 inset 1px #e7e7e2(첫 행 제외)
    - 날짜 열 w38: 숫자 Bold 22/25.3 ink, "12월 수" 11/15.4 gray
    - 본문 gap8: 사진 66x66 r8 bg #e9e9e5 (gap4, 4장째 "+N" 오버레이 rgba(0,0,0,.48) Bold 15 white)
    - 작성자 줄: 아바타 18(r9, 글자 Bold 8) pt3.5 + Gowun Batang 15.5/24.8 ink, 2줄 말줄임(h49.6, w272)
  - 일정 행 h48 gap12: "12.11" Bold 15 + 요일 12.5 gray (w58), 제목 15 ink flex, "D-8" Bold 14 text2; 행 사이 inset 구분선
  - 빠른 작성 바: border-top, pl4 pr10 py8, gap6 items-end
    - 사진 첨부 버튼 44 (ic-photo-attach 24)
    - 입력 pill bg surface r22 min-h44 pl15: placeholder "오늘은 어땠어요?" Gowun 16.5/25.6 gray, 우측 ic-expand 18 버튼 36
    - "보고 싶어" 버튼 ink r22 h44 pl12 pr15 gap6: ic-heart-white 20 + Bold 15 white
- 작성기(2:2 오버레이 2:272, 전체 화면 모달)
  - 헤더 h52 px6 3열: "닫기" 16 ink (px12), 가운데 "오늘 · 12월 3일 목" Bold 16 + chevron-down 14
  - 본문 pt8 px22: 텍스트 영역 Gowun 18/32.4, placeholder "오늘은 어땠어요?" gray
  - 툴바 h56 border-top pl4 pr12: 사진 첨부 44 / 우측 "남기기" 버튼 bg #e9e9e5 r20 h40 px18 Bold 15 gray (비활성), 입력 시 ink/white
  - 키보드는 OS 키보드 목업 → 구현 안 함
## 기록 (4:2)
- 헤더 pt6 pb8 pl20 pr8: 탭 "일기"(ink) "위시리스트"(gray) Bold 28/39.2 ls -.56 gap10; 우측 검색 버튼 44 (ic-search 24)
- 월 헤더(sticky 느낌) bg white pt6 pb4 px20 gap3: "2026년 12월" Bold 13 gray + ic-chevron-down-sm 13
- 행: 2:2 기록 행과 동일하나 날짜열 w34 = 숫자 + 요일만, 본문 폭 302(텍스트 276), 행 간 구분선 없음? (4:2 행 py14)
- 네컷 썸네일은 30x66 세로 스트립
- FAB "기록 쓰기" 54 r27 ink, shadow 0 6 9 rgba(0,0,0,.22), right16 bottom16, ic-pen-white 24
## 사진첩 (5:2)
- 헤더: 탭 "사진"(ink) / "네컷"(gray, opacity .5) Bold 28; 우측 ic-filter 44 버튼 + "선택" 16 ink px12
- 월 헤더 pt14 px20 gap4: "2026년 12월" Bold 20/28 ls -.2 + ic-chevron-down-md 15
- 날짜 헤더 h38 px20 gap2: "12월 2일 수" Medium 13.5/18.9 text2 + ic-chevron-right-sm 13
- 3열 그리드, 정사각 128.66, gap 2 (좌우 패딩 0)
- 동영상 배지 left6 bottom6 ic-play-badge 13 (drop-shadow 0 0 2 rgba(0,0,0,.6))
- FAB "사진 올리기" ic-image-fab
- 목업 사진: assets/mock/photo-1..7.png (129px 렌더)
## 기록 상세 (70:2) — 기록 목록 위로 push되는 전체 화면
- 헤더 h52 px6: 뒤로 44(chevron-left 24) / 가운데 "12월 2일 수요일" Bold 16.5/19.8 + "628일째" 12 gray (중앙 정렬)
- 글 단위 Article pt18 pb6; 두 번째 글부터 border-top #e7e7e2, 앞에 10 여백
  - 작성자 줄 pl20 pr12 pb12 gap8: 아바타 26 r13 (글자 Bold 11) + 이름 Bold 15/21 ink + 시간 12.5 gray (pt2)
    - 내 글이면 우측 "기록 관리" ⋯ 버튼 36 (아이콘 20)
  - 사진: 가로 꽉 채움 390x293 bg #e9e9e5
  - 본문 pt14 px22 Gowun 17/31.5 ink (사진 없으면 pt0)
  - 하트 버튼: h44 px10 gap6 r12, 아이콘 20 + "하트" 14 text2 / 상대가 누른 하트: 아이콘 16 + "도현님의 하트" 13 #e5484d
  - 맨 아래 "앞뒤 기록" 내비 (pt26 px12)
## 일기장 넘김 (26:2) — 기록에서 진입
- 헤더 h49 pt6 pb8 pl8 pr14: "‹ 기록" 버튼(15 Regular), 가운데 "일기장" Bold 15/18.75 + "2026년 12월" 11 gray, 우측 "Aa" Gowun Bold 16 (글꼴 크기)
- 페이지 영역 pt4 pr22 pb10 pl20: 종이 348x658 bg #fbf8f1, 뒤로 겹친 종이 3장(#f1ece0 x2 +3/+6px 오프셋, #e8e2d4 +9) 그림자
  - Article p26,24,20,30; 왼쪽 제본 그라데이션 14px; 우하단 접힌 모서리 34 그라데이션
  - 날짜 "12월 2일" Gowun Bold 26/36.4 + "수요일 · 628일째" 12 gray, 아래 border #e6dfcf pb14
  - 글 Section pt16: 아바타 20 r10(Bold 11) + 이름 Bold 13 text2 + 시간 12 gray (gap6); 사진 294x170 r6 (pt10); 본문 Gowun 15.5/28.7 (pt12)
  - 글 사이 구분선 #d9d1bf (pt18)
  - 쪽번호 "— 41 —" Gowun 12 gray 하단 중앙
- 푸터 h56 pt4 px20 pb6 gap10: 진행바(시작 "6월 3일" ~ 끝 "12월 3일" 11 gray, 트랙 #d9d6ce h3 r2, 진행 ink, 핸들 12 흰 원 그림자)
  - 아래 줄: [‹] "이전 장" | [›] "다음 장" (12 text2, 버튼 20 r5 흰색 테두리 #dad7cf) … 우측 "41 / 42" Gowun 13
- 좌측 가장자리 힌트 칩 (볼륨키 안내): bg ink/.86 "이전 장"/"다음 장" Bold 11.5 white, 68x30 @y200/268 → 볼륨키 TODO, 스와이프로 대체
## 사진첩 · 폴라로이드 (74:2)
- 본문 bg #f3f2ee pb96; 월 헤더 h51: "2026년 12월" Bold 15 ink (left20) + 우측 "1장" Medium 12 gray
- 3열 그리드 px16 열간격 12, 행간격 13; 폴라로이드 111x134 흰색 r3 p7 (하단 30) 그림자 0 4 10 rgba(40,36,30,.10)
  - 사진 97x97 bg #dcdad4, 아래 날짜 "12.2" Nanum Pen 16 #3a3834 (px2, 중앙 정렬 아님 좌측), 동영상이면 우측 아이콘 12
## 사진첩 · 필름 (28:2)
- 월 헤더 h52: "2026년 12월" Bold 20/28 + 우측 "ROLL · 26.12" IBM Plex Mono 10 gray ls .6
- 날짜 줄 pt12 px20 pb8 gap6: "12월 2일 수" Bold 13 text2 … "1 EXP" Plex Mono Medium 10 gray + 아이콘 14
- 필름 스트립 px12: 366 폭 bg #161614 r3 p6/8, 그림자 0 2 6 rgba(0,0,0,.12)
  - 위/아래 스프로킷 줄: 10x7 r1.5 #ecebe6, 간격 21 (17개)
  - 라벨 "NARANHI 400 · '26.12.02" Plex Mono 7 #d9a441 ls1.68
  - 프레임 3칸 113x84 r2 bg #2a2a27(빈칸 #22221f) gap6; 날짜 각인 "'26 12 02" Plex Mono SemiBold 8.5 #ff8a2b 우하단
  - 프레임 번호 "01 ▸ 01A" Plex Mono 7 #d9a441
## 사진첩 · 네컷 메이슨리 (77:2) — "네컷" 탭 활성
- 본문 bg #f3f2ee; 상단 배너 mx16 mt10: 흰 r12 p12/14 "보관함에서 네컷으로 보이는 사진 4장을 찾았어요" Bold 13 + "›" gray
- 월 헤더(폴라로이드와 동일) "2026년 11월" / "9장"
- 가로형 네컷(358x129) 전체폭, 그 아래 3열 메이슨리 px16 열간격 14, 항목 간 14
  - 카드 r3 그림자 0 4 10 rgba(40,36,30,.12), 아래 캡션 "11.29" 11 gray (gap5) + 우측 아이콘 11
  - 세로 1x4 스트립 110x330, 2x2 110x165, 기타 110x264
- FAB "네컷 올리기"
## 일정 (38:2 기본, 84:2 날짜 선택)
- 헤더 h62 pt6 pl20 pr8: "일정" Bold 28; 우측 버튼: "다음 만남" 12.5 gray, "D-2" Bold 17, "12월 5일 토" 13 text2 (가로 배치, gap ~6)
- 본문 px16 pb88: 월 줄 h44 pl6: "2026년 12월" Bold 17/23.8; 우측 ‹ › 버튼 44(아이콘 20); 날짜 선택 시 "오늘" pill bg surface r16 h32 px12 Medium 13.5 text2
- 요일 줄 py6: 12 Regular, 일요일 #e5484d, 나머지 gray (7열, 51 폭)
- 날짜 칸 51x52, pt3: 원형(사각 r11) 36x36 + 숫자 16/22.4 Regular ink (일요일 #e5484d)
  - 오늘: bg ink, 숫자 Bold white / 다른 날 선택 중일 땐 오늘은 투명 + 1.5 inset ring ink, Bold ink
  - 사진 있는 날: 셀에 사진 썸네일 + 검정 .22 오버레이, 숫자 Bold white; 선택되면 ink 1.5 ring
  - 일정 표시 바 10x3 r2 (아래 pt2): 만나는 날 ink, 일반 gray #7b7d77, 기념일 #e5484d
- 기본: "다가오는 일정" 섹션 pt18 px4 (제목 Bold 13 gray) → 행 h48 gap12 (홈 2:2와 동일) + 태그
  - 태그 pill r6 px6 h19 Bold 10.5: 만나는 날 bg #e6ecf8 fg #3e63b8 / 기념일 bg #fdeded fg #e5484d
- 날짜 선택: border-top #e7e7e2 pt14, "12월 2일 수요일" Bold 17 + 우측 "D+1 · 628일째" 13 text2
  - 일정 행 h60 pt6 px4 gap12: 컬러 바 4x34 r2 (gray) + 제목 Medium 15.5/21.7 + "하루 종일 · 알림 3일 전" 12.5 gray + chevron 16
  - 이 날의 기록 행 h64 px4 gap12: 썸네일 44 r9 + [서][도] 18 아바타(겹침 -6, ring 1.5 white) + "이 날의 기록" 12.5 gray / 본문 Gowun 15/22.5 1줄 말줄임 + chevron
- FAB "12월 3일에 일정 추가" + 아이콘 26
- D-2 이스터에그(68:5): D-2 아래 검은 pill 팝오버 "보고 싶어"(heart 18, Bold 15 white, pl16 pr18 py12,
  shadow 0 6 18 rgba(0,0,0,.22)), 위쪽 포인터 16x8 (pointer left 83 of 117 box), 박스 left 259 top 129 (헤더 포함 좌표)
## 기록 · 위시리스트 (126:2 기본, 131:119 이룬 것, 144:2 편집 모드)
- 진행도 카드 px20 pt12 pb10: bg #f3f2ee r14 p16/16/14 gap10, "12개 중에서 5개를 이뤘어요!" Bold 15/21 + "42%" Bold 13 gray, 트랙 h6 r3 #e2e1dc / 채움 ink
  - 요술봉 32 (ic-wand.png) left20 top3, 카드 모서리에 걸침
- 탭 줄 pt6 px20 border-bottom: "하고 싶은 것 7" / "이룬 것 5" Bold 15/21 gap22, 선택 탭 밑줄 2 ink, 비선택 gray + 숫자 #b9bab4; 우측 "편집" Bold 13 #c9c9c3
- 위시 행 px20 py12 gap12, 그룹 사이 border-top: 체크박스 22 r7 (1.5 #b9bab4 / 완료 ink + check 14), 제목 Gowun 15.5/22 (완료 #9a9b95 취소선)
  - 일정 연결 칩 "12.12–13": bg #e6ecf8 r6 px6 py1 Bold 10.5 #3e63b8; 하위 목표 있으면 우측 chevron 18 (펼치면 위쪽)
- 하위 목표 pl54 pr20 pb10, 행 min-h40 gap10: 체크박스 18 r5, Gowun 14.5/20; 링크면 #3e63b8 + 링크 아이콘 14, 완료 링크 #8fa3d0 취소선
  - 왼쪽 가이드선 1.5 #e7e7e2 (left 30.25), "하위 목표 추가" plus 18 + Medium 13 gray (이룬 것 탭에는 없음)
- "4개 더 보기" py10 Medium 12.5 gray + chevron 13, FAB "위시 추가" plus 26 (이룬 것 탭에는 없음)
- 편집 모드: 체크박스 opacity .35, 행 우측 연필 16(24 박스), 고른 행 bg #fdeded (위시 r12 mx8 p12, 하위 r8)
  - 하단 바 px16 py7 gap10: "취소" bg #f3f2ee / "삭제 2" bg #fdeded #e5484d + 휴지통 16, 둘 다 h44 r12 Bold 15
  - 피그마는 하단 바가 탭 바 자리를 대신하지만, 구현은 탭 바 위에 얹었다 (탭 레이아웃을 건드리지 않으려고)
- 목표 추가 시트 (134:2 / 135:2), 라우트 /wish-goal?wishId=
  - 시트 r24, grabber 36x4 #d9d8d3, px20; 제목 "상위 목표"/"하위 목표" Bold 20/28
  - 입력 묶음 bg #faf9f6 border #e7e7e2 r14 p12/14/14 gap8; 입력창 흰색 1.2 #e2e1dc r12 (포커스 1.5 ink), 글자 수 "13/40" Medium 11.5 #a3a49e
  - 하위 목표 묶음: 번호 원 20 ink + "하위 목표" Bold 13 + "필수" #c9741f, 우측 x 20; "참고 링크 · 선택" + 링크 입력(아이콘 15, 지우기 18)
  - "하위 목표 추가" 점선 버튼 1.2 #c9c9c3 r12 py12, 하단 "취소"/"저장" r14 py15 Bold 15
## 사진첩 · 폴라로이드 · 위시 사진 (128:346)
- 위시를 이루며 찍은 사진: 사진 좌상단(5,5) 배지 bg rgba(25,26,24,.72) r6 "✓ 위시" Bold 10 white, 날짜 옆 손글씨 메모 "12.2 붕어빵 집"
## 일정 · 위시 연결 (140:2 일정 추가, 140:425 연결된 일정)
- 다가오는 일정 행: 위시에서 고른 일정은 제목 앞 요술봉 21; 1박 2일 일정은 시작일·종료일 칸 모두에 표시 바
- 일정 추가 시트 (140:338), 라우트 /schedule-add?date=
  - "제목" 입력 Regular 15/21 r12; 연결되면 칩 "위시리스트와 연결됨" bg #e6ecf8 r7 Bold 11.5 #3e63b8 + "· 하위 목표 2/4"
  - "위시리스트에서 고르기 · 하고 싶은 것 7": 목록 bg #faf9f6 r14, 행 px14 py11 gap12, 라디오 20 (선택 ink + check, 행 bg #f3f2ee), 보조 글 "12.5 일정 있음" #3e63b8
  - "날짜 · 1박 2일": 날짜 칸 2개 r12 p12 (달력 16 + Bold 14.5) 사이 화살표 14 — 날짜 선택기 디자인이 없어 임시로 하루씩 옮기는 줄을 둠 (TODO)
  - "종류": 만나는 날(선택: bg #e6ecf8 테두리 1.5 #3e63b8) / 일반 / 기념일, r10 py9 Bold 13 + 점 6 — 일반·기념일의 선택 상태는 피그마에 없어 같은 규칙으로 맞춤
