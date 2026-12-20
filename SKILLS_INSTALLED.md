# SKILLS / TOOLS STATUS (지침 351–400)
| 도구 | 상태 | 비고 |
|---|---|---|
| Sprite-Fusion/spritefusion-skills | UNAVAILABLE | 이 클라우드 세션의 GitHub 접근이 `choivoo/TurnCheR` 로 제한되어 외부 저장소 README/SKILL.md/라이선스를 검증할 수 없음. `/plugin` 명령은 대화형 CLI 기능이라 이 환경에서 실행 불가 |
| MingfengHong/pixel-art-studio | UNAVAILABLE | 동일 사유 (검증 불가 저장소는 설치하지 않음 — 지침 353) |
| 0x0funky/agent-sprite-forge | UNAVAILABLE | 동일 |
| layerai/skills | UNAVAILABLE | 동일 + 외부 유료 API 가능성 (지침 354) |
| zeikar/dotomata | UNAVAILABLE | 동일 + Codex CLI 의존 |
| patch-gg/pixelfx | UNAVAILABLE | 동일. 대신 자체 VFX 생성기(18종) 구현 |
| Pixelorama / LibreSprite | 미설치 | GUI 편집기 — 자동 파이프라인에 불필요 (지침 364) |
| anthropics/skills | 참조 | 프로젝트 스킬은 표준 SKILL.md(frontmatter name/description) 구조 사용 |
| Playwright + Chromium | TESTED | 사전 설치본 사용 — 에셋 내보내기·E2E |
| esbuild | INSTALLED/TESTED | 서버 규칙 번들, 에셋 엔트리 번들 |
## 프로젝트 전용 스킬 (CUSTOM, `.claude/skills/`)
turnchess-asset-pipeline (TESTED: 256 에셋 생성·검증) · turnchess-character-pixel · turnchess-monster-pixel · turnchess-pixel-vfx · turnchess-battle-test (TESTED) · turnchess-multiplayer-test (TESTED) · turnchess-netlify-deploy (TESTED) · turnchess-content-data
외부 스킬 수량을 채우기 위해 임의의 저장소를 설치하지 않았다 (지침 366).
외부 스킬을 쓰려면: 해당 저장소 접근을 허용한 세션 또는 로컬 Claude Code에서 `/plugin marketplace add Sprite-Fusion/spritefusion-skills` 등을 실행.
