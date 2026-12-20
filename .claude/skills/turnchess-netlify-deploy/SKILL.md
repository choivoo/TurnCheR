---
name: turnchess-netlify-deploy
description: Build and deploy Turn Chess RPG (Netlify site turn-chess-rpg + Supabase edge function tcr-game). Use when shipping a new version.
---
# 순서
1. `npm test && npm run build` (build = 서버 규칙 번들 `public/server/tcr-game-<hash>.js` + Vite).
2. 커밋 & 푸시 (Edge Function이 jsDelivr 고정 커밋 URL로 서버 번들을 import 하므로 푸시 필수).
3. Supabase MCP `deploy_edge_function` name=`tcr-game`, verify_jwt=false, index.ts의 import URL을 `https://cdn.jsdelivr.net/gh/choivoo/TurnCheR@<commit>/public/server/<latest.txt 파일명>` 로 갱신.
4. Netlify MCP deploy-site (site id f7090606-6a08-48f0-8a67-25da1a5c10fe) → 출력된 `npx @netlify/mcp ...` 명령 실행.
5. 배포 URL에서 `tests/e2e/multiplayer.mjs` 실행.
# 주의
Supabase는 Circle-Legend 프로젝트(iihbhfrputcxxsbaphal)에 `tcr_` 접두사 테이블로 공존 — 다른 테이블을 건드리지 않는다. service role 키는 브라우저 코드에 넣지 않는다.
