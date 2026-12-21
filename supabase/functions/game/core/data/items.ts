import type { EquipSlot } from '../types.ts';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export const RARITY: Record<Rarity, { name: string; color: string; icon: string }> = {
  common: { name: '일반', color: '#b8b8b8', icon: '●' },
  uncommon: { name: '고급', color: '#5fd35f', icon: '◆' },
  rare: { name: '희귀', color: '#4aa8ff', icon: '★' },
  epic: { name: '영웅', color: '#b56cff', icon: '✦' },
  legendary: { name: '전설', color: '#ff9a2e', icon: '✸' },
  mythic: { name: '신화', color: '#ff4040', icon: '✹' },
};

export type WeaponKind = 'stick' | 'sword' | 'bow' | 'crossbow' | 'spear' | 'axe' | 'dagger' | 'greatsword' | 'staff' | 'shield' | 'armor' | 'rod';

export interface ItemDef {
  id: string;
  name: string;
  kind: 'equip' | 'material' | 'food' | 'potion' | 'seed' | 'fish' | 'misc';
  slot?: EquipSlot;
  weapon?: WeaponKind;
  price: number; // buy price; sell = 50%
  rarity: Rarity;
  atk?: number;
  matk?: number;
  def?: number;
  level?: number;
  twoHanded?: boolean;
  heal?: number;
  mpHeal?: number;
  craft?: Record<string, number>; // required materials for shop items marked "제작 재료 + G"
  desc: string;
  shop?: string;
}

const items: ItemDef[] = [];
const eq = (shop: string, weapon: WeaponKind, slot: EquipSlot, list: [string, string, number, number, Rarity, number?][], extra: Partial<ItemDef> = {}) => {
  for (const [id, name, price, power, rarity, level] of list) {
    const isDef = slot === 'armor' || slot === 'offhand';
    const isMagic = weapon === 'staff';
    items.push({
      id, name, kind: 'equip', slot, weapon, price, rarity, level: level ?? 1, shop,
      atk: !isDef && !isMagic ? power : isMagic ? Math.round(power / 2) : undefined,
      matk: isMagic ? power : undefined,
      def: isDef ? power : undefined,
      desc: `${name}. ${isDef ? '방어력' : isMagic ? '마법 공격력' : '공격력'} +${power}`,
      ...extra,
    });
  }
};

// 기본 장비
items.push({ id: 'wood_stick', name: '나무 막대기', kind: 'equip', slot: 'weapon', weapon: 'stick', price: 2, rarity: 'common', atk: 4, level: 1, desc: '모험가의 첫 무기. 공격력 4.' });

