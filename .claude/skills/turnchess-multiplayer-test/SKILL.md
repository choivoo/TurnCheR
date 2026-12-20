---
name: turnchess-multiplayer-test
description: Verify real online multiplayer with two independent browser contexts against the live Supabase server, plus a 12-client capacity test. Use before every deploy.
---
```bash
npm run build && npx vite preview --port 4173 &
node tests/e2e/multiplayer.mjs          # 2개 독립 브라우저(별도 계정) — 대기실·턴·전투·관전·재접속, 스크린샷 docs/screenshots
K=<anon key from .env.production> node tests/e2e/capacity.mjs   # 동시 입장 원자성, 10인 제한, 랜덤 순서
BASE=https://turn-chess-rpg.netlify.app node tests/e2e/multiplayer.mjs   # 배포본 검증
```
한 브라우저의 가짜 캐릭터로 멀티플레이 성공을 보고하지 않는다.
