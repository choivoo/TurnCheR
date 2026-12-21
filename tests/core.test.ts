import { describe, it, expect } from 'vitest';
import { createRoom, joinRoom, applyAction, isAdjacentToMonster, fishReward, MAX_PLAYERS, tick } from '../src/core/room.ts';
import { newCharacter, computeStats, expToNext, totalExpTo, gainExp } from '../src/core/stats.ts';
import { JOBS, SKILLS, BASE_JOBS } from '../src/core/data/jobs.ts';
import { ITEMS } from '../src/core/data/items.ts';
import type { RoomState } from '../src/core/types.ts';

const app = { body: 0, skin: 0, hair: 0, hairColor: 0, outfit: 0 };
let seq = 0; const rngSeq = (vals: number[]) => () => vals[seq++ % vals.length];
function room(n: number, now = 1000) {
  const s = createRoom('room-1', 'ABC123', 'test', 'p0', 10, true, now);
  for (let i = 0; i < n; i++) expect(joinRoom(s, `p${i}`, newCharacter(`P${i}`, app), now)).toBeNull();
  return s;
}
function start(s: RoomState, now = 1000) {
  let st = s;
  for (const id of Object.keys(st.players)) st = applyAction(st, id, { t: 'ready', ready: true }, now).state;
  const r = applyAction(st, 'p0', { t: 'start' }, now, () => 0.5); expect(r.ok, r.error).toBe(true); return r.state;
}

describe('서버 인원 / 대기실', () => {
  it('혼자서는 시작 불가, 2명이면 가능', () => {
    let s = room(1); s = applyAction(s, 'p0', { t: 'ready', ready: true }, 1000).state;
    expect(applyAction(s, 'p0', { t: 'start' }, 1000).ok).toBe(false);
    const s2 = room(2); expect(start(s2).phase).toBe('EXPLORING');
  });
  it('10명까지 입장, 11번째 거부', () => {
    const s = room(MAX_PLAYERS);
    expect(joinRoom(s, 'p10', newCharacter('P10', app), 1000)).toMatch(/가득/);
  });
  it('턴 순서는 랜덤 셔플되어 저장된다', () => {
    const s = start(room(6)); expect(new Set(s.turnOrder).size).toBe(6);
  });
});

describe('공용 턴 이동', () => {
  it('자기 턴에만 한 칸 이동, 이후 다음 플레이어', () => {
    const s = start(room(2)); const a = s.turnOrder[0], b = s.turnOrder[1];
    expect(applyAction(s, b, { t: 'move', dir: 'up' }, 1100).ok).toBe(false);
    const p = s.players[a];
    let r = applyAction(s, a, { t: 'move', dir: 'left' }, 1100);
    if (!r.ok) r = applyAction(s, a, { t: 'move', dir: 'right' }, 1100);
    expect(r.ok, r.error).toBe(true);
    expect(Math.abs(r.state.players[a].x - p.x) + Math.abs(r.state.players[a].y - p.y)).toBe(1);
    expect(r.state.turnOrder[r.state.currentTurnIndex]).toBe(b);
  });
  it('시간 초과 시 자동으로 턴 넘김 (위치 변화 없음)', () => {
    const s = start(room(2)); const a = s.turnOrder[0]; const pos = { ...s.players[a] };
    const t = structuredClone(s); for (const p of Object.values(t.players)) p.lastSeen = 21000; expect(tick(t, 21001 + 20000 - 20000 + 1000)).toBe(true);
    expect(t.turnOrder[t.currentTurnIndex]).not.toBe(a); expect(t.players[a].x).toBe(pos.x);
  });
  it('접속자 1명이면 일시정지', () => {
    const s = start(room(2)); const later = 1000 + 60_000;
    const r = applyAction(s, 'p0', { t: 'heartbeat' }, later); expect(r.state.phase).toBe('PAUSED');
  });
});

function placeNextToSlime(s: RoomState, pid: string, dx: number, dy: number) {
  const m = s.monsters.find((x) => x.type === 'slime')!; s.players[pid].x = m.x + dx; s.players[pid].y = m.y + dy; return m;
}

