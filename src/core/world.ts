// 월드 1 "시작의 대륙" 공유 격자 맵. 서버와 클라이언트가 같은 결정론적 생성 함수를 사용한다.
export const W = 96;
/** 월드 2 시작 x (해협 64~65, 그 동쪽 세레스 왕국) */
export const W2_X = 64;
export const worldOf = (x: number) => (x >= W2_X ? 2 : 1);
export const H = 44;

export const enum T {
  GRASS = 0, PATH = 1, WATER = 2, TREE = 3, WALL = 4, SAND = 5, CAVE = 6, ROCK = 7, SOIL = 8, BRIDGE = 9,
  FLOWER = 10, DOCK = 11, CAVEWALL = 12, ROOF = 13, DOOR = 14, FENCE = 15, ORE = 16, STONE = 17, RUIN = 18, RIVER = 19,
}
export const BLOCKING = new Set<number>([T.WATER, T.TREE, T.WALL, T.ROCK, T.CAVEWALL, T.ROOF, T.FENCE, T.ORE, T.RIVER, T.RUIN]);

export interface NPC { id: string; name: string; x: number; y: number; role: 'chief' | 'shop' | 'cook' | 'trainer' | 'harbor' | 'inn' | 'smith' | 'guild' | 'farm' | 'stylist' | 'market' | 'fisher'; shop?: string; lines: string[]; color: string }
export interface Region { name: string; x0: number; y0: number; x1: number; y1: number }

function hash(x: number, y: number) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

export const REGIONS: Region[] = [
  { name: '시작의 초원', x0: 1, y0: 27, x1: 15, y1: 42 },
  { name: '스타터 마을', x0: 17, y0: 12, x1: 37, y1: 29 },
  { name: '푸른 초원', x0: 1, y0: 1, x1: 16, y1: 26 },
  { name: '깊은 숲', x0: 38, y0: 1, x1: 62, y1: 15 },
  { name: '고블린 동굴', x0: 41, y0: 17, x1: 62, y1: 32 },
  { name: '농장', x0: 17, y0: 1, x1: 37, y1: 11 },
  { name: '해안가', x0: 16, y0: 33, x1: 62, y1: 36 },
  { name: '바다', x0: 16, y0: 37, x1: 62, y1: 43 },
  { name: '항구', x0: 28, y0: 33, x1: 33, y1: 41 },
  { name: '세레스 항구', x0: 66, y0: 33, x1: 74, y1: 42 },
  { name: '세레스 왕도', x0: 66, y0: 21, x1: 80, y1: 32 },
  { name: '수정 평원', x0: 66, y0: 1, x1: 94, y1: 20 },
  { name: '수정 동굴', x0: 81, y0: 21, x1: 94, y1: 42 },
  { name: '세레스 해안', x0: 66, y0: 33, x1: 80, y1: 42 },
];

export function regionAt(x: number, y: number): string {
  // 항구 우선
  const order = [8, 9, 10, 11, 12, 13, 0, 1, 2, 3, 4, 5, 6, 7];
  for (const i of order) { const r = REGIONS[i]; if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return r.name; }
  return '시작의 대륙';
}

