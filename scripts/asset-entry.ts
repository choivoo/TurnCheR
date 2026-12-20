import { drawTile, drawCharacter, drawMonster, drawIcon, drawVfx, drawPortrait, VFX_KINDS, OUTFITS, CHAR_W, CHAR_H, DIR_ROW } from '../src/client/art.ts';
import { MONSTERS } from '../src/core/data/monsters.ts';
import { ITEMS, RARITY } from '../src/core/data/items.ts';
import { JOBS, BASE_JOBS } from '../src/core/data/jobs.ts';
import { NPCS } from '../src/core/world.ts';
type A = { dir: string; name: string; use: string; w: number; h: number; frames: number; fps: number; data: string };
function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
(window as any).__exportAll = (): A[] => {
  const out: A[] = [];
  const push = (dir: string, name: string, use: string, c: HTMLCanvasElement, frames = 1, fps = 0) => out.push({ dir, name, use, w: c.width, h: c.height, frames, fps, data: c.toDataURL('image/png') });
  // 타일셋 (20종 x 4변형, 물/광석 2프레임은 frame 열)
  const ts = canvas(32 * 4, 32 * 20); const tc = ts.getContext('2d')!; for (let t = 0; t < 20; t++) for (let v = 0; v < 4; v++) drawTile(tc, v * 32, t * 32, t, v * 13 + 1, v % 2); push('tilesets', 'world1_tileset', '월드1 타일셋 20종×4변형', ts);
  // 직업별 캐릭터 시트 (1차 50종 + 4차 대표 각 1장): 3프레임 x 4방향
  const sheet = (look: any) => { const c = canvas(CHAR_W * 3, CHAR_H * 4); const g = c.getContext('2d')!; for (const [d, r] of Object.entries(DIR_ROW)) for (let f = 0; f < 3; f++) drawCharacter(g, f * CHAR_W, r * CHAR_H, d as any, f, look); return c; };
  const wpn: Record<string, string> = { tank: 'sword', melee: 'sword', magic: 'staff', ranged: 'bow', rogue: 'dagger', summon: 'staff', heal: 'staff', hybrid: 'greatsword', life: 'axe' };
  push('characters', 'adventurer_base', '기본 모험가 (나무 막대기)', sheet({ skin: 0, hair: 0, hairColor: 1, outfit: OUTFITS[0], weapon: 'stick', shield: false, stage: 0, armor: null, trim: '#ccc' }), 3, 8);
  BASE_JOBS.forEach((id, i) => { const j = JOBS[id]; for (const stage of [1, 4]) push('characters', `${id}_stage${stage}`, `${j.name} ${stage}차 외형`, sheet({ skin: i % 5, hair: i % 6, hairColor: i % 8, outfit: j.color, weapon: wpn[j.role], shield: j.role === 'tank', stage, armor: null, trim: '#f0d060' }), 3, 8); });
  // 몬스터/보스 (2프레임)
  for (const m of Object.values(MONSTERS)) { const c = canvas(32 * m.size * 2, 32 * m.size); const g = c.getContext('2d')!; for (let f = 0; f < 2; f++) drawMonster(g, f * 32 * m.size, 0, m.id, f, m.size); push(m.boss ? 'bosses' : 'monsters', m.id, m.name, c, 2, 2); }
  // 장비/아이템 아이콘
  for (const it of Object.values(ITEMS)) { const c = canvas(16, 16); const kind = it.weapon ?? (it.kind === 'equip' ? (it.id.startsWith('rod') ? 'rod' : 'armor') : it.kind === 'fish' ? 'fish' : it.kind); drawIcon(c.getContext('2d')!, 0, 0, kind, RARITY[it.rarity].color); push(it.slot === 'armor' || it.slot === 'offhand' ? 'armor' : it.slot === 'weapon' ? 'weapons' : 'icons', it.id, it.name, c); }
  // VFX (4프레임)
  for (const v of VFX_KINDS) { const c = canvas(128, 32); const g = c.getContext('2d')!; for (let f = 0; f < 4; f++) drawVfx(g, f * 32, 0, v, f); push('vfx', v, `전투 이펙트 ${v}`, c, 4, 14); }
  // NPC 초상화
  for (const n of NPCS) { const c = canvas(48, 48); drawPortrait(c.getContext('2d')!, 0, 0, n.color, n.id.length * 97 + n.id.charCodeAt(0)); push('ui', `portrait_${n.id}`, `${n.name} 초상화`, c); }
  // 앱 아이콘
  for (const s of [192, 512]) { const c = canvas(s, s); const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; g.fillStyle = '#1a1428'; g.fillRect(0, 0, s, s); const k = s / 64; g.save(); g.scale(k, k); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) drawTile(g, x * 32, y * 32, (x + y) % 2 ? 17 : 0, 3); drawCharacter(g, 16, 10, 'down', 0, { skin: 0, hair: 3, hairColor: 2, outfit: '#c0392b', weapon: 'sword', shield: true, stage: 4, armor: null, trim: '#f0d060' }); g.restore(); push('icons-app', `icon-${s}`, 'PWA 아이콘', c); }
  return out;
};
