// 50종 1차 직업 + 각 2갈래 2차/3차/4차 = 350 직업 노드. 스킬 수치는 역할(role)과 순번에서 결정론적으로 생성한다.

export type JobCategory = 'basic' | 'advanced' | 'special' | 'life';
export type Role = 'tank' | 'melee' | 'magic' | 'ranged' | 'rogue' | 'summon' | 'heal' | 'hybrid' | 'life';
export type SkillEffect = 'damage' | 'heal' | 'shield' | 'buff' | 'poison' | 'burn' | 'stun' | 'drain' | 'pierce' | 'life';

export interface SkillDef {
  id: string;
  jobId: string;
  name: string;
  level: number; // unlock level
  mult: number; // damage/heal multiplier
  mp: number;
  cooldown: number; // turns
  effect: SkillEffect;
  duration: number;
  passive?: { stat: 'hp' | 'atk' | 'def' | 'crit' | 'mp' | 'matk'; pct: number };
  ultimate?: boolean;
  desc: string;
}

export interface JobNode {
  id: string;
  name: string;
  stage: 1 | 2 | 3 | 4;
  base: string; // base job id
  prev: string | null;
  next: string[];
  level: number; // required level
  category: JobCategory;
  role: Role;
  statBonus: { hp: number; mp: number; atk: number; matk: number; def: number; crit: number };
  skills: string[];
  unlock: string; // human readable unlock condition / quest
  quest: { kills: number; gold: number; item?: string; boss?: string };
  color: string;
}

interface Raw { id: string; name: string; cat: JobCategory; role: Role; skills: string; passives: string; a: string; b: string; unlock?: string; quest?: Partial<JobNode['quest']>; color: string }