function build(): number[] {
  const m = new Array(W * H).fill(T.GRASS);
  const set = (x: number, y: number, t: number) => { if (x >= 0 && y >= 0 && x < W && y < H) m[y * W + x] = t; };
  const rect = (x0: number, y0: number, x1: number, y1: number, t: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, t); };
  // 외곽 나무
  for (let x = 0; x < W; x++) { set(x, 0, T.TREE); set(x, H - 1, T.WATER); }
  for (let y = 0; y < H; y++) { set(0, y, T.TREE); set(63, y, T.TREE); set(W - 1, y, T.TREE); }
  // 꽃 / 장식 (초원)
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (hash(x, y) < 0.07) set(x, y, T.FLOWER);
  // 바다 & 해안
  rect(16, 37, 62, 42, T.WATER);
  rect(16, 34, 62, 36, T.SAND);
  rect(1, 41, 15, 42, T.WATER);
  // 항구 부두
  rect(29, 34, 31, 40, T.DOCK);
  // 강 (마을 동쪽 숲-해안 사이) + 다리
  for (let y = 16; y <= 33; y++) set(39, y, T.RIVER);
  set(39, 22, T.BRIDGE); set(39, 30, T.BRIDGE);
  // 깊은 숲
  for (let y = 1; y <= 15; y++) for (let x = 38; x <= 62; x++) if (hash(x * 3, y * 7) < 0.33) set(x, y, T.TREE);
  for (let x = 37; x <= 62; x++) set(x, 8, T.PATH);
  for (let y = 1; y <= 15; y++) set(50, y, T.PATH);
  // 고블린 동굴
  rect(41, 17, 62, 32, T.CAVEWALL);
  rect(42, 18, 61, 31, T.CAVE);
  for (let y = 18; y <= 31; y++) for (let x = 42; x <= 61; x++) { const h = hash(x * 5, y * 11); if (h < 0.08) set(x, y, T.ROCK); else if (h < 0.12) set(x, y, T.ORE); }
  rect(41, 21, 41, 23, T.CAVE); // 입구
  for (let x = 40; x <= 60; x++) set(x, 22, T.CAVE); // 중앙 통로
  for (let y = 18; y <= 31; y++) set(52, y, T.CAVE); // 갈림길
  rect(55, 25, 60, 30, T.CAVE); // 보스방
  rect(54, 24, 54, 31, T.CAVEWALL); set(54, 27, T.CAVE); // 보스방 벽 + 문
  // 농장
  rect(17, 1, 37, 11, T.GRASS);
  for (let x = 17; x <= 37; x++) { set(x, 1, T.FENCE); }
  rect(20, 3, 34, 8, T.SOIL);
  for (let x = 20; x <= 34; x++) set(x, 5, T.PATH);
  // 마을: 돌길 광장 + 건물
  rect(17, 12, 37, 29, T.GRASS);
  rect(18, 20, 36, 21, T.STONE);
  rect(26, 13, 27, 33, T.STONE);
  for (let x = 1; x <= 40; x++) if (m[21 * W + x] === T.GRASS || m[21 * W + x] === T.FLOWER) set(x, 21, T.PATH);
  for (let y = 9; y <= 12; y++) set(27, y, T.PATH);
  for (let x = 8; x <= 17; x++) set(x, 33, T.PATH);
  for (let y = 21; y <= 33; y++) set(8, y, T.PATH);
  // 건물: [x,y] 좌상단, 4x3 (지붕 2줄 + 벽 1줄, 가운데 문)
  for (const [bx, by] of BUILDINGS) { rect(bx, by, bx + 3, by + 1, T.ROOF); rect(bx, by + 2, bx + 3, by + 2, T.WALL); set(bx + 1, by + 2, T.DOOR); set(bx + 2, by + 2, T.WALL); }
  // 고대 유적 (숲 깊은 곳)
  rect(58, 2, 61, 4, T.GRASS); set(58, 2, T.RUIN); set(61, 2, T.RUIN); set(58, 4, T.RUIN); set(61, 4, T.RUIN);
  // 시작의 초원 출발지 정리
  rect(4, 30, 10, 36, T.GRASS); rect(5, 33, 9, 33, T.PATH);
  buildSeres(set, rect);
  return m;
}

