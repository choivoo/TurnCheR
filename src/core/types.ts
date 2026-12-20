// Shared types: used by both the browser client and the Supabase Edge Function (server authority).

export type Phase = 'WAITING' | 'EXPLORING' | 'BATTLE' | 'PAUSED' | 'RECOVERING';
export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Appearance {
  body: number; // 0..1 body type
  skin: number; // palette index
  hair: number; // style index
  hairColor: number;
  outfit: number;
}

export interface FishingSession {
  pulls: number;
  fails: number;
  maxFails: number;
  last?: { player: RPS; fish: RPS; result: 'win' | 'lose' | 'draw' };
}
export type RPS = 'rock' | 'paper' | 'scissors';

export interface FarmPlot { crop: string | null; plantedAt: number }

export interface CharacterData {
  nickname: string;
  appearance: Appearance;
  level: number;
  exp: number;
  gold: number;
  hp: number;
  mp: number;
  jobPath: string[]; // job node ids, [] = 모험가 (no job). [base, 2nd, 3rd, 4th]
  lifeJob: string | null;
  skillPoints: number;
  skills: Record<string, number>; // skill id -> rank
  inventory: Record<string, number>; // item id -> count (equipment counted as stack too, simple)
  equipment: Partial<Record<EquipSlot, string>>;
  tutorialDone: boolean;
  kills: Record<string, number>; // monster type -> count (also 도감)
  bossesDefeated: string[];
  questsDone: string[];
  questProgress: Record<string, number>;
  lifeSkill: Record<string, number>; // fishing/farming/cooking/... exp
  fishing: FishingSession | null;
  farm: FarmPlot[];
  worldUnlocked: number;
  transcend: number; // 초월 숙련도 (post level 50)
  achievements: string[];
  title: string | null;
}

export type EquipSlot = 'weapon' | 'offhand' | 'armor' | 'helmet' | 'gloves' | 'boots' | 'necklace' | 'ring';

export interface PlayerInRoom {
  id: string;
  x: number;
  y: number;
  dir: Dir;
  ready: boolean;
  lastSeen: number;
  lastChat: number;
  joinedRound: number;
  char: CharacterData;
}

export interface MonsterInst {
  uid: string;
  type: string;
  x: number;
  y: number;
  hp: number;
  alive: boolean;
  respawnRound: number;
  inBattle: boolean;
}

export interface StatusEffect { id: string; turns: number; power: number }

export interface Combatant {
  kind: 'player' | 'monster';
  id: string; // playerId or monster uid
  name: string;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  defending: boolean;
  statuses: StatusEffect[];
  cooldowns: Record<string, number>;
}

export interface Battle {
  id: string;
  monsterUid: string;
  order: string[]; // combatant ids in acting order (players in server turn order, then monster)
  turnIdx: number;
  round: number;
  combatants: Record<string, Combatant>;
  contribution: Record<string, number>;
  log: string[];
  telegraph: string | null; // boss pre-warned attack
  deadline: number;
  startedBy: string;
  ended: null | 'win' | 'lose' | 'flee';
}

export interface RoomState {
  id: string;
  code: string;
  name: string;
  isPrivate: boolean;
  maxPlayers: number;
  turnSeconds: number;
  phase: Phase;
  hostId: string;
  players: Record<string, PlayerInRoom>;
  turnOrder: string[];
  pendingJoin: string[];
  currentTurnIndex: number;
  round: number;
  turnDeadline: number;
  activeBattle: Battle | null;
  battleSeq: number;
  monsters: MonsterInst[];
  log: string[];
  version: number;
  started: boolean;
  turnStage: 'act' | 'postMove';
  pausedFrom: Phase | null;
  chat: { from: string; text: string; at: number }[];
  lastBattle: { monster: string; result: string; log: string[] } | null;
}

export type Action =
  | { t: 'ready'; ready: boolean }
  | { t: 'start' }
  | { t: 'move'; dir: Dir }
  | { t: 'pass' }
  | { t: 'tick' }
  | { t: 'heartbeat' }
  | { t: 'leave' }
  | { t: 'settings'; turnSeconds?: number; maxPlayers?: number }
  | { t: 'battleStart'; monsterUid: string }
  | { t: 'battle'; act: 'attack' | 'defend' | 'flee' | 'item' | 'skill'; skillId?: string; itemId?: string }
  | { t: 'buy'; itemId: string; qty?: number }
  | { t: 'sell'; itemId: string; qty?: number }
  | { t: 'equip'; itemId: string }
  | { t: 'unequip'; slot: EquipSlot }
  | { t: 'use'; itemId: string }
  | { t: 'jobChange'; jobId: string }
  | { t: 'lifeJob'; jobId: string }
  | { t: 'learnSkill'; skillId: string }
  | { t: 'resetSkills' }
  | { t: 'fishStart' }
  | { t: 'fishThrow'; hand: RPS }
  | { t: 'fishStop' }
  | { t: 'plant'; plot: number; crop: string }
  | { t: 'harvest'; plot: number }
  | { t: 'cook'; recipe: string }
  | { t: 'gather' }
  | { t: 'sail'; world: number }
  | { t: 'rest' }
  | { t: 'chat'; text: string };

export interface ActionResult { ok: boolean; error?: string; state: RoomState }
