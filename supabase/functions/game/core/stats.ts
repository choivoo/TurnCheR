import type { CharacterData, Appearance } from './types.ts';
import { ITEMS } from './data/items.ts';
import { JOBS, SKILLS } from './data/jobs.ts';

export const MAX_LEVEL = 50;

// 경험치 곡선: 초반 선형 → 중반 완만한 지수 → 후반 급증 (총 누적 ~ 장기 목표)
export function expToNext(level: number): number {
  if (level >= MAX_LEVEL) return Infinity;
  if (level <= 10) return 10 + level * 8; // Lv1: 18 ... Lv10: 90
  if (level <= 30) return Math.round(90 * Math.pow(1.16, level - 10));
  return Math.round(90 * Math.pow(1.16, 20) * Math.pow(1.11, level - 30));
}
export function totalExpTo(level: number): number { let s = 0; for (let l = 1; l < level; l++) s += expToNext(l); return s; }

export interface Stats { maxHp: number; maxMp: number; atk: number; matk: number; def: number; mdef: number; speed: number; crit: number; critDmg: number; evade: number; move: number }

export function newCharacter(nickname: string, appearance: Appearance): CharacterData {
  return {
    nickname, appearance, level: 1, exp: 0, gold: 0, hp: 20, mp: 10, jobPath: [], lifeJob: null, skillPoints: 0, skills: {},
    inventory: { wood_stick: 1 }, equipment: { weapon: 'wood_stick' }, tutorialDone: false, kills: {}, bossesDefeated: [], questsDone: [], questProgress: {},
    lifeSkill: {}, fishing: null, farm: Array.from({ length: 4 }, () => ({ crop: null, plantedAt: 0 })), worldUnlocked: 1, transcend: 0, achievements: [], title: null,
  };
}

export function currentJob(c: CharacterData) { const id = c.jobPath[c.jobPath.length - 1]; return id ? JOBS[id] : null; }

export function computeStats(c: CharacterData): Stats {
  // 레벨 1, 무직, 나무 막대기: HP 20 / MP 10 / 공격력 0 + 무기 4 = 4 (튜토리얼 규칙)
  const L = c.level - 1;
  const s: Stats = { maxHp: 20 + L * 6, maxMp: 10 + L * 3, atk: Math.floor(L * 0.9), matk: Math.floor(L * 0.9), def: Math.floor(L * 0.4), mdef: Math.floor(L * 0.4), speed: 5, crit: 5, critDmg: 150, evade: 0, move: 1 };
  for (const id of c.jobPath) {
    const j = JOBS[id]; if (!j) continue;
    const b = j.statBonus; s.maxHp += b.hp; s.maxMp += b.mp; s.atk += b.atk; s.matk += b.matk; s.def += b.def; s.crit += b.crit;
  }
  // 초초보자: 초기 능력치 페널티
  if (c.jobPath[0] === 'novicest') { s.maxHp -= 5; s.atk -= 1; }
  for (const id of Object.values(c.equipment)) {
    const it = id ? ITEMS[id] : null; if (!it) continue;
    s.atk += it.atk ?? 0; s.matk += it.matk ?? 0; s.def += it.def ?? 0;
  }
  for (const [sid, rank] of Object.entries(c.skills)) {
    const sk = SKILLS[sid]; if (!sk?.passive || rank <= 0) continue;
    const k = 1 + (sk.passive.pct * rank) / 100;
    if (sk.passive.stat === 'hp') s.maxHp = Math.round(s.maxHp * k);
    else if (sk.passive.stat === 'mp') s.maxMp = Math.round(s.maxMp * k);
    else if (sk.passive.stat === 'atk') s.atk = Math.round(s.atk * k);
    else if (sk.passive.stat === 'matk') s.matk = Math.round(s.matk * k);
    else if (sk.passive.stat === 'def') s.def = Math.round(s.def * k + rank);
    else if (sk.passive.stat === 'crit') s.crit += sk.passive.pct * rank;
  }
  if (c.transcend > 0) s.crit += Math.min(10, Math.floor(c.transcend / 5)); // 초월: 상한 있는 소폭 보너스
  s.atk = Math.max(0, s.atk);
  return s;
}

export function gainExp(c: CharacterData, amount: number): number {
  let ups = 0;
  if (c.level >= MAX_LEVEL) { c.transcend += Math.floor(amount / 100); return 0; }
  c.exp += amount;
  while (c.level < MAX_LEVEL && c.exp >= expToNext(c.level)) {
    c.exp -= expToNext(c.level); c.level++; ups++; c.skillPoints += c.level % 5 === 0 ? 2 : 1;
  }
  if (c.level >= MAX_LEVEL) c.exp = 0;
  if (ups) { const st = computeStats(c); c.hp = st.maxHp; c.mp = st.maxMp; }
  return ups;
}

export function addItem(c: CharacterData, id: string, n = 1) { c.inventory[id] = (c.inventory[id] ?? 0) + n; if (c.inventory[id] <= 0) delete c.inventory[id]; }
export function hasItems(c: CharacterData, need: Record<string, number>) { return Object.entries(need).every(([k, v]) => (c.inventory[k] ?? 0) >= v); }
export function inventorySlotsUsed(c: CharacterData) { return Object.keys(c.inventory).length; }
export const INVENTORY_SLOTS = 40;

export function rodMaxFails(c: CharacterData) {
  if (c.inventory.rod_legend) return 6; if (c.inventory.rod_royal) return 5; if (c.inventory.rod_iron || c.inventory.rod_skilled) return 4; return 3;
}