type SetFn = (x: number, y: number, t: number) => void;
type RectFn = (x0: number, y0: number, x1: number, y1: number, t: number) => void;
/** 월드 2: 세레스 왕국 — 해협으로 대륙과 분리, 항로로만 이동 */
function buildSeres(set: SetFn, rect: RectFn) {
  rect(64, 0, 65, H - 1, T.WATER);
  rect(66, 1, 94, 42, T.GRASS);
  for (let y = 1; y <= 42; y++) for (let x = 66; x <= 94; x++) if (hash(x * 13, y * 3) < 0.06) set(x, y, T.FLOWER);
  for (let y = 1; y <= 19; y++) for (let x = 66; x <= 94; x++) { const h = hash(x * 7, y * 17); if (h < 0.05) set(x, y, T.ORE); else if (h < 0.13) set(x, y, T.TREE); }
  for (let x = 66; x <= 94; x++) set(x, 10, T.PATH);
  for (let y = 1; y <= 21; y++) set(73, y, T.PATH);
  set(88, 3, T.RUIN); set(92, 3, T.RUIN); set(88, 6, T.RUIN); set(92, 6, T.RUIN);
  rect(66, 37, 94, 42, T.WATER); rect(66, 33, 80, 36, T.SAND); rect(68, 34, 70, 40, T.DOCK);
  rect(66, 21, 80, 32, T.GRASS); rect(66, 26, 80, 27, T.STONE); rect(73, 21, 74, 33, T.STONE);
  for (const [bx, by] of SERES_BUILDINGS) { rect(bx, by, bx + 3, by + 1, T.ROOF); rect(bx, by + 2, bx + 3, by + 2, T.WALL); set(bx + 1, by + 2, T.DOOR); }
  rect(81, 21, 94, 42, T.CAVEWALL); rect(82, 22, 93, 41, T.CAVE);
  for (let y = 22; y <= 41; y++) for (let x = 82; x <= 93; x++) { const h = hash(x * 19, y * 5); if (h < 0.07) set(x, y, T.ROCK); else if (h < 0.13) set(x, y, T.ORE); }
  for (let x = 80; x <= 92; x++) set(x, 26, T.CAVE);
  for (let y = 22; y <= 41; y++) set(87, y, T.CAVE);
  rect(88, 34, 93, 40, T.CAVE); rect(88, 33, 93, 33, T.CAVEWALL); set(90, 33, T.CAVE);
}
export const SERES_BUILDINGS: [number, number][] = [[67, 22], [76, 22], [67, 28], [76, 28]];
export const SERES_DOCK = { x: 69, y: 33 };
export const HOME_DOCK = { x: 31, y: 33 };

export const BUILDINGS: [number, number][] = [
  [18, 13], [23, 13], [29, 13], [33, 13], // 이장, 무기(검/활/창), 방어구, 잡화
  [18, 23], [22, 23], [29, 23], [33, 23], // 요리사, 대장간, 길드, 여관
  [18, 17], [33, 17], // 훈련소, 거래소
];

export const MAP: number[] = build();
export const tileAt = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? T.WALL : MAP[y * W + x]);
export const isWalkable = (x: number, y: number) => !BLOCKING.has(tileAt(x, y));

