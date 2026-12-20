# DEPLOYMENT GUIDE
- Netlify: `netlify.toml` (build `npm run build`, publish `dist`, SPA redirect, sw.js no-cache). 환경 변수는 `.env.production`(공개 anon 키만 — 비밀 아님).
- Supabase: Edge Function `tcr-game` (verify_jwt=false, 자체 secret 해시 인증). service role 키는 Supabase 함수 환경 변수에만 존재, 브라우저 번들에 없음.
- 서버 규칙 번들은 `npm run build`가 `public/server/tcr-game-<hash>.js`로 생성 → 커밋 후 jsDelivr 고정 커밋 URL로 Edge Function이 import.
- 상세 절차: `.claude/skills/turnchess-netlify-deploy/SKILL.md`

## 모바일 접속 / PWA 설치
1. 휴대폰 브라우저로 https://turn-chess-rpg.netlify.app 접속 (가로 화면 권장)
2. Android Chrome: 메뉴 ⋮ → "홈 화면에 추가" / iOS Safari: 공유 → "홈 화면에 추가"
3. 친구 초대: 대기실의 "초대 링크 복사" → 메신저로 전달 (링크에 방 코드 포함)
온라인 전투·이동은 인터넷 연결이 필요합니다.

## 관리자 사용법
`tcr_characters.is_admin = true` 로 지정(Supabase SQL)한 계정만 `op:'admin'` 호출 가능: `status`(방/캐릭터 수·신고 목록), `ban`(nickname, value), `announce`(text). 관리 UI는 미구현.