// a/b: "2차|3차|4차"
const RAW: Raw[] = [
  // 일반 전투 12
  { id: 'warrior', name: '전사', cat: 'basic', role: 'tank', color: '#c0392b', skills: '강타,방패 강타,전장의 함성,수호 자세,전투 격노,불굴의 일격', passives: '강인한 육체,피해 감소', a: '수호전사|왕국 수호기사|불멸의 수호성', b: '돌격전사|전쟁 파괴자|종말의 전쟁군주' },
  { id: 'swordsman', name: '검사', cat: 'basic', role: 'melee', color: '#2e86c1', skills: '베기,연속 베기,반격,검기,집중 참격,일섬', passives: '연격 숙련,반격 본능', a: '쾌검사|질풍검객|천섬의 검제', b: '중검사|파쇄검호|대지가르는 검왕' },
  { id: 'mage', name: '마법사', cat: 'basic', role: 'magic', color: '#8e44ad', skills: '마력탄,파이어볼,빙결탄,번개,마력 폭발,메테오', passives: '마나 확장,마력 증폭', a: '원소술사|대원소술사|원소의 지배자', b: '비전술사|비전 현자|아르카나 군주' },
  { id: 'archer', name: '궁수', cat: 'basic', role: 'ranged', color: '#27ae60', skills: '기본 사격,조준 사격,독화살,관통 사격,연속 사격,화살 폭풍', passives: '예리한 눈,방어 관통', a: '정밀궁수|천공 저격수|천궁의 지배자', b: '폭풍궁수|폭풍 사수|천뢰의 궁신' },
  { id: 'thief', name: '도적', cat: 'basic', role: 'rogue', color: '#34495e', skills: '기습,독 단검,연막,급소 공격,그림자 참격,치명적인 일격', passives: '날렵함,급소 감각', a: '암살도적|밤의 처형자|무명의 사신', b: '그림자도적|그림자 무희|영겁의 그림자' },
  { id: 'necromancer', name: '네크로맨서', cat: 'basic', role: 'summon', color: '#4a235a', skills: '해골 소환,저주,생명력 흡수,뼈 방패,망자의 군대,죽음의 계약', passives: '죽음의 친화,영혼 수확', a: '망령술사(분기)|명계의 인도자|망자의 왕', b: '사령술사|해골 군단장|불사의 대군주' },
  { id: 'lancer', name: '창술사', cat: 'basic', role: 'melee', color: '#d35400', skills: '찌르기,연속 찌르기,관통창,회전창,강철 창격,폭풍의 창', passives: '긴 손잡이,관통 숙련', a: '용창술사|용린 창기사|천룡의 창성', b: '파괴창술사|성채 파괴자|멸망의 창신' },
  { id: 'fighter', name: '격투가', cat: 'basic', role: 'melee', color: '#e67e22', skills: '정권,연속 타격,기 모으기,철산고,폭쇄권,천지격파', passives: '단련된 주먹,투지', a: '기공격투가|기공 대가|천기의 권성', b: '연환격투가|연환 폭풍권사|무한연격의 패왕' },
  { id: 'priest', name: '사제', cat: 'basic', role: 'heal', color: '#f7dc6f', skills: '치유,정화,보호막,신성한 빛,축복,기적', passives: '신앙심,치유 증폭', a: '치유사제|생명의 대주교|여명의 성자', b: '심판사제|이단 심문관|천벌의 집행자' },
  { id: 'shieldbearer', name: '방패병', cat: 'basic', role: 'tank', color: '#7f8c8d', skills: '방어 강화,방패 강타,보호,철벽,피해 분담,절대 방어', passives: '단단한 방패,인내', a: '철벽수호자|강철 성벽|부동의 요새왕', b: '반격수호자|복수의 방패|응보의 방패군주' },
  { id: 'hunter', name: '사냥꾼', cat: 'basic', role: 'ranged', color: '#6e8b3d', skills: '추적,약점 분석,덫,정밀 사격,사냥 본능,포식자 사격', passives: '사냥감 표식,야생 감각', a: '야수사냥꾼|대형수 사냥꾼|괴수 학살자', b: '추적사냥꾼|그림자 추적자|운명의 추격자' },
  { id: 'axewarrior', name: '도끼전사', cat: 'basic', role: 'melee', color: '#a04000', skills: '도끼 강타,연속 내려찍기,분쇄,전투 함성,대지 파괴,거대한 참격', passives: '무거운 손목,분쇄 숙련', a: '광전도끼병|피의 도끼왕|학살의 군주', b: '중장도끼병|철갑 도끼기사|산맥을 쪼개는 자' },
  // 상급 12
  { id: 'knight', name: '기사', cat: 'advanced', role: 'tank', color: '#5d6d7e', skills: '기사의 맹세,강철 방패,왕국의 검,수호 명령,기사단의 의지,왕실 심판', passives: '기사도,갑주 숙련', a: '근위기사|왕실 근위대장|왕관의 수호신', b: '편력기사|방랑 영웅|전설의 기사왕' },
  { id: 'swordsaint', name: '검성', cat: 'advanced', role: 'melee', color: '#1f618d', skills: '고속 검격,검의 집중,무형검,절대 반격,천검,검성의 영역', passives: '검심,무념', a: '무형검사|공허의 검객|무극검신', b: '천검사|만검의 주인|천하제일검' },
  { id: 'archmage', name: '대마법사', cat: 'advanced', role: 'magic', color: '#6c3483', skills: '고급 마력탄,원소 폭발,마력 폭풍,원소 융합,대마법진,아르카나 종말', passives: '마력의 바다,주문 가속', a: '폭염의 대마법사|태양의 현자|겁화의 마신', b: '빙결의 대마법사|영구동토의 현자|절대영도의 마신' },
  { id: 'marksman', name: '명궁', cat: 'advanced', role: 'ranged', color: '#1e8449', skills: '완벽 조준,약점 관통,연쇄 사격,집중 사격,별빛 화살,백발백중', passives: '매의 눈,정밀', a: '신궁|일격의 신궁|태양을 쏜 자', b: '연사궁|만시궁사|천만의 화살비' },
  { id: 'assassin', name: '암살자', cat: 'advanced', role: 'rogue', color: '#212f3d', skills: '은신,급소 분석,맹독 참격,그림자 분신,사형 선고,무영일격', passives: '살기 은폐,맹독 숙련', a: '독살자|맹독의 군주|역병의 사신', b: '그림자 칼날|무영의 칼날|암흑의 심판자' },
  { id: 'wraithcaller', name: '망령술사', cat: 'advanced', role: 'summon', color: '#5b2c6f', skills: '망령 소환,영혼 흡수,죽음의 안개,영혼 방벽,망령 군단,영혼 폭풍', passives: '망령 공명,영혼의 그릇', a: '영혼 착취자|영혼 포식자|만혼의 지배자', b: '망령 지휘관|망령 대장군|명부의 대왕' },
  { id: 'dragonlancer', name: '용창기사', cat: 'advanced', role: 'melee', color: '#b03a2e', skills: '용의 찌르기,용린 방어,용의 포효,화염 창격,용혼 해방,용왕의 창', passives: '용의 혈통,창술 극의', a: '홍염 용창기사|화룡 창성|염룡왕의 창', b: '창공 용창기사|비룡 창성|천공룡왕의 창' },
  { id: 'martialartist', name: '무도가', cat: 'advanced', role: 'melee', color: '#ca6f1e', skills: '기공탄,철권,연환격,무아지경,내공 폭발,천무극권', passives: '내공,무아', a: '외공 무도가|금강불괴|천하무적 금강', b: '내공 무도가|심검 무도가|천기의 무신' },
  { id: 'highpriest', name: '대사제', cat: 'advanced', role: 'heal', color: '#f4d03f', skills: '광역 치유,신성 보호막,대정화,생명의 축복,천상의 빛,대기적', passives: '깊은 신앙,성역', a: '생명의 대사제|부활의 성녀|생명의 근원', b: '빛의 대사제|광휘의 교황|태양신의 대리자' },
  { id: 'paladin', name: '성기사', cat: 'advanced', role: 'tank', color: '#d4ac0d', skills: '신성 검격,신성 방패,수호의 맹세,심판,신성 영역,천상의 기사', passives: '신성 가호,빛의 갑주', a: '수호 성기사|성벽의 성기사|천상의 수호천사', b: '징벌 성기사|심판의 성기사|천벌의 대천사' },
  { id: 'beastmaster', name: '야수조련사', cat: 'advanced', role: 'summon', color: '#7d6608', skills: '늑대 소환,야수 강화,매의 눈,곰의 수호,야수 협공,야생의 군주', passives: '야수 교감,무리 본능', a: '늑대 군주|달빛 늑대왕|펜리르의 주인', b: '거수 조련사|대지 거수의 왕|태고 야수의 군주' },
  { id: 'berserker', name: '광전사', cat: 'advanced', role: 'melee', color: '#922b21', skills: '분노,광폭 참격,피의 각성,대지 분쇄,폭주,종말의 도끼', passives: '광기,낮은 체력 강화', a: '피의 광전사|선혈의 폭군|붉은 종말', b: '불굴의 광전사|불사의 투귀|영원한 전쟁광' },
  // 특수/히든 16
  { id: 'magicknight', name: '마검사', cat: 'special', role: 'hybrid', color: '#7d3c98', unlock: '검술과 마법 시험 통과 (골렘 처치 + 레벨 5)', quest: { boss: 'golem' }, skills: '화염검,빙결검,번개검,마력 참격,원소 융합검,마검 각성', passives: '마검 공명,원소 칼날', a: '원소마검사|원소 마검성|원소검의 제왕', b: '흑마검사|심연 마검사|흑염의 마검왕' },
  { id: 'novicest', name: '초초보자', cat: 'special', role: 'hybrid', color: '#aab7b8', unlock: '숨겨진 초보자 연구 NPC 발견 + 기술 연구 완료 (슬라임 30마리 처치)', quest: { kills: 30 }, skills: '불완전한 공격,모방,기술 연구,혼합 기술,불완전한 각성,무한한 가능성', passives: '학습 범위 확장,혼합 스킬 보너스', a: '만능수련자|만능의 탐구자|모든 길의 주인', b: '불완전한 계승자|미완의 영웅|완성된 미완' },
  { id: 'dimsniper', name: '차원의 저격수', cat: 'special', role: 'ranged', color: '#5dade2', unlock: '차원 균열 보스 처치 + 차원 조각 수집 (월드 5)', quest: { boss: 'golem_boss', gold: 500 }, skills: '차원 조준,공간 관통탄,균열탄,공간 왜곡,초정밀 차원 사격,차원 붕괴', passives: '정밀 조준,보호막 관통', a: '공간저격수|공간 지배 저격수|차원을 꿰뚫는 눈', b: '균열저격수|균열의 사수|붕괴의 저격신' },
  { id: 'chronomancer', name: '시간술사', cat: 'special', role: 'magic', color: '#48c9b0', unlock: '시간의 유적 퍼즐 완료', quest: { gold: 300 }, skills: '시간 지연,가속,시간 보호막,행동 지연,시간 회귀,시간 정지', passives: '시간 감각,가속 체질', a: '시간가속술사|광속의 시간술사|찰나의 지배자', b: '시간정지술사|정지된 시계의 현자|영원의 군주' },
  { id: 'shadowlord', name: '그림자 군주', cat: 'special', role: 'summon', color: '#17202a', unlock: '망령 던전 비밀 퀘스트 완료', quest: { kills: 60 }, skills: '그림자 소환,그림자 강화,어둠의 참격,그림자 군단,어둠의 영역,군주의 강림', passives: '어둠 친화,그림자 증식', a: '그림자 지배자|암흑 지배자|밤의 황제', b: '망령 군주|만령의 군주|명계의 황제' },
  { id: 'elementalist', name: '정령술사', cat: 'special', role: 'summon', color: '#58d68d', unlock: '숲의 정령 이벤트 완료', quest: { kills: 40 }, skills: '불의 정령,물의 정령,바람의 정령,대지의 정령,정령 융합,정령왕의 축복', passives: '정령 친화,원소 조화', a: '화풍 정령사|폭풍 정령왕의 계약자|사대정령의 군주', b: '수토 정령사|대지 정령왕의 계약자|세계수의 현자' },
  { id: 'dragonknight', name: '용기사', cat: 'special', role: 'tank', color: '#cb4335', unlock: '마그마 드래곤의 비늘 획득', quest: { boss: 'golem_boss' }, skills: '용의 숨결,용린 갑옷,용의 발톱,용혼,용의 강림,용왕의 심판', passives: '용의 피,용린', a: '화룡기사|염룡 기사단장|태고 염룡의 화신', b: '흑룡기사|흑룡 기사단장|종말룡의 화신' },
  { id: 'runemaster', name: '룬마스터', cat: 'special', role: 'magic', color: '#2874a6', unlock: '고대 유적의 룬 비석 해독', quest: { gold: 400 }, skills: '공격 룬,방어 룬,회복 룬,저주 룬,복합 룬,대룬 마법진', passives: '룬 각인,룬 공명', a: '전투 룬마스터|룬 파괴자|태초의 룬군주', b: '수호 룬마스터|룬 결계사|만물의 룬현자' },
  { id: 'bloodknight', name: '피의 기사', cat: 'special', role: 'tank', color: '#78281f', unlock: '피의 서약 퀘스트 완료', quest: { kills: 50 }, skills: '생명력 참격,혈기 방패,흡혈,혈기 폭발,불멸의 혈갑,붉은 심판', passives: '흡혈 체질,혈기', a: '혈검기사|선혈의 검기사|혈월의 군주', b: '혈갑기사|불멸의 혈갑기사|피의 성채' },
  { id: 'gravitymancer', name: '중력술사', cat: 'special', role: 'magic', color: '#4d5656', unlock: '떨어지는 별의 파편 수집', quest: { gold: 350 }, skills: '중력 압박,중력 보호막,질량 증가,중력 왜곡,특이점,중력 붕괴', passives: '질량 제어,중력장', a: '압축 중력술사|블랙홀의 현자|사건의 지평선', b: '부유 중력술사|무중력의 현자|천체 운행자' },
  { id: 'puppeteer', name: '인형술사', cat: 'special', role: 'summon', color: '#af7ac5', unlock: '버려진 인형 공방 발견', quest: { kills: 35 }, skills: '전투 인형,방어 인형,치유 인형,인형 강화,인형 군단,거대 인형 소환', passives: '정교한 실,인형 공명', a: '전투 인형술사|기계 인형 군주|강철 거신의 조종자', b: '영혼 인형술사|영혼 인형 대가|살아있는 인형의 신' },
  { id: 'starcaller', name: '별빛술사', cat: 'special', role: 'magic', color: '#f9e79f', unlock: '밤하늘의 성좌 관측 퀘스트', quest: { gold: 300 }, skills: '별빛탄,별의 보호,유성,성좌의 축복,은하 폭풍,초신성', passives: '별의 가호,성좌 공명', a: '유성술사|유성우의 현자|천체 붕괴자', b: '성좌술사|성좌의 예언자|은하의 주인' },
  { id: 'abyssguard', name: '심연의 수호자', cat: 'special', role: 'tank', color: '#1b2631', unlock: '심해아귀 낚시 성공', quest: { item: 'fish_abyss' }, skills: '심연 방패,어둠 흡수,수호 계약,심연 반격,불멸의 장벽,심연의 문', passives: '심연 체질,어둠 흡수', a: '심연의 방벽|심연 성채|무저갱의 문지기', b: '심연의 복수자|심연 처형자|심연의 군주' },
  { id: 'illusionist', name: '환영술사', cat: 'special', role: 'magic', color: '#d2b4de', unlock: '안개 속 환영 NPC 대화 3회', quest: { gold: 250 }, skills: '환영 생성,혼란,가짜 공격,환영 방패,다중 환영,꿈의 세계', passives: '환영 감각,기만', a: '환각술사|악몽의 직조자|꿈의 군주', b: '거울술사|만화경의 현자|무한 거울의 주인' },
  { id: 'soulblade', name: '영혼검사', cat: 'special', role: 'hybrid', color: '#85c1e9', unlock: '영혼이 깃든 검 획득', quest: { kills: 45 }, skills: '영혼 베기,영혼 축적,영혼 방패,영혼 폭발,영혼 공명,영혼 해방', passives: '영혼 축적,영혼 칼날', a: '영혼 수확검사|영혼을 베는 자|윤회의 검', b: '영혼 수호검사|영혼 수호자|만혼의 방패검' },
  { id: 'dimlord', name: '차원 군주', cat: 'special', role: 'magic', color: '#2e4053', unlock: '차원 군주 프리머리온 처치 (월드 5 최종)', quest: { boss: 'golem_boss', gold: 1000 }, skills: '차원 파동,공간 장벽,차원 균열,공간 지배,차원 군단,차원의 종말', passives: '차원 지배,공간 장악', a: '공간 군주|공간의 황제|무한 공간의 신', b: '균열 군주|균열의 황제|만차원의 신' },
  // 생활 10
  { id: 'bard', name: '음유시인', cat: 'life', role: 'heal', color: '#e59866', skills: '초급 연주,응원,숙련 연주,파티 강화,명곡 연주,전설의 연주', passives: '절대음감,관객 매료', a: '궁정 악사|왕실 악단장|전설의 음유성', b: '방랑 시인|대륙의 이야기꾼|영웅서사의 시인' },
  { id: 'cook', name: '요리사', cat: 'life', role: 'life', color: '#f5b041', skills: '기초 조리,재료 손질,회복 요리,강화 요리,왕실 요리,전설 요리', passives: '미각,재료 절약', a: '왕실 요리사|궁중 수석 요리장|요리의 신', b: '야전 요리사|원정대 요리장|전장의 미식가' },
  { id: 'stylist', name: '미용사', cat: 'life', role: 'life', color: '#f1948a', skills: '기초 커트,염색,고급 헤어,외형 장식,특별 스타일,전설 스타일', passives: '미적 감각,섬세한 손', a: '헤어 아티스트|왕실 미용사|아름다움의 장인', b: '외형 디자이너|패션 거장|유행의 창조자' },
  { id: 'farmer', name: '농부', cat: 'life', role: 'life', color: '#82e0aa', skills: '씨앗 심기,물주기 강화,성장 촉진,수확량 증가,희귀 작물 재배,풍요의 농장', passives: '비옥한 손,계절 감각', a: '대농장주|대지의 영주|풍요의 군주', b: '희귀 작물 연구가|식물학 박사|세계수 재배자' },
  { id: 'fisher', name: '어부', cat: 'life', role: 'life', color: '#5499c7', skills: '기초 낚시,낚싯줄 강화,실패 저항,희귀 어종 탐색,심해 낚시,전설 어종 낚시', passives: '인내심,물때 읽기', a: '심해 어부|심연 어부|바다의 주인', b: '전설 낚시꾼|강태공|전설어 사냥꾼' },
  { id: 'smith', name: '대장장이', cat: 'life', role: 'life', color: '#839192', skills: '기초 제작,철제 장비 제작,강화 효율,희귀 장비 제작,명품 제작,전설 장비 제작', passives: '단련된 망치,불 다루기', a: '무기 장인|명검 장인|신검 제작자', b: '방어구 장인|명갑 장인|불괴갑 제작자' },
  { id: 'miner', name: '광부', cat: 'life', role: 'life', color: '#a6acaf', skills: '기초 채광,광석 감지,채광 효율,희귀 광석 발견,보석 채굴,전설 광맥 탐색', passives: '튼튼한 곡괭이,광맥 감각', a: '보석 광부|보석 감정사|대지의 보석왕', b: '심층 광부|심층 탐사가|지저 세계의 왕' },
  { id: 'lumberjack', name: '나무꾼', cat: 'life', role: 'life', color: '#935116', skills: '기초 벌목,벌목 효율,고급 목재 채집,희귀 나무 탐색,특수 목재 가공,고대 나무 채집', passives: '튼튼한 팔,나뭇결 읽기', a: '목재 가공사|명목 장인|세계수 목수', b: '숲지기|숲의 수호자|고대숲의 주인' },
  { id: 'merchant', name: '상인', cat: 'life', role: 'life', color: '#d4ac0d', skills: '가격 분석,거래 수수료 절감,상품 등록 강화,상점 할인,희귀 상품 탐색,거상', passives: '흥정,재물운', a: '무역상|대륙 무역왕|황금 항로의 주인', b: '경매 전문가|경매왕|시장의 지배자' },
  { id: 'alchemist', name: '연금술사', cat: 'life', role: 'heal', color: '#73c6b6', skills: '기초 물약,회복 물약,강화 물약,상태이상 해제,고급 비약,전설의 비약', passives: '정밀 계량,촉매 지식', a: '물약 연금술사|비약의 대가|현자의 돌', b: '폭발 연금술사|폭약의 대가|대폭발의 현자' },
];

