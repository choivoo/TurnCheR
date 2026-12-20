export type AIKind = 'slime' | 'zombie' | 'beast' | 'goblin' | 'elite' | 'golem' | 'boss_golem' | 'piranha';

export interface MonsterDef {
  id: string;
  name: string;
  hp: number;
  atk: number;
  def: number;
  speed: number;
  exp: number;
  gold: number;
  drops: [string, number][]; // item, chance 0..1
  ai: AIKind;
  size: 1 | 2; // tiles (2 = 2x2 boss)
  respawnRounds: number;
  boss?: boolean;
  region: string;
  color: string; // sprite base tint
}

export const MONSTERS: Record<string, MonsterDef> = {
  slime: { id: 'slime', name: '슬라임', hp: 10, atk: 2, def: 0, speed: 1, exp: 6, gold: 5, drops: [['slime_jelly', 0.7]], ai: 'slime', size: 1, respawnRounds: 6, region: '초원', color: '#5ad16a' },
  zombie: { id: 'zombie', name: '좀비', hp: 18, atk: 4, def: 0, speed: 1, exp: 10, gold: 8, drops: [['rotten_flesh', 0.6]], ai: 'zombie', size: 1, respawnRounds: 8, region: '푸른 초원', color: '#7a9a5a' },
  cow: { id: 'cow', name: '소', hp: 14, atk: 3, def: 0, speed: 1, exp: 8, gold: 6, drops: [['meat', 0.7], ['leather', 0.5]], ai: 'beast', size: 1, respawnRounds: 8, region: '푸른 초원 / 깊은 숲', color: '#f0f0f0' },
  pig: { id: 'pig', name: '돼지', hp: 12, atk: 2, def: 0, speed: 1, exp: 7, gold: 5, drops: [['meat', 0.8]], ai: 'beast', size: 1, respawnRounds: 8, region: '깊은 숲', color: '#f4a6b4' },
  sheep: { id: 'sheep', name: '양', hp: 12, atk: 2, def: 0, speed: 1, exp: 7, gold: 5, drops: [['wool', 0.8]], ai: 'beast', size: 1, respawnRounds: 8, region: '깊은 숲', color: '#fafaf0' },
  piranha: { id: 'piranha', name: '피라냐', hp: 16, atk: 4, def: 0, speed: 2, exp: 11, gold: 10, drops: [['piranha_fang', 0.5]], ai: 'piranha', size: 1, respawnRounds: 8, region: '바다', color: '#d04848' },
  goblin: { id: 'goblin', name: '고블린', hp: 20, atk: 5, def: 1, speed: 2, exp: 13, gold: 12, drops: [['goblin_ear', 0.5], ['copper_ore', 0.3]], ai: 'goblin', size: 1, respawnRounds: 10, region: '고블린 동굴', color: '#5f9e3a' },
  goblin_elite: { id: 'goblin_elite', name: '엘리트 고블린', hp: 28, atk: 6, def: 2, speed: 2, exp: 18, gold: 18, drops: [['goblin_ear', 0.8], ['iron_ore', 0.4]], ai: 'elite', size: 1, respawnRounds: 12, region: '고블린 동굴', color: '#3f7a2a' },
  golem: { id: 'golem', name: '골렘', hp: 40, atk: 8, def: 3, speed: 0, exp: 30, gold: 30, drops: [['iron_ore', 0.7], ['ruby', 0.1]], ai: 'golem', size: 1, respawnRounds: 14, region: '고블린 동굴', color: '#8a8070' },
  golem_boss: { id: 'golem_boss', name: '고대 골렘 (보스)', hp: 160, atk: 11, def: 4, speed: 0, exp: 160, gold: 150, drops: [['golem_core', 1], ['ruby', 0.6]], ai: 'boss_golem', size: 2, respawnRounds: 40, boss: true, region: '고블린 동굴 최심부', color: '#6a5a4a' },
};
