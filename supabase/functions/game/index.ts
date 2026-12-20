// Supabase Edge Function 엔트리. 게임 규칙 번들(handler)은 빌드 시 생성되어 정적 URL에서 배포 시점에 번들된다.
// 로컬/CLI 배포 시에는 ./handler.ts 를 직접 import 해도 동일하다.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { makeHandler } from './handler.ts';

Deno.serve(makeHandler(createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })));
