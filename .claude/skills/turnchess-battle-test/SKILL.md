---
name: turnchess-battle-test
description: Run and extend the Turn Chess RPG rule tests (shared turns, adjacency battle start, tutorial 4-damage slime, global freeze, rewards, shops, jobs). Use after any change in src/core.
---
```bash
npm test                 # vitest: tests/core.test.ts
npm run typecheck
```
필수 불변식: 체비쇼프 거리 1만 전투 시작 · 전투 중 모든 이동 거부(서버) · 나무 막대기 피해 4, 슬라임 10→6→2→0 · 전투 종료 후 시작자의 다음 순서부터 재개 · 종료된 전투 재보상 불가 · 2명 미만 시작 불가, 11번째 입장 거부.