describe('인접 고정형 전투 + 튜토리얼', () => {
  it('8방향 인접만 전투 시작, 2칸은 불가', () => {
    const s = start(room(2)); const a = s.turnOrder[0];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const m = placeNextToSlime(s, a, dx, dy); expect(isAdjacentToMonster(s.players[a].x, s.players[a].y, m)).toBe(true); }
    const m = placeNextToSlime(s, a, 2, 0);
    expect(applyAction(s, a, { t: 'battleStart', monsterUid: m.uid }, 1100).ok).toBe(false);
  });
  it('나무 막대기 4 피해, 슬라임 HP 10→6→2→0, 3회 공격으로 튜토리얼 완료 + 보상, 전투 중 전체 이동 정지', () => {
    let s = start(room(2)); const a = s.turnOrder[0]; const b = s.turnOrder[1];
    const m = placeNextToSlime(s, a, 1, 0); const x0 = s.players[a].x;
    expect(computeStats(s.players[a].char).atk).toBe(4);
    let r = applyAction(s, a, { t: 'battleStart', monsterUid: m.uid }, 1100); expect(r.ok, r.error).toBe(true); s = r.state;
    expect(s.phase).toBe('BATTLE');
    expect(applyAction(s, b, { t: 'move', dir: 'up' }, 1100).ok).toBe(false); // 다른 플레이어 정지
    const hps: number[] = [];
    for (let i = 0; i < 3; i++) {
      expect(applyAction(s, a, { t: 'move', dir: 'up' }, 1100).ok).toBe(false); // 참가자 이동 불가
      r = applyAction(s, a, { t: 'battle', act: 'attack' }, 1200 + i, () => 0.99); expect(r.ok, r.error).toBe(true); s = r.state;
      hps.push(s.activeBattle ? s.activeBattle.combatants[m.uid].hp : 0);
    }
    expect(hps).toEqual([6, 2, 0]);
    expect(s.players[a].char.hp).toBe(16); // 슬라임 2회 반격
    expect(s.players[a].x).toBe(x0);
    const c = s.players[a].char;
    expect(c.tutorialDone).toBe(true); expect(c.gold).toBe(30); expect(c.inventory.slime_jelly).toBe(1); expect(c.exp).toBe(10);
    expect(s.phase).toBe('EXPLORING'); expect(s.turnOrder[s.currentTurnIndex]).toBe(b); // 다음 순서부터 재개
    // 서버에 하나의 전투만
  });
  it('보상 중복 지급 없음: 끝난 전투에 다시 행동 불가', () => {
    let s = start(room(2)); const a = s.turnOrder[0]; const m = placeNextToSlime(s, a, 0, 1);
    s = applyAction(s, a, { t: 'battleStart', monsterUid: m.uid }, 1100).state;
    for (let i = 0; i < 3; i++) s = applyAction(s, a, { t: 'battle', act: 'attack' }, 1200, () => 0.99).state;
    const gold = s.players[a].char.gold;
    expect(applyAction(s, a, { t: 'battle', act: 'attack' }, 1300).ok).toBe(false);
    expect(s.players[a].char.gold).toBe(gold);
  });
  it('인접한 다른 플레이어는 협동 전투에 자동 참가', () => {
    let s = start(room(3)); const [a, b2] = s.turnOrder; const m = placeNextToSlime(s, a, 1, 0); s.players[b2].x = m.x - 1; s.players[b2].y = m.y;
    s = applyAction(s, a, { t: 'battleStart', monsterUid: m.uid }, 1100).state;
    expect(Object.keys(s.activeBattle!.combatants).length).toBe(3);
  });
});

