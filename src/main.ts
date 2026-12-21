import Phaser from 'phaser';
import './style.css';
import type { Action, Appearance, CharacterData, RoomState, Dir, EquipSlot } from './core/types.ts';
import { api, identity, subscribeRoom, fetchRoom, exportCode, importCode } from './client/net.ts';
import { WorldScene } from './client/scene.ts';
import { drawCharacter, drawIcon, drawPortrait, drawMonster, OUTFITS, SKINS, HAIR_COLORS } from './client/art.ts';
import { settings, saveSettings } from './client/settings.ts';
import { sfx, startBgm } from './client/audio.ts';
import { ITEMS, SHOPS, RARITY, RECIPES, CROPS } from './core/data/items.ts';
import { MONSTERS } from './core/data/monsters.ts';
import { JOBS, SKILLS, BASE_JOBS } from './core/data/jobs.ts';
import { NPCS, regionAt, WORLDS, isNearWater, MAP, W, H, T } from './core/world.ts';
import { computeStats, expToNext, currentJob, MAX_LEVEL } from './core/stats.ts';
import { isAdjacentToMonster, MIN_PLAYERS, TURN_CHOICES, OFFLINE_MS } from './core/room.ts';

const VERSION = 'V0.6-alpha';
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const ui = $('#ui');
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

let character: CharacterData | null = null;
let roomId: string | null = null;
let state: RoomState | null = null;
let game: Phaser.Game | null = null;
let scene: WorldScene | null = null;
let busy = false;
let lastBattleLogLen = 0; let lastBattleId = '';
let lastTurnPid = '';
const me = () => identity().playerId;

function toast(msg: string, kind: 'err' | 'ok' | 'info' = 'info') {
  const t = document.createElement('div'); t.className = `toast ${kind}`; t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 2800);
}

/* ================= 화면: 타이틀 ================= */
function titleScreen() {
  leaveGameView();
  ui.innerHTML = `<div class="screen title">
    <canvas id="logoArt" width="160" height="64"></canvas>
    <h1 class="logo">턴 체스 RPG<small>TURN CHESS RPG</small></h1>
    <div class="menu">
      <button class="btn big" id="bStart">게임 시작</button>
      <button class="btn" id="bLogin">로그인 / 계정 복구</button>
      <button class="btn" id="bSettings">설정</button>
      <button class="btn" id="bNotes">업데이트 기록</button>
      <button class="btn" id="bCredits">제작진</button>
    </div>
    <p class="ver">${VERSION} · 실제 접속 2~10인 공용 턴제 온라인 RPG</p></div>`;
  const c = $<HTMLCanvasElement>('#logoArt').getContext('2d')!;
  const looks = [0, 1, 2, 3, 4].map((i) => ({ skin: i % 5, hair: i, hairColor: i + 1, outfit: OUTFITS[i], weapon: ['sword', 'staff', 'bow', 'spear', 'axe'][i], shield: i === 0, stage: i % 3 + 1, armor: null, trim: '#f0d060' }));
  looks.forEach((l, i) => drawCharacter(c, i * 32, 8, 'down', 0, l));
  $('#bStart').onclick = async () => { sfx.ui(); startBgm(); await ensureCharacter(); };
  $('#bLogin').onclick = () => loginScreen();
  $('#bSettings').onclick = () => settingsPanel();
  $('#bNotes').onclick = () => modal('업데이트 기록', `<ul class="notes"><li><b>${VERSION}</b> — 공용 턴제 월드, 인접 8방향 고정 전투, 서버 전체 정지 전투, 2~10인 서버/대기실/초대코드, 50종 직업 + 350 전직 노드, 상점·장비·낚시·농사·요리·채집, 골렘 보스, 서버 권한 검증(Edge Function)</li><li>V0.1~0.5 — 코어 규칙/데이터 설계</li></ul>`);
  $('#bCredits').onclick = () => modal('제작진', `<p>PROJECT TURN CHESS — 기획·개발·픽셀아트·사운드: 턴 체스 RPG 개발팀 (AI 보조 제작)</p><p>모든 그래픽은 코드로 직접 그린 오리지널 픽셀아트, 효과음/BGM은 WebAudio 합성음입니다. 외부 게임의 에셋을 사용하지 않았습니다.</p><p>엔진: Phaser 3 (MIT) · 서버: Supabase · 호스팅: Netlify</p>`);
}

function loginScreen() {
  modal('로그인 / 계정 복구', `<p>이 게임은 개인정보 없이 <b>기기 계정</b>을 사용합니다. 다른 기기에서 이어하려면 아래 <b>복구 코드</b>를 복사해 두세요.</p>
    <label>내 복구 코드</label><textarea readonly class="code">${exportCode()}</textarea>
    <label>다른 기기의 복구 코드 붙여넣기</label><textarea id="imp" class="code"></textarea><button class="btn" id="bImp">이 계정으로 로그인</button>`);
  $('#bImp').onclick = async () => { try { importCode($<HTMLTextAreaElement>('#imp').value); character = null; closeModal(); toast('계정을 불러왔습니다', 'ok'); await ensureCharacter(); } catch (e) { toast(String((e as Error).message), 'err'); } };
}

async function ensureCharacter() {
  const r = await api.me();
  if (r.ok) { character = r.character; return lobbyScreen(); }
  createCharacterScreen();
}

/* ================= 캐릭터 생성 ================= */
function createCharacterScreen() {
  const ap: Appearance = { body: 0, skin: 0, hair: 0, hairColor: 0, outfit: 0 };
  ui.innerHTML = `<div class="screen panel-screen"><h2>캐릭터 생성</h2>
    <div class="create"><canvas id="pv" width="128" height="96"></canvas>
    <div class="opts">
      <label>닉네임 (2~12자)</label><input id="nick" maxlength="12" placeholder="모험가 이름">
      ${(['skin', 'hair', 'hairColor', 'outfit'] as const).map((k) => `<div class="opt"><span>${{ skin: '피부색', hair: '머리 스타일', hairColor: '머리 색', outfit: '기본 의상' }[k]}</span><button class="btn sm" data-k="${k}" data-d="-1">◀</button><b id="v_${k}">1</b><button class="btn sm" data-k="${k}" data-d="1">▶</button></div>`).join('')}
    </div></div>
    <p class="hint">실명·전화번호·학교 등 개인정보는 입력하지 마세요.</p>
    <button class="btn big" id="bMake">모험 시작</button> <button class="btn" id="bBack">뒤로</button></div>`;
  const max = { skin: SKINS.length, hair: 6, hairColor: HAIR_COLORS.length, outfit: OUTFITS.length };
  const draw = () => { const c = $<HTMLCanvasElement>('#pv').getContext('2d')!; c.clearRect(0, 0, 128, 96); (['down', 'left', 'right', 'up'] as Dir[]).forEach((d, i) => drawCharacter(c, i * 32, 24, d, 0, { skin: ap.skin, hair: ap.hair, hairColor: ap.hairColor, outfit: OUTFITS[ap.outfit], weapon: 'stick', shield: false, stage: 0, armor: null, trim: '#ccc' })); for (const k of Object.keys(max)) $(`#v_${k}`).textContent = String((ap as any)[k] + 1); };
  ui.querySelectorAll<HTMLButtonElement>('[data-k]').forEach((b) => b.onclick = () => { const k = b.dataset.k as keyof typeof max; (ap as any)[k] = ((ap as any)[k] + Number(b.dataset.d) + max[k]) % max[k]; sfx.ui(); draw(); });
  draw();
  $('#bBack').onclick = titleScreen;
  $('#bMake').onclick = async () => {
    const r = await api.register($<HTMLInputElement>('#nick').value.trim(), ap);
    if (!r.ok) return toast(r.error ?? '실패', 'err');
    character = r.character; toast('캐릭터가 생성되었습니다!', 'ok'); lobbyScreen();
  };
}

