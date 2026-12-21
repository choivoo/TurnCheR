# TEST RESULTS (2026-12-20)

## 단위 테스트 — `npm test` : 15/15 통과
서버 인원(1명 시작 불가·2명 가능·11번째 거부), 랜덤 턴 순서, 자기 턴만 이동/다음 플레이어, 시간초과 자동 넘김(위치 불변), 1명 → PAUSED, 8방향 인접 전투·2칸 불가, 나무막대기 4·슬라임 10→6→2→0·튜토리얼 보상·전투 중 전원 이동 불가·종료 후 다음 순서, 종료 전투 재보상 불가, 협동 자동 참가, 상점 가격, 50직업/350노드/6+2스킬, 경험치 곡선, 낚시 보상표, 상점 근접+골드 검증.

## 라이브 서버 API — `tests/e2e/capacity.mjs`
- 11건 동시 입장(정원 10, 방장 포함) → 성공 9 + 정원초과 2 ✅ (원자성)
- 10인 시작, 턴 순서 10명, 셔플 확인 ✅
- 혼자 시작 거부, 차례 아닌 이동 거부, 상인 미인접 구매 거부 ✅

## 실제 2개 독립 브라우저 (Chromium, 별도 컨텍스트/계정, 1280×760 + 915×412 모바일 가로) — `tests/e2e/multiplayer.mjs`
```
solo start button disabled: true
A position unchanged while B moves: true
phase on B during battle: BATTLE
B move rejected during battle: true 전투 중에는 서버 전체 이동이 정지됩니다
slime HP sequence: 6 -> 2 -> 0
tutorial true gold 30 jelly 1 exp 10 hp 16 pos kept true phase EXPLORING next turn is B true
reconnect restored: true
```
스크린샷: `docs/screenshots/`
로컬 프리뷰 빌드 + 실제 Supabase 서버 대상. 배포 URL 대상 실행 결과는 DEPLOYMENT_GUIDE.md 참조.

## 에셋 검증 — `node scripts/validate-assets.mjs` : 256개, 문제 0

## 미실행
6명 실제 브라우저 동시 플레이(서버 API로 10인 시작만 검증), FPS 측정, 실제 Android/iOS 기기(에뮬레이션 뷰포트만).

## 배포본 검증 — `BASE=https://turn-chess-rpg.netlify.app node tests/e2e/multiplayer.mjs` (2026-12-21)
2개 독립 브라우저, 공개 URL: 혼자 시작 불가 ✅ · 전투 중 B 이동 서버 거부 ✅ · 슬라임 6→2→0 ✅ · 튜토리얼 보상(30G/젤리/EXP10) ✅ · 위치 고정 ✅ · 종료 후 다음 순서(B) ✅ · 새로고침 재접속 복구 ✅
스크린샷: `docs/screenshots/deployed/`