// 087 검 상점
eq('sword', 'sword', 'weapon', [
  ['sword_training', '훈련용검', 15, 5, 'common'],
  ['sword_wood', '목검', 30, 6, 'common'],
  ['sword_plain', '평범한 장검', 45, 7, 'common', 3], // 원본 가격 없음 -> 45G 임시값
  ['sword_soldier', '병사용 롱소드', 55, 8, 'uncommon', 4],
  ['sword_guard', '파수검', 75, 10, 'uncommon', 6],
  ['sword_bartessen', '전쟁의 검 바르테센', 90, 12, 'rare', 8],
  ['sword_valkion', '승리의 검 발키온', 170, 17, 'epic', 14],
  ['sword_primerion_fake', '프리머리온 소드(가품)', 300, 22, 'epic', 20],
]);
items.push({ id: 'sword_primerion', name: '프리머리온 소드', kind: 'equip', slot: 'weapon', weapon: 'sword', price: 0, rarity: 'legendary', atk: 60, level: 50, desc: '차원 군주를 쓰러뜨린 자만이 쥘 수 있는 진품. 공격력 +60' });
// 088 활
eq('bow', 'bow', 'weapon', [
  ['bow_training', '훈련용활', 15, 5, 'common'],
  ['bow_arkwood', '아크나무 활', 40, 7, 'common', 3],
  ['bow_hunt_xbow', '사냥용 석궁', 65, 9, 'uncommon', 5],
  ['bow_sharp', '궁수의 예리한 활', 75, 10, 'uncommon', 6],
  ['bow_elf', '엘프의 견고한 활', 125, 14, 'rare', 11],
]);
items.find((i) => i.id === 'bow_hunt_xbow')!.weapon = 'crossbow';
// 089 창
eq('spear', 'spear', 'weapon', [
  ['spear_training', '훈련용 창', 10, 5, 'common'],
  ['spear_skilled', '숙련자의 창', 35, 7, 'common', 3],
  ['spear_iron', '예리한 철창', 50, 8, 'uncommon', 4],
  ['spear_soldier', '병사의 전투용 창', 75, 10, 'uncommon', 6],
  ['spear_double', '더블 스피어', 150, 16, 'rare', 12],
], { twoHanded: true });
// 090 도끼
eq('axe', 'axe', 'weapon', [
  ['axe_wood', '목공용 도끼', 20, 5, 'common'],
  ['axe_iron', '나무꾼의 철도끼', 45, 8, 'common', 3],
  ['axe_bedos', '베도스의 전투도끼', 85, 12, 'uncommon', 7],
  ['axe_royal', '로얄 아레나 엑스', 100, 14, 'rare', 9],
]);
// 091 단검
eq('dagger', 'dagger', 'weapon', [
  ['dagger_basic', '기초사냥용 단검', 30, 6, 'common'],
  ['dagger_adv', '상급사냥용 단검', 50, 8, 'uncommon', 4],
  ['dagger_goblin', '고블린 사냥용 단검', 60, 10, 'uncommon', 6],
  ['dagger_assassin', '암살용 단검', 85, 12, 'rare', 8],
  ['dagger_bone', '암살자의 뼈단검', 125, 15, 'epic', 11],
]);
items.find((i) => i.id === 'dagger_goblin')!.craft = { goblin_ear: 3 };
items.find((i) => i.id === 'dagger_bone')!.craft = { golem_core: 1, goblin_ear: 5 };
// 092 대검 (양손)
eq('greatsword', 'greatsword', 'weapon', [
  ['gs_rubble', '돌무더기 대검', 35, 8, 'common', 2],
  ['gs_iron', '철대검', 65, 11, 'uncommon', 5],
  ['gs_ruby', '루비대검', 80, 13, 'rare', 7],
  ['gs_battle', '베틀 그레이트소드', 130, 18, 'epic', 12],
], { twoHanded: true });
// 093 스태프
eq('staff', 'staff', 'weapon', [
  ['staff_novice', '초급마법사용 스태프', 20, 6, 'common'],
  ['staff_great', '그레이트 스태프', 50, 9, 'uncommon', 4],
  ['staff_purple', '블레드 퍼플스톤 스태프', 125, 14, 'rare', 10],
  ['staff_amethyst', '세레스 마을의 명물 자수정 스태프', 350, 24, 'epic', 18],
  ['staff_princess', '왕녀의 오렌지스톤 스태프', 450, 28, 'legendary', 22],
]);
// 094 방패
eq('shield', 'shield', 'offhand', [
  ['shield_novice', '초급전사의 방패', 35, 2, 'common'],
  ['shield_tri', '평범한 삼각방패', 60, 3, 'common', 4],
  ['shield_knight', '기사단의 사각 방패', 85, 5, 'uncommon', 7],
  ['shield_royal', '로얄 방패', 125, 7, 'rare', 10],
  ['shield_guardian', '가디언의 고귀한 방패', 350, 12, 'epic', 18],
]);
// 095 방어구
eq('armor', 'armor', 'armor', [
  ['armor_leather', '허름한 가죽갑옷', 15, 1, 'common'],
  ['armor_warrior', '전사의 갑옷', 35, 2, 'common', 3],
  ['armor_knight', '기사의 철갑옷', 55, 3, 'uncommon', 5],
  ['armor_barsetion', '전투의 갑옷 바르세티온', 85, 5, 'uncommon', 7],
  ['armor_royal', '로얄기사 갑옷', 125, 7, 'rare', 10],
  ['armor_steel', '강철갑옷', 270, 10, 'rare', 15],
  ['armor_magma', '마그마 스톤엣지 갑옷', 350, 13, 'epic', 22],
  ['armor_bastion', '바스티온 갑옷', 500, 17, 'legendary', 32],
]);