/* ================= 로비 ================= */
async function lobbyScreen() {
  leaveGameView();
  const params = new URLSearchParams(location.search); const invite = params.get('room');
  ui.innerHTML = `<div class="screen panel-screen lobby"><h2>서버 선택</h2><p>안녕하세요, <b>${esc(character!.nickname)}</b> 님 (Lv.${character!.level})</p>
    <div class="cols"><div class="box"><h3>서버 만들기</h3>
      <label>서버 이름</label><input id="rName" maxlength="24" value="${esc(character!.nickname)}의 모험">
      <label>최대 인원 (2~10)</label><input id="rMax" type="number" min="2" max="10" value="6">
      <label class="chk"><input type="checkbox" id="rPriv" checked> 비공개 (초대 코드로만 입장, 권장)</label>
      <button class="btn big" id="bCreate">서버 생성</button></div>
    <div class="box"><h3>초대 코드로 입장</h3><input id="rCode" maxlength="8" placeholder="예: K7QX2M" value="${esc(invite ?? '')}"><button class="btn big" id="bJoin">입장</button>
      <h3>공개 서버</h3><div id="pub">불러오는 중...</div><button class="btn sm" id="bRef">새로고침</button></div></div>
    <button class="btn" id="bBack">타이틀로</button></div>`;
  $('#bBack').onclick = titleScreen;
  $('#bCreate').onclick = async () => { const r = await api.create($<HTMLInputElement>('#rName').value, Number($<HTMLInputElement>('#rMax').value), $<HTMLInputElement>('#rPriv').checked); if (!r.ok) return toast(r.error!, 'err'); enterRoom(r.roomId, r.state); };
  $('#bJoin').onclick = async () => { const r = await api.join($<HTMLInputElement>('#rCode').value); if (!r.ok) return toast(r.error!, 'err'); enterRoom(r.roomId, r.state); };
  const loadPub = async () => { const r = await api.list(); $('#pub').innerHTML = r.ok && r.rooms.length ? r.rooms.map((x) => `<div class="row"><span>${esc(x.name)} (${x.players}/${x.max})${x.started ? ' · 진행중' : ''}</span><button class="btn sm" data-code="${x.code}">입장</button></div>`).join('') : '<p class="hint">공개 서버가 없습니다.</p>'; $('#pub').querySelectorAll<HTMLButtonElement>('[data-code]').forEach((b) => b.onclick = async () => { const r2 = await api.join(b.dataset.code!); if (!r2.ok) return toast(r2.error!, 'err'); enterRoom(r2.roomId, r2.state); }); };
  $('#bRef').onclick = loadPub; loadPub();
  if (invite) $('#bJoin').click();
}

/* ================= 룸 진입 & 동기화 ================= */
let channel: ReturnType<typeof subscribeRoom> | null = null;
let hbTimer = 0, tickTimer = 0, uiTimer = 0;
function enterRoom(id: string, s: RoomState) {
  roomId = id; history.replaceState(null, '', `?room=${s.code}`);
  channel?.unsubscribe(); channel = subscribeRoom(id, (ns) => applyState(ns));
  applyState(s, true);
  clearInterval(hbTimer); clearInterval(tickTimer); clearInterval(uiTimer);
  hbTimer = window.setInterval(() => act({ t: 'heartbeat' }, true), 15_000);
  tickTimer = window.setInterval(async () => {
    if (!state || !roomId) return; const now = Date.now();
    const dl = state.phase === 'BATTLE' ? state.activeBattle?.deadline ?? 0 : state.phase === 'EXPLORING' ? state.turnDeadline : 0;
    if (dl && now > dl + 1500) await act({ t: 'tick' }, true);
    const fresh = await fetchRoom(roomId); if (fresh && fresh.version > (state?.version ?? -1)) applyState(fresh); // 실시간 누락 대비
  }, 4000);
  uiTimer = window.setInterval(() => renderTimers(), 500);
}

function applyState(ns: RoomState, force = false) {
  if (!force && state && ns.version < state.version) return;
  const prev = state; state = ns;
  const mine = ns.players[me()]; if (mine) { if (character && mine.char.level > character.level) { sfx.levelup(); toast(`레벨 업! Lv.${mine.char.level}`, 'ok'); } character = mine.char; }
  if (!ns.started) return waitingRoom();
  ensureGameView();
  scene?.sync(ns);
  playBattleFx(prev, ns);
  const cur = ns.phase === 'EXPLORING' ? ns.turnOrder[ns.currentTurnIndex] : '';
  if (cur !== lastTurnPid) { lastTurnPid = cur; if (cur === me()) { sfx.turn(); toast('당신의 턴입니다! 한 칸 이동하거나 턴을 넘기세요', 'ok'); } }
  renderHud();
}

async function act(a: Action, quiet = false) {
  if (!roomId) return null;
  if (busy && !quiet) return null; if (!quiet) busy = true;
  try {
    const r = await api.act(roomId, a);
    if (r.ok && r.state) applyState(r.state);
    else if (!quiet && r.error) { toast(r.error, 'err'); }
    return r;
  } finally { if (!quiet) busy = false; }
}

/* ================= 대기실 ================= */
function waitingRoom() {
  leaveGameView();
  const s = state!; const now = Date.now(); const host = s.hostId === me();
  const link = `${location.origin}/?room=${s.code}`;
  const online = Object.values(s.players).filter((p) => now - p.lastSeen < OFFLINE_MS);
  const ready = online.filter((p) => p.ready).length;
  ui.innerHTML = `<div class="screen panel-screen"><h2>대기실 — ${esc(s.name)}</h2>
    <p>초대 코드 <b class="code-big">${s.code}</b> <button class="btn sm" id="bCopy">초대 링크 복사</button></p>
    <p>인원 ${Object.keys(s.players).length}/${s.maxPlayers} · 준비 ${ready}명 · 최소 ${MIN_PLAYERS}명의 실제 플레이어가 준비해야 시작할 수 있습니다.</p>
    <div class="plist">${Object.values(s.players).map((p) => `<div class="pcard ${p.ready ? 'ready' : ''}"><canvas data-pid="${p.id}" width="32" height="48"></canvas><b>${esc(p.char.nickname)}</b><span>Lv.${p.char.level} ${currentJob(p.char)?.name ?? '모험가'}</span><span>${s.hostId === p.id ? '👑 방장 ' : ''}${p.ready ? '✅ 준비' : '⌛ 대기'}${now - p.lastSeen > OFFLINE_MS ? ' (오프라인)' : ''}</span></div>`).join('')}</div>
    ${online.length < 2 ? '<p class="warn">다른 친구가 접속하기를 기다리는 중입니다... (혼자서는 플레이할 수 없습니다)</p>' : ''}
    ${host ? `<label>턴 제한 시간</label><select id="tSec">${TURN_CHOICES.map((t) => `<option ${t === s.turnSeconds ? 'selected' : ''}>${t}</option>`).join('')}</select>` : ''}
    <div class="row"><button class="btn big" id="bReady">${s.players[me()]?.ready ? '준비 취소' : '준비'}</button>${host ? `<button class="btn big" id="bGo" ${ready >= MIN_PLAYERS ? '' : 'disabled'}>게임 시작</button>` : ''}<button class="btn" id="bLeave">나가기</button></div></div>`;
  ui.querySelectorAll<HTMLCanvasElement>('canvas[data-pid]').forEach((cv) => { const p = s.players[cv.dataset.pid!]; drawCharacter(cv.getContext('2d')!, 0, 0, 'down', 0, lookFromChar(p.char)); });
  $('#bCopy').onclick = () => { navigator.clipboard?.writeText(link); toast('초대 링크를 복사했습니다', 'ok'); };
  $('#bReady').onclick = () => act({ t: 'ready', ready: !s.players[me()]?.ready });
  if (host) { $('#bGo').onclick = () => act({ t: 'start' }); $<HTMLSelectElement>('#tSec').onchange = (e) => act({ t: 'settings', turnSeconds: Number((e.target as HTMLSelectElement).value) }); }
  $('#bLeave').onclick = leaveRoom;
}
function lookFromChar(c: CharacterData) { const j = currentJob(c); return { skin: c.appearance.skin, hair: c.appearance.hair, hairColor: c.appearance.hairColor, outfit: j ? j.color : OUTFITS[c.appearance.outfit], weapon: c.equipment.weapon ? ITEMS[c.equipment.weapon]?.weapon ?? null : null, shield: !!c.equipment.offhand, stage: j?.stage ?? 0, armor: null, trim: '#f0d060' }; }

