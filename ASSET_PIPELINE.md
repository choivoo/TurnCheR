# ASSET PIPELINE
1. 원본 = 코드: `src/client/art.ts` (오리지널 절차적 픽셀아트, 외부 이미지 없음)
2. 런타임: Phaser가 같은 함수로 캔버스 텍스처 생성 (플레이어마다 외형 키별 스프라이트 시트 캐시)
3. 내보내기: `npm run assets` → `public/game-assets/**.png` + `manifest.json`
4. 검증: `node scripts/validate-assets.mjs` (손상/빈 이미지/크기/누락)
디렉터리: tilesets, characters(50직업×1·4차 + 기본), monsters, bosses, weapons, armor, icons, vfx, ui(초상화), icons-app