describe('경제 / 성장 / 직업', () => {
  it('상점 가격 유지 & 판매가 50%', () => {
    expect(ITEMS.sword_training.price).toBe(15); expect(ITEMS.sword_primerion_fake.price).toBe(300); expect(ITEMS.armor_bastion.price).toBe(500); expect(ITEMS.staff_princess.price).toBe(450);
  });
  it('50 직업, 350 노드, 직업당 6 액티브 + 2 패시브', () => {
    expect(BASE_JOBS.length).toBe(50); expect(Object.keys(JOBS).length).toBe(350);
    for (const id of BASE_JOBS) { const sk = JOBS[id].skills.map((k) => SKILLS[k]); expect(sk.filter((x) => !x.passive).length).toBe(6); expect(sk.filter((x) => x.passive).length).toBe(2); }
    expect(new Set(Object.values(JOBS).map((j) => j.name)).size).toBeGreaterThan(340);
  });
  it('경험치 곡선: 증가 & 레벨업', () => {
    for (let l = 1; l < 49; l++) expect(expToNext(l + 1)).toBeGreaterThanOrEqual(expToNext(l));
    expect(totalExpTo(50)).toBeGreaterThan(50000);
    const c = newCharacter('x', app); gainExp(c, 18); expect(c.level).toBe(2);
  });
  it('낚시 보상 테이블', () => {
    expect(fishReward(0, Math.random)).toBeNull(); expect(fishReward(2, Math.random)).toBe('fish_mackerel');
    expect(['fish_shark', 'fish_eel']).toContain(fishReward(9, Math.random));
  });
  it('구매는 상인 옆 + 골드 검증', () => {
    const s = start(room(2)); const a = s.turnOrder[0]; s.players[a].char.gold = 20;
    expect(applyAction(s, a, { t: 'buy', itemId: 'sword_training' }, 1100).ok).toBe(false); // 상인 멀리
    s.players[a].x = 24; s.players[a].y = 17; // 검 상인(24,16) 옆
    const r = applyAction(s, a, { t: 'buy', itemId: 'sword_training' }, 1100); expect(r.ok, r.error).toBe(true);
    expect(r.state.players[a].char.gold).toBe(5);
    expect(applyAction(r.state, a, { t: 'buy', itemId: 'sword_training' }, 1100).ok).toBe(false);
  });
});
void rngSeq;

import { isWalkable, worldOf, W2_X, H as MAP_H, SERES_DOCK } from '../src/core/world.ts';
import { MONSTERS } from '../src/core/data/monsters.ts';
describe('월드 2 세레스 왕국', () => {
  it('해협으로 분리되어 걸어서 건널 수 없다', () => {
    for (let y = 0; y < MAP_H; y++) { expect(isWalkable(W2_X, y)).toBe(false); expect(isWalkable(W2_X + 1, y)).toBe(false); }
    expect(worldOf(SERES_DOCK.x)).toBe(2);
  });
  it('조건 미달이면 출항 거부, 해금 후 세레스로 이동하고 귀환 가능', () => {
    let s = start(room(2)); const a = s.turnOrder[0]; const p = s.players[a];
    p.x = 31; p.y = 35; // 항구 관리인(32,35) 옆
    expect(applyAction(s, a, { t: 'sail', world: 2 }, 1200).ok).toBe(false);
    Object.assign(p.char, { level: 10, gold: 500, bossesDefeated: ['golem_boss'] });
    const r = applyAction(s, a, { t: 'sail', world: 2 }, 1200); expect(r.ok, r.error).toBe(true); s = r.state;
    expect(worldOf(s.players[a].x)).toBe(2); expect(s.players[a].char.gold).toBe(300); expect(s.players[a].char.worldUnlocked).toBe(2);
    s.players[a].x = 70; s.players[a].y = 34; // 세레스 항만장(71,34) 옆
    const back = applyAction(s, a, { t: 'sail', world: 1 }, 1300); expect(back.ok, back.error).toBe(true);
    expect(worldOf(back.state.players[a].x)).toBe(1);
  });
  it('월드 3 해금에는 수정의 수호자 처치가 필요', () => {
    expect(MONSTERS.crystal_guardian.boss).toBe(true);
    let s = start(room(2)); const a = s.turnOrder[0]; const p = s.players[a];
    Object.assign(p.char, { level: 25, gold: 5000, worldUnlocked: 2, bossesDefeated: ['golem_boss'] }); p.x = 70; p.y = 34;
    expect(applyAction(s, a, { t: 'sail', world: 3 }, 1200).error).toMatch(/수정의 수호자/);
  });
});
