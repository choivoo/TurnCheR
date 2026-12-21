import Phaser from 'phaser';
import type { RoomState, PlayerInRoom, Dir } from '../core/types.ts';
import { MAP, W, H, NPCS, T } from '../core/world.ts';
import { MONSTERS } from '../core/data/monsters.ts';
import { ITEMS } from '../core/data/items.ts';
import { currentJob } from '../core/stats.ts';
import { drawTile, drawCharacter, drawMonster, drawVfx, CHAR_W, CHAR_H, DIR_ROW, OUTFITS, VFX_KINDS, type CharLook } from './art.ts';
import { settings } from './settings.ts';

const TS = 32;
function hash(x: number, y: number) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) % 997; }

export function lookOf(p: PlayerInRoom): CharLook {
  const c = p.char; const job = currentJob(c); const w = c.equipment.weapon ? ITEMS[c.equipment.weapon] : null; const a = c.equipment.armor ? ITEMS[c.equipment.armor] : null;
  const armorColors: Record<string, string> = { common: '#8a6a4a', uncommon: '#8890a0', rare: '#6a8ab8', epic: '#8a5ab0', legendary: '#c89030', mythic: '#c03030' };
  return { skin: c.appearance.skin, hair: c.appearance.hair, hairColor: c.appearance.hairColor, outfit: job ? job.color : OUTFITS[c.appearance.outfit % OUTFITS.length], weapon: w?.weapon ?? null, shield: !!c.equipment.offhand, stage: job?.stage ?? 0, armor: a ? armorColors[a.rarity] : null, trim: job ? '#f0d060' : '#c0c0c0' };
}
const lookKey = (l: CharLook) => `ch_${l.skin}_${l.hair}_${l.hairColor}_${l.outfit}_${l.weapon}_${l.shield}_${l.stage}_${l.armor}`;

export interface SceneHooks { onTileClick(x: number, y: number): void; myId(): string }

export interface PfxMeta { frameW: number; frameH: number; frames: number; fps: number; anchor: [number, number]; scale: number }
let PFX: Record<string, PfxMeta> = {};

export class WorldScene extends Phaser.Scene {
  state: RoomState | null = null;
  hooks!: SceneHooks;
  players = new Map<string, { spr: Phaser.GameObjects.Sprite; label: Phaser.GameObjects.Text; key: string; x: number; y: number }>();
  monsters = new Map<string, { spr: Phaser.GameObjects.Image; hp: Phaser.GameObjects.Graphics; type: string }>();
  waterTiles: Phaser.GameObjects.Image[] = [];
  marker!: Phaser.GameObjects.Graphics;
  overlay!: Phaser.GameObjects.Graphics;
  grid!: Phaser.GameObjects.Graphics;
  frame = 0;
  particles: Phaser.GameObjects.Rectangle[] = [];

  constructor() { super('world'); }

  preload() {
    // pixelfx(MIT) 기반 고품질 전투 이펙트 — 실패 시 절차적 VFX로 대체
    this.load.json('pfx_index', '/game-assets/pixelfx/index.json');
    this.load.on('filecomplete-json-pfx_index', (_k: string, _t: string, data: Record<string, PfxMeta>) => {
      if (settings.quality === 'low') return;
      PFX = data; for (const [k, m] of Object.entries(data)) this.load.spritesheet(`pfx_${k}`, `/game-assets/pixelfx/${k}.png`, { frameWidth: m.frameW, frameHeight: m.frameH });
    });
  }

