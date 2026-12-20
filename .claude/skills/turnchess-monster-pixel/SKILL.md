---
name: turnchess-monster-pixel
description: Add a new monster or boss (data + sprite + AI) to Turn Chess RPG. Use when the user asks for new monsters, elites, or multi-tile bosses.
---
# 절차
1. `src/core/data/monsters.ts`에 MonsterDef 추가 (hp/atk/def/exp/gold/drops/ai/size/respawnRounds/boss).
2. `src/core/world.ts` SPAWNS에 좌표 추가 (size 2 = 2×2 타일 점유, 서버가 점유/인접 판정).
3. `src/client/art.ts#drawMonster`에 case 추가 (2프레임, 보스는 k=2 배율).
4. 새 AI면 `src/core/room.ts#monsterTurn` 에 패턴 추가 (강공격은 `b.telegraph`로 사전 경고).
5. `npm test` → `npm run assets`.