// 재료 / 음식 / 물약 / 씨앗 / 물고기
const misc = (id: string, name: string, kind: ItemDef['kind'], price: number, rarity: Rarity = 'common', extra: Partial<ItemDef> = {}) =>
  items.push({ id, name, kind, price, rarity, desc: extra.desc ?? name, ...extra });
misc('slime_jelly', '슬라임 젤리', 'material', 4);
misc('rotten_flesh', '썩은 살점', 'material', 3);
misc('meat', '고기', 'material', 6);
misc('leather', '가죽', 'material', 8);
misc('wool', '양털', 'material', 7);
misc('goblin_ear', '고블린 귀', 'material', 10, 'uncommon');
misc('iron_ore', '철광석', 'material', 12);
misc('copper_ore', '구리광석', 'material', 8);
misc('ruby', '루비', 'material', 40, 'rare');
misc('amethyst', '자수정', 'material', 50, 'rare');
misc('golem_core', '골렘의 심장', 'material', 80, 'epic');
misc('crystal_shard', '수정 조각', 'material', 18, 'uncommon');
misc('guardian_core', '수호자의 수정핵', 'material', 200, 'epic');
misc('wood', '목재', 'material', 4);
misc('berry', '베리', 'material', 3, 'common', { kind: 'food', heal: 3, desc: '베리. HP 3 회복' });
misc('mushroom', '버섯', 'material', 4);
misc('herb', '약초', 'material', 5);
misc('piranha_fang', '피라냐 이빨', 'material', 9);
misc('potion_s', '빨간 물약', 'potion', 10, 'common', { heal: 15, desc: 'HP 15 회복', shop: 'general' });
misc('potion_m', '주황 물약', 'potion', 30, 'uncommon', { heal: 40, desc: 'HP 40 회복', shop: 'general' });
misc('ether_s', '파란 물약', 'potion', 15, 'common', { mpHeal: 10, desc: 'MP 10 회복', shop: 'general' });
misc('rod_novice', '초보 낚싯대', 'equip', 20, 'common', { desc: '실패 허용 3회', shop: 'general' });
misc('rod_skilled', '숙련 낚싯대', 'equip', 80, 'uncommon', { desc: '실패 허용 4회', shop: 'general' });
misc('rod_iron', '철제 낚싯대', 'equip', 200, 'rare', { desc: '실패 허용 4회, 희귀 어종 확률 증가', shop: 'general' });
misc('rod_royal', '왕실 낚싯대', 'equip', 600, 'epic', { desc: '실패 허용 5회' });
misc('rod_legend', '전설 낚싯대', 'equip', 0, 'legendary', { desc: '실패 허용 6회' });
for (const [c, n, p] of [['wheat', '밀', 3], ['potato', '감자', 4], ['carrot', '당근', 4], ['onion', '양파', 5], ['berrybush', '베리', 6]] as const) {
  misc(`seed_${c}`, `${n} 씨앗`, 'seed', p, 'common', { shop: 'general', desc: `${n} 씨앗` });
  if (c !== 'berrybush') misc(`crop_${c}`, n, 'material', p * 2);
}
misc('fish_mackerel', '간고등어', 'fish', 6);
misc('fish_seaweed', '미역', 'fish', 10);
misc('fish_cod', '대구', 'fish', 12);
misc('fish_octopus', '문어', 'fish', 20, 'uncommon');
misc('fish_salmon', '연어', 'fish', 22, 'uncommon');
misc('fish_shark', '상어', 'fish', 40, 'rare');
misc('fish_eel', '장어', 'fish', 38, 'rare');
misc('fish_goldcarp', '황금잉어', 'fish', 120, 'epic');
misc('fish_abyss', '심해아귀', 'fish', 140, 'epic');
misc('fish_dimension', '차원의 물고기', 'fish', 250, 'legendary');
// 106 요리
const food = (id: string, name: string, price: number, heal: number, rarity: Rarity = 'common') => misc(id, name, 'food', price, rarity, { heal, desc: `HP ${heal} 회복` });
food('food_mackerel', '구운 고등어', 14, 12);
food('food_meat', '구운 고기', 14, 14);
food('food_berrypie', '베리 파이', 20, 18);
food('food_stew', '감자 스튜', 22, 22);
food('food_seafood', '해산물 스튜', 40, 35, 'uncommon');
food('food_skewer', '고기 꼬치', 24, 24);
food('food_salmon', '연어구이', 45, 40, 'uncommon');
food('food_royal', '왕실 만찬', 150, 100, 'epic');
food('food_legend', '전설의 생선 요리', 400, 999, 'legendary');

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(items.map((i) => [i.id, i]));

