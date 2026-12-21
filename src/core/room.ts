// 서버 권한 룸 리듀서. Edge Function에서 실행되며, 클라이언트는 결과 상태만 받는다.
import type { Action, ActionResult, Battle, CharacterData, Combatant, Dir, MonsterInst, PlayerInRoom, RoomState, RPS, StatusEffect } from './types.ts';
import { ITEMS, SHOPS, RECIPES, CROPS } from './data/items.ts';
import { MONSTERS } from './data/monsters.ts';
import { JOBS, SKILLS } from './data/jobs.ts';
import { NPCS, SPAWNS, START_POS, isWalkable, tileAt, T, W, isNearWater, isNearTile, WORLDS, regionAt, worldOf, SERES_DOCK, HOME_DOCK } from './world.ts';
import { addItem, computeStats, gainExp, hasItems, rodMaxFails, currentJob, INVENTORY_SLOTS, inventorySlotsUsed } from './stats.ts';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const OFFLINE_MS = 45_000;
export const BATTLE_TURN_MS = 25_000;
export const TURN_CHOICES = [15, 20, 30, 45];

export type Rng = () => number;
const DIRS: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export function chebyshev(ax: number, ay: number, bx: number, by: number) { return Math.max(Math.abs(ax - bx), Math.abs(ay - by)); }
export function monsterTiles(m: MonsterInst): [number, number][] {
  const size = MONSTERS[m.type].size; const out: [number, number][] = [];
  for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) out.push([m.x + dx, m.y + dy]);
  return out;
}
export function isAdjacentToMonster(x: number, y: number, m: MonsterInst) { return monsterTiles(m).some(([mx, my]) => chebyshev(x, y, mx, my) === 1) && !monsterTiles(m).some(([mx, my]) => mx === x && my === y); }

export function createRoom(id: string, code: string, name: string, hostId: string, maxPlayers: number, isPrivate: boolean, now: number): RoomState {
  return {
    id, code, name: name.slice(0, 24) || '턴 체스 서버', isPrivate, maxPlayers: Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, maxPlayers | 0)), turnSeconds: 20,
    phase: 'WAITING', hostId, players: {}, turnOrder: [], pendingJoin: [], currentTurnIndex: 0, round: 1, turnDeadline: 0, activeBattle: null, battleSeq: 0,
    monsters: initMonsters(), log: [`서버 생성됨 (${new Date(now).toISOString()})`], version: 0, started: false, turnStage: 'act', pausedFrom: null, chat: [], lastBattle: null,
  };
}

export function initMonsters(): MonsterInst[] {
  return SPAWNS.map((s, i) => {
    let { x, y } = s;
    const def = MONSTERS[s.type];
    if (def.ai !== 'piranha' && !isWalkable(x, y)) {
      outer: for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (isWalkable(x + dx, y + dy)) { x += dx; y += dy; break outer; }
    }
    return { uid: `m${i}`, type: s.type, x, y, hp: def.hp, alive: true, respawnRound: 0, inBattle: false };
  });
}

export function onlineIds(s: RoomState, now: number) { return Object.values(s.players).filter((p) => now - p.lastSeen < OFFLINE_MS).map((p) => p.id); }
export function activePlayerId(s: RoomState): string | null { return s.phase === 'EXPLORING' ? s.turnOrder[s.currentTurnIndex] ?? null : null; }

function log(s: RoomState, msg: string) { s.log.push(msg); if (s.log.length > 40) s.log.splice(0, s.log.length - 40); }

export function joinRoom(s: RoomState, pid: string, char: CharacterData, now: number): string | null {
  if (s.players[pid]) { s.players[pid].lastSeen = now; s.players[pid].char.nickname = char.nickname; return null; }
  if (Object.keys(s.players).length >= s.maxPlayers) return `서버가 가득 찼습니다 (${s.maxPlayers}/${s.maxPlayers})`;
  if (Object.values(s.players).some((p) => p.char.nickname === char.nickname)) return '같은 닉네임이 이미 서버에 있습니다';
  const pos = freeSpawn(s);
  s.players[pid] = { id: pid, x: pos.x, y: pos.y, dir: 'down', ready: false, lastSeen: now, lastChat: 0, joinedRound: s.round, char };
  if (!s.hostId || !s.players[s.hostId]) s.hostId = pid;
  if (s.started) { s.pendingJoin.push(pid); log(s, `${char.nickname} 님이 입장했습니다. 이번 라운드가 끝나면 턴 순서에 합류합니다.`); }
  else log(s, `${char.nickname} 님이 대기실에 입장했습니다.`);
  return null;
}

function occupied(s: RoomState, x: number, y: number, exceptPid?: string) {
  if (Object.values(s.players).some((p) => p.id !== exceptPid && p.x === x && p.y === y)) return true;
  if (NPCS.some((n) => n.x === x && n.y === y)) return true;
  return s.monsters.some((m) => m.alive && monsterTiles(m).some(([mx, my]) => mx === x && my === y));
}
function freeSpawn(s: RoomState) {
  for (let r = 0; r < 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = START_POS.x + dx, y = START_POS.y + dy; if (isWalkable(x, y) && !occupied(s, x, y)) return { x, y };
  }
  return { ...START_POS };
}