const n = (id: string, name: string, x: number, y: number, role: NPC['role'], color: string, lines: string[], shop?: string): NPC => ({ id, name, x, y, role, color, lines, shop });
export const NPCS: NPC[] = [
  n('chief', '마을이장 오르벤', 19, 16, 'chief', '#c8a070', ['어서 오게, 모험가여. 이 마을은 시작의 대륙의 심장이지.', '서쪽은 푸른 초원, 북쪽은 농장, 동쪽 강 너머엔 깊은 숲과 고블린 동굴이 있네.', '남쪽 항구에서 레벨 10, 골렘 보스 처치, 200G를 갖추면 세레스 왕국으로 갈 수 있다네.']),
  n('smith_sword', '검 상인 브란', 24, 16, 'shop', '#a0a0b0', ['날 선 검이 필요한가?'], 'sword'),
  n('smith_bow', '활 상인 리엔', 23, 17, 'shop', '#70a060', ['바람을 읽는 활이 있지.'], 'bow'),
  n('smith_spear', '창 상인 토르크', 25, 17, 'shop', '#b08040', ['긴 창은 거리를 지배한다.'], 'spear'),
  n('armor', '방어구 상인 헬가', 30, 16, 'shop', '#8090a0', ['튼튼한 갑옷이 목숨을 지켜준다네.'], 'armor'),
  n('shield', '방패 상인 갈린', 31, 17, 'shop', '#708090', ['방패 하나면 든든하지.'], 'shield'),
  n('general', '잡화상 미나', 34, 16, 'shop', '#e0b060', ['물약, 씨앗, 낚싯대 다 있어요!'], 'general'),
  n('cook', '요리사 포포', 19, 26, 'cook', '#f0d0a0', ['재료를 가져오면 맛있는 요리를 해줄게!']),
  n('blacksmith', '대장장이 두린', 23, 26, 'smith', '#c05030', ['도끼, 단검, 대검, 스태프도 다룬다네.'], 'axe'),
  n('blacksmith2', '견습 대장장이 루카', 24, 27, 'shop', '#c07050', ['단검과 대검을 팝니다!'], 'dagger'),
  n('magicshop', '마법상 셀린', 25, 27, 'shop', '#9060c0', ['마력이 깃든 스태프를 보세요.'], 'staff'),
  n('greatsword', '대검 상인 바르크', 22, 27, 'shop', '#906040', ['무거울수록 강하지!'], 'greatsword'),
  n('guild', '모험가 길드 마스터 레아', 30, 26, 'guild', '#5080c0', ['길드에서는 퀘스트와 도감을 확인할 수 있어요.']),
  n('inn', '여관 주인 할로', 34, 26, 'inn', '#d09060', ['푹 쉬어가게. HP와 MP를 모두 회복시켜주지 (10G).']),
  n('trainer', '직업 훈련관 카이렌', 19, 20, 'trainer', '#b04040', ['레벨 5가 되면 직업을 선택할 수 있다.', '전직은 2차(Lv15), 3차(Lv30), 4차(Lv45)까지 있지.']),
  n('market', '거래소 관리인 페트라', 34, 20, 'market', '#c0a040', ['거래소는 다음 업데이트에서 열립니다.']),
  n('stylist', '미용사 아이라', 31, 21, 'stylist', '#f080a0', ['머리 스타일을 바꿔볼래요?']),
  n('farmer', '농부 그레고', 27, 10, 'farm', '#80a040', ['씨앗을 심으면 서버 시간 기준으로 자라지. 접속하지 않아도 말이야.']),
  n('harbor', '항구 관리인 마르코', 32, 35, 'harbor', '#4070a0', ['세레스 왕국행 배는 레벨 10, 골렘 보스 처치, 200G가 필요하오.']),
  n('fisher', '낚시꾼 노인 하몬', 28, 35, 'fisher', '#6080a0', ['물가 옆에서 낚시를 해보게. 가위바위보로 물고기와 겨루는 거야.']),
  n('seres_harbor', '세레스 항만장 이솔데', 71, 34, 'harbor', '#3a7ab0', ['시작의 대륙으로 돌아가는 배도 여기서 탈 수 있어요.']),
  n('seres_inn', '세레스 여관 주인 베로나', 77, 25, 'inn', '#d08a70', ['수정 동굴에서 다쳤다면 쉬어가요 (10G).']),
  n('seres_shop', '왕실 상인 아드리안', 68, 25, 'shop', '#c0a050', ['왕실 보급품입니다.'], 'general'),
  n('seres_smith', '왕실 대장장이 오스윈', 77, 32, 'shop', '#a06040', ['세레스 강철은 단단하지.'], 'sword'),
  n('seres_knight', '왕국 기사 세실리아', 74, 20, 'chief', '#7080c0', ['북쪽 수정 평원엔 수정 슬라임과 늑대가, 동쪽 동굴엔 수정 골렘이 있어요.', '동굴 최심부의 "수정의 수호자"를 쓰러뜨리면 마그마 황무지 항로가 열립니다.']),
  n('hidden_novice', '수상한 연구자 ???', 60, 3, 'trainer', '#808080', ['자네... 초보자를 넘어선 "초초보자"의 길에 관심 있나? 슬라임 30마리를 처치하면 알려주지.']),
];
export const NPC_TILES = new Set(NPCS.map((p) => p.y * W + p.x));