export const RECIPES: Record<string, { out: string; need: Record<string, number>; level: number }> = {
  food_mackerel: { out: 'food_mackerel', need: { fish_mackerel: 1 }, level: 0 },
  food_meat: { out: 'food_meat', need: { meat: 1 }, level: 0 },
  food_berrypie: { out: 'food_berrypie', need: { berry: 3, crop_wheat: 1 }, level: 1 },
  food_stew: { out: 'food_stew', need: { crop_potato: 2, crop_onion: 1 }, level: 1 },
  food_seafood: { out: 'food_seafood', need: { fish_seaweed: 1, fish_cod: 1 }, level: 2 },
  food_skewer: { out: 'food_skewer', need: { meat: 2, crop_onion: 1 }, level: 2 },
  food_salmon: { out: 'food_salmon', need: { fish_salmon: 1 }, level: 3 },
  food_royal: { out: 'food_royal', need: { meat: 3, fish_shark: 1, crop_carrot: 2 }, level: 5 },
  food_legend: { out: 'food_legend', need: { fish_dimension: 1 }, level: 8 },
};

export const CROPS: Record<string, { seed: string; out: string; growMs: number; outQty: number }> = {
  wheat: { seed: 'seed_wheat', out: 'crop_wheat', growMs: 3 * 60_000, outQty: 2 },
  potato: { seed: 'seed_potato', out: 'crop_potato', growMs: 5 * 60_000, outQty: 2 },
  carrot: { seed: 'seed_carrot', out: 'crop_carrot', growMs: 6 * 60_000, outQty: 2 },
  onion: { seed: 'seed_onion', out: 'crop_onion', growMs: 8 * 60_000, outQty: 2 },
  berrybush: { seed: 'seed_berrybush', out: 'berry', growMs: 4 * 60_000, outQty: 4 },
};

export const SHOPS: Record<string, { name: string; items: string[] }> = {
  sword: { name: '검 상점', items: items.filter((i) => i.shop === 'sword').map((i) => i.id) },
  bow: { name: '활 상점', items: items.filter((i) => i.shop === 'bow').map((i) => i.id) },
  spear: { name: '창 상점', items: items.filter((i) => i.shop === 'spear').map((i) => i.id) },
  axe: { name: '도끼 상점', items: items.filter((i) => i.shop === 'axe').map((i) => i.id) },
  dagger: { name: '단검 상점', items: items.filter((i) => i.shop === 'dagger').map((i) => i.id) },
  greatsword: { name: '대검 상점', items: items.filter((i) => i.shop === 'greatsword').map((i) => i.id) },
  staff: { name: '마법 스태프 상점', items: items.filter((i) => i.shop === 'staff').map((i) => i.id) },
  shield: { name: '방패 상점', items: items.filter((i) => i.shop === 'shield').map((i) => i.id) },
  armor: { name: '방어구 상점', items: items.filter((i) => i.shop === 'armor').map((i) => i.id) },
  general: { name: '잡화 상점', items: items.filter((i) => i.shop === 'general').map((i) => i.id) },
};
