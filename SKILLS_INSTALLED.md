# SKILLS_INSTALLED (2026-12-21 기준, 실측)

외부 스킬은 공개 GitHub 저장소를 shallow clone한 뒤 `.claude/skills/`에 복사했습니다. 각 저장소의 SKILL.md와 라이선스를 확인했고, 보안 점검도 했습니다. 점검 방법은 `curl|sh`, postinstall, `rm -rf`를 grep으로 찾는 것이었고, 문제는 나오지 않았습니다. 모두 MIT 라이선스입니다(anthropics는 스킬마다 다름).

| 스킬 | 출처 | 상태 | 비고 |
|---|---|---|---|
| pixelfx | patch-gg/pixelfx | **TESTED** | 오프라인으로 효과 18종을 렌더한 뒤 `scripts/import-pixelfx.py`로 `public/game-assets/pixelfx/`에 넣었고, 게임 전투 VFX에 실제로 연결됨 |
| pixel-art-studio | MingfengHong/pixel-art-studio | **TESTED** | Python+Pillow 오프라인 환경에서 `inspect`, `sheet` 실행 → `docs/skill-tests/pixelfx-contact.png` |
| codeart2d | 0x0funky/agent-sprite-forge | INSTALLED | 오프라인 도구, 아직 실행하지 않음 |
| generate2dsprite / video2dsprite / generate2dmap / generate2dmedia | 0x0funky/agent-sprite-forge | INSTALLED | 유료 이미지 API 또는 Codex/Grok CLI가 필요해 사용하지 않음 (유료 금지 지침) |
| spritefusion-* (8종) | Sprite-Fusion/spritefusion-skills | INSTALLED | Sprite Fusion 계정 로그인이 필요해 사용하지 않음 |
| layer-* (8종) | layerai/skills | INSTALLED | Layer API 키가 필요해 사용하지 않음 |
| dotomata-sprite / dotomata-card-art | zeikar/dotomata | INSTALLED | 이미지 생성 기능이 필요해 사용하지 않음 |
| skill-creator, webapp-testing, frontend-design, algorithmic-art | anthropics/skills | INSTALLED | webapp-testing 방식(Playwright)은 E2E 테스트에 이미 쓰고 있음 |
| turnchess-* (8종) | 프로젝트 자체 | CUSTOM | |
