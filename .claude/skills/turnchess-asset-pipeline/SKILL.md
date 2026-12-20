---
name: turnchess-asset-pipeline
description: Regenerate and validate all Turn Chess RPG pixel-art assets (tiles, 50 job character sheets, monsters, bosses, weapon/armor/item icons, VFX, NPC portraits, PWA icons) from the procedural generator. Use when art in src/client/art.ts changes or assets look missing/broken.
---
# 목적
`src/client/art.ts`(오리지널 절차적 픽셀아트 생성기)를 헤드리스 Chromium에서 실행해 PNG + 메타데이터를 만든다. 게임은 런타임에 같은 코드로 텍스처를 만들므로 PNG는 검수/문서/PWA 아이콘용이다.
# 입력
- `src/client/art.ts` (drawTile/drawCharacter/drawMonster/drawIcon/drawVfx/drawPortrait)
- `src/core/data/*.ts` (직업/몬스터/아이템 목록)
# 출력
- `public/game-assets/{tilesets,characters,monsters,bosses,weapons,armor,icons,vfx,ui,icons-app}/*.png`
- `public/game-assets/manifest.json` (이름·용도·해상도·프레임 수·fps·도구·라이선스·경로)
- `public/icon-192.png`, `public/icon-512.png`
# 실행
```bash
npm run assets            # 생성
node scripts/validate-assets.mjs   # 검증 (빈 이미지/크기/누락)
```
# 품질 기준
캐릭터 32×48, 3프레임×4방향, 발 위치 y=45 고정 · 몬스터 32×32(보스 64×64) 2프레임 · VFX 32×32 4프레임 · 아이콘 16×16 · 투명 배경 · 빈 이미지 0개.
# 오류 복구
`Cannot find package 'playwright'` → 스크립트는 createRequire로 전역 playwright 사용; `npx playwright` 재설치 금지(사전 설치 Chromium 사용).
