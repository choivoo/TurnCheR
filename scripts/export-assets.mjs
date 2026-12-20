// 에셋 파이프라인: 절차적 픽셀아트 생성기(src/client/art.ts)를 헤드리스 크로미움에서 실행해
// PNG 스프라이트 시트/아이콘/VFX/타일셋을 public/game-assets 에 내보내고 메타데이터를 기록한다.
import { build } from 'esbuild';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, writeFileSync } from 'node:fs';
const OUT = 'public/game-assets';
const js = (await build({ entryPoints: ['scripts/asset-entry.ts'], bundle: true, format: 'iife', write: false, platform: 'browser' })).outputFiles[0].text;
const browser = await chromium.launch(); const page = await browser.newPage();
await page.setContent('<html><body></body></html>'); await page.addScriptTag({ content: js });
const assets = await page.evaluate(() => window.__exportAll());
await browser.close();
const manifest = [];
for (const a of assets) {
  const dir = `${OUT}/${a.dir}`; mkdirSync(dir, { recursive: true });
  const path = `${dir}/${a.name}.png`; writeFileSync(path, Buffer.from(a.data.split(',')[1], 'base64'));
  if (a.dir === 'icons-app') writeFileSync(`public/${a.name}.png`, Buffer.from(a.data.split(',')[1], 'base64'));
  manifest.push({ name: a.name, use: a.use, size: `${a.w}x${a.h}`, frames: a.frames, fps: a.fps, tool: 'src/client/art.ts (procedural, custom)', license: 'Original — project owned', path: path.replace('public/', '/') });
}
writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 1));
console.log(`exported ${manifest.length} assets`);
