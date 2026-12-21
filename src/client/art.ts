// 오리지널 절차적 픽셀아트 생성기 (외부 에셋 없음, 라이선스: 프로젝트 자체 제작).
// 같은 코드로 브라우저 텍스처 생성 + scripts/export-assets 에서 PNG 내보내기.
type Ctx = CanvasRenderingContext2D;

export const SKINS = ['#f6d3b3', '#e8b48a', '#c98c5e', '#9a6340', '#f2c9a0'];
export const HAIR_COLORS = ['#2a1f1a', '#6b3e1f', '#c8892f', '#f0d060', '#b02a2a', '#3a5fb0', '#e8e8f0', '#7a3fa0'];
export const OUTFITS = ['#3b6fb5', '#b54a3b', '#4a9a4a', '#8a5fb5', '#b58a3b', '#4a4a5a'];

function seeded(n: number) { let s = n >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16); const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + amt * 255)));
  return `#${[f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
const px = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

/* ---------------- 타일 32x32 ---------------- */
export function drawTile(c: Ctx, ox: number, oy: number, t: number, variant: number, frame = 0) {
  const r = seeded(variant * 7919 + t * 31 + 1);
  const grass = (base = '#5aa848') => { px(c, ox, oy, 32, 32, base); for (let i = 0; i < 22; i++) { const x = Math.floor(r() * 31), y = Math.floor(r() * 30); px(c, ox + x, oy + y, 1, 2, r() < 0.5 ? shade(base, 0.08) : shade(base, -0.08)); } };
  const noise = (base: string, n: number, a: number) => { px(c, ox, oy, 32, 32, base); for (let i = 0; i < n; i++) px(c, ox + Math.floor(r() * 31), oy + Math.floor(r() * 31), 2, 1, shade(base, (r() - 0.5) * a)); };
  switch (t) {
    case 0: grass(); break;
    case 1: noise('#c9a46a', 30, 0.18); px(c, ox, oy, 32, 1, '#b8935a'); break; // 흙길
    case 2: case 19: { // 바다/강 (2프레임 물결)
      const base = t === 2 ? '#2f6fbf' : '#3f8fd0'; px(c, ox, oy, 32, 32, base);
      for (let i = 0; i < 6; i++) { const y = (i * 6 + frame * 3 + Math.floor(r() * 3)) % 32; const x = Math.floor(r() * 24); px(c, ox + x, oy + y, 6, 1, shade(base, 0.2)); px(c, ox + x + 2, oy + y + 1, 3, 1, shade(base, 0.1)); }
      break;
    }
    case 3: grass('#4f9a40'); px(c, ox + 13, oy + 20, 6, 10, '#6b4423'); px(c, ox + 14, oy + 20, 2, 10, '#7d5430'); // 나무
      for (const [x, y, rr, col] of [[16, 12, 12, '#2e7a32'], [10, 15, 8, '#2a6e2e'], [22, 15, 8, '#2a6e2e'], [16, 8, 9, '#3d9a40'], [13, 10, 4, '#5cba52']] as [number, number, number, string][]) { c.fillStyle = col; c.beginPath(); c.arc(ox + x, oy + y, rr, 0, Math.PI * 2); c.fill(); }
      break;
    case 4: px(c, ox, oy, 32, 32, '#c8b090'); for (let y = 0; y < 32; y += 8) for (let x = (y / 8) % 2 ? 0 : 8; x < 32; x += 16) px(c, ox + x, oy + y, 1, 8, '#9a8060'); for (let y = 0; y < 32; y += 8) px(c, ox, oy + y, 32, 1, '#9a8060'); px(c, ox + 4, oy + 10, 8, 8, '#5a7aa0'); px(c, ox + 5, oy + 11, 3, 3, '#a0c8f0'); px(c, ox + 20, oy + 10, 8, 8, '#5a7aa0'); px(c, ox + 21, oy + 11, 3, 3, '#a0c8f0'); break; // 벽 + 창문
    case 5: noise('#e8d49a', 40, 0.12); break; // 모래
    case 6: noise('#5a4e46', 40, 0.15); break; // 동굴 바닥
    case 7: noise('#5a4e46', 10, 0.1); c.fillStyle = '#8a8080'; c.beginPath(); c.ellipse(ox + 16, oy + 18, 13, 10, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#a8a0a0'; c.beginPath(); c.ellipse(ox + 12, oy + 14, 6, 4, 0, 0, Math.PI * 2); c.fill(); break;
    case 8: px(c, ox, oy, 32, 32, '#7a5232'); for (let y = 3; y < 32; y += 6) px(c, ox, oy + y, 32, 2, '#5e3e24'); break; // 밭
    case 9: px(c, ox, oy, 32, 32, '#3f8fd0'); px(c, ox, oy + 2, 32, 28, '#9a6a3a'); for (let x = 0; x < 32; x += 6) px(c, ox + x, oy + 2, 1, 28, '#7a4a2a'); px(c, ox, oy + 2, 32, 2, '#6a3a1a'); px(c, ox, oy + 28, 32, 2, '#6a3a1a'); break;
    case 10: grass(); for (let i = 0; i < 5; i++) { const x = 4 + Math.floor(r() * 24), y = 4 + Math.floor(r() * 24); const col = ['#f05a7a', '#f0e05a', '#ffffff', '#a07af0'][Math.floor(r() * 4)]; px(c, ox + x, oy + y, 3, 3, col); px(c, ox + x + 1, oy + y + 1, 1, 1, '#f0c030'); } break;
    case 11: px(c, ox, oy, 32, 32, '#a87a4a'); for (let y = 0; y < 32; y += 8) { px(c, ox, oy + y, 32, 1, '#6a4a2a'); px(c, ox + ((y * 3) % 28), oy + y + 3, 1, 1, '#4a3a2a'); } break; // 부두
    case 12: noise('#3a302a', 30, 0.15); px(c, ox, oy + 26, 32, 6, '#2a221e'); break; // 동굴 벽
    case 13: px(c, ox, oy, 32, 32, '#b5402f'); for (let y = 0; y < 32; y += 6) { px(c, ox, oy + y, 32, 1, '#7a2a1f'); for (let x = (y / 6) % 2 ? 3 : 0; x < 32; x += 6) px(c, ox + x, oy + y + 1, 1, 5, '#8a3020'); } if (variant % 5 === 0) { px(c, ox + 22, oy, 6, 10, '#6a6060'); px(c, ox + 22, oy, 6, 2, '#4a4040'); } break; // 지붕 + 굴뚝
    case 14: drawTile(c, ox, oy, 4, variant); px(c, ox + 9, oy + 6, 14, 26, '#6b4423'); px(c, ox + 10, oy + 7, 12, 25, '#8a5a30'); px(c, ox + 19, oy + 19, 2, 2, '#f0d060'); break; // 문
    case 15: grass(); px(c, ox, oy + 12, 32, 3, '#9a6a3a'); px(c, ox, oy + 20, 32, 3, '#9a6a3a'); for (let x = 2; x < 32; x += 10) px(c, ox + x, oy + 8, 4, 20, '#7a4a2a'); break;
    case 16: drawTile(c, ox, oy, 7, variant); for (let i = 0; i < 4; i++) px(c, ox + 8 + Math.floor(r() * 16), oy + 10 + Math.floor(r() * 12), 2, 2, frame ? '#ffffff' : '#f05a5a'); break; // 광석
    case 17: px(c, ox, oy, 32, 32, '#a8a8a0'); for (let y = 0; y < 32; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < 32; x += 8) { px(c, ox + x, oy + y, 8, 8, shade('#a8a8a0', (r() - 0.5) * 0.12)); px(c, ox + x, oy + y, 8, 1, '#888880'); px(c, ox + x, oy + y, 1, 8, '#888880'); } break;
    case 18: grass(); px(c, ox + 6, oy + 4, 20, 26, '#8a8478'); px(c, ox + 8, oy + 6, 16, 2, '#b0a898'); px(c, ox + 12, oy + 12, 8, 8, '#5aa0c0'); break; // 유적 기둥
    default: grass();
  }
}

/* ---------------- 캐릭터 32x48 (발 = 타일 중심 아래) ---------------- */
export interface CharLook { skin: number; hair: number; hairColor: number; outfit: string; weapon: string | null; shield: boolean; stage: number; armor: string | null; trim: string }
export const CHAR_W = 32, CHAR_H = 48;
export const DIR_ROW = { down: 0, left: 1, right: 2, up: 3 } as const;

export function drawCharacter(c: Ctx, ox: number, oy: number, dir: keyof typeof DIR_ROW, frame: number, L: CharLook) {
  const skin = SKINS[L.skin % SKINS.length]; const hair = HAIR_COLORS[L.hairColor % HAIR_COLORS.length];
  const cloth = L.armor ?? L.outfit; const dark = shade(cloth, -0.18); const light = shade(cloth, 0.12);
  const bob = frame === 0 ? 0 : 1; const legA = frame === 1 ? 2 : frame === 2 ? -2 : 0;
  const y0 = oy + 8 + bob; const cx = ox + 16;
  // 그림자
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(cx, oy + 45, 9, 3, 0, 0, Math.PI * 2); c.fill();
  // 망토 (3차 이상)
  if (L.stage >= 3 && dir !== 'down') px(c, cx - 7, y0 + 15, 14, 18, shade(L.trim, -0.1));
  // 다리
  const side = dir === 'left' || dir === 'right';
  px(c, cx - 5 + (side ? legA : 0), y0 + 27, 4, 9 - (side ? 0 : Math.max(0, legA)), '#3a3040');
  px(c, cx + 1 - (side ? legA : 0), y0 + 27, 4, 9 - (side ? 0 : Math.max(0, -legA)), '#3a3040');
  px(c, cx - 6 + (side ? legA : 0), y0 + 35, 5, 2, '#4a2a1a'); px(c, cx + 1 - (side ? legA : 0), y0 + 35, 5, 2, '#4a2a1a');
  // 몸통
  px(c, cx - 7, y0 + 15, 14, 13, cloth); px(c, cx - 7, y0 + 15, 14, 2, light); px(c, cx - 7, y0 + 25, 14, 2, dark);
  px(c, cx - 7, y0 + 23, 14, 2, '#5a3a20'); px(c, cx - 1, y0 + 23, 2, 2, '#f0d060'); // 벨트
  if (L.stage >= 2) { px(c, cx - 7, y0 + 15, 2, 10, L.trim); px(c, cx + 5, y0 + 15, 2, 10, L.trim); }
  if (L.armor) { px(c, cx - 9, y0 + 14, 4, 4, shade(L.armor, 0.15)); px(c, cx + 5, y0 + 14, 4, 4, shade(L.armor, 0.15)); }
  // 팔
  const armSwing = frame === 1 ? 1 : frame === 2 ? -1 : 0;
  if (dir !== 'right') px(c, cx - 10, y0 + 16 + armSwing, 3, 10, cloth), px(c, cx - 10, y0 + 25 + armSwing, 3, 2, skin);
  if (dir !== 'left') px(c, cx + 7, y0 + 16 - armSwing, 3, 10, cloth), px(c, cx + 7, y0 + 25 - armSwing, 3, 2, skin);
  // 머리
  px(c, cx - 6, y0 + 2, 12, 13, skin); px(c, cx - 6, y0 + 13, 12, 2, shade(skin, -0.1));
  if (dir === 'down') { px(c, cx - 4, y0 + 8, 2, 3, '#20202a'); px(c, cx + 2, y0 + 8, 2, 3, '#20202a'); px(c, cx - 4, y0 + 8, 1, 1, '#ffffff'); px(c, cx + 2, y0 + 8, 1, 1, '#ffffff'); px(c, cx - 1, y0 + 12, 3, 1, '#a05040'); px(c, cx - 6, y0 + 11, 2, 1, '#f0a0a0'); px(c, cx + 4, y0 + 11, 2, 1, '#f0a0a0'); }
  if (dir === 'left') { px(c, cx - 5, y0 + 8, 2, 3, '#20202a'); }
  if (dir === 'right') { px(c, cx + 3, y0 + 8, 2, 3, '#20202a'); }
  // 머리카락 (스타일 6종)
  const hs = L.hair % 6; const hd = shade(hair, -0.15);
  px(c, cx - 7, y0, 14, 5, hair); px(c, cx - 7, y0 + 4, 2, dir === 'up' ? 10 : 5, hair); px(c, cx + 5, y0 + 4, 2, dir === 'up' ? 10 : 5, hair);
  if (dir === 'up') px(c, cx - 6, y0 + 2, 12, 12, hair);
  if (hs === 1) { px(c, cx - 7, y0 + 4, 2, 12, hair); px(c, cx + 5, y0 + 4, 2, 12, hair); if (dir === 'up') px(c, cx - 6, y0 + 12, 12, 6, hd); } // 긴머리
  if (hs === 2) { px(c, cx - 3, y0 - 3, 6, 4, hair); px(c, cx - 1, y0 - 4, 2, 2, hd); } // 상투/번
  if (hs === 3) { for (let i = 0; i < 4; i++) px(c, cx - 7 + i * 4, y0 - 2 - (i % 2), 3, 3, hair); } // 삐죽
  if (hs === 4 && dir !== 'down') { px(c, dir === 'left' ? cx + 5 : cx - 9, y0 + 4, 4, 14, hair); } // 포니테일
  if (hs === 5) { px(c, cx - 7, y0 + 1, 14, 2, hd); px(c, cx - 7, y0 + 4, 14, 2, '#d03030'); } // 머리띠
  if (dir === 'down') px(c, cx - 5, y0 + 4, 10, 2, hd);
  // 4차: 오라 왕관
  if (L.stage >= 4) { px(c, cx - 5, y0 - 4, 10, 2, '#f0d060'); px(c, cx - 5, y0 - 6, 2, 2, '#f0d060'); px(c, cx - 1, y0 - 7, 2, 3, '#f0d060'); px(c, cx + 3, y0 - 6, 2, 2, '#f0d060'); }
  // 무기
  const hx = dir === 'left' ? cx - 11 : cx + 8; const hy = y0 + 24 - (dir === 'left' ? armSwing : -armSwing) * -1;
  drawWeaponHeld(c, hx, hy, L.weapon, dir);
  if (L.shield && dir !== 'right') { const sx = dir === 'left' ? cx + 4 : cx - 13; px(c, sx, y0 + 17, 7, 10, '#7a8aa0'); px(c, sx + 1, y0 + 18, 5, 8, '#a8b8d0'); px(c, sx + 3, y0 + 19, 1, 6, '#f0d060'); }
}

function drawWeaponHeld(c: Ctx, x: number, y: number, w: string | null, dir: string) {
  const flip = dir === 'left' ? -1 : 1;
  switch (w) {
    case 'stick': px(c, x, y - 12, 2, 14, '#8a5a30'); px(c, x, y - 12, 2, 2, '#6a4020'); break;
    case 'sword': px(c, x, y - 16, 2, 14, '#d8e0f0'); px(c, x + (flip > 0 ? 1 : 0), y - 16, 1, 14, '#ffffff'); px(c, x - 2, y - 3, 6, 2, '#c8a040'); px(c, x, y - 1, 2, 3, '#6a4020'); break;
    case 'greatsword': px(c, x - 1, y - 22, 4, 20, '#c0c8d8'); px(c, x, y - 22, 1, 20, '#ffffff'); px(c, x - 3, y - 3, 8, 2, '#a08030'); px(c, x, y - 1, 2, 4, '#6a4020'); break;
    case 'dagger': px(c, x, y - 7, 2, 6, '#e0e8f0'); px(c, x - 1, y - 2, 4, 1, '#a08030'); break;
    case 'axe': px(c, x, y - 14, 2, 16, '#7a4a2a'); px(c, x + 2 * flip - (flip < 0 ? 4 : 0), y - 15, 5, 7, '#b0b8c8'); break;
    case 'spear': px(c, x, y - 26, 2, 28, '#8a6a3a'); px(c, x - 1, y - 30, 4, 5, '#d8e0f0'); break;
    case 'bow': case 'crossbow': c.strokeStyle = '#8a5a30'; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 8, 9, -Math.PI / 2 - 1, -Math.PI / 2 + 1 + Math.PI, flip < 0); c.stroke(); px(c, x, y - 17, 1, 18, '#e0e0e0'); break;
    case 'staff': px(c, x, y - 22, 2, 24, '#6a4a2a'); px(c, x - 2, y - 26, 6, 6, '#9a5af0'); px(c, x - 1, y - 25, 2, 2, '#e0c8ff'); break;
  }
}

/* ---------------- 몬스터 ---------------- */
/** 월드 2 몬스터: 기존 실루엣 + 팔레트 변환 + 고유 디테일 */
const MONSTER_VARIANT: Record<string, [string, string]> = {
  crystal_slime: ['slime', 'hue-rotate(80deg) saturate(1.4) brightness(1.1)'],
  wolf: ['wolf', ''],
  bandit: ['goblin_elite', 'hue-rotate(200deg) saturate(0.9)'],
  crystal_golem: ['golem', 'sepia(1) hue-rotate(160deg) saturate(2.6) brightness(1.15)'],
  crystal_guardian: ['golem_boss', 'sepia(1) hue-rotate(175deg) saturate(3) brightness(1.2)'],
};
export function drawMonster(c: Ctx, ox: number, oy: number, type: string, frame: number, size: number) {
  const v = MONSTER_VARIANT[type];
  if (v && v[0] !== type && v[0] !== 'wolf') {
    c.save(); if (v[1]) c.filter = v[1]; drawMonster(c, ox, oy, v[0], frame, size); c.restore();
    const S = 32 * size, cx = ox + S / 2, by = oy + S - 4, b = frame % 2;
    if (type.startsWith('crystal')) for (let i = 0; i < 3 + size * 2; i++) { const x = cx - S * 0.3 + ((i * 11) % Math.floor(S * 0.6)), y = by - S * 0.62 + ((i * 7) % Math.floor(S * 0.35)) - b; px(c, x, y, 2, 4 + (i % 3), i % 2 ? '#e8fbff' : '#9fe6ff'); px(c, x, y, 1, 1, '#ffffff'); }
    if (type === 'crystal_guardian') { px(c, cx - 3, by - S + 6 - b, 6, 10, '#bff4ff'); px(c, cx - 1, by - S + 2 - b, 2, 4, '#ffffff'); }
    if (type === 'bandit') { px(c, cx - 7, by - 24 + b, 14, 3, '#2a1a30'); }
    return;
  }
  if (type === 'wolf') {
    const S = 32 * size, cx = ox + S / 2, by = oy + S - 4, b = frame % 2, y = by - 18 + b;
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(cx, by + 1, S * 0.32, S * 0.09, 0, 0, Math.PI * 2); c.fill();
    for (const lx of [-9, -4, 3, 8]) px(c, cx + lx, y + 8, 3, 10 - (lx === -4 || lx === 8 ? b : 0), '#8a92a2');
    px(c, cx - 12, y, 22, 10, '#c0c8d8'); px(c, cx - 12, y, 22, 3, '#e0e6f0'); px(c, cx - 17, y - 2 + b, 6, 3, '#c0c8d8');
    px(c, cx + 7, y - 7, 11, 9, '#c8d0e0'); px(c, cx + 8, y - 10, 3, 4, '#a0a8b8'); px(c, cx + 14, y - 10, 3, 4, '#a0a8b8');
    px(c, cx + 15, y - 1, 5, 3, '#9aa2b2'); px(c, cx + 19, y - 1, 1, 1, '#202020'); px(c, cx + 13, y - 5, 2, 2, '#40d0ff'); px(c, cx + 16, y + 2, 1, 2, '#ffffff');
    return;
  }
  const S = 32 * size; const cx = ox + S / 2; const by = oy + S - 4; const b = frame % 2;
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(cx, by + 1, S * 0.32, S * 0.09, 0, 0, Math.PI * 2); c.fill();
  const eyes = (x: number, y: number, gap: number, col = '#202020') => { px(c, x - gap, y, 3, 3, '#ffffff'); px(c, x + gap - 3, y, 3, 3, '#ffffff'); px(c, x - gap + 1, y + 1, 2, 2, col); px(c, x + gap - 2, y + 1, 2, 2, col); };
  switch (type) {
    case 'slime': { const h = 16 - b * 2, w = 22 + b * 2; c.fillStyle = '#3fa84f'; c.beginPath(); c.ellipse(cx, by - h / 2, w / 2, h / 2 + 2, 0, Math.PI, 0); c.fill(); px(c, cx - w / 2, by - h / 2, w, h / 2, '#3fa84f'); c.fillStyle = '#6ad47a'; c.beginPath(); c.ellipse(cx, by - h / 2 - 2, w / 2 - 3, h / 2 - 2, 0, Math.PI, 0); c.fill(); px(c, cx - 6, by - h + 2, 4, 3, '#c8f8d0'); eyes(cx, by - h / 2 - 2, 6); break; }
    case 'zombie': { const y = by - 30 + b; px(c, cx - 6, y + 22, 4, 8, '#3a3a50'); px(c, cx + 2, y + 22, 4, 8, '#3a3a50'); px(c, cx - 7, y + 10, 14, 13, '#6a7a8a'); px(c, cx - 5, y + 14, 3, 4, '#4a5a3a'); px(c, cx - 14, y + 12, 7, 3, '#7aa060'); px(c, cx + 7, y + 12 + b, 7, 3, '#7aa060'); px(c, cx - 6, y, 12, 11, '#7aa060'); px(c, cx - 6, y, 12, 3, '#3a4a2a'); px(c, cx - 4, y + 4, 3, 3, '#f0e040'); px(c, cx + 1, y + 4, 3, 3, '#f0e040'); px(c, cx - 3, y + 8, 6, 1, '#3a2020'); break; }
    case 'cow': case 'pig': case 'sheep': {
      const body = type === 'cow' ? '#f4f4f0' : type === 'pig' ? '#f4a6b4' : '#fafaf0'; const y = by - 18 + b;
      for (const lx of [-9, -4, 3, 8]) px(c, cx + lx, y + 10, 3, 8, type === 'sheep' ? '#3a3a3a' : shade(body, -0.25));
      if (type === 'sheep') { for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ececdf'; c.beginPath(); c.arc(cx - 9 + i * 3, y + 4 + (i % 2) * 3, 5, 0, Math.PI * 2); c.fill(); } }
      else px(c, cx - 11, y, 22, 12, body);
      if (type === 'cow') { px(c, cx - 6, y + 2, 6, 5, '#2a2a2a'); px(c, cx + 4, y + 5, 5, 4, '#2a2a2a'); }
      px(c, cx + 9, y - 5, 9, 9, type === 'sheep' ? '#3a3a3a' : body); px(c, cx + 14, y - 3, 2, 2, '#101010');
      if (type === 'pig') { px(c, cx + 15, y, 4, 3, '#e07a90'); px(c, cx + 16, y + 1, 1, 1, '#802030'); }
      if (type === 'cow') { px(c, cx + 9, y - 8, 2, 3, '#e0d0a0'); px(c, cx + 16, y - 8, 2, 3, '#e0d0a0'); px(c, cx + 14, y + 1, 4, 3, '#f0b0b0'); }
      break;
    }
    case 'piranha': { const y = by - 16 + b; c.fillStyle = '#c84040'; c.beginPath(); c.ellipse(cx, y, 12, 8, 0, 0, Math.PI * 2); c.fill(); px(c, cx - 18, y - 5, 6, 10, '#a03030'); px(c, cx - 4, y - 12, 8, 5, '#a03030'); px(c, cx + 3, y - 3, 3, 3, '#f0f040'); for (let i = 0; i < 4; i++) px(c, cx + 4 + i * 2, y + 3, 1, 2, '#ffffff'); px(c, cx - 8, y + 2, 10, 4, '#e08080'); break; }
    case 'goblin': case 'goblin_elite': {
      const elite = type === 'goblin_elite'; const skin = elite ? '#4a8a32' : '#6ab04a'; const y = by - 28 + b;
      px(c, cx - 5, y + 20, 4, 8, '#5a3a20'); px(c, cx + 1, y + 20, 4, 8, '#5a3a20');
      px(c, cx - 7, y + 10, 14, 11, elite ? '#707888' : '#8a6a3a'); if (elite) { px(c, cx - 9, y + 9, 4, 4, '#a0a8b8'); px(c, cx + 5, y + 9, 4, 4, '#a0a8b8'); }
      px(c, cx - 6, y, 12, 11, skin); px(c, cx - 11, y + 2, 5, 3, skin); px(c, cx + 6, y + 2, 5, 3, skin);
      px(c, cx - 4, y + 4, 3, 2, '#f04040'); px(c, cx + 1, y + 4, 3, 2, '#f04040'); px(c, cx - 3, y + 8, 6, 1, '#202020'); px(c, cx - 2, y + 9, 1, 1, '#ffffff'); px(c, cx + 1, y + 9, 1, 1, '#ffffff');
      if (elite) { px(c, cx - 6, y - 3, 12, 4, '#808898'); px(c, cx - 1, y - 6, 2, 3, '#d03030'); px(c, cx + 9, y - 2, 2, 20, '#7a4a2a'); px(c, cx + 7, y - 6, 6, 6, '#b0b8c8'); }
      else { px(c, cx + 9, y + 4, 3, 16, '#6a4020'); px(c, cx + 8, y + 2, 5, 4, '#8a5a30'); }
      break;
    }
    case 'golem': case 'golem_boss': {
      const boss = type === 'golem_boss'; const k = boss ? 2 : 1; const y = by - 30 * k + b; const st = boss ? '#6a5a4a' : '#8a8070'; const hi = shade(st, 0.15);
      px(c, cx - 9 * k, y + 22 * k, 6 * k, 8 * k, shade(st, -0.1)); px(c, cx + 3 * k, y + 22 * k, 6 * k, 8 * k, shade(st, -0.1));
      px(c, cx - 11 * k, y + 8 * k, 22 * k, 15 * k, st); px(c, cx - 11 * k, y + 8 * k, 22 * k, 2 * k, hi);
      px(c, cx - 16 * k, y + 9 * k, 5 * k, 14 * k, st); px(c, cx + 11 * k, y + 9 * k, 5 * k, 14 * k, st); px(c, cx - 17 * k, y + 21 * k, 7 * k, 5 * k, hi); px(c, cx + 10 * k, y + 21 * k, 7 * k, 5 * k, hi);
      px(c, cx - 6 * k, y, 12 * k, 9 * k, st); px(c, cx - 4 * k, y + 3 * k, 3 * k, 2 * k, boss ? '#f04020' : '#40e0f0'); px(c, cx + 1 * k, y + 3 * k, 3 * k, 2 * k, boss ? '#f04020' : '#40e0f0');
      px(c, cx - 3 * k, y + 13 * k, 6 * k, 5 * k, boss ? (b ? '#ff6030' : '#f0a020') : '#3a8aa0'); // 코어
      for (let i = 0; i < 6 * k; i++) px(c, cx - 10 * k + ((i * 7) % (20 * k)), y + 10 * k + ((i * 5) % (12 * k)), 2, 1, shade(st, -0.2));
      if (boss) { px(c, cx - 8 * k, y - 3 * k, 3 * k, 4 * k, '#4a4038'); px(c, cx + 5 * k, y - 3 * k, 3 * k, 4 * k, '#4a4038'); }
      break;
    }
  }
}

/* ---------------- NPC 초상화 (48x48) ---------------- */
export function drawPortrait(c: Ctx, ox: number, oy: number, color: string, seed: number) {
  const r = seeded(seed); const skin = SKINS[Math.floor(r() * SKINS.length)]; const hair = HAIR_COLORS[Math.floor(r() * HAIR_COLORS.length)];
  px(c, ox, oy, 48, 48, '#2a2238'); px(c, ox + 8, oy + 34, 32, 14, color); px(c, ox + 14, oy + 10, 20, 24, skin);
  px(c, ox + 12, oy + 6, 24, 8, hair); px(c, ox + 12, oy + 10, 3, 14 + Math.floor(r() * 8), hair); px(c, ox + 33, oy + 10, 3, 14, hair);
  px(c, ox + 18, oy + 19, 3, 3, '#202020'); px(c, ox + 27, oy + 19, 3, 3, '#202020'); px(c, ox + 21, oy + 28, 6, 1, '#904040');
  if (r() < 0.5) px(c, ox + 16, oy + 26, 16, 6, shade(hair, -0.1)); // 수염
}

/* ---------------- 아이템 아이콘 16x16 ---------------- */
export function drawIcon(c: Ctx, ox: number, oy: number, kind: string, color: string) {
  const m = shade(color, 0.25);
  switch (kind) {
    case 'sword': case 'stick': for (let i = 0; i < 10; i++) px(c, ox + 4 + i, oy + 11 - i, 2, 2, kind === 'stick' ? '#8a5a30' : '#d8e0f0'); px(c, ox + 2, oy + 10, 5, 2, '#c8a040'); px(c, ox + 2, oy + 12, 2, 3, '#6a4020'); break;
    case 'greatsword': for (let i = 0; i < 11; i++) px(c, ox + 3 + i, oy + 12 - i, 3, 3, '#c0c8d8'); px(c, ox + 1, oy + 11, 6, 2, color); break;
    case 'dagger': for (let i = 0; i < 6; i++) px(c, ox + 7 + i, oy + 8 - i, 2, 2, '#e0e8f0'); px(c, ox + 4, oy + 10, 4, 2, color); break;
    case 'axe': for (let i = 0; i < 12; i++) px(c, ox + 3 + i, oy + 14 - i, 1, 1, '#7a4a2a'); px(c, ox + 9, oy + 1, 6, 7, m); break;
    case 'spear': for (let i = 0; i < 12; i++) px(c, ox + 2 + i, oy + 14 - i, 1, 1, '#8a6a3a'); px(c, ox + 12, oy, 4, 4, '#d8e0f0'); break;
    case 'bow': case 'crossbow': c.strokeStyle = '#8a5a30'; c.lineWidth = 2; c.beginPath(); c.arc(ox + 4, oy + 8, 7, -1.3, 1.3); c.stroke(); px(c, ox + 6, oy + 1, 1, 14, '#e0e0e0'); break;
    case 'staff': for (let i = 0; i < 11; i++) px(c, ox + 3 + i, oy + 15 - i, 1, 1, '#6a4a2a'); px(c, ox + 11, oy + 1, 4, 4, color); break;
    case 'shield': px(c, ox + 3, oy + 2, 10, 9, color); px(c, ox + 5, oy + 11, 6, 2, color); px(c, ox + 7, oy + 13, 2, 1, color); px(c, ox + 7, oy + 3, 2, 8, '#f0d060'); break;
    case 'armor': px(c, ox + 3, oy + 3, 10, 11, color); px(c, ox + 1, oy + 3, 3, 4, m); px(c, ox + 12, oy + 3, 3, 4, m); px(c, ox + 6, oy + 3, 4, 2, '#2a2238'); break;
    case 'fish': c.fillStyle = color; c.beginPath(); c.ellipse(ox + 8, oy + 8, 6, 3.5, 0, 0, Math.PI * 2); c.fill(); px(c, ox + 1, oy + 5, 2, 6, color); px(c, ox + 11, oy + 7, 1, 1, '#000'); break;
    case 'potion': px(c, ox + 6, oy + 1, 4, 3, '#c8b090'); px(c, ox + 4, oy + 4, 8, 10, color); px(c, ox + 5, oy + 5, 2, 3, '#ffffff'); break;
    case 'food': c.fillStyle = '#e8e8e0'; c.beginPath(); c.ellipse(ox + 8, oy + 11, 7, 3, 0, 0, Math.PI * 2); c.fill(); px(c, ox + 4, oy + 6, 8, 5, color); break;
    case 'seed': for (let i = 0; i < 4; i++) px(c, ox + 4 + (i % 2) * 5, oy + 5 + Math.floor(i / 2) * 5, 3, 3, '#a08040'); break;
    case 'rod': for (let i = 0; i < 13; i++) px(c, ox + 1 + i, oy + 14 - i, 1, 1, '#8a5a30'); px(c, ox + 14, oy + 2, 1, 10, '#e0e0e0'); px(c, ox + 13, oy + 12, 3, 2, '#f04040'); break;
    default: c.fillStyle = color; c.beginPath(); c.arc(ox + 8, oy + 8, 5, 0, Math.PI * 2); c.fill(); px(c, ox + 6, oy + 5, 2, 2, '#ffffff');
  }
}

/* ---------------- VFX 32x32 x 4 프레임 ---------------- */
export const VFX_KINDS = ['slash', 'heavy', 'fire', 'ice', 'bolt', 'poison', 'heal', 'shield', 'summon', 'shadow', 'rift', 'gravity', 'star', 'soul', 'rune', 'shock', 'awaken', 'crit'] as const;
export function drawVfx(c: Ctx, ox: number, oy: number, kind: string, f: number) {
  const cx = ox + 16, cy = oy + 16; const t = (f + 1) / 4; const a = 1 - f * 0.22;
  c.globalAlpha = a;
  const ring = (col: string, rr: number, w = 2) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.stroke(); };
  const sparks = (col: string, n: number, dist: number) => { for (let i = 0; i < n; i++) { const an = (i / n) * Math.PI * 2 + f * 0.3; px(c, Math.round(cx + Math.cos(an) * dist) - 1, Math.round(cy + Math.sin(an) * dist) - 1, 2, 2, col); } };
  switch (kind) {
    case 'slash': c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.arc(cx - 4, cy + 4, 14, -1.6 + t, -0.2 + t); c.stroke(); break;
    case 'heavy': c.strokeStyle = '#ffe080'; c.lineWidth = 5; c.beginPath(); c.arc(cx - 2, cy + 2, 13, -2 + t, 0.3 + t); c.stroke(); sparks('#ffffff', 6, 6 + f * 3); break;
    case 'fire': for (let i = 0; i < 8; i++) { const r = 3 + ((i * 5 + f * 3) % 7); c.fillStyle = ['#ff3010', '#ff8020', '#ffd040'][i % 3]; c.beginPath(); c.arc(cx + Math.cos(i) * f * 3, cy - f * 2 + Math.sin(i * 2) * 4, r, 0, Math.PI * 2); c.fill(); } break;
    case 'ice': for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2; c.strokeStyle = '#c8f0ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(an) * (5 + f * 3), cy + Math.sin(an) * (5 + f * 3)); c.stroke(); } px(c, cx - 2, cy - 2, 4, 4, '#ffffff'); break;
    case 'bolt': c.strokeStyle = f % 2 ? '#ffffff' : '#fff060'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + 4, oy); c.lineTo(cx - 3, cy - 2); c.lineTo(cx + 3, cy); c.lineTo(cx - 4, oy + 31); c.stroke(); break;
    case 'poison': for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#80e040' : '#a040c0'; c.beginPath(); c.arc(cx - 8 + i * 3, cy + 6 - f * 3 - (i % 3) * 3, 2 + (i % 2), 0, Math.PI * 2); c.fill(); } break;
    case 'heal': for (let i = 0; i < 5; i++) { const x = ox + 6 + i * 5, y = oy + 26 - f * 5 - (i % 2) * 4; px(c, x, y - 2, 2, 6, '#60ff80'); px(c, x - 2, y, 6, 2, '#60ff80'); } break;
    case 'shield': ring('#80c0ff', 10 + f, 3); ring('#ffffff', 8 + f, 1); break;
    case 'summon': ring('#a060ff', 4 + f * 3); sparks('#e0c0ff', 8, 4 + f * 3); break;
    case 'shadow': for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(40,20,60,0.8)'; c.beginPath(); c.arc(cx - 8 + i * 4, cy + Math.sin(i + f) * 6, 5, 0, Math.PI * 2); c.fill(); } break;
    case 'rift': c.fillStyle = '#100030'; c.beginPath(); c.ellipse(cx, cy, 3 + f, 12, 0.5, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#60f0ff'; c.lineWidth = 2; c.stroke(); sparks('#ff60ff', 6, 8 + f * 2); break;
    case 'gravity': ring('#6040a0', 14 - f * 3, 3); ring('#202040', 10 - f * 2, 2); px(c, cx - 2, cy - 2, 4, 4, '#000000'); break;
    case 'star': sparks('#fff0a0', 8, 4 + f * 3); px(c, cx - 1, cy - 5, 2, 10, '#ffffff'); px(c, cx - 5, cy - 1, 10, 2, '#ffffff'); break;
    case 'soul': for (let i = 0; i < 4; i++) { c.fillStyle = '#80e0ff'; c.beginPath(); c.arc(cx + Math.cos(i * 1.6 + f) * (12 - f * 3), cy + Math.sin(i * 1.6 + f) * (12 - f * 3), 2.5, 0, Math.PI * 2); c.fill(); } break;
    case 'rune': ring('#40a0ff', 12); c.strokeStyle = '#a0e0ff'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2 + f * 0.4; c.lineTo(cx + Math.cos(an) * 12, cy + Math.sin(an) * 12); } c.closePath(); c.stroke(); break;
    case 'shock': ring('#c8a070', 4 + f * 4, 4); sparks('#8a7060', 10, 6 + f * 4); break;
    case 'awaken': ring('#ffd040', 4 + f * 4, 3); ring('#ffffff', 2 + f * 3, 1); sparks('#ffe080', 12, 10 + f); break;
    case 'crit': c.fillStyle = '#ff4040'; for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(an) * (8 + f * 2), cy + Math.sin(an) * (8 + f * 2)); c.lineTo(cx + Math.cos(an + 0.2) * 4, cy + Math.sin(an + 0.2) * 4); c.fill(); } break;
  }
  c.globalAlpha = 1;
}
