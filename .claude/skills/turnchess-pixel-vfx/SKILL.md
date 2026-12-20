---
name: turnchess-pixel-vfx
description: Create or tune battle VFX (slash, fire, ice, bolt, poison, heal, shield, summon, shadow, rift, gravity, star, soul, rune, shock, awaken, crit) and map them to skills. Use for new skill effects.
---
# 규칙
- 효과는 시각 전용. 논리 좌표는 절대 변경하지 않는다 (`WorldScene.vfx`, `attackLunge`는 원위치 복귀).
- 4프레임 32×32, `VFX_KINDS`에 이름 추가 → `drawVfx` case 추가.
- 스킬 매핑: `src/main.ts#vfxFor` (직업 기반 특수 효과 → effect 기반 기본 효과).
- 성능: 품질 '낮음'에서는 치명타 외 VFX/파티클 생략, 환경 입자는 high 24 / mid 10 / low 0 상한.