async function leaveRoom() { await act({ t: 'leave' }, true); channel?.unsubscribe(); roomId = null; state = null; clearInterval(hbTimer); clearInterval(tickTimer); history.replaceState(null, '', '/'); lobbyScreen(); }

/* ================= 게임 화면 ================= */
function leaveGameView() { if (game) { game.destroy(true); game = null; scene = null; } document.body.classList.remove('ingame'); }
function ensureGameView() {
  if (game) return;
  document.body.classList.add('ingame');
  ui.innerHTML = `<div id="hud">
    <div id="stat" class="frame"></div>
    <div id="turns" class="frame"></div>
    <div id="mini" class="frame"><canvas id="miniCv" width="128" height="88"></canvas><div id="region"></div></div>
    <div id="quest" class="frame"></div>
    <div id="logbox" class="frame"></div>
    <div id="chat" class="frame"><div id="chatLog"></div><input id="chatIn" maxlength="120" placeholder="지역 채팅 (Enter)"></div>
    <div id="pad"><button data-d="up">▲</button><button data-d="left">◀</button><button data-d="right">▶</button><button data-d="down">▼</button></div>
    <div id="acts"></div>
    <div id="menuBar"><button data-p="inv" title="B">가방</button><button data-p="char">캐릭터</button><button data-p="job">직업</button><button data-p="skill" title="K">스킬</button><button data-p="quest" title="J">퀘스트·도감</button><button data-p="map" title="M">지도</button><button data-p="set" title="ESC">설정</button></div>
    <div id="battle" class="frame hidden"></div>
  </div>`;
  const ws = new WorldScene();
  ws.hooks = { myId: me, onTileClick: onTileClick };
  scene = ws;
  game = new Phaser.Game({ type: Phaser.AUTO, parent: 'game', backgroundColor: '#1a1a2a', pixelArt: true, roundPixels: true, scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight }, scene: ws, fps: { target: 60 } });
  ws.state = state;
  $('#pad').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.onclick = () => move(b.dataset.d as Dir));
  $('#menuBar').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.onclick = () => openPanel(b.dataset.p!));
  const ci = $<HTMLInputElement>('#chatIn'); ci.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && ci.value.trim()) { act({ t: 'chat', text: ci.value }); ci.value = ''; } };
  drawMinimapBase();
}