export interface Spawn { type: string; x: number; y: number }
export const SPAWNS: Spawn[] = [
  // 월드 2 — 수정 평원
  { type: 'crystal_slime', x: 70, y: 5 }, { type: 'crystal_slime', x: 80, y: 13 }, { type: 'wolf', x: 77, y: 7 }, { type: 'wolf', x: 86, y: 15 }, { type: 'bandit', x: 90, y: 9 }, { type: 'crystal_slime', x: 68, y: 16 }, { type: 'wolf', x: 83, y: 3 },
  // 월드 2 — 수정 동굴
  { type: 'crystal_golem', x: 84, y: 24 }, { type: 'bandit', x: 90, y: 26 }, { type: 'crystal_golem', x: 85, y: 31 }, { type: 'crystal_golem', x: 91, y: 29 },
  { type: 'crystal_guardian', x: 90, y: 37 },
  // 시작의 초원 (튜토리얼)
  { type: 'slime', x: 9, y: 31 }, { type: 'slime', x: 4, y: 37 }, { type: 'slime', x: 12, y: 35 }, { type: 'slime', x: 11, y: 29 },
  // 푸른 초원
  { type: 'slime', x: 5, y: 5 }, { type: 'zombie', x: 10, y: 8 }, { type: 'cow', x: 4, y: 14 }, { type: 'zombie', x: 13, y: 17 }, { type: 'slime', x: 7, y: 22 }, { type: 'cow', x: 12, y: 3 },
  // 깊은 숲
  { type: 'pig', x: 44, y: 6 }, { type: 'sheep', x: 47, y: 10 }, { type: 'cow', x: 55, y: 7 }, { type: 'pig', x: 58, y: 12 }, { type: 'sheep', x: 42, y: 3 },
  // 바다 (해안에서 인접)
  { type: 'piranha', x: 20, y: 37 }, { type: 'piranha', x: 40, y: 37 }, { type: 'piranha', x: 52, y: 37 },
  // 고블린 동굴
  { type: 'goblin', x: 44, y: 22 }, { type: 'goblin', x: 48, y: 19 }, { type: 'goblin_elite', x: 52, y: 26 }, { type: 'goblin', x: 50, y: 30 }, { type: 'golem', x: 58, y: 19 }, { type: 'goblin_elite', x: 56, y: 22 },
  { type: 'golem_boss', x: 58, y: 27 },
];

export const START_POS = { x: 6, y: 33 };
export function isNearWater(x: number, y: number) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = tileAt(x + dx, y + dy); if (t === T.WATER || t === T.RIVER) return true; }
  return false;
}
export function isNearTile(x: number, y: number, tiles: number[]) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (tiles.includes(tileAt(x + dx, y + dy))) return true;
  return false;
}
export function farmPlotAt(x: number, y: number): number { if (x >= 20 && x <= 34 && y >= 3 && y <= 8 && y !== 5) return -1; return -2; }

export const WORLDS = [
  { id: 1, name: '시작의 대륙', levels: '1~10', boss: '고대 골렘', req: { level: 1, boss: null as string | null, gold: 0 } },
  { id: 2, name: '세레스 왕국', levels: '11~20', boss: '수정의 수호자', req: { level: 10, boss: 'golem_boss', gold: 200 } },
  { id: 3, name: '마그마 황무지', levels: '21~30', boss: '마그마 드래곤', req: { level: 20, boss: 'crystal_guardian', gold: 600 } },
  { id: 4, name: '바스티온 제국', levels: '31~40', boss: '타락한 바스티온 기사단장', req: { level: 30, boss: 'golem_boss', gold: 1500 } },
  { id: 5, name: '차원의 균열', levels: '41~50', boss: '차원 군주 프리머리온', req: { level: 40, boss: 'golem_boss', gold: 3000 } },
];