const ROLE_EFFECTS: Record<Role, SkillEffect[]> = {
  tank: ['damage', 'shield', 'buff', 'shield', 'damage', 'damage'],
  melee: ['damage', 'damage', 'buff', 'damage', 'damage', 'damage'],
  magic: ['damage', 'burn', 'stun', 'damage', 'damage', 'damage'],
  ranged: ['damage', 'pierce', 'poison', 'pierce', 'damage', 'damage'],
  rogue: ['damage', 'poison', 'buff', 'pierce', 'damage', 'damage'],
  summon: ['damage', 'poison', 'drain', 'shield', 'damage', 'damage'],
  heal: ['heal', 'heal', 'shield', 'damage', 'buff', 'heal'],
  hybrid: ['burn', 'stun', 'damage', 'pierce', 'damage', 'damage'],
  life: ['life', 'life', 'heal', 'buff', 'life', 'life'],
};
const ROLE_STATS: Record<Role, JobNode['statBonus']> = {
  tank: { hp: 14, mp: 2, atk: 2, matk: 0, def: 3, crit: 0 },
  melee: { hp: 8, mp: 3, atk: 4, matk: 0, def: 1, crit: 3 },
  magic: { hp: 4, mp: 12, atk: 0, matk: 5, def: 0, crit: 2 },
  ranged: { hp: 5, mp: 5, atk: 4, matk: 0, def: 0, crit: 6 },
  rogue: { hp: 5, mp: 5, atk: 3, matk: 0, def: 0, crit: 10 },
  summon: { hp: 6, mp: 10, atk: 1, matk: 4, def: 1, crit: 1 },
  heal: { hp: 6, mp: 12, atk: 1, matk: 3, def: 1, crit: 0 },
  hybrid: { hp: 7, mp: 7, atk: 3, matk: 3, def: 1, crit: 3 },
  life: { hp: 6, mp: 6, atk: 1, matk: 1, def: 1, crit: 0 },
};
const STAGE_LEVEL = { 1: 5, 2: 15, 3: 30, 4: 45 } as const;
const BASE_UNLOCK = [5, 10, 20, 30, 40, 50];
const PASSIVE_STATS: SkillDef['passive'][] = [
  { stat: 'hp', pct: 10 }, { stat: 'def', pct: 10 }, { stat: 'atk', pct: 8 }, { stat: 'crit', pct: 5 }, { stat: 'mp', pct: 15 }, { stat: 'matk', pct: 10 },
];
const ROLE_PASSIVE: Record<Role, [number, number]> = { tank: [0, 1], melee: [2, 3], magic: [4, 5], ranged: [3, 2], rogue: [3, 2], summon: [5, 4], heal: [4, 0], hybrid: [2, 5], life: [0, 4] };