function move(d: Dir) { sfx.move(); act({ t: 'move', dir: d }); }
window.addEventListener('keydown', (e) => {
  if (!game || (e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
  const k = e.key.toLowerCase();
  const dirs: Record<string, Dir> = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' };
  if (dirs[k]) { e.preventDefault(); move(dirs[k]); }
  else if (k === 'b') openPanel('inv'); else if (k === 'k') openPanel('skill'); else if (k === 'j') openPanel('quest'); else if (k === 'm') openPanel('map');
  else if (k === 'escape') { if ($('#modal')) closeModal(); else openPanel('set'); }
  else if (k === ' ' || k === 'enter') { const b = document.querySelector<HTMLButtonElement>('#acts button.primary'); b?.click(); }
});

function onTileClick(x: number, y: number) {
  if (!state) return; const p = state.players[me()]; if (!p) return;
  const npc = NPCS.find((n) => n.x === x && n.y === y);
  if (npc) { if (Math.max(Math.abs(npc.x - p.x), Math.abs(npc.y - p.y)) <= 1) return npcDialog(npc.id); return toast(`${npc.name}에게 가까이 가세요`); }
  const m = state.monsters.find((mm) => mm.alive && x >= mm.x && y >= mm.y && x < mm.x + MONSTERS[mm.type].size && y < mm.y + MONSTERS[mm.type].size);
  if (m) { if (state.activeBattle?.monsterUid === m.uid) return; if (isAdjacentToMonster(p.x, p.y, m)) return act({ t: 'battleStart', monsterUid: m.uid }); return toast(`${MONSTERS[m.type].name}: 인접(8방향 1칸)해야 전투 가능`); }
  const dx = x - p.x, dy = y - p.y;
  if (Math.abs(dx) + Math.abs(dy) === 1) move(dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up');
}

/* ================= HUD ================= */
function renderHud() {
  if (!state || !game) return; const s = state; const p = s.players[me()]; if (!p) return; const c = p.char; const st = computeStats(c);
  const job = currentJob(c);
  $('#stat').innerHTML = `<div class="nm">${c.title ? `<i>«${esc(c.title)}»</i> ` : ''}<b>${esc(c.nickname)}</b> Lv.${c.level} ${job ? job.name : '모험가'}${c.lifeJob ? ` / ${JOBS[c.lifeJob].name}` : ''}</div>
    ${bar('HP', c.hp, st.maxHp, '#e04848')}${bar('MP', c.mp, st.maxMp, '#4878e0')}${c.level >= MAX_LEVEL ? `<div class="sub">초월 숙련도 ${c.transcend}</div>` : bar('EXP', c.exp, expToNext(c.level), '#e0c048')}
    <div class="sub">💰 ${c.gold}G · SP ${c.skillPoints}</div>`;
  const now = Date.now();
  $('#turns').innerHTML = `<div class="ttl">${phaseName(s.phase)} · 라운드 ${s.round}</div>` + s.turnOrder.map((id, i) => {
    const q = s.players[id]; if (!q) return ''; const cur = s.phase === 'EXPLORING' && i === s.currentTurnIndex; const off = now - q.lastSeen > OFFLINE_MS;
    return `<div class="t ${cur ? 'cur' : ''} ${off ? 'off' : ''} ${id === me() ? 'me' : ''}">${i + 1}. ${esc(q.char.nickname)}${cur ? ' ◀' : ''}${off ? ' (끊김)' : ''}</div>`;
  }).join('') + (s.pendingJoin.length ? `<div class="t off">+ 합류 대기 ${s.pendingJoin.length}</div>` : '') + `<div id="timer"></div>`;
  $('#region').textContent = regionAt(p.x, p.y) + ` (${p.x},${p.y})`;
  drawMinimap();
  // 퀘스트 추적
  const q = trackQuest(c); $('#quest').innerHTML = `<b>📜 ${q.title}</b><div>${q.desc}</div>`;
  $('#logbox').innerHTML = s.log.slice(-5).map((l) => `<div>${esc(l)}</div>`).join('');
  $('#chat').style.display = settings.chat ? '' : 'none';
  $('#chatLog').innerHTML = s.chat.slice(-6).map((m) => `<div><b>${esc(m.from)}</b>: ${esc(m.text)}</div>`).join('');
  renderActions(); renderBattle(); renderTimers();
  if (c.fishing && !$('#modal')) openPanel('fish');
  if ($('#modal')?.dataset.panel) refreshPanel();
}
const bar = (n: string, v: number, m: number, col: string) => `<div class="bar"><span>${n}</span><div><i style="width:${Math.max(0, Math.min(100, (v / m) * 100))}%;background:${col}"></i></div><em>${v}/${m === Infinity ? '-' : m}</em></div>`;
const phaseName = (ph: string) => ({ WAITING: '대기', EXPLORING: '탐험', BATTLE: '⚔ 전투 중 (전체 정지)', PAUSED: '⏸ 일시정지', RECOVERING: '복구 중' }[ph] ?? ph);

function renderTimers() {
  if (!state || !game) return; const el = $('#timer'); if (!el) return;
  const dl = state.phase === 'BATTLE' ? state.activeBattle?.deadline : state.phase === 'EXPLORING' ? state.turnDeadline : 0;
  el.textContent = dl ? `⏱ ${Math.max(0, Math.ceil((dl - Date.now()) / 1000))}초` : '';
  if (state.phase === 'PAUSED') el.textContent = '두 번째 플레이어를 기다리는 중...';
}

function renderActions() {
  const s = state!; const p = s.players[me()]; const myTurn = s.phase === 'EXPLORING' && s.turnOrder[s.currentTurnIndex] === me();
  const adjM = s.monsters.filter((m) => m.alive && isAdjacentToMonster(p.x, p.y, m));
  const npc = NPCS.find((n) => Math.max(Math.abs(n.x - p.x), Math.abs(n.y - p.y)) <= 1);
  const btns: string[] = [];
  if (myTurn) {
    for (const m of adjM) btns.push(`<button class="primary danger" data-a="battle:${m.uid}">⚔ ${MONSTERS[m.type].name} 전투</button>`);
    if (s.turnStage === 'act') btns.push(`<button data-a="gather">🪓 채집</button>`);
    btns.push(`<button class="${adjM.length ? '' : 'primary'}" data-a="pass">턴 넘기기</button>`);
  } else if (s.phase === 'EXPLORING') btns.push(`<span class="wait">${esc(s.players[s.turnOrder[s.currentTurnIndex]]?.char.nickname ?? '')} 님의 턴...</span>`);
  if (npc) btns.push(`<button data-a="npc:${npc.id}">💬 ${npc.name.split(' ').pop()}</button>`);
  if (isNearWater(p.x, p.y) && s.phase === 'EXPLORING') btns.push(`<button data-a="fish">🎣 낚시</button>`);
  if (MAP[p.y * W + p.x] !== undefined && nearSoil(p.x, p.y)) btns.push(`<button data-a="farm">🌱 농장</button>`);
  $('#acts').innerHTML = btns.join('');
  $('#acts').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.onclick = () => {
    const [k, v] = b.dataset.a!.split(':');
    if (k === 'battle') act({ t: 'battleStart', monsterUid: v }); else if (k === 'pass') act({ t: 'pass' }); else if (k === 'gather') act({ t: 'gather' });
    else if (k === 'npc') npcDialog(v); else if (k === 'fish') { act({ t: 'fishStart' }).then((r) => r?.ok && openPanel('fish')); } else if (k === 'farm') openPanel('farm');
  });
}
function nearSoil(x: number, y: number) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (MAP[(y + dy) * W + x + dx] === T.SOIL) return true; return false; }

/* ================= 전투 UI ================= */
function renderBattle() {
  const el = $('#battle'); const s = state!; const b = s.activeBattle;
  if (!b) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  const mine = b.combatants[me()]; const myTurn = b.order[b.turnIdx] === me();
  const c = character!;
  const skills = Object.entries(c.skills).filter(([id, r]) => r > 0 && !SKILLS[id]?.passive);
  const items = Object.keys(c.inventory).filter((id) => ITEMS[id]?.heal || ITEMS[id]?.mpHeal);
  el.innerHTML = `<div class="bt">⚔ 전투 ${mine ? '' : '(관전 중)'} · 라운드 ${b.round}${b.telegraph ? ' · <span class="warn">⚠ 보스 강공격 예고!</span>' : ''}</div>
    <div class="combatants">${b.order.map((id, i) => { const cb = b.combatants[id]; if (!cb) return ''; return `<div class="cb ${i === b.turnIdx ? 'cur' : ''} ${cb.kind}"><b>${esc(cb.name)}</b>${bar('HP', cb.hp, cb.maxHp, cb.kind === 'monster' ? '#e03030' : '#40c060')}${cb.kind === 'player' ? bar('MP', cb.mp, cb.maxMp, '#4878e0') : ''}<small>${cb.statuses.map((x) => ({ poison: '☠중독', burn: '🔥화상', stun: '💫기절', atkup: '⬆공격', shield: '🛡보호막' }[x.id] ?? x.id)).join(' ')}${cb.defending ? ' 🛡방어' : ''}</small></div>`; }).join('')}</div>
    ${mine ? `<div class="bacts ${myTurn ? '' : 'dim'}">
      <button class="primary" data-b="attack">일반 공격</button>
      <select id="bSkill"><option value="">스킬 선택</option>${skills.map(([id, r]) => { const sk = SKILLS[id]; const cd = mine.cooldowns[id] ?? 0; return `<option value="${id}" ${cd > 0 || mine.mp < sk.mp ? 'disabled' : ''}>${sk.name} Lv${r} (MP ${sk.mp}${cd ? `, 대기 ${cd}` : ''}) — ${sk.desc}</option>`; }).join('')}</select><button data-b="skill">스킬</button>
      <button data-b="defend">방어</button>
      <select id="bItem"><option value="">아이템</option>${items.map((id) => `<option value="${id}">${ITEMS[id].name} ×${c.inventory[id]}</option>`).join('')}</select><button data-b="item">사용</button>
      <button data-b="flee">도주</button></div>` : '<p class="hint">다른 플레이어의 전투를 관전 중입니다. 전투가 끝날 때까지 서버 전체 이동이 정지됩니다.</p>'}
    <div class="blog">${b.log.slice(-6).map((l) => `<div>${esc(l)}</div>`).join('')}</div>`;
  el.querySelectorAll<HTMLButtonElement>('[data-b]').forEach((btn) => btn.onclick = () => {
    const k = btn.dataset.b as 'attack' | 'defend' | 'flee' | 'skill' | 'item';
    if (k === 'skill') { const v = $<HTMLSelectElement>('#bSkill').value; if (!v) return toast('스킬을 선택하세요'); act({ t: 'battle', act: 'skill', skillId: v }); }
    else if (k === 'item') { const v = $<HTMLSelectElement>('#bItem').value; if (!v) return toast('아이템을 선택하세요'); act({ t: 'battle', act: 'item', itemId: v }); }
    else act({ t: 'battle', act: k });
  });
}

function playBattleFx(prev: RoomState | null, ns: RoomState) {
  const b = ns.activeBattle ?? null;
  const logs = b ? b.log : ns.lastBattle && prev?.activeBattle ? ns.lastBattle.log : [];
  const id = b?.id ?? prev?.activeBattle?.id ?? '';
  if (id !== lastBattleId) { lastBattleId = id; lastBattleLogLen = b ? 0 : Math.max(0, logs.length - 4); }
  const fresh = logs.slice(lastBattleLogLen); lastBattleLogLen = logs.length;
  if (!fresh.length || !scene) return;
  const battle = b ?? prev?.activeBattle; if (!battle) return;
  const m = ns.monsters.find((x) => x.uid === battle.monsterUid)!; const msize = MONSTERS[m.type].size;
  fresh.forEach((line, i) => setTimeout(() => {
    const dmg = line.match(/(\d+) 피해/)?.[1]; const heal = line.match(/HP (\d+) 회복/)?.[1];
    const actor = Object.values(ns.players).find((p) => line.startsWith(p.char.nickname));
    if (actor && /의 공격|\[/.test(line)) {
      scene!.attackLunge(actor.id, m);
      const sk = line.match(/\[(.+?)\]/)?.[1]; const skDef = sk ? Object.values(SKILLS).find((x) => x.name === sk) : null;
      const kind = /치명타/.test(line) ? 'crit' : skDef ? vfxFor(skDef.effect, skDef.jobId, !!skDef.ultimate) : 'slash';
      if (skDef) sfx.magic(); else sfx.attack();
      if (skDef?.ultimate) scene!.vfx('awaken', actor.x, actor.y);
      scene!.vfx(kind, m.x, m.y, dmg ? `-${dmg}` : heal ? `+${heal}` : '', kind === 'crit' ? '#ff5050' : '#ffffff', msize);
    } else if (line.startsWith(MONSTERS[m.type].name) && dmg) {
      const target = Object.values(ns.players).find((p) => line.includes(`${p.char.nickname}에게`));
      sfx.hit(); if (target) scene!.vfx(/강타|지면|범위|진동/.test(line) ? 'shock' : 'slash', target.x, target.y, `-${dmg}`, '#ff8080');
    } else if (/튜토리얼 완료|🏆/.test(line)) { sfx.item(); }
    else if (/보호막|방어/.test(line) && actor) scene!.vfx('shield', actor.x, actor.y);
  }, i * (settings.fastBattle ? 120 : 380)));
}
function vfxFor(effect: string, jobId: string, ult: boolean) {
  const base = jobId.split('_')[0];
  const special: Record<string, string> = { dimsniper: 'rift', dimlord: 'rift', gravitymancer: 'gravity', starcaller: 'star', soulblade: 'soul', runemaster: 'rune', shadowlord: 'shadow', necromancer: 'summon', wraithcaller: 'soul', elementalist: 'summon', puppeteer: 'summon', beastmaster: 'summon' };
  if (special[base]) return special[base];
  return ({ burn: 'fire', stun: 'bolt', poison: 'poison', heal: 'heal', shield: 'shield', drain: 'soul', pierce: 'heavy', buff: 'heavy', damage: ult ? 'heavy' : (JOBS[base]?.role === 'magic' ? 'ice' : 'slash') } as Record<string, string>)[effect] ?? 'slash';
}

/* ================= 미니맵 ================= */
let miniBase: HTMLCanvasElement | null = null;
function drawMinimapBase() {
  miniBase = document.createElement('canvas'); miniBase.width = W * 2; miniBase.height = H * 2; const c = miniBase.getContext('2d')!;
  const col: Record<number, string> = { 0: '#5aa848', 1: '#c9a46a', 2: '#2f6fbf', 3: '#2e6e2e', 4: '#a08060', 5: '#e8d49a', 6: '#5a4e46', 7: '#777', 8: '#7a5232', 9: '#9a6a3a', 10: '#6ab858', 11: '#a87a4a', 12: '#2a221e', 13: '#b5402f', 14: '#6b4423', 15: '#9a6a3a', 16: '#c05050', 17: '#a8a8a0', 18: '#8a8478', 19: '#3f8fd0' };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { c.fillStyle = col[MAP[y * W + x]] ?? '#000'; c.fillRect(x * 2, y * 2, 2, 2); }
}
function drawMinimap() {
  const cv = $<HTMLCanvasElement>('#miniCv'); if (!cv || !miniBase || !state) return; const c = cv.getContext('2d')!;
  c.drawImage(miniBase, 0, 0); for (const n of NPCS) { c.fillStyle = '#ffe066'; c.fillRect(n.x * 2, n.y * 2, 2, 2); }
  for (const m of state.monsters) if (m.alive) { c.fillStyle = MONSTERS[m.type].boss ? '#ff00ff' : '#ff3030'; c.fillRect(m.x * 2, m.y * 2, 2, 2); }
  for (const p of Object.values(state.players)) { c.fillStyle = p.id === me() ? '#ffffff' : '#40e0ff'; c.fillRect(p.x * 2 - 1, p.y * 2 - 1, 4, 4); }
}

/* ================= 퀘스트 ================= */
const QUESTS = [
  { id: 'q_first_slime', title: '첫 번째 슬라임', desc: '시작의 초원의 슬라임에게 다가가(8방향 인접) 전투하세요. 나무 막대기 3회 공격!', done: (c: CharacterData) => c.tutorialDone },
  { id: 'q_chief', title: '이장의 부탁', desc: '동쪽 스타터 마을의 마을이장 오르벤과 대화하세요.', done: (c: CharacterData) => c.questsDone.includes('q_chief') },
  { id: 'q_plains', title: '초원의 위협', desc: '좀비 2마리 처치 (푸른 초원)', done: (c: CharacterData) => (c.kills.zombie ?? 0) >= 2 },
  { id: 'q_cook', title: '요리사의 재료', desc: '고기를 구해 요리사 포포에게서 구운 고기를 만드세요.', done: (c: CharacterData) => (c.lifeSkill.cooking ?? 0) > 0 },
  { id: 'q_fish', title: '첫 번째 낚시', desc: '물가에서 낚시로 물고기를 낚으세요.', done: (c: CharacterData) => (c.lifeSkill.fishing ?? 0) > 0 },
  { id: 'q_farm', title: '농부의 시작', desc: '농장에서 작물을 심고 수확하세요.', done: (c: CharacterData) => (c.lifeSkill.farming ?? 0) > 0 },
  { id: 'q_job', title: '첫 전직', desc: '레벨 5 달성 후 직업 훈련관 카이렌에게서 전직하세요.', done: (c: CharacterData) => c.jobPath.length > 0 },
  { id: 'q_goblin', title: '고블린의 습격', desc: '고블린 3마리 처치 (동쪽 고블린 동굴)', done: (c: CharacterData) => (c.kills.goblin ?? 0) >= 3 },
  { id: 'q_cave', title: '동굴 탐험', desc: '엘리트 고블린과 골렘을 처치하세요.', done: (c: CharacterData) => (c.kills.goblin_elite ?? 0) > 0 && (c.kills.golem ?? 0) > 0 },
  { id: 'q_golem', title: '골렘의 심장', desc: '동굴 최심부의 고대 골렘(보스)을 파티로 처치하세요.', done: (c: CharacterData) => c.bossesDefeated.includes('golem_boss') },
  { id: 'q_sail', title: '새로운 대륙으로', desc: '레벨 10 + 골렘 보스 처치 + 200G로 항구에서 세레스 왕국 항로 해금', done: (c: CharacterData) => c.worldUnlocked >= 2 },
];
function trackQuest(c: CharacterData) { return QUESTS.find((q) => !q.done(c)) ?? { title: '모든 메인 퀘스트 완료!', desc: '레벨 50과 4차 전직을 목표로 하세요.' }; }

/* ================= 모달 / 패널 ================= */
function modal(title: string, html: string, panel = '') {
  closeModal();
  const m = document.createElement('div'); m.id = 'modal'; m.dataset.panel = panel;
  m.innerHTML = `<div class="mbox frame"><div class="mhead"><b>${title}</b><button class="btn sm" id="mClose">✕</button></div><div class="mbody">${html}</div></div>`;
  document.body.appendChild(m); $('#mClose').onclick = closeModal; m.onclick = (e) => { if (e.target === m) closeModal(); };
}
function closeModal() { $('#modal')?.remove(); }
let currentPanel = ''; let panelArg = '';
function refreshPanel() { if (currentPanel && $('#modal')) { const sc = $('.mbody')?.scrollTop ?? 0; openPanel(currentPanel, panelArg); const b = $('.mbody'); if (b) b.scrollTop = sc; } }

function iconHtml(id: string) {
  const it = ITEMS[id]; const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16; const kind = it.weapon ?? (it.kind === 'equip' ? (id.startsWith('rod') ? 'rod' : 'armor') : it.kind === 'fish' ? 'fish' : it.kind);
  drawIcon(cv.getContext('2d')!, 0, 0, kind, RARITY[it.rarity].color); return `<img class="ico" src="${cv.toDataURL()}">`;
}
const itemLine = (id: string) => { const it = ITEMS[id]; const r = RARITY[it.rarity]; return `${iconHtml(id)}<span style="color:${r.color}">${r.icon} ${it.name}</span> <small>[${r.name}]</small>`; };

function openPanel(name: string, arg = '') {
  if (!state || !character) return; currentPanel = name; panelArg = arg; const c = character; const p = state.players[me()];
  const st = computeStats(c);
  switch (name) {
    case 'inv': {
      const slots: EquipSlot[] = ['weapon', 'offhand', 'armor', 'helmet', 'gloves', 'boots', 'necklace', 'ring'];
      const names: Record<EquipSlot, string> = { weapon: '주무기', offhand: '보조/방패', armor: '갑옷', helmet: '투구', gloves: '장갑', boots: '신발', necklace: '목걸이', ring: '반지' };
      const q = arg.toLowerCase();
      const inv = Object.entries(c.inventory).filter(([id]) => !q || ITEMS[id]?.name.includes(q)).sort((a, b) => (ITEMS[a[0]].kind > ITEMS[b[0]].kind ? 1 : -1));
      modal('가방 & 장비 (B)', `<div class="equip">${slots.map((s) => `<div class="slot"><small>${names[s]}</small>${c.equipment[s] ? `${itemLine(c.equipment[s]!)} <button class="btn sm" data-u="${s}">해제</button>` : '<i>비어있음</i>'}</div>`).join('')}</div>
        <p>공격 ${st.atk} · 마공 ${st.matk} · 방어 ${st.def} · 치명 ${st.crit}% · 칸 ${Object.keys(c.inventory).length}/40</p><input id="invQ" placeholder="검색" value="${esc(arg)}">
        <div class="items">${inv.map(([id, n]) => { const it = ITEMS[id]; return `<div class="row">${itemLine(id)} ×${n}<span class="sp"></span>${it.slot ? `<button class="btn sm" data-e="${id}">장착</button>` : ''}${it.heal || it.mpHeal ? `<button class="btn sm" data-use="${id}">사용</button>` : ''}<button class="btn sm" data-sell="${id}">판매 ${Math.floor(it.price / 2)}G</button></div>`; }).join('')}</div>`, 'inv');
      $('#invQ').oninput = (e) => { panelArg = (e.target as HTMLInputElement).value; const v = panelArg; openPanel('inv', v); const i = $<HTMLInputElement>('#invQ'); i.focus(); i.setSelectionRange(v.length, v.length); };
      bind('[data-u]', (b) => act({ t: 'unequip', slot: b.dataset.u as EquipSlot }));
      bind('[data-e]', (b) => act({ t: 'equip', itemId: b.dataset.e! }));
      bind('[data-use]', (b) => act({ t: 'use', itemId: b.dataset.use! }));
      bind('[data-sell]', (b) => act({ t: 'sell', itemId: b.dataset.sell! }).then((r) => r?.ok && sfx.buy()));
      break;
    }
    case 'shop': {
      const shop = SHOPS[arg]; const cur = (slot?: EquipSlot) => (slot && c.equipment[slot] ? ITEMS[c.equipment[slot]!] : null);
      modal(shop.name, `<p>💰 ${c.gold}G</p><div class="items">${shop.items.map((id) => { const it = ITEMS[id]; const e = cur(it.slot); const pw = (x: typeof it | null) => (x ? (x.atk ?? 0) + (x.matk ?? 0) + (x.def ?? 0) : 0); const diff = it.slot ? pw(it) - pw(e) : 0; const can = c.gold >= it.price && (!it.level || it.level <= c.level); return `<div class="row ${can ? '' : 'dim'}">${itemLine(id)} <small>${it.desc}${it.level && it.level > 1 ? ` · Lv${it.level}` : ''}${it.craft ? ` · 재료: ${Object.entries(it.craft).map(([k, v]) => `${ITEMS[k].name}×${v}`).join(',')}` : ''}${it.slot ? ` <b style="color:${diff > 0 ? '#6f6' : diff < 0 ? '#f66' : '#aaa'}">(${diff >= 0 ? '+' : ''}${diff})</b>` : ''}</small><span class="sp"></span><button class="btn sm" data-buy="${id}">${it.price}G 구매</button></div>`; }).join('')}</div>`, 'shop');
      bind('[data-buy]', (b) => act({ t: 'buy', itemId: b.dataset.buy! }).then((r) => r?.ok && (sfx.buy(), toast('구매 완료', 'ok'))));
      break;
    }
    case 'char': {
      modal('캐릭터 정보', `<div class="cinfo"><canvas id="cPv" width="64" height="96"></canvas><div><b>${esc(c.nickname)}</b> Lv.${c.level}<br>직업: ${c.jobPath.map((j) => JOBS[j].name).join(' → ') || '모험가'}<br>생활: ${c.lifeJob ? JOBS[c.lifeJob].name : '없음'}<br>칭호: ${c.title ?? '없음'}<br>
        HP ${st.maxHp} · MP ${st.maxMp} · 공격 ${st.atk} · 마법공격 ${st.matk} · 방어 ${st.def} · 마법방어 ${st.mdef} · 속도 ${st.speed} · 치명 ${st.crit}% · 치명피해 ${st.critDmg}% · 회피 ${st.evade}%<br>
        생활 숙련: ${Object.entries(c.lifeSkill).map(([k, v]) => `${{ fishing: '낚시', farming: '농사', cooking: '요리', gathering: '채집', logging: '벌목', mining: '채광' }[k] ?? k} ${v}`).join(' · ') || '없음'}<br>
        업적: ${c.achievements.map((a) => ({ first_hunt: '첫 번째 사냥', first_job: '첫 번째 전직', golem_conqueror: '골렘 정복자' }[a] ?? a)).join(', ') || '없음'}<br>해금 월드: ${WORLDS.filter((w) => w.id <= c.worldUnlocked).map((w) => w.name).join(', ')}</div></div>
        ${c.level >= MAX_LEVEL ? '<h3>엔드게임</h3><p>초월 숙련도, 영원의 탑, 레이드, 전설/신화 장비 (준비 중)</p>' : ''}
        <button class="btn sm" id="bRep">플레이어 신고</button>`, 'char');
      const cv = $<HTMLCanvasElement>('#cPv').getContext('2d')!; cv.scale(2, 2); drawCharacter(cv, 0, 0, 'down', 0, lookFromChar(c));
      $('#bRep').onclick = async () => { const t = prompt('신고할 닉네임'); if (!t) return; const why = prompt('사유') ?? ''; await api.report(t, why); toast('신고가 접수되었습니다', 'ok'); };
      break;
    }
    case 'job': {
      const cur = currentJob(c);
      const nexts = cur ? cur.next.map((id) => JOBS[id]) : BASE_JOBS.map((id) => JOBS[id]).filter((j) => j.category !== 'life');
      const lifeNexts = c.lifeJob ? JOBS[c.lifeJob].next.map((id) => JOBS[id]) : BASE_JOBS.map((id) => JOBS[id]).filter((j) => j.category === 'life');
      const tag = (cat: string) => ({ basic: '일반', advanced: '상급', special: '특수/히든', life: '생활' }[cat]);
      const card = (j: (typeof JOBS)[string], life = false) => { const hidden = j.category === 'special' && j.stage === 1 && c.level < 5; return `<div class="jcard ${hidden ? 'locked' : ''}" style="border-color:${j.color}"><b style="color:${j.color}">${hidden ? '???' : j.name}</b> <small>${j.stage}차 · ${tag(j.category)} · ${j.role}</small><div class="hint">${hidden ? '숨겨진 직업 — 힌트: ' + j.unlock.slice(0, 8) + '...' : j.unlock}</div>${hidden ? '' : `<div class="sk">${j.skills.map((s) => SKILLS[s].name).join(' · ')}</div><div class="sub">HP+${j.statBonus.hp} 공+${j.statBonus.atk} 마공+${j.statBonus.matk} 방+${j.statBonus.def} 치명+${j.statBonus.crit}</div>`}<button class="btn sm" data-j="${j.id}" data-life="${life ? 1 : ''}" ${hidden ? 'disabled' : ''}>${life ? '선택' : '전직'}</button></div>`; };
      modal('직업 & 전직 (1차 50종 → 2차 2갈래 → 3차 → 4차)', `<p>현재: <b>${c.jobPath.map((j) => JOBS[j].name).join(' → ') || '모험가 (무직)'}</b> · 전직은 직업 훈련관 옆에서 가능 (Lv5/15/30/45)</p>
        <h3>${cur ? '다음 전직' : '1차 전투 직업 (40종)'}</h3><div class="jgrid">${nexts.map((j) => card(j)).join('') || '<p>최종 4차 직업입니다. 직업 마스터리를 올리세요.</p>'}</div>
        <h3>생활 직업 ${c.lifeJob ? `(현재 ${JOBS[c.lifeJob].name})` : '(10종)'}</h3><div class="jgrid">${lifeNexts.map((j) => card(j, true)).join('')}</div>
        <h3>전직 도감 (${Object.keys(JOBS).length} 노드)</h3><details><summary>전체 전직 트리 보기</summary>${BASE_JOBS.map((b) => { const j = JOBS[b]; const br = (x: string) => [2, 3, 4].map((n) => JOBS[`${b}_${x}${n}`].name).join(' → '); return `<div class="tree"><b style="color:${j.color}">${j.name}</b>: A) ${br('a')} / B) ${br('b')}</div>`; }).join('')}</details>`, 'job');
      bind('[data-j]', (b) => act(b.dataset.life ? { t: 'lifeJob', jobId: b.dataset.j! } : { t: 'jobChange', jobId: b.dataset.j! }));
      break;
    }
    case 'skill': {
      const jobIds = [...c.jobPath, ...(c.lifeJob ? [c.lifeJob] : [])];
      const borrowed = Object.keys(c.skills).filter((id) => !jobIds.includes(SKILLS[id].jobId));
      modal('스킬트리 (K)', `<p>스킬 포인트: <b>${c.skillPoints}</b> <button class="btn sm" id="bReset">초기화 (${50 * c.level}G)</button></p>${jobIds.length ? '' : '<p class="hint">레벨 5에 직업을 얻으면 스킬을 배울 수 있습니다.</p>'}
        ${jobIds.map((jid) => `<h3 style="color:${JOBS[jid].color}">${JOBS[jid].name}</h3>${JOBS[jid].skills.map((sid) => skillRow(sid, c)).join('')}`).join('')}
        ${borrowed.length ? `<h3>초초보자 연구 스킬</h3>${borrowed.map((sid) => skillRow(sid, c)).join('')}` : ''}
        ${c.jobPath[0] === 'novicest' ? `<h3>다른 직업 스킬 연구 (5레벨마다 1개)</h3><select id="nov">${BASE_JOBS.filter((b) => b !== 'novicest').flatMap((b) => JOBS[b].skills.filter((s) => /_s[1-4]$/.test(s))).map((s) => `<option value="${s}">${JOBS[SKILLS[s].jobId].name}: ${SKILLS[s].name} (Lv${SKILLS[s].level})</option>`).join('')}</select><button class="btn sm" id="bNov">연구</button>` : ''}`, 'skill');
      bind('[data-learn]', (b) => act({ t: 'learnSkill', skillId: b.dataset.learn! }));
      $('#bReset').onclick = () => confirm('스킬을 초기화할까요?') && act({ t: 'resetSkills' });
      const nb = document.querySelector<HTMLButtonElement>('#bNov'); if (nb) nb.onclick = () => act({ t: 'learnSkill', skillId: $<HTMLSelectElement>('#nov').value });
      break;
    }
    case 'quest': {
      const kills = Object.values(c.kills).reduce((a, b) => a + b, 0);
      modal('퀘스트 & 도감 (J)', `<h3>메인 퀘스트 — 스타터 마을</h3>${QUESTS.map((q) => `<div class="row ${q.done(c) ? 'done' : ''}">${q.done(c) ? '✅' : '⬜'} <b>${q.title}</b> <small>${q.desc}</small></div>`).join('')}
        <h3>몬스터 도감 (총 처치 ${kills})</h3><div class="codex">${Object.values(MONSTERS).map((m) => { const n = c.kills[m.id] ?? 0; const cv = document.createElement('canvas'); cv.width = 32 * m.size; cv.height = 32 * m.size; const g = cv.getContext('2d')!; drawMonsterIcon(g, m.id, m.size, n === 0); return `<div class="cx"><img src="${cv.toDataURL()}" width="40"><b>${n ? m.name : '???'}</b><small>${n ? `${m.region} · HP ${m.hp} · 처치 ${n} · 드롭: ${m.drops.map(([d]) => ITEMS[d].name).join(',')}` : '미발견'}</small></div>`; }).join('')}</div>`, 'quest');
      break;
    }
    case 'map': {
      modal('월드맵 (M)', `<canvas id="bigMap" width="${W * 6}" height="${H * 6}"></canvas><h3>월드</h3>${WORLDS.map((w) => `<div class="row ${w.id <= c.worldUnlocked ? '' : 'dim'}">${w.id <= c.worldUnlocked ? '🔓' : '🔒'} 월드 ${w.id}: <b>${w.name}</b> (Lv ${w.levels}) · 보스: ${w.boss}${w.id > 1 ? ` · 조건: Lv${w.req.level}, ${w.req.gold}G` : ''}${w.id > 2 ? ' · <i>지역 맵 제작 중</i>' : ''}</div>`).join('')}`, 'map');
      const cv = $<HTMLCanvasElement>('#bigMap').getContext('2d')!; cv.imageSmoothingEnabled = false; if (miniBase) cv.drawImage(miniBase, 0, 0, W * 6, H * 6);
      cv.font = '11px Galmuri11, monospace'; cv.fillStyle = '#fff'; cv.strokeStyle = '#000'; cv.lineWidth = 3;
      for (const [n, x, y] of [['시작의 초원', 2, 36], ['스타터 마을', 22, 22], ['푸른 초원', 3, 12], ['깊은 숲', 46, 5], ['고블린 동굴', 46, 25], ['농장', 24, 4], ['항구', 27, 40], ['바다', 45, 40]] as [string, number, number][]) { cv.strokeText(n, x * 6, y * 6); cv.fillText(n, x * 6, y * 6); }
      cv.fillStyle = '#ff0'; cv.fillRect(p.x * 6 - 3, p.y * 6 - 3, 6, 6);
      break;
    }
    case 'fish': {
      const f = c.fishing; const hands = { rock: '✊ 바위', paper: '✋ 보', scissors: '✌ 가위' } as const;
      modal('🎣 낚시 — 가위바위보', f ? `<p>당긴 횟수 <b>${f.pulls}</b>/11 · 실패 ${f.fails}/${f.maxFails}</p>${f.last ? `<p>나: ${hands[f.last.player]} vs 물고기: ${hands[f.last.fish]} → <b>${{ win: '승리! 줄을 당겼다', lose: '패배... 물고기가 버틴다', draw: '비김, 다시!' }[f.last.result]}</b></p>` : '<p>물고기가 미끼를 물었다!</p>'}
        <div class="row">${(Object.keys(hands) as (keyof typeof hands)[]).map((h) => `<button class="btn big" data-h="${h}">${hands[h]}</button>`).join('')}</div><button class="btn" id="bStop" ${f.pulls < 1 ? 'disabled' : ''}>여기서 끌어올리기</button>
        <p class="hint">0회 실패 · 1~3 간고등어 · 4~5 미역/대구 · 6~7 문어/연어 · 8~9 상어/장어 · 10~11 희귀 어종</p>` : '<p>낚시가 끝났습니다. 결과는 로그를 확인하세요.</p>', 'fish');
      bind('[data-h]', (b) => { sfx.fish(); act({ t: 'fishThrow', hand: b.dataset.h as 'rock' }); });
      const sb2 = document.querySelector<HTMLButtonElement>('#bStop'); if (sb2) sb2.onclick = () => act({ t: 'fishStop' });
      break;
    }
    case 'farm': {
      const now = Date.now();
      modal('🌱 개인 농장', `<p class="hint">작물은 서버 시간 기준으로 자랍니다 (오프라인에도 성장).</p>${c.farm.map((plot, i) => { if (!plot.crop) return `<div class="row">밭 ${i + 1}: 비어있음 <select data-plot="${i}">${Object.entries(CROPS).map(([k, v]) => `<option value="${k}" ${c.inventory[v.seed] ? '' : 'disabled'}>${ITEMS[v.seed].name} (${c.inventory[v.seed] ?? 0})</option>`).join('')}</select><button class="btn sm" data-plant="${i}">심기</button></div>`; const cr = CROPS[plot.crop]; const left = Math.max(0, cr.growMs - (now - plot.plantedAt)); const pct = Math.min(100, ((now - plot.plantedAt) / cr.growMs) * 100); return `<div class="row">밭 ${i + 1}: ${ITEMS[cr.seed].name.replace(' 씨앗', '')} ${pct < 34 ? '🌱 새싹' : pct < 100 ? '🌿 성장 중' : '🌾 다 자람'} ${left ? `(${Math.ceil(left / 1000)}초)` : ''}<button class="btn sm" data-harv="${i}" ${left ? 'disabled' : ''}>수확</button></div>`; }).join('')}`, 'farm');
      bind('[data-plant]', (b) => { const i = Number(b.dataset.plant); const sel = document.querySelector<HTMLSelectElement>(`select[data-plot="${i}"]`)!; act({ t: 'plant', plot: i, crop: sel.value }); });
      bind('[data-harv]', (b) => act({ t: 'harvest', plot: Number(b.dataset.harv) }).then((r) => r?.ok && sfx.item()));
      break;
    }
    case 'cook': {
      modal('요리사 포포의 주방', `${Object.entries(RECIPES).map(([k, r]) => `<div class="row">${itemLine(r.out)} <small>${Object.entries(r.need).map(([i, n]) => `${ITEMS[i].name} ${c.inventory[i] ?? 0}/${n}`).join(', ')} · 숙련 ${r.level} · HP ${ITEMS[r.out].heal}</small><span class="sp"></span><button class="btn sm" data-cook="${k}">요리</button></div>`).join('')}`, 'cook');
      bind('[data-cook]', (b) => act({ t: 'cook', recipe: b.dataset.cook! }).then((r) => r?.ok && sfx.item()));
      break;
    }
    case 'harbor': {
      modal('항구 — 마르코', `${WORLDS.slice(1).map((w) => `<div class="row">월드 ${w.id} ${w.name} · Lv${w.req.level} · ${w.req.boss ? MONSTERS[w.req.boss].name + ' 처치 · ' : ''}${w.req.gold}G <span class="sp"></span>${w.id <= c.worldUnlocked ? (w.id === 2 ? `<button class="btn sm" data-sail="2">⛵ 항해</button>` : '✅ 해금됨 (맵 개발 중)') : `<button class="btn sm" data-sail="${w.id}">출항</button>`}</div>`).join('')}<div class="row">월드 1 시작의 대륙 <span class="sp"></span><button class="btn sm" data-sail="1">⛵ 귀환</button></div><p class="hint">월드 2 세레스 왕국까지 맵이 있습니다. 월드 3~5는 항로 해금만 되고, 지역 맵은 개발 중입니다.</p>`, 'harbor');
      bind('[data-sail]', (b) => act({ t: 'sail', world: Number(b.dataset.sail) }));
      break;
    }
    case 'set': settingsPanel(true); break;
  }
}
function skillRow(sid: string, c: CharacterData) { const s = SKILLS[sid]; const r = c.skills[sid] ?? 0; return `<div class="row ${s.level > c.level ? 'dim' : ''}"><b>${s.name}</b>${s.passive ? ' <small>[패시브]</small>' : ''}${s.ultimate ? ' <small style="color:#fc6">[각성기]</small>' : ''} <small>Lv${s.level} · ${s.desc}${s.passive ? '' : ` · MP ${s.mp} · 대기 ${s.cooldown}`}</small><span class="sp"></span>${r}/${s.ultimate ? 1 : 5}<button class="btn sm" data-learn="${sid}">+</button></div>`; }
function drawMonsterIcon(g: CanvasRenderingContext2D, id: string, size: number, silhouette: boolean) {
  drawMonster(g, 0, 0, id, 0, size);
  if (silhouette) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#111'; g.fillRect(0, 0, 32 * size, 32 * size); g.globalCompositeOperation = 'source-over'; }
}
function bind(sel: string, fn: (b: HTMLButtonElement) => void) { document.querySelectorAll<HTMLButtonElement>(`#modal ${sel}`).forEach((b) => b.onclick = () => { sfx.ui(); fn(b); }); }

