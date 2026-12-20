// src/core 를 Edge Function 폴더로 복사 (서버와 클라이언트가 같은 규칙 코드를 사용)
import { cpSync, rmSync } from 'node:fs';
rmSync('supabase/functions/game/core', { recursive: true, force: true });
cpSync('src/core', 'supabase/functions/game/core', { recursive: true });
console.log('core synced');
