---
name: turnchess-content-data
description: Add jobs, job-advancement nodes, skills, items, shops, recipes, crops, quests or worlds to Turn Chess RPG purely through data files. Use for content expansion.
---
- 직업: `src/core/data/jobs.ts` RAW 배열 1줄 = 1차 직업 + 2갈래 2/3/4차 (`a`/`b`: "2차|3차|4차"). 스킬 6+패시브 2는 이름만 쓰면 수치가 역할 기반으로 생성된다.
- 아이템/상점: `src/core/data/items.ts` (`eq(shop, weapon, slot, [...])`), 판매가는 자동 50%.
- 레시피/작물: `RECIPES`, `CROPS`. 월드: `src/core/world.ts` WORLDS/REGIONS/SPAWNS/NPCS.
- 변경 후 `npm test` (직업 50종·350노드·스킬 개수 검증 포함).
