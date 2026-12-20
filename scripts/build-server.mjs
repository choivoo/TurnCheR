// 서버 규칙 번들: public/server/tcr-game-<hash>.js (Edge Function이 배포 시 import)
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
execSync('node scripts/sync-core.mjs');
const r = await build({ entryPoints: ['supabase/functions/game/handler.ts'], bundle: true, format: 'esm', platform: 'neutral', target: 'es2022', minify: true, write: false });
const code = r.outputFiles[0].text; const h = createHash('sha256').update(code).digest('hex').slice(0, 12);
mkdirSync('public/server', { recursive: true });
for (const f of readdirSync('public/server')) rmSync(`public/server/${f}`);
writeFileSync(`public/server/tcr-game-${h}.js`, code);
writeFileSync('public/server/latest.txt', `tcr-game-${h}.js\n`);
console.log(`server bundle: public/server/tcr-game-${h}.js (${code.length} bytes)`);