export function shuffle<T>(arr: T[], rng: Rng): T[] { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function setTurnDeadline(s: RoomState, now: number) { s.turnDeadline = now + s.turnSeconds * 1000; s.turnStage = 'act'; }

/** 다음 탐험 턴으로. 오프라인 플레이어는 건너뛴다. 라운드 종료 시 신규 입장자 편입 + 몬스터 리스폰 */
export function advanceTurn(s: RoomState, now: number) {
  const online = new Set(onlineIds(s, now));
  for (let i = 0; i < s.turnOrder.length + 1; i++) {
    s.currentTurnIndex++;
    if (s.currentTurnIndex >= s.turnOrder.length) {
      s.currentTurnIndex = 0; s.round++;
      if (s.pendingJoin.length) {
        const add = shuffle(s.pendingJoin.filter((id) => s.players[id] && !s.turnOrder.includes(id)), Math.random);
        s.turnOrder.push(...add); s.pendingJoin = [];
        if (add.length) log(s, `라운드 ${s.round}: ${add.map((id) => s.players[id].char.nickname).join(', ')} 님이 턴 순서에 합류했습니다.`);
      }
      for (const m of s.monsters) if (!m.alive && m.respawnRound <= s.round) { m.alive = true; m.hp = MONSTERS[m.type].hp; m.inBattle = false; }
    }
    const id = s.turnOrder[s.currentTurnIndex];
    if (id && s.players[id] && online.has(id)) break;
  }
  setTurnDeadline(s, now);
}

function checkPause(s: RoomState, now: number) {
  if (!s.started) return;
  const n = onlineIds(s, now).length;
  if (n < MIN_PLAYERS && s.phase !== 'PAUSED') { s.pausedFrom = s.phase; s.phase = 'PAUSED'; log(s, '접속자가 1명 이하입니다. 두 번째 플레이어를 기다리는 중... (진행 일시 정지)'); }
  else if (n >= MIN_PLAYERS && s.phase === 'PAUSED') {
    s.phase = s.pausedFrom ?? 'EXPLORING'; s.pausedFrom = null; log(s, '플레이어가 돌아왔습니다. 저장된 턴 순서로 재개합니다.');
    if (s.phase === 'EXPLORING') { setTurnDeadline(s, now); const cur = s.turnOrder[s.currentTurnIndex]; if (!cur || !onlineIds(s, now).includes(cur)) advanceTurn(s, now); }
    if (s.activeBattle) s.activeBattle.deadline = now + BATTLE_TURN_MS;
  }
}

const err = (s: RoomState, e: string): ActionResult => ({ ok: false, error: e, state: s });

function nearNpc(p: PlayerInRoom, pred: (n: (typeof NPCS)[number]) => boolean) { return NPCS.some((n) => pred(n) && chebyshev(n.x, n.y, p.x, p.y) <= 1); }
function badWord(t: string) { return /(시발|씨발|병신|fuck|shit|개새)/i.test(t); }

/** 메인 엔트리: 상태를 복제한 뒤 액션을 적용한다. */
export function applyAction(input: RoomState, pid: string, a: Action, now: number, rng: Rng = Math.random): ActionResult {
  const s: RoomState = structuredClone(input);
  const p = s.players[pid];
  if (!p) return err(input, '이 서버의 참가자가 아닙니다');
  p.lastSeen = now;
  checkPause(s, now);
  const r = reduce(s, p, a, now, rng);
  if (!r.ok) { // 실패해도 heartbeat 효과(lastSeen)는 남긴다
    return { ok: false, error: r.error, state: s };
  }
  checkPause(s, now);
  s.version = input.version + 1;
  return { ok: true, state: s };
}

function reduce(s: RoomState, p: PlayerInRoom, a: Action, now: number, rng: Rng): ActionResult {
  const c = p.char;
  const myTurn = s.phase === 'EXPLORING' && activePlayerId(s) === p.id;
  switch (a.t) {
    case 'heartbeat': return { ok: true, state: s };
    case 'tick': return tick(s, now) ? { ok: true, state: s } : err(s, '변경 없음');
    case 'ready': {
      if (s.started) return err(s, '이미 게임이 시작되었습니다');
      p.ready = !!a.ready; return { ok: true, state: s };
    }
    case 'settings': {
      if (s.hostId !== p.id) return err(s, '방장만 설정할 수 있습니다');
      if (a.turnSeconds !== undefined) { if (!TURN_CHOICES.includes(a.turnSeconds)) return err(s, '잘못된 턴 시간'); s.turnSeconds = a.turnSeconds; }
      if (a.maxPlayers !== undefined) { const m = a.maxPlayers | 0; if (m < MIN_PLAYERS || m > MAX_PLAYERS || m < Object.keys(s.players).length) return err(s, '잘못된 최대 인원'); s.maxPlayers = m; }
      return { ok: true, state: s };
    }
    case 'start': {
      if (s.started) return err(s, '이미 시작됨');
      if (s.hostId !== p.id) return err(s, '방장만 시작할 수 있습니다');
      const online = onlineIds(s, now);
      const ready = Object.values(s.players).filter((x) => x.ready && online.includes(x.id));
      if (online.length < MIN_PLAYERS || ready.length < MIN_PLAYERS) return err(s, `실제 접속 플레이어 최소 ${MIN_PLAYERS}명이 준비해야 시작할 수 있습니다`);
      s.turnOrder = shuffle(online, rng); s.currentTurnIndex = 0; s.round = 1; s.started = true; s.phase = 'EXPLORING';
      setTurnDeadline(s, now);
      log(s, `게임 시작! 턴 순서: ${s.turnOrder.map((id, i) => `${i + 1}.${s.players[id].char.nickname}`).join(' ')}`);
      return { ok: true, state: s };
    }
    case 'leave': {
      s.turnOrder = s.turnOrder.filter((id) => id !== p.id); s.pendingJoin = s.pendingJoin.filter((id) => id !== p.id);
      const wasIdx = s.currentTurnIndex;
      delete s.players[p.id];
      if (s.currentTurnIndex >= s.turnOrder.length) s.currentTurnIndex = 0;
      if (s.hostId === p.id) { s.hostId = Object.keys(s.players)[0] ?? ''; if (s.hostId) log(s, `방장 권한이 ${s.players[s.hostId].char.nickname} 님에게 이전되었습니다.`); }
      log(s, `${c.nickname} 님이 서버를 떠났습니다.`);
      if (s.activeBattle && s.activeBattle.combatants[p.id]) removeFromBattle(s, p.id, now);
      if (s.phase === 'EXPLORING' && wasIdx === s.currentTurnIndex) setTurnDeadline(s, now);
      return { ok: true, state: s };
    }
    case 'move': {
      if (!myTurn) return err(s, s.phase === 'BATTLE' ? '전투 중에는 서버 전체 이동이 정지됩니다' : '당신의 턴이 아닙니다');
      if (s.turnStage !== 'act') return err(s, '이미 이동했습니다. 전투를 시작하거나 턴을 넘기세요');
      const d = DIRS[a.dir]; if (!d) return err(s, '잘못된 방향');
      const nx = p.x + d[0], ny = p.y + d[1];
      p.dir = a.dir;
      if (!isWalkable(nx, ny)) return err(s, '이동할 수 없는 타일입니다');
      if (occupied(s, nx, ny, p.id)) return err(s, '다른 플레이어/NPC/몬스터가 있는 타일입니다');
      p.x = nx; p.y = ny;
      const adj = s.monsters.some((m) => m.alive && isAdjacentToMonster(nx, ny, m));
      if (adj) { s.turnStage = 'postMove'; s.turnDeadline = Math.max(s.turnDeadline, now + 10_000); } else advanceTurn(s, now);
      return { ok: true, state: s };
    }
    case 'pass': {
      if (!myTurn) return err(s, '당신의 턴이 아닙니다');
      advanceTurn(s, now); return { ok: true, state: s };
    }
    case 'battleStart': return battleStart(s, p, a.monsterUid, now, rng);
    case 'battle': return battleAct(s, p, a, now, rng);
    case 'gather': {
      if (!myTurn || s.turnStage !== 'act') return err(s, '채집/벌목/채광은 자신의 탐험 턴에 할 수 있습니다');
      if (inventorySlotsUsed(c) >= INVENTORY_SLOTS) return err(s, '인벤토리가 가득 찼습니다');
      let got = '';
      if (isNearTile(p.x, p.y, [T.ORE])) { const roll = rng(); got = roll < 0.05 ? 'ruby' : roll < 0.5 ? 'iron_ore' : 'copper_ore'; c.lifeSkill.mining = (c.lifeSkill.mining ?? 0) + 1; }
      else if (isNearTile(p.x, p.y, [T.TREE])) { got = 'wood'; c.lifeSkill.logging = (c.lifeSkill.logging ?? 0) + 1; }
      else if (tileAt(p.x, p.y) === T.FLOWER || isNearTile(p.x, p.y, [T.FLOWER])) { got = (['berry', 'mushroom', 'herb'] as const)[Math.floor(rng() * 3)]; c.lifeSkill.gathering = (c.lifeSkill.gathering ?? 0) + 1; }
      else return err(s, '주변에 채집할 것이 없습니다 (나무/광석/꽃)');
      addItem(c, got); gainExp(c, 1); log(s, `${c.nickname}: ${ITEMS[got].name} 획득`);
      advanceTurn(s, now); return { ok: true, state: s };
    }
    case 'chat': {
      const text = (a.text ?? '').trim().slice(0, 120);
      if (!text) return err(s, '빈 메시지');
      if (now - p.lastChat < 1500) return err(s, '채팅이 너무 빠릅니다');
      p.lastChat = now;
      s.chat.push({ from: c.nickname, text: badWord(text) ? text.replace(/./g, '*') : text, at: now }); if (s.chat.length > 30) s.chat.shift();
      return { ok: true, state: s };
    }
  }
  // 이하: 월드 상태를 바꾸는 UI 행동. 탐험 상태에서만 (전투 중/정지 중 금지)
  if (s.phase !== 'EXPLORING') return err(s, s.phase === 'BATTLE' ? '전투 중에는 할 수 없습니다 (관전/채팅/정보 열람만 가능)' : '게임 진행 중이 아닙니다');
  switch (a.t) {
    case 'buy': {
      const it = ITEMS[a.itemId]; const qty = Math.min(99, Math.max(1, a.qty ?? 1) | 0);
      if (!it || !it.shop || it.price <= 0) return err(s, '판매하지 않는 아이템');
      if (!nearNpc(p, (n) => n.shop === it.shop || (it.shop === 'general' && n.shop === 'general'))) return err(s, `${SHOPS[it.shop].name} 상인 옆에서 구매하세요`);
      const cost = it.price * qty;
      if (c.gold < cost) return err(s, '골드가 부족합니다');
      if (it.craft && !hasItems(c, Object.fromEntries(Object.entries(it.craft).map(([k, v]) => [k, v * qty])))) return err(s, `제작 재료 부족: ${Object.entries(it.craft).map(([k, v]) => `${ITEMS[k].name}×${v}`).join(', ')}`);
      if (!c.inventory[it.id] && inventorySlotsUsed(c) >= INVENTORY_SLOTS) return err(s, '인벤토리가 가득 찼습니다');
      c.gold -= cost; if (it.craft) for (const [k, v] of Object.entries(it.craft)) addItem(c, k, -v * qty);
      addItem(c, it.id, qty); return { ok: true, state: s };
    }
    case 'sell': {
      const it = ITEMS[a.itemId]; const qty = Math.max(1, a.qty ?? 1) | 0;
      if (!it || (c.inventory[it.id] ?? 0) < qty) return err(s, '보유하지 않은 아이템');
      const equippedCount = Object.values(c.equipment).filter((e) => e === it.id).length;
      if ((c.inventory[it.id] ?? 0) - qty < equippedCount) return err(s, '장착 중인 아이템은 판매할 수 없습니다');
      if (!nearNpc(p, (n) => n.role === 'shop' || n.role === 'smith')) return err(s, '상인 옆에서 판매하세요');
      addItem(c, it.id, -qty); c.gold += Math.floor(it.price * 0.5) * qty; return { ok: true, state: s };
    }
    case 'equip': {
      const it = ITEMS[a.itemId];
      if (!it || !it.slot || !c.inventory[it.id]) return err(s, '장착할 수 없는 아이템');
      if ((it.level ?? 1) > c.level) return err(s, `레벨 ${it.level} 이상 착용 가능`);
      if (it.slot === 'offhand' && c.equipment.weapon && ITEMS[c.equipment.weapon]?.twoHanded) return err(s, '양손 무기와 방패는 함께 장착할 수 없습니다');
      if (it.slot === 'weapon' && it.twoHanded && c.equipment.offhand) delete c.equipment.offhand;
      c.equipment[it.slot] = it.id; return { ok: true, state: s };
    }
    case 'unequip': { delete c.equipment[a.slot]; return { ok: true, state: s }; }
    case 'use': {
      const it = ITEMS[a.itemId];
      if (!it || !c.inventory[it.id] || (!it.heal && !it.mpHeal)) return err(s, '사용할 수 없는 아이템');
      const st = computeStats(c); c.hp = Math.min(st.maxHp, c.hp + (it.heal ?? 0)); c.mp = Math.min(st.maxMp, c.mp + (it.mpHeal ?? 0)); addItem(c, it.id, -1);
      return { ok: true, state: s };
    }
    case 'rest': {
      if (!nearNpc(p, (n) => n.role === 'inn')) return err(s, '여관 주인 옆에서 쉴 수 있습니다');
      if (c.gold < 10) return err(s, '10G가 필요합니다');
      c.gold -= 10; const st = computeStats(c); c.hp = st.maxHp; c.mp = st.maxMp; return { ok: true, state: s };
    }
    case 'jobChange': {
      const j = JOBS[a.jobId]; if (!j) return err(s, '존재하지 않는 직업');
      if (j.category === 'life' && j.stage === 1) return err(s, '생활 직업은 별도로 선택합니다');
      const cur = currentJob(c);
      if (j.stage === 1 ? c.jobPath.length !== 0 : !cur || j.prev !== cur.id) return err(s, j.stage === 1 ? '이미 1차 직업이 있습니다' : '선행 직업이 맞지 않습니다');
      if (j.stage > 1 && j.category === 'life') return err(s, '생활 직업 전직은 lifeJob으로');
      if (!nearNpc(p, (n) => n.role === 'trainer')) return err(s, '직업 훈련관 옆에서 전직할 수 있습니다');
      if (c.level < j.level) return err(s, `레벨 ${j.level} 필요`);
      const kills = Object.values(c.kills).reduce((x, y) => x + y, 0);
      if (j.id === 'novicest' && (c.kills.slime ?? 0) < 30) return err(s, '전직 퀘스트: 슬라임 30마리 처치 필요');
      if (kills < j.quest.kills) return err(s, `전직 퀘스트: 몬스터 ${j.quest.kills}마리 처치 필요 (현재 ${kills})`);
      if (j.quest.boss && !c.bossesDefeated.includes(j.quest.boss) && !(c.kills[j.quest.boss] > 0)) return err(s, `전직 퀘스트: ${MONSTERS[j.quest.boss]?.name ?? j.quest.boss} 처치 필요`);
      if (j.quest.item && !c.inventory[j.quest.item]) return err(s, `전직 퀘스트: ${ITEMS[j.quest.item].name} 필요`);
      if (c.gold < j.quest.gold) return err(s, `전직 비용 ${j.quest.gold}G 필요`);
      c.gold -= j.quest.gold; if (j.quest.item) addItem(c, j.quest.item, -1);
      c.jobPath.push(j.id);
      const first = j.skills.find((id) => !SKILLS[id].passive && SKILLS[id].level <= c.level); if (first) c.skills[first] = Math.max(1, c.skills[first] ?? 0);
      const st = computeStats(c); c.hp = st.maxHp; c.mp = st.maxMp;
      log(s, `🎉 ${c.nickname} 님이 ${j.stage}차 전직: ${j.name}!`);
      if (!c.achievements.includes('first_job')) c.achievements.push('first_job');
      return { ok: true, state: s };
    }
    case 'lifeJob': {
      const j = JOBS[a.jobId]; if (!j || j.category !== 'life') return err(s, '생활 직업이 아닙니다');
      const curId = c.lifeJob;
      if (j.stage === 1) { if (curId && JOBS[curId].base !== j.id) { /* 생활 직업 변경 허용: 숙련도는 유지 */ } c.lifeJob = j.id; }
      else { if (j.prev !== curId) return err(s, '선행 생활 직업이 맞지 않습니다'); const lv = Object.values(c.lifeSkill).reduce((x, y) => x + y, 0); if (lv < j.stage * 25) return err(s, `생활 숙련도 합계 ${j.stage * 25} 필요 (현재 ${lv})`); c.lifeJob = j.id; }
      log(s, `${c.nickname} 님의 생활 직업: ${j.name}`); return { ok: true, state: s };
    }
    case 'learnSkill': {
      const sk = SKILLS[a.skillId]; if (!sk) return err(s, '없는 스킬');
      const owned = c.jobPath.includes(sk.jobId) || (c.lifeJob && (sk.jobId === c.lifeJob || JOBS[c.lifeJob]?.base === sk.jobId));
      // 초초보자: 5레벨마다 다른 직업의 1~4번째 일반 스킬 1개 학습 가능 (패시브/최종기 제외)
      const novice = c.jobPath[0] === 'novicest' && !owned && JOBS[sk.jobId]?.stage === 1 && !sk.passive && !sk.ultimate && /_s[1-4]$/.test(sk.id);
      if (!owned && !novice) return err(s, '현재 직업의 스킬이 아닙니다');
      if (novice) { const borrowed = Object.keys(c.skills).filter((id) => !c.jobPath.includes(SKILLS[id].jobId)).length; if (!c.skills[sk.id] && borrowed >= Math.floor(c.level / 5)) return err(s, '초초보자는 5레벨마다 다른 직업 스킬 1개를 배울 수 있습니다'); }
      if (sk.level > c.level) return err(s, `레벨 ${sk.level} 필요`);
      const rank = c.skills[sk.id] ?? 0; const max = sk.ultimate ? 1 : 5;
      if (rank >= max) return err(s, '최대 강화 단계');
      if (c.skillPoints <= 0) return err(s, '스킬 포인트 부족');
      c.skillPoints--; c.skills[sk.id] = rank + 1; return { ok: true, state: s };
    }
    case 'resetSkills': {
      const cost = 50 * c.level; if (c.gold < cost) return err(s, `초기화 비용 ${cost}G 필요`);
      const spent = Object.entries(c.skills).reduce((x, [id, r]) => x + r - (JOBS[SKILLS[id].jobId]?.skills.find((k) => !SKILLS[k].passive) === id ? 1 : 0), 0);
      c.gold -= cost; c.skillPoints += Math.max(0, spent);
      const keep: Record<string, number> = {}; for (const jid of c.jobPath) { const f = JOBS[jid].skills.find((k) => !SKILLS[k].passive); if (f) keep[f] = 1; }
      c.skills = keep; return { ok: true, state: s };
    }
    case 'fishStart': {
      if (!isNearWater(p.x, p.y)) return err(s, '물가 옆에서만 낚시할 수 있습니다');
      if (c.fishing) return err(s, '이미 낚시 중');
      c.fishing = { pulls: 0, fails: 0, maxFails: rodMaxFails(c) }; return { ok: true, state: s };
    }
    case 'fishThrow': {
      const f = c.fishing; if (!f) return err(s, '낚시 중이 아닙니다');
      const hands: RPS[] = ['rock', 'paper', 'scissors']; if (!hands.includes(a.hand)) return err(s, '잘못된 선택');
      const fish = hands[Math.floor(rng() * 3)];
      const result = a.hand === fish ? 'draw' : (a.hand === 'rock' && fish === 'scissors') || (a.hand === 'paper' && fish === 'rock') || (a.hand === 'scissors' && fish === 'paper') ? 'win' : 'lose';
      if (result === 'win') f.pulls++; else if (result === 'lose') f.fails++;
      f.last = { player: a.hand, fish, result };
      if (f.pulls >= 11 || f.fails >= f.maxFails) finishFishing(s, c, rng);
      return { ok: true, state: s };
    }
    case 'fishStop': {
      const f = c.fishing; if (!f) return err(s, '낚시 중이 아닙니다');
      if (f.pulls < 1) return err(s, '1회 이상 당긴 뒤 종료할 수 있습니다');
      finishFishing(s, c, rng); return { ok: true, state: s };
    }
    case 'plant': {
      const crop = CROPS[a.crop]; const plot = c.farm[a.plot];
      if (!crop || !plot) return err(s, '잘못된 작물/밭');
      if (!isNearTile(p.x, p.y, [T.SOIL])) return err(s, '농장 밭 옆에서 심을 수 있습니다');
      if (plot.crop) return err(s, '이미 작물이 있습니다');
      if (!c.inventory[crop.seed]) return err(s, '씨앗이 없습니다');
      addItem(c, crop.seed, -1); plot.crop = a.crop; plot.plantedAt = now; return { ok: true, state: s };
    }
    case 'harvest': {
      const plot = c.farm[a.plot]; if (!plot?.crop) return err(s, '빈 밭');
      if (!isNearTile(p.x, p.y, [T.SOIL])) return err(s, '농장 밭 옆에서 수확할 수 있습니다');
      const crop = CROPS[plot.crop];
      const bonus = c.lifeJob && JOBS[c.lifeJob]?.base === 'farmer' ? 1 : 0;
      if (now - plot.plantedAt < crop.growMs) return err(s, '아직 자라는 중입니다');
      addItem(c, crop.out, crop.outQty + bonus); plot.crop = null; c.lifeSkill.farming = (c.lifeSkill.farming ?? 0) + 2; gainExp(c, 3);
      return { ok: true, state: s };
    }
    case 'cook': {
      const rc = RECIPES[a.recipe]; if (!rc) return err(s, '없는 레시피');
      if (!nearNpc(p, (n) => n.role === 'cook')) return err(s, '요리사 옆에서 요리할 수 있습니다');
      const lv = Math.floor((c.lifeSkill.cooking ?? 0) / 10) + (c.lifeJob && JOBS[c.lifeJob]?.base === 'cook' ? 3 : 0);
      if (lv < rc.level) return err(s, `요리 숙련 ${rc.level} 필요 (현재 ${lv})`);
      if (!hasItems(c, rc.need)) return err(s, '재료가 부족합니다');
      for (const [k, v] of Object.entries(rc.need)) addItem(c, k, -v);
      addItem(c, rc.out); c.lifeSkill.cooking = (c.lifeSkill.cooking ?? 0) + 3; gainExp(c, 2); return { ok: true, state: s };
    }
    case 'sail': {
      const w = WORLDS.find((x) => x.id === a.world); if (!w) return err(s, '없는 월드');
      if (!nearNpc(p, (n) => n.role === 'harbor')) return err(s, '항구 관리인 옆에서 출항할 수 있습니다');
      if (a.world <= c.worldUnlocked) {
        // 해금된 항로: 실제 이동 (지역 맵이 있는 월드 1·2)
        const dest = a.world === 2 ? SERES_DOCK : a.world === 1 ? HOME_DOCK : null;
        if (!dest) return err(s, '해당 월드 지역 맵은 아직 개발 중입니다');
        if (worldOf(p.x) === a.world) return err(s, '이미 그 월드에 있습니다');
        const spot = freeNear(s, dest); p.x = spot.x; p.y = spot.y; p.dir = 'down';
        log(s, `⛵ ${c.nickname} 님이 ${w.name}(으)로 항해했습니다.`); return { ok: true, state: s };
      }
      if (a.world !== c.worldUnlocked + 1) return err(s, '이전 월드를 먼저 해금하세요');
      if (c.level < w.req.level) return err(s, `레벨 ${w.req.level} 필요`);
      if (w.req.boss && !c.bossesDefeated.includes(w.req.boss)) return err(s, `${MONSTERS[w.req.boss].name} 처치 필요`);
      if (c.gold < w.req.gold) return err(s, `${w.req.gold}G 필요`);
      c.gold -= w.req.gold; c.worldUnlocked = a.world; log(s, `⛵ ${c.nickname} 님이 ${w.name} 항로를 해금했습니다!`);
      if (a.world === 2) { const spot = freeNear(s, SERES_DOCK); p.x = spot.x; p.y = spot.y; p.dir = 'down'; }
      return { ok: true, state: s };
    }
  }
  return err(s, '알 수 없는 행동');
}

function finishFishing(s: RoomState, c: CharacterData, rng: Rng) {
  const n = c.fishing!.pulls; c.fishing = null;
  const id = fishReward(n, rng);
  c.lifeSkill.fishing = (c.lifeSkill.fishing ?? 0) + n;
  if (id) { addItem(c, id); gainExp(c, Math.ceil(n / 2)); log(s, `🎣 ${c.nickname}: ${n}회 당김 → ${ITEMS[id].name}`); }
  else log(s, `🎣 ${c.nickname}: 낚시 실패`);
}

export function fishReward(pulls: number, rng: Rng): string | null {
  const pick = (a: string[]) => a[Math.floor(rng() * a.length)];
  if (pulls <= 0) return null;
  if (pulls <= 3) return 'fish_mackerel';
  if (pulls <= 5) return pick(['fish_seaweed', 'fish_cod']);
  if (pulls <= 7) return pick(['fish_octopus', 'fish_salmon']);
  if (pulls <= 9) return pick(['fish_shark', 'fish_eel']);
  const r = rng(); return r < 0.1 ? 'fish_dimension' : r < 0.55 ? 'fish_goldcarp' : 'fish_abyss';
}

/* ===================== 전투 ===================== */

function playerCombatant(p: PlayerInRoom): Combatant {
  const st = computeStats(p.char);
  return { kind: 'player', id: p.id, name: p.char.nickname, hp: Math.min(p.char.hp, st.maxHp), maxHp: st.maxHp, mp: Math.min(p.char.mp, st.maxMp), maxMp: st.maxMp, defending: false, statuses: [], cooldowns: {} };
}

function battleStart(s: RoomState, p: PlayerInRoom, uid: string, now: number, rng: Rng): ActionResult {
  if (s.phase !== 'EXPLORING') return err(s, s.phase === 'BATTLE' ? '이미 서버에 진행 중인 전투가 있습니다' : '탐험 중이 아닙니다');
  if (activePlayerId(s) !== p.id) return err(s, '당신의 턴에만 전투를 시작할 수 있습니다');
  if (s.activeBattle) return err(s, '진행 중인 전투가 있습니다');
  if (onlineIds(s, now).length < MIN_PLAYERS) return err(s, '실제 접속자 최소 2명이 필요합니다');
  const m = s.monsters.find((x) => x.uid === uid);
  if (!m || !m.alive) return err(s, '몬스터가 없습니다');
  if (!isAdjacentToMonster(p.x, p.y, m)) return err(s, '몬스터와 인접(8방향 1칸)해야 전투를 시작할 수 있습니다');
  if (p.char.hp <= 0) return err(s, 'HP가 없습니다. 여관에서 회복하세요');
  const def = MONSTERS[m.type];
  // 협동: 몬스터에 인접한 다른 접속 플레이어도 자동 참가 (기존 서버 턴 순서 유지)
  const online = new Set(onlineIds(s, now));
  const party = s.turnOrder.filter((id) => id === p.id || (online.has(id) && s.players[id] && s.players[id].char.hp > 0 && isAdjacentToMonster(s.players[id].x, s.players[id].y, m)));
  const combatants: Record<string, Combatant> = {};
  for (const id of party) combatants[id] = playerCombatant(s.players[id]);
  combatants[m.uid] = { kind: 'monster', id: m.uid, name: def.name, hp: m.hp, maxHp: def.hp, mp: 0, maxMp: 0, defending: false, statuses: [], cooldowns: {} };
  s.battleSeq++;
  const b: Battle = { id: `${s.id.slice(0, 6)}-b${s.battleSeq}`, monsterUid: m.uid, order: [...party, m.uid], turnIdx: 0, round: 1, combatants, contribution: {}, log: [], telegraph: null, deadline: now + BATTLE_TURN_MS, startedBy: p.id, ended: null };
  b.log.push(`⚔ ${party.map((id) => s.players[id].char.nickname).join(', ')} vs ${def.name} 전투 시작!`);
  m.inBattle = true; s.activeBattle = b; s.phase = 'BATTLE';
  log(s, `⚔ ${p.char.nickname} 님이 ${def.name}와(과) 전투를 시작했습니다. 서버 전체 이동이 정지됩니다.`);
  void rng;
  return { ok: true, state: s };
}

function hasStatus(c: Combatant, id: string) { return c.statuses.some((x) => x.id === id); }
function addStatus(c: Combatant, st: StatusEffect) { const ex = c.statuses.find((x) => x.id === st.id); if (ex) { ex.turns = Math.max(ex.turns, st.turns); ex.power = Math.max(ex.power, st.power); } else c.statuses.push(st); }

function applyDamage(b: Battle, target: Combatant, raw: number): number {
  let dmg = Math.max(1, Math.round(raw));
  if (target.defending) dmg = Math.max(1, Math.round(dmg * 0.5));
  const sh = target.statuses.find((x) => x.id === 'shield');
  if (sh) { const absorbed = Math.min(sh.power, dmg); sh.power -= absorbed; dmg -= absorbed; if (sh.power <= 0) target.statuses = target.statuses.filter((x) => x !== sh); }
  target.hp = Math.max(0, target.hp - dmg);
  void b; return dmg;
}

function battleAct(s: RoomState, p: PlayerInRoom, a: Extract<Action, { t: 'battle' }>, now: number, rng: Rng): ActionResult {
  const b = s.activeBattle;
  if (s.phase !== 'BATTLE' || !b) return err(s, '진행 중인 전투가 없습니다');
  if (!b.combatants[p.id]) return err(s, '이 전투의 참가자가 아닙니다 (관전만 가능)');
  if (b.order[b.turnIdx] !== p.id) return err(s, '전투에서 당신의 차례가 아닙니다');
  const e = playerTurn(s, b, p, a, rng);
  if (e) return err(s, e);
  if (!s.activeBattle || !b.combatants[p.id]) return { ok: true, state: s }; // 도주 성공 (이미 진행 처리됨)
  if (!b.ended) proceed(s, b, now, rng);
  if (b.ended) endBattle(s, b, now, rng);
  return { ok: true, state: s };
}

function playerTurn(s: RoomState, b: Battle, p: PlayerInRoom, a: Extract<Action, { t: 'battle' }>, rng: Rng): string | null {
  const me = b.combatants[p.id]; const mon = b.combatants[b.monsterUid]; const minst = s.monsters.find((m) => m.uid === b.monsterUid)!; const mdef = MONSTERS[minst.type];
  const st = computeStats(p.char); const c = p.char;
  me.defending = false;
  const atkUp = hasStatus(me, 'atkup') ? 1.3 : 1;
  const crit = () => c.tutorialDone && rng() * 100 < st.crit;
  const contrib = (n: number) => { b.contribution[p.id] = (b.contribution[p.id] ?? 0) + n; };
  if (a.act === 'attack') {
    const isCrit = crit();
    const raw = (st.atk * atkUp - mdef.def) * (isCrit ? st.critDmg / 100 : 1);
    const d = applyDamage(b, mon, raw); contrib(d);
    b.log.push(`${me.name}의 공격! ${mon.name}에게 ${d} 피해${isCrit ? ' (치명타!)' : ''} → HP ${mon.hp}/${mon.maxHp}`);
  } else if (a.act === 'defend') {
    me.defending = true; contrib(1);
    b.log.push(`${me.name}이(가) 방어 자세를 취했습니다.${c.equipment.offhand ? ' (방패)' : ''}`);
    if (c.equipment.offhand) addStatus(me, { id: 'shield', turns: 1, power: (ITEMS[c.equipment.offhand].def ?? 0) * 2 });
  } else if (a.act === 'item') {
    const it = a.itemId ? ITEMS[a.itemId] : null;
    if (!it || !c.inventory[it.id] || (!it.heal && !it.mpHeal)) { b.log.push(`${me.name}: 사용할 수 없는 아이템 (턴 소모)`); }
    else { addItem(c, it.id, -1); me.hp = Math.min(me.maxHp, me.hp + (it.heal ?? 0)); me.mp = Math.min(me.maxMp, me.mp + (it.mpHeal ?? 0)); contrib(2); b.log.push(`${me.name}이(가) ${it.name} 사용 → HP ${me.hp}/${me.maxHp}`); }
  } else if (a.act === 'flee') {
    const chance = mdef.boss ? 0.25 : 0.6;
    if (rng() < chance) { b.log.push(`${me.name}이(가) 도주에 성공했습니다.`); removeFromBattle(s, p.id, Date.now(), true); return null; }
    b.log.push(`${me.name}의 도주 실패!`);
  } else if (a.act === 'skill') {
    const sk = a.skillId ? SKILLS[a.skillId] : null; const rank = sk ? c.skills[sk.id] ?? 0 : 0;
    if (!sk || sk.passive || rank <= 0) { return '배우지 않은 스킬입니다'; }
    if ((me.cooldowns[sk.id] ?? 0) > 0) return `${sk.name} 재사용 대기 중 (${me.cooldowns[sk.id]}턴)`;
    if (me.mp < sk.mp) return 'MP가 부족합니다';
    me.mp -= sk.mp; me.cooldowns[sk.id] = sk.cooldown + 1;
    const power = sk.mult * (1 + 0.1 * (rank - 1));
    const base = Math.max(st.atk, st.matk) * atkUp;
    const isCrit = crit();
    const critMul = isCrit ? st.critDmg / 100 : 1;
    const parts: string[] = [];
    const hit = (pierce = false) => { const d = applyDamage(b, mon, (base * power - (pierce ? 0 : mdef.def)) * critMul); contrib(d); parts.push(`${d} 피해${isCrit ? '(치명타!)' : ''}`); return d; };
    switch (sk.effect) {
      case 'damage': case 'life': hit(); break;
      case 'pierce': hit(true); break;
      case 'poison': hit(); addStatus(mon, { id: 'poison', turns: 3, power: Math.max(1, Math.round(base * 0.3)) }); parts.push('중독'); break;
      case 'burn': hit(); addStatus(mon, { id: 'burn', turns: 3, power: Math.max(1, Math.round(base * 0.35)) }); parts.push('화상'); break;
      case 'stun': hit(); if (!mdef.boss || rng() < 0.3) { addStatus(mon, { id: 'stun', turns: 1, power: 0 }); parts.push('기절'); } break;
      case 'drain': { const d = hit(); me.hp = Math.min(me.maxHp, me.hp + Math.ceil(d / 2)); parts.push(`HP ${Math.ceil(d / 2)} 흡수`); break; }
      case 'buff': hit(); addStatus(me, { id: 'atkup', turns: 2, power: 30 }); parts.push('공격력 강화'); break;
      case 'shield': { const amt = Math.round((st.def + st.maxHp * 0.1) * power); for (const cb of Object.values(b.combatants)) if (cb.kind === 'player' && cb.hp > 0) addStatus(cb, { id: 'shield', turns: 3, power: amt }); me.defending = true; contrib(amt); parts.push(`파티 보호막 ${amt}`); break; }
      case 'heal': { const amt = Math.round((st.matk + 4) * power); for (const cb of Object.values(b.combatants)) if (cb.kind === 'player' && cb.hp > 0) cb.hp = Math.min(cb.maxHp, cb.hp + amt); contrib(amt); parts.push(`파티 HP ${amt} 회복`); break; }
    }
    b.log.push(`${me.name}의 [${sk.name}]! ${parts.join(', ')} → ${mon.name} HP ${mon.hp}/${mon.maxHp}`);
  }
  if (mon.hp <= 0) b.ended = 'win';
  return null;
}

/** 턴 진행: 다음 참가자, 몬스터면 AI 즉시 실행 */
function proceed(s: RoomState, b: Battle, now: number, rng: Rng) {
  for (let guard = 0; guard < 40 && !b.ended; guard++) {
    b.turnIdx++;
    if (b.turnIdx >= b.order.length) { b.turnIdx = 0; b.round++; }
    const id = b.order[b.turnIdx]; const cb = b.combatants[id];
    if (!cb || cb.hp <= 0) continue;
    // 상태이상 틱
    for (const st of cb.statuses) if (st.id === 'poison' || st.id === 'burn') { cb.hp = Math.max(0, cb.hp - st.power); b.log.push(`${cb.name}: ${st.id === 'poison' ? '중독' : '화상'} ${st.power} 피해`); }
    for (const k of Object.keys(cb.cooldowns)) cb.cooldowns[k] = Math.max(0, cb.cooldowns[k] - 1);
    const stunned = hasStatus(cb, 'stun');
    cb.statuses = cb.statuses.map((x) => ({ ...x, turns: x.turns - 1 })).filter((x) => x.turns > 0);
    if (cb.hp <= 0) { if (cb.kind === 'monster') { b.ended = 'win'; break; } else { b.log.push(`${cb.name} 쓰러짐!`); if (allPlayersDown(b)) { b.ended = 'lose'; break; } continue; } }
    if (stunned) { b.log.push(`${cb.name}은(는) 기절해서 행동할 수 없다!`); continue; }
    if (cb.kind === 'monster') { monsterTurn(s, b, rng); if (allPlayersDown(b)) { b.ended = 'lose'; break; } continue; }
    b.deadline = now + BATTLE_TURN_MS; return; // 플레이어 차례
  }
}
function allPlayersDown(b: Battle) { return Object.values(b.combatants).every((c) => c.kind === 'monster' || c.hp <= 0); }

function monsterTurn(s: RoomState, b: Battle, rng: Rng) {
  const mon = b.combatants[b.monsterUid]; const minst = s.monsters.find((m) => m.uid === b.monsterUid)!; const def = MONSTERS[minst.type];
  const targets = Object.values(b.combatants).filter((c) => c.kind === 'player' && c.hp > 0);
  if (!targets.length) return;
  mon.defending = false;
  const defOf = (c: Combatant) => computeStats(s.players[c.id]?.char ?? ({} as CharacterData)).def;
  const hitT = (t: Combatant, mul: number, name: string) => { const d = applyDamage(b, t, def.atk * mul * (hasStatus(mon, 'atkup') ? 1.5 : 1) - defOf(t)); b.log.push(`${def.name}의 ${name}! ${t.name}에게 ${d} 피해 → HP ${t.hp}/${t.maxHp}`); return d; };
  const first = targets[0]; const weakest = [...targets].sort((x, y) => x.hp - y.hp)[0]; const rand = targets[Math.floor(rng() * targets.length)];
  const r = rng();
  switch (def.ai) {
    case 'slime': hitT(first, 1, '몸통 박치기'); break;
    case 'zombie': hitT(weakest, 1, '물어뜯기'); if (r < 0.25) { addStatus(weakest, { id: 'poison', turns: 3, power: 1 }); b.log.push(`${weakest.name} 중독!`); } break;
    case 'beast': if (mon.hp < mon.maxHp * 0.4 && r < 0.5) { mon.defending = true; b.log.push(`${def.name}이(가) 웅크려 방어한다.`); } else hitT(rand, 1, '들이받기'); break;
    case 'piranha': hitT(weakest, 1, '물어뜯기'); if (r < 0.3) { addStatus(weakest, { id: 'poison', turns: 2, power: 2 }); b.log.push(`${weakest.name} 출혈!`); } break;
    case 'goblin': if (r < 0.3) hitT(weakest, 1.5, '측면 강타'); else hitT(rand, 1, '곤봉 공격'); break;
    case 'elite': if (mon.defending || b.round % 3 === 0) hitT(weakest, 1.8, '강공격'); else if (r < 0.35) { mon.defending = true; b.log.push(`${def.name}이(가) 방패를 든다.`); } else hitT(rand, 1, '베기'); break;
    case 'golem': if (b.round % 3 === 0) { b.log.push(`${def.name}의 지면 진동!`); for (const t of targets) hitT(t, 1.1, '범위 공격'); } else hitT(first, 1.2, '돌주먹'); break;
    case 'boss_crystal': {
      // 수정의 수호자: 수정 장벽 / 예고 프리즘 광선 / 2페이즈 파편 폭풍
      const phase2 = mon.hp < mon.maxHp * 0.5;
      if (phase2 && !hasStatus(mon, 'atkup')) { addStatus(mon, { id: 'atkup', turns: 99, power: 50 }); b.log.push(`💎 ${def.name}의 수정이 갈라지며 빛난다! (2페이즈 — 공격력 상승)`); }
      if (b.telegraph === 'beam') { b.telegraph = null; b.log.push(`🔷 ${def.name}의 프리즘 광선!`); for (const t of targets) hitT(t, 1.7, '프리즘 광선'); break; }
      const pat = b.round % (phase2 ? 3 : 4);
      if (pat === 1) { hitT(weakest, 1.2, '수정 창'); if (r < 0.3) { addStatus(weakest, { id: 'stun', turns: 1, power: 0 }); b.log.push(`${weakest.name} 결정화(기절)!`); } }
      else if (pat === 2) { b.telegraph = 'beam'; b.log.push(`⚠ ${def.name}이(가) 빛을 모은다! 다음 턴 전원 광선 — 방어하세요!`); }
      else if (pat === 0 && phase2) { for (const t of targets) hitT(t, 0.8, '수정 파편 폭풍'); }
      else { mon.defending = true; addStatus(mon, { id: 'shield', turns: 2, power: 40 }); b.log.push(`${def.name}의 수정 장벽 (보호막 40)`); }
      break;
    }
    case 'boss_golem': {
      if (mon.hp < mon.maxHp * 0.3 && !hasStatus(mon, 'atkup')) { addStatus(mon, { id: 'atkup', turns: 99, power: 50 }); b.log.push(`💢 ${def.name} 광폭화! 공격력 상승`); }
      if (b.telegraph === 'slam') { b.telegraph = null; b.log.push(`💥 ${def.name}의 지면 강타!`); for (const t of targets) hitT(t, 1.6, '지면 강타'); break; }
      const pat = b.round % 4;
      if (pat === 1) hitT(first, 1.3, '돌주먹');
      else if (pat === 2) hitT(rand, 1.0, '바위 투척');
      else if (pat === 3) { b.telegraph = 'slam'; b.log.push(`⚠ ${def.name}이(가) 땅을 내려칠 준비를 한다! 다음 턴 전원 범위 공격 — 방어하세요!`); }
      else { mon.defending = true; addStatus(mon, { id: 'shield', turns: 2, power: 20 }); b.log.push(`${def.name}의 방어 자세 (보호막 20)`); }
      break;
    }
  }
}

function removeFromBattle(s: RoomState, pid: string, now: number, fled = false) {
  const b = s.activeBattle; if (!b) return;
  const cb = b.combatants[pid];
  if (cb && s.players[pid]) { s.players[pid].char.hp = Math.max(1, cb.hp); s.players[pid].char.mp = cb.mp; }
  const wasTurn = b.order[b.turnIdx] === pid;
  const idx = b.order.indexOf(pid);
  b.order = b.order.filter((x) => x !== pid); delete b.combatants[pid];
  if (idx >= 0 && idx < b.turnIdx) b.turnIdx--;
  if (!Object.values(b.combatants).some((c) => c.kind === 'player')) { b.ended = 'flee'; endBattle(s, b, now, Math.random); return; }
  if (wasTurn) { b.turnIdx--; proceed(s, b, now, Math.random); if (b.ended) endBattle(s, b, now, Math.random); }
  void fled;
}

function endBattle(s: RoomState, b: Battle, now: number, rng: Rng) {
  if (s.activeBattle !== b) return; // 중복 종료 방지 (멱등)
  const m = s.monsters.find((x) => x.uid === b.monsterUid)!; const def = MONSTERS[m.type];
  const players = Object.values(b.combatants).filter((c) => c.kind === 'player');
  for (const cb of players) { const pl = s.players[cb.id]; if (pl) { pl.char.hp = cb.hp; pl.char.mp = cb.mp; } }
  if (b.ended === 'win') {
    m.alive = false; m.inBattle = false; m.hp = 0; m.respawnRound = s.round + def.respawnRounds;
    for (const cb of players) {
      const pl = s.players[cb.id]; if (!pl) continue; const c = pl.char;
      if ((b.contribution[cb.id] ?? 0) <= 0) { b.log.push(`${cb.name}: 기여도 없음 — 보상 없음`); continue; }
      c.kills[def.id] = (c.kills[def.id] ?? 0) + 1;
      if (def.boss && !c.bossesDefeated.includes(def.id)) c.bossesDefeated.push(def.id);
      if (!c.tutorialDone && def.id === 'slime') {
        c.tutorialDone = true; c.gold += 30; addItem(c, 'slime_jelly', 1); gainExp(c, 10); c.questsDone.push('q_first_slime');
        b.log.push(`🎓 튜토리얼 완료! ${cb.name}: 30G, 슬라임 젤리 1개, 경험치 10, 스타터 마을 입장 권한`);
        continue;
      }
      const share = players.length > 1 ? 1.2 / players.length + 0.3 : 1; // 파티 보너스
      const exp = Math.max(1, Math.round(def.exp * share)); const gold = Math.max(1, Math.round(def.gold * share));
      const ups = gainExp(c, exp); c.gold += gold;
      const drops: string[] = [];
      for (const [it, ch] of def.drops) if (rng() < ch && inventorySlotsUsed(c) < INVENTORY_SLOTS) { addItem(c, it); drops.push(ITEMS[it].name); }
      if (!c.achievements.includes('first_hunt')) c.achievements.push('first_hunt');
      if (def.id === 'golem_boss' && !c.achievements.includes('golem_conqueror')) { c.achievements.push('golem_conqueror'); c.title = '골렘 정복자'; }
      b.log.push(`🏆 ${cb.name}: EXP +${exp}, ${gold}G${drops.length ? `, ${drops.join(', ')}` : ''}${ups ? ` — 레벨 업! Lv.${c.level}` : ''}`);
    }
  } else if (b.ended === 'lose') {
    m.inBattle = false; m.hp = def.hp;
    for (const cb of players) {
      const pl = s.players[cb.id]; if (!pl) continue;
      const st = computeStats(pl.char); pl.char.hp = Math.ceil(st.maxHp / 2);
      const spot = respawnSpot(s, worldOf(pl.x)); pl.x = spot.x; pl.y = spot.y;
    }
    b.log.push('패배... 모두 마을 여관 앞에서 부활했습니다. (장비 손실 없음)');
  } else {
    m.inBattle = false; m.hp = def.hp; // 도주 시 몬스터 완전 회복 (도주 악용 방지)
    b.log.push('전투가 도주로 종료되었습니다.');
  }
  s.lastBattle = { monster: def.name, result: b.ended ?? 'flee', log: b.log.slice(-14) };
  log(s, `전투 종료 (${def.name}: ${b.ended === 'win' ? '승리' : b.ended === 'lose' ? '패배' : '도주'}). 다음 플레이어부터 탐험 재개.`);
  s.activeBattle = null;
  s.phase = 'EXPLORING';
  // 전투를 시작한 플레이어의 탐험 턴 완료 → 다음 순서로
  const idx = s.turnOrder.indexOf(b.startedBy);
  if (idx >= 0) s.currentTurnIndex = idx;
  advanceTurn(s, now);
}

function freeNear(s: RoomState, base: { x: number; y: number }) {
  for (let r = 0; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = base.x + dx, y = base.y + dy; if (isWalkable(x, y) && !occupied(s, x, y)) return { x, y }; }
  return base;
}
function respawnSpot(s: RoomState, world = 1) {
  const base = world === 2 ? { x: 77, y: 26 } : { x: 34, y: 27 };
  for (let r = 0; r < 5; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = base.x + dx, y = base.y + dy; if (isWalkable(x, y) && !occupied(s, x, y)) return { x, y }; }
  return base;
}

/** 시간 초과 처리 (아무 클라이언트나 호출 가능, 서버 시간 기준으로만 동작) */
export function tick(s: RoomState, now: number): boolean {
  let changed = false;
  if (s.phase === 'EXPLORING' && now > s.turnDeadline) {
    const id = activePlayerId(s);
    log(s, `${id && s.players[id] ? s.players[id].char.nickname : '?'} 님의 턴 시간 초과 — 자동으로 턴을 넘깁니다.`);
    advanceTurn(s, now); changed = true;
  } else if (s.phase === 'BATTLE' && s.activeBattle && now > s.activeBattle.deadline) {
    const b = s.activeBattle; const id = b.order[b.turnIdx]; const cb = b.combatants[id];
    if (cb?.kind === 'player') { cb.defending = true; b.log.push(`${cb.name} 시간 초과 — 자동 방어`); proceed(s, b, now, Math.random); if (b.ended) endBattle(s, b, now, Math.random); changed = true; }
  }
  return changed;
}

export function regionOf(p: PlayerInRoom) { return regionAt(p.x, p.y); }
export { W };