  create() {
    // 월드 베이스 텍스처
    const cv = document.createElement('canvas'); cv.width = W * TS; cv.height = H * TS; const c = cv.getContext('2d')!;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = MAP[y * W + x]; drawTile(c, x * TS, y * TS, t, hash(x, y)); }
    this.textures.addCanvas('worldmap', cv);
    this.add.image(0, 0, 'worldmap').setOrigin(0).setDepth(0);
    // 물 / 광석 애니메이션 타일
    for (const f of [0, 1]) for (const t of [T.WATER, T.RIVER, T.ORE]) {
      const k = document.createElement('canvas'); k.width = TS; k.height = TS; drawTile(k.getContext('2d')!, 0, 0, t, 3, f); this.textures.addCanvas(`anim_${t}_${f}`, k);
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = MAP[y * W + x]; if (t === T.WATER || t === T.RIVER || t === T.ORE) { const im = this.add.image(x * TS, y * TS, `anim_${t}_0`).setOrigin(0).setDepth(1); im.setData('t', t); im.setData('ph', (x + y) % 2); this.waterTiles.push(im); } }
    this.grid = this.add.graphics().setDepth(2); this.drawGrid();
    // NPC
    for (const n of NPCS) {
      const look: CharLook = { skin: hash(n.x, 1) % 5, hair: hash(n.x, 2) % 6, hairColor: hash(n.y, 3) % 8, outfit: n.color, weapon: n.role === 'shop' ? null : null, shield: false, stage: n.role === 'trainer' ? 2 : 0, armor: null, trim: '#f0d060' };
      const key = this.ensureChar(look);
      this.add.sprite(n.x * TS + 16, n.y * TS + 30, key, 'down_0').setOrigin(0.5, 44 / 48).setDepth(10 + n.y);
      this.add.text(n.x * TS + 16, n.y * TS - 20, n.name, { fontFamily: 'Galmuri11, monospace', fontSize: '10px', color: '#ffe9a0', stroke: '#000', strokeThickness: 3, resolution: 2 }).setOrigin(0.5).setDepth(200);
    }
    // 몬스터 텍스처 (2프레임)
    for (const id of Object.keys(MONSTERS)) for (const f of [0, 1]) {
      const size = MONSTERS[id].size; const k = document.createElement('canvas'); k.width = TS * size; k.height = TS * size; drawMonster(k.getContext('2d')!, 0, 0, id, f, size); this.textures.addCanvas(`mon_${id}_${f}`, k);
    }
    // VFX 텍스처
    for (const v of VFX_KINDS) for (let f = 0; f < 4; f++) { const k = document.createElement('canvas'); k.width = 32; k.height = 32; drawVfx(k.getContext('2d')!, 0, 0, v, f); this.textures.addCanvas(`vfx_${v}_${f}`, k); }
    this.overlay = this.add.graphics().setDepth(5);
    this.marker = this.add.graphics().setDepth(6);
    this.cameras.main.setBounds(0, 0, W * TS, H * TS);
    this.applyZoom();
    this.scale.on('resize', () => this.applyZoom());
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => { if (p.getDistance() > 10) return; const wp = this.cameras.main.getWorldPoint(p.x, p.y); this.hooks.onTileClick(Math.floor(wp.x / TS), Math.floor(wp.y / TS)); });
    this.time.addEvent({ delay: 550, loop: true, callback: () => this.animate() });
    if (this.state) this.sync(this.state);
  }

  applyZoom() { const w = this.scale.width; const z = settings.zoom || (w < 700 ? 1.5 : 2); this.cameras.main.setZoom(z); }
  drawGrid() { this.grid.clear(); if (!settings.grid) return; this.grid.lineStyle(1, 0x000000, 0.12); for (let x = 0; x <= W; x++) this.grid.lineBetween(x * TS, 0, x * TS, H * TS); for (let y = 0; y <= H; y++) this.grid.lineBetween(0, y * TS, W * TS, y * TS); }

  ensureChar(l: CharLook): string {
    const key = lookKey(l); if (this.textures.exists(key)) return key;
    const cv = document.createElement('canvas'); cv.width = CHAR_W * 3; cv.height = CHAR_H * 4; const c = cv.getContext('2d')!;
    for (const [dir, row] of Object.entries(DIR_ROW)) for (let f = 0; f < 3; f++) drawCharacter(c, f * CHAR_W, row * CHAR_H, dir as Dir, f, l);
    const tex = this.textures.addCanvas(key, cv)!;
    for (const [dir, row] of Object.entries(DIR_ROW)) for (let f = 0; f < 3; f++) tex.add(`${dir}_${f}`, 0, f * CHAR_W, row * CHAR_H, CHAR_W, CHAR_H);
    return key;
  }

  animate() {
    this.frame ^= 1;
    if (settings.quality !== 'low') for (const im of this.waterTiles) im.setTexture(`anim_${im.getData('t')}_${this.frame ^ im.getData('ph')}`);
    for (const [, m] of this.monsters) m.spr.setTexture(`mon_${m.type}_${this.frame}`);
    // 환경 입자 (꽃잎/반짝임) — 품질 설정에 따라 수 제한
    const max = settings.quality === 'high' ? 24 : settings.quality === 'mid' ? 10 : 0;
    if (this.particles.length < max) {
      const cam = this.cameras.main.worldView; const r = this.add.rectangle(cam.x + Math.random() * cam.width, cam.y + Math.random() * cam.height * 0.5, 2, 2, Math.random() < 0.5 ? 0xffb0c8 : 0xfff0a0).setDepth(300).setAlpha(0.8);
      this.particles.push(r);
      this.tweens.add({ targets: r, x: r.x + 40 + Math.random() * 40, y: r.y + 80 + Math.random() * 60, alpha: 0, duration: 4000, onComplete: () => { r.destroy(); this.particles = this.particles.filter((q) => q !== r); } });
    }
  }

  sync(s: RoomState) {
    this.state = s; if (!this.sys?.isActive()) return;
    const me = this.hooks.myId();
    // players
    const seen = new Set<string>();
    for (const p of Object.values(s.players)) {
      seen.add(p.id); const look = lookOf(p); const key = this.ensureChar(look);
      let e = this.players.get(p.id);
      const tx = p.x * TS + 16, ty = p.y * TS + 30;
      if (!e) {
        const spr = this.add.sprite(tx, ty, key, `${p.dir}_0`).setOrigin(0.5, 44 / 48);
        const label = this.add.text(tx, ty - 46, '', { fontFamily: 'Galmuri11, monospace', fontSize: '10px', color: '#ffffff', stroke: '#000', strokeThickness: 3, align: 'center', resolution: 2 }).setOrigin(0.5, 1).setDepth(201);
        e = { spr, label, key, x: p.x, y: p.y }; this.players.set(p.id, e);
        if (p.id === me) this.cameras.main.startFollow(spr, true, 0.15, 0.15);
      }
      if (e.key !== key) { e.spr.setTexture(key, `${p.dir}_0`); e.key = key; }
      const online = Date.now() - p.lastSeen < 45_000;
      e.label.setText(`${p.char.title ? `«${p.char.title}»\n` : ''}${p.char.nickname} Lv.${p.char.level}`).setColor(p.id === me ? '#ffe066' : online ? '#ffffff' : '#888888');
      e.spr.setAlpha(online ? 1 : 0.5);
      if (e.x !== p.x || e.y !== p.y) {
        const spr = e.spr; let f = 1; const dir = p.dir;
        const anim = this.time.addEvent({ delay: 90, repeat: 3, callback: () => { spr.setFrame(`${dir}_${(f++ % 2) + 1}`); } });
        this.tweens.add({ targets: spr, x: tx, y: ty, duration: 320, onComplete: () => { anim.remove(); spr.setFrame(`${dir}_0`); } });
        this.tweens.add({ targets: e.label, x: tx, y: ty - 46, duration: 320 });
        e.x = p.x; e.y = p.y;
      } else e.spr.setFrame(`${p.dir}_0`);
      e.spr.setDepth(10 + p.y + 0.5);
    }
    for (const [id, e] of this.players) if (!seen.has(id)) { e.spr.destroy(); e.label.destroy(); this.players.delete(id); }
    // monsters
    for (const m of s.monsters) {
      let e = this.monsters.get(m.uid); const size = MONSTERS[m.type].size;
      if (!e) { const spr = this.add.image(m.x * TS, m.y * TS, `mon_${m.type}_0`).setOrigin(0); e = { spr, hp: this.add.graphics().setDepth(202), type: m.type }; this.monsters.set(m.uid, e); }
      e.spr.setVisible(m.alive).setDepth(10 + m.y + size - 0.5);
      e.hp.clear();
      const b = s.activeBattle;
      if (m.alive && b && b.monsterUid === m.uid) {
        const cb = b.combatants[m.uid]; const w = 28 * size;
        e.hp.fillStyle(0x000000, 0.8).fillRect(m.x * TS + 2, m.y * TS - 6, w, 5).fillStyle(0xe03030).fillRect(m.x * TS + 3, m.y * TS - 5, Math.max(0, (w - 2) * cb.hp / cb.maxHp), 3);
      }
    }
    // overlays: 현재 턴 마커 / 전투 참가 타일 / 이동 가능 타일
    this.overlay.clear(); this.marker.clear();
    if (s.phase === 'EXPLORING') {
      const cur = s.players[s.turnOrder[s.currentTurnIndex]];
      if (cur) { this.marker.lineStyle(2, 0xffd040, 1).strokeEllipse(cur.x * TS + 16, cur.y * TS + 28, 26, 10); }
      if (cur && cur.id === me && s.turnStage === 'act') {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.overlay.fillStyle(0x3a8aff, 0.28).fillRect((cur.x + dx) * TS + 1, (cur.y + dy) * TS + 1, TS - 2, TS - 2);
      }
      if (cur && cur.id === me) for (const m of s.monsters) if (m.alive) {
        const size = MONSTERS[m.type].size; const adj = Math.max(Math.abs(cur.x - Math.max(m.x, Math.min(cur.x, m.x + size - 1))), Math.abs(cur.y - Math.max(m.y, Math.min(cur.y, m.y + size - 1)))) === 1;
        if (adj) this.overlay.lineStyle(2, 0xff4040, 1).strokeRect(m.x * TS, m.y * TS, TS * size, TS * size);
      }
    }
    const cam = this.cameras.main; cam.setFollowOffset(0, s.activeBattle ? -(this.scale.height * 0.2) / cam.zoom : 0);
    if (s.activeBattle) {
      const b = s.activeBattle; const m = s.monsters.find((x) => x.uid === b.monsterUid);
      for (const id of Object.keys(b.combatants)) { const p = s.players[id]; if (p) this.overlay.lineStyle(2, 0xff3030, 0.9).strokeRect(p.x * TS + 1, p.y * TS + 1, TS - 2, TS - 2); }
      if (m) { const sz = MONSTERS[m.type].size; this.overlay.lineStyle(3, 0xff3030, 1).strokeRect(m.x * TS, m.y * TS, TS * sz, TS * sz); }
      const actor = s.players[b.order[b.turnIdx]]; if (actor) this.marker.lineStyle(2, 0xffd040, 1).strokeEllipse(actor.x * TS + 16, actor.y * TS + 28, 26, 10);
    }
  }

  /** 서버 결과에 맞춘 시각 효과만 재생 (논리 좌표 변화 없음) */
  vfx(kind: string, tx: number, ty: number, text?: string, color = '#ffffff', size = 1) {
    const x = tx * TS + 16 * size, y = ty * TS + 16 * size;
    const pm = PFX[kind];
    if (pm && this.textures.exists(`pfx_${kind}`)) {
      const sc = pm.scale * (size > 1 ? 1.4 : 1);
      const sp = this.add.sprite(x, y, `pfx_${kind}`, 0).setOrigin(pm.anchor[0] / pm.frameW, pm.anchor[1] / pm.frameH).setScale(sc).setDepth(400);
      const key = `pfxa_${kind}`; if (!this.anims.exists(key)) this.anims.create({ key, frames: this.anims.generateFrameNumbers(`pfx_${kind}`, { start: 0, end: pm.frames - 1 }), frameRate: Math.max(10, pm.fps) });
      sp.play(key); sp.once('animationcomplete', () => sp.destroy());
    } else if (settings.quality !== 'low' || kind === 'crit') {
      const im = this.add.image(x, y, `vfx_${kind}_0`).setDepth(400).setScale(size * 1.3);
      let f = 0; this.time.addEvent({ delay: 70, repeat: 3, callback: () => { f++; if (f < 4) im.setTexture(`vfx_${kind}_${f}`); else im.destroy(); } });
    }
    if (text) { const t = this.add.text(x, y - 10, text, { fontFamily: 'Galmuri11, monospace', fontSize: kind === 'crit' ? '16px' : '12px', color, stroke: '#000', strokeThickness: 3, resolution: 2 }).setOrigin(0.5).setDepth(401); this.tweens.add({ targets: t, y: y - 34, alpha: 0, duration: 900, onComplete: () => t.destroy() }); }
    if (kind === 'shock' || kind === 'crit') if (settings.shake) this.cameras.main.shake(120, 0.004);
  }
  attackLunge(pid: string, toward: { x: number; y: number }) {
    const e = this.players.get(pid); if (!e) return; const ox = e.spr.x, oy = e.spr.y;
    this.tweens.add({ targets: e.spr, x: ox + Math.sign(toward.x * TS - ox + 16) * 6, y: oy + Math.sign(toward.y * TS - oy + 16) * 4, duration: 80, yoyo: true, onComplete: () => e.spr.setPosition(ox, oy) });
  }
  refreshGrid() { this.drawGrid(); }
}
