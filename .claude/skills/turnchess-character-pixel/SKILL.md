---
name: turnchess-character-pixel
description: Add or change layered character sprites (skin, hair style/color, outfit, armor tint, weapon, shield, job-stage trim/crown) for Turn Chess RPG. Use when adding a new job look, weapon type, or hairstyle.
---
# 구조
`drawCharacter(ctx, ox, oy, dir, frame, look)` 레이어 순서: 그림자 → (3차+) 망토 → 다리 → 몸통/벨트 → (2차+) 트림 → 팔 → 머리/얼굴 → 머리카락(6종) → (4차) 왕관 → 무기 → 방패.
# 절차
1. `CharLook`에 필드 추가 시 `src/client/scene.ts#lookOf`와 `main.ts#lookFromChar` 갱신.
2. 새 무기 종류는 `drawWeaponHeld`와 `drawIcon` 양쪽에 추가, `ItemDef.weapon` 타입에도 추가.
3. `npm run assets` 후 `public/game-assets/characters/*_stage1.png` 를 확대 확인.
# 기준
32×48 프레임, 발 중심 (16,45), 실루엣만으로 무기 구분 가능, 4방향 모두 그릴 것.
