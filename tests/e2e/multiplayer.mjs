// 실제 두 개의 독립 브라우저 컨텍스트(별도 저장소/계정)로 라이브 서버에 접속해 검증한다.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = process.env.OUT ?? 'docs/screenshots';
const browser = await chromium.launch();
const mk = async (w, h) => { const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message)); await p.goto(BASE); return p; };
const A = await mk(1280, 760); const B = await mk(915, 412); // B = 모바일 가로 크기
const suffix = String(Date.now() % 10000);
async function makeChar(p, nick) { await p.click('#bStart'); await p.waitForSelector('#nick'); await p.fill('#nick', nick); await p.click('[data-k=hair][data-d="1"]'); await p.click('#bMake'); await p.waitForSelector('#bCreate'); }
await A.screenshot({ path: `${OUT}/01_title.png` });
await makeChar(A, `용사${suffix}`); await makeChar(B, `궁수${suffix}`);
await A.click('#bCreate'); await A.waitForSelector('.code-big');
const code = (await A.textContent('.code-big')).trim(); console.log('invite code', code);
await A.click('#bReady'); await A.waitForTimeout(800);
console.log('solo start button disabled:', await A.isDisabled('#bGo'));
await B.fill('#rCode', code); await B.click('#bJoin'); await B.waitForSelector('#bReady'); await B.click('#bReady');
await A.waitForFunction(() => !document.querySelector('#bGo')?.hasAttribute('disabled'), null, { timeout: 15000 });
await A.screenshot({ path: `${OUT}/02_waiting_room.png` });
await A.click('#bGo');
await A.waitForSelector('#hud', { timeout: 15000 }); await B.waitForSelector('#hud', { timeout: 15000 });
await A.waitForTimeout(1500); await A.screenshot({ path: `${OUT}/03_world_A.png` }); await B.screenshot({ path: `${OUT}/04_world_B_mobile.png` });
const st = (p) => p.evaluate(() => window.__tcr.state);
const myId = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('tcr.identity')).playerId);
const ids = { A: await myId(A), B: await myId(B) }; const pages = { [ids.A]: A, [ids.B]: B };
// 탐험: 현재 턴 플레이어가 가장 가까운 슬라임 쪽으로 한 칸씩 (A만 접근, B는 턴 넘김)
let battled = false;
for (let i = 0; i < 40 && !battled; i++) {
  const s = await st(A); const cur = s.turnOrder[s.currentTurnIndex]; const p = pages[cur];
  if (s.phase !== 'EXPLORING') { await A.waitForTimeout(800); continue; }
  if (cur === ids.B) { const before = s.players[ids.A]; const r = await B.evaluate(() => window.__tcr.act({ t: 'move', dir: 'up' })); if (i === 0) { const s2 = await st(B); console.log('A position unchanged while B moves:', s2.players[ids.A].x === before.x && s2.players[ids.A].y === before.y); } if (!r?.ok) await B.evaluate(() => window.__tcr.act({ t: 'pass' })); await A.waitForTimeout(700); continue; }
  const me = s.players[ids.A]; const slime = s.monsters.filter((m) => m.alive && m.type === 'slime').sort((a, b) => Math.abs(a.x - me.x) + Math.abs(a.y - me.y) - Math.abs(b.x - me.x) - Math.abs(b.y - me.y))[0];
  if (Math.max(Math.abs(slime.x - me.x), Math.abs(slime.y - me.y)) === 1) {
    // 2칸 이상 거리 검증은 단위 테스트에서. 여기선 실제 버튼으로 전투 시작
    await A.waitForSelector('#acts button.danger'); await A.click('#acts button.danger'); battled = true; break;
  }
  const dx = Math.sign(slime.x - me.x), dy = Math.sign(slime.y - me.y);
  const tries = [dx ? (dx > 0 ? 'right' : 'left') : null, dy ? (dy > 0 ? 'down' : 'up') : null, 'up', 'down', 'left', 'right'].filter(Boolean);
  let moved = false; for (const d of tries) { const r = await A.evaluate((d) => window.__tcr.act({ t: 'move', dir: d }), d); if (r?.ok) { moved = true; break; } }
  if (!moved) await A.evaluate(() => window.__tcr.act({ t: 'pass' }));
  await A.waitForTimeout(500);
  const s3 = await st(A); if (s3.turnStage === 'postMove' && s3.turnOrder[s3.currentTurnIndex] === ids.A) { await A.click('#acts button.danger'); battled = true; }
}
await A.waitForSelector('#battle:not(.hidden)', { timeout: 15000 });
const sb = await st(B); console.log('phase on B during battle:', sb.phase);
const rejected = await B.evaluate(() => window.__tcr.act({ t: 'move', dir: 'up' })); console.log('B move rejected during battle:', rejected?.ok === false, rejected?.error);
const posBefore = (await st(A)).players[ids.A];
const hp = [];
for (let k = 0; k < 3; k++) { await A.waitForSelector('.bacts:not(.dim) [data-b=attack]', { timeout: 15000 }); const h0 = (await st(A)).activeBattle.combatants[(await st(A)).activeBattle.monsterUid].hp; await A.click('[data-b=attack]'); await A.waitForFunction((h) => { const b = window.__tcr.state.activeBattle; return !b || b.combatants[b.monsterUid].hp < h; }, h0, { timeout: 15000 }); await A.waitForTimeout(400); const s = await st(A); hp.push(s.activeBattle ? s.activeBattle.combatants[s.activeBattle.monsterUid].hp : 0); if (k === 0) { await A.screenshot({ path: `${OUT}/05_battle_A.png` }); await B.screenshot({ path: `${OUT}/06_battle_spectate_B.png` }); } }
console.log('slime HP sequence:', hp.join(' -> '));
const end = await st(A); const c = end.players[ids.A].char;
console.log('tutorial', c.tutorialDone, 'gold', c.gold, 'jelly', c.inventory.slime_jelly, 'exp', c.exp, 'hp', c.hp, 'pos kept', end.players[ids.A].x === posBefore.x && end.players[ids.A].y === posBefore.y, 'phase', end.phase, 'next turn is B', end.turnOrder[end.currentTurnIndex] === ids.B);
await A.waitForTimeout(800); await A.screenshot({ path: `${OUT}/07_after_battle.png` });
// 재접속: A 새로고침 후 같은 방/캐릭터 복구
await A.reload(); await A.waitForSelector('#hud', { timeout: 20000 }).catch(async () => console.log('reload screen:', (await A.textContent('#ui')).slice(0, 200))); await A.waitForTimeout(1500);
const re = await st(A); console.log('reconnect restored:', !!re && re.players[ids.A]?.char.tutorialDone === true);
// 패널 스크린샷
for (const [k, f] of [['job', '08_jobs'], ['inv', '09_inventory'], ['quest', '10_codex']]) { await A.evaluate((k) => document.querySelector(`#menuBar [data-p=${k}]`)?.click(), k); await A.waitForTimeout(500); await A.screenshot({ path: `${OUT}/${f}.png` }); await A.keyboard.press('Escape'); }
await browser.close();