export const JOBS: Record<string, JobNode> = {};
export const SKILLS: Record<string, SkillDef> = {};

function effectDesc(e: SkillEffect, mult: number) {
  const p = Math.round(mult * 100);
  return {
    damage: `공격력의 ${p}% 피해`, heal: `마법력 기반 ${p}% 회복 (자신과 아군)`, shield: `${p}% 보호막 + 방어 자세`, buff: `${p}% 피해 + 2턴 공격력 강화`,
    poison: `${p}% 피해 + 중독 3턴`, burn: `${p}% 피해 + 화상 3턴`, stun: `${p}% 피해 + 기절 1턴`, drain: `${p}% 피해, 피해의 50% 흡수`, pierce: `방어 무시 ${p}% 피해`, life: '생활 숙련 기술 (전투 외 효과 + 약한 공격)',
  }[e];
}

for (const r of RAW) {
  const isSpecial = r.cat === 'special';
  const baseLevel = r.cat === 'advanced' ? 20 : 5;
  const stats = ROLE_STATS[r.role];
  const baseSkillIds: string[] = [];
  r.skills.split(',').forEach((name, i) => {
    const id = `${r.id}_s${i + 1}`;
    const effect = ROLE_EFFECTS[r.role][i];
    const mult = +(1.2 + i * 0.35).toFixed(2);
    const level = Math.max(baseLevel, BASE_UNLOCK[i]);
    SKILLS[id] = { id, jobId: r.id, name, level, mult, mp: 2 + i * 3, cooldown: i < 2 ? 0 : i - 1, effect, duration: effect === 'stun' ? 1 : 3, ultimate: i === 5, desc: effectDesc(effect, mult) };
    baseSkillIds.push(id);
  });
  r.passives.split(',').forEach((name, i) => {
    const id = `${r.id}_p${i + 1}`;
    const passive = PASSIVE_STATS[ROLE_PASSIVE[r.role][i]]!;
    SKILLS[id] = { id, jobId: r.id, name, level: baseLevel, mult: 0, mp: 0, cooldown: 0, effect: 'buff', duration: 0, passive, desc: `패시브: ${{ hp: '최대 HP', atk: '공격력', def: '방어력', crit: '치명타 확률', mp: '최대 MP', matk: '마법 공격력' }[passive.stat]} +${passive.pct}%` };
    baseSkillIds.push(id);
  });
  JOBS[r.id] = {
    id: r.id, name: r.name, stage: 1, base: r.id, prev: null, next: [`${r.id}_a2`, `${r.id}_b2`], level: baseLevel, category: r.cat, role: r.role,
    statBonus: { ...stats }, skills: baseSkillIds, color: r.color,
    unlock: r.unlock ?? (r.cat === 'advanced' ? `레벨 20 + 직업 시험 (몬스터 15마리 처치)` : r.cat === 'life' ? '생활 직업: 언제든 선택 가능' : '레벨 5 + 직업 훈련소 시험'),
    quest: { kills: r.cat === 'advanced' ? 15 : isSpecial ? 0 : 3, gold: 0, ...r.quest },
  };
  for (const branch of ['a', 'b'] as const) {
    const names = r[branch].split('|');
    let prev = r.id;
    names.forEach((name, k) => {
      const stage = (k + 2) as 2 | 3 | 4;
      const id = `${r.id}_${branch}${stage}`;
      const mul = stage;
      const sb = { hp: stats.hp * mul, mp: stats.mp * mul, atk: stats.atk * mul, matk: stats.matk * mul, def: stats.def * mul, crit: stats.crit + stage * 2 };
      // 분기별 특성: a = 해당 역할 강화형, b = 반대 성향 보강형
      if (branch === 'a') { sb.atk += stage * 2; sb.matk += stage * 2; } else { sb.hp += stage * 8; sb.def += stage; }
      const effA: SkillEffect = r.role === 'heal' ? 'heal' : r.role === 'tank' ? 'shield' : r.role === 'life' ? 'life' : 'pierce';
      const effB: SkillEffect = r.role === 'heal' ? 'damage' : r.role === 'tank' ? 'damage' : r.role === 'life' ? 'heal' : 'drain';
      const effect = branch === 'a' ? effA : effB;
      const skillIds: string[] = [];
      const titles = stage === 4 ? ['최종 각성', '극의'] : stage === 3 ? ['오의', '비전'] : ['전문 기술', '심화 기술'];
      titles.forEach((t, j) => {
        const sid = `${id}_s${j + 1}`;
        const mult = +(1.8 + stage * 0.6 + j * 0.5).toFixed(2);
        const e = j === 0 ? effect : stage === 4 ? 'damage' : (['burn', 'stun', 'poison'] as SkillEffect[])[(stage + r.id.length) % 3];
        SKILLS[sid] = { id: sid, jobId: id, name: `${name}의 ${t}`, level: STAGE_LEVEL[(stage) as 2 | 3 | 4], mult, mp: 6 + stage * 4 + j * 3, cooldown: stage === 4 && j === 0 ? 5 : stage - 1 + j, effect: e, duration: e === 'stun' ? 1 : 3, ultimate: stage === 4 && j === 0, desc: effectDesc(e, mult) };
        skillIds.push(sid);
      });
      const pid = `${id}_p1`;
      SKILLS[pid] = { id: pid, jobId: id, name: `${name}의 숙련`, level: STAGE_LEVEL[stage], mult: 0, mp: 0, cooldown: 0, effect: 'buff', duration: 0, passive: branch === 'a' ? { stat: r.role === 'magic' || r.role === 'heal' || r.role === 'summon' ? 'matk' : 'atk', pct: 5 * stage } : { stat: 'hp', pct: 6 * stage }, desc: `패시브: ${branch === 'a' ? '공격 계열' : '생존 계열'} 강화 ${branch === 'a' ? 5 * stage : 6 * stage}%` };
      skillIds.push(pid);
      JOBS[id] = {
        id, name, stage, base: r.id, prev, next: stage < 4 ? [`${r.id}_${branch}${stage + 1}`] : [], level: Math.max(STAGE_LEVEL[stage], baseLevel + (stage - 1) * 5),
        category: r.cat, role: r.role, statBonus: sb, skills: skillIds, color: r.color,
        unlock: `레벨 ${STAGE_LEVEL[stage]} + ${name} 전직 퀘스트 (몬스터 ${stage * 10}마리, ${stage * 100}G${stage === 4 ? ', 골렘의 심장' : ''})`,
        quest: { kills: stage * 10, gold: stage * 100, item: stage === 4 ? 'golem_core' : undefined },
      };
      prev = id;
    });
  }
}

export const BASE_JOBS = RAW.map((r) => r.id);
export const jobNodeCount = () => Object.keys(JOBS).length;