function npcDialog(id: string) {
  const n = NPCS.find((x) => x.id === id)!; const c = character!;
  const cv = document.createElement('canvas'); cv.width = 48; cv.height = 48; drawPortrait(cv.getContext('2d')!, 0, 0, n.color, id.length * 97 + id.charCodeAt(0));
  let lines = n.lines;
  if (n.role === 'chief') lines = !c.tutorialDone ? ['먼저 시작의 초원에서 슬라임을 물리치고 오게.'] : c.bossesDefeated.includes('golem_boss') ? ['골렘을 쓰러뜨렸다니! 이제 항구로 가게, 새로운 대륙이 기다린다네.'] : n.lines;
  const btn: string[] = [];
  if (n.shop) btn.push(`<button class="btn" data-np="shop:${n.shop}">상점</button>`);
  if (n.role === 'smith') btn.push(`<button class="btn" data-np="shop:greatsword">대검</button><button class="btn" data-np="shop:staff">스태프</button>`);
  if (n.role === 'cook') btn.push(`<button class="btn" data-np="cook">요리</button>`);
  if (n.role === 'trainer') btn.push(`<button class="btn" data-np="job">전직</button>`);
  if (n.role === 'harbor') btn.push(`<button class="btn" data-np="harbor">출항</button>`);
  if (n.role === 'inn') btn.push(`<button class="btn" data-np="rest">휴식 (10G)</button>`);
  if (n.role === 'guild') btn.push(`<button class="btn" data-np="quest">퀘스트·도감</button>`);
  if (n.role === 'farm') btn.push(`<button class="btn" data-np="farm">농장</button>`);
  modal(n.name, `<div class="dlg"><img src="${cv.toDataURL()}" class="portrait"><div>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div></div><div class="row">${btn.join('')}</div>`);
  bind('[data-np]', (b) => { const [k, v] = b.dataset.np!.split(':'); if (k === 'rest') act({ t: 'rest' }).then((r) => r?.ok && toast('HP/MP 회복!', 'ok')); else openPanel(k, v ?? ''); });
  if (n.role === 'chief' && c.tutorialDone && !c.questsDone.includes('q_chief')) c.questsDone.push('q_chief'); // 표시용 (서버 퀘스트 저장은 다음 단계)
}

