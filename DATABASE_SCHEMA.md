# DATABASE SCHEMA (Supabase, `tcr_` 접두사)
마이그레이션: `supabase/migrations/20261220000001_init.sql` (+ grants)
| 테이블 | 용도 | 접근 |
|---|---|---|
| tcr_characters | player_id, secret_hash, nickname(unique), data jsonb(레벨·경험치·골드·직업경로·스킬·인벤토리·장비·퀘스트·생활숙련·농장·업적·월드), is_admin, banned | service role 전용 (RLS 정책 없음) |
| tcr_rooms | id, code(unique), is_private, state jsonb(RoomState: phase, turnOrder, currentTurnIndex, round, turnDeadline, activeBattle, monsters, players...), version | anon SELECT(실시간 구독), 쓰기 불가 |
| tcr_battle_logs | 전투 결과 기록 | service role |
| tcr_reports | 신고 | service role |
| tcr_announcements | 공지 | anon SELECT |
동시성: `update ... where version = 이전값` 낙관적 잠금 + 재시도(최대 6회). 서버 상태 머신 WAITING/EXPLORING/BATTLE/PAUSED(+RECOVERING 예약).
지침 141의 개별 테이블(inventories, battles 등)은 jsonb 문서로 통합해 무료 플랜 쓰기 수를 최소화했다 (변경 이유).