function settingsPanel(ingame = false) {
  modal('설정', `<label>그래픽 품질</label><select id="sQ">${['low', 'mid', 'high'].map((q) => `<option value="${q}" ${settings.quality === q ? 'selected' : ''}>${{ low: '낮음', mid: '중간', high: '높음' }[q]}</option>`).join('')}</select>
    <label>화면 확대</label><select id="sZ">${[0, 1, 1.5, 2, 3].map((z) => `<option value="${z}" ${settings.zoom === z ? 'selected' : ''}>${z ? `${z}x` : '자동'}</option>`).join('')}</select>
    <label>음악 볼륨</label><input type="range" id="sM" min="0" max="1" step="0.1" value="${settings.music}"><label>효과음 볼륨</label><input type="range" id="sS" min="0" max="1" step="0.1" value="${settings.sfx}">
    <label class="chk"><input type="checkbox" id="sSh" ${settings.shake ? 'checked' : ''}> 화면 흔들림</label><label class="chk"><input type="checkbox" id="sG" ${settings.grid ? 'checked' : ''}> 격자 표시</label>
    <label class="chk"><input type="checkbox" id="sC" ${settings.chat ? 'checked' : ''}> 채팅 표시</label><label class="chk"><input type="checkbox" id="sF" ${settings.fastBattle ? 'checked' : ''}> 빠른 전투 연출</label>
    <p class="hint">온라인 전투·거래는 인터넷 연결이 필요합니다.</p>
    ${ingame ? '<button class="btn" id="sLeave">서버 나가기</button>' : ''} <button class="btn" id="sAcc">계정 관리</button>`);
  const upd = () => { settings.quality = $<HTMLSelectElement>('#sQ').value as any; settings.zoom = Number($<HTMLSelectElement>('#sZ').value); settings.music = Number($<HTMLInputElement>('#sM').value); settings.sfx = Number($<HTMLInputElement>('#sS').value); settings.shake = $<HTMLInputElement>('#sSh').checked; settings.grid = $<HTMLInputElement>('#sG').checked; settings.chat = $<HTMLInputElement>('#sC').checked; settings.fastBattle = $<HTMLInputElement>('#sF').checked; saveSettings(); scene?.applyZoom(); scene?.refreshGrid(); };
  document.querySelectorAll('#modal select, #modal input').forEach((e) => e.addEventListener('change', upd));
  const l = document.querySelector<HTMLButtonElement>('#sLeave'); if (l) l.onclick = () => { closeModal(); leaveRoom(); };
  $('#sAcc').onclick = loginScreen;
}

// PWA
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
(window as any).__tcr = { get state() { return state; }, act };
// 재접속: 초대/방 코드가 URL에 있고 기존 계정이 있으면 타이틀을 건너뛰고 바로 복귀
(async () => { titleScreen(); if (new URLSearchParams(location.search).get('room') && localStorage.getItem('tcr.identity')) { const r = await api.me(); if (r.ok) { character = r.character; lobbyScreen(); } } })();
