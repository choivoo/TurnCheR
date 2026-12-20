// TURN CHESS RPG 권한 서버. 모든 게임 상태 변경은 여기서 core 규칙으로 검증된다.
import { applyAction, createRoom, joinRoom, tick } from './core/room.ts';
import { newCharacter } from './core/stats.ts';
import type { Action, Appearance, CharacterData, RoomState } from './core/types.ts';

// deno-lint-ignore no-explicit-any
let db: any;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const UUID = /^[0-9a-f-]{36}$/i;

async function sha(s: string) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
function code() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; const r = crypto.getRandomValues(new Uint8Array(6)); return [...r].map((x) => A[x % A.length]).join(''); }
function rng() { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; }
const BAD = /(시발|씨발|병신|fuck|shit|admin|운영자|관리자)/i;

async function auth(playerId: string, secret: string) {
  if (!UUID.test(playerId ?? '') || typeof secret !== 'string' || secret.length < 16) return null;
  const { data } = await db.from('tcr_characters').select('*').eq('player_id', playerId).maybeSingle();
  if (!data || data.secret_hash !== (await sha(secret)) || data.banned) return null;
  return data as { player_id: string; nickname: string; data: CharacterData; is_admin: boolean };
}

async function saveChars(before: RoomState | null, after: RoomState) {
  for (const p of Object.values(after.players)) {
    const prev = before?.players[p.id]?.char;
    if (prev && JSON.stringify(prev) === JSON.stringify(p.char)) continue;
    await db.from('tcr_characters').update({ data: p.char, updated_at: new Date().toISOString() }).eq('player_id', p.id);
  }
}

/** 낙관적 동시성: version 일치할 때만 갱신, 충돌 시 재시도 */
async function mutate(roomId: string, fn: (s: RoomState) => { ok: boolean; error?: string; state: RoomState }) {
  for (let i = 0; i < 6; i++) {
    const { data: row } = await db.from('tcr_rooms').select('state, version').eq('id', roomId).maybeSingle();
    if (!row) return { ok: false, error: '서버(방)를 찾을 수 없습니다' };
    const before = row.state as RoomState;
    const r = fn(before);
    // 실패여도 heartbeat(lastSeen) 반영은 하지 않음 → 불필요한 쓰기 최소화
    if (!r.ok) return { ok: false, error: r.error, state: before };
    r.state.version = row.version + 1;
    const { data: upd } = await db.from('tcr_rooms').update({ state: r.state, version: row.version + 1, updated_at: new Date().toISOString() }).eq('id', roomId).eq('version', row.version).select('id');
    if (upd && upd.length) {
      await saveChars(before, r.state);
      if (before.activeBattle && !r.state.activeBattle && r.state.lastBattle) await db.from('tcr_battle_logs').insert({ room_id: roomId, monster: r.state.lastBattle.monster, result: r.state.lastBattle.result, log: r.state.lastBattle.log });
      return { ok: true, state: r.state };
    }
    await new Promise((res) => setTimeout(res, 30 + Math.random() * 60));
  }
  return { ok: false, error: '동시 요청 충돌. 다시 시도하세요' };
}

export function makeHandler(client: unknown) {
 db = client;
 return async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  let body: any; try { body = await req.json(); } catch { return json({ ok: false, error: 'bad json' }, 400); }
  const now = Date.now();
  try {
    switch (body.op) {
      case 'register': {
        const { playerId, secret, nickname, appearance } = body as { playerId: string; secret: string; nickname: string; appearance: Appearance };
        if (!UUID.test(playerId ?? '') || typeof secret !== 'string' || secret.length < 16) return json({ ok: false, error: '잘못된 계정 정보' });
        const existing = await db.from('tcr_characters').select('player_id, secret_hash, data').eq('player_id', playerId).maybeSingle();
        if (existing.data) {
          if (existing.data.secret_hash !== (await sha(secret))) return json({ ok: false, error: '인증 실패' });
          return json({ ok: true, character: existing.data.data });
        }
        const nick = String(nickname ?? '').trim();
        if (!/^[가-힣A-Za-z0-9_]{2,12}$/.test(nick)) return json({ ok: false, error: '닉네임은 2~12자 한글/영문/숫자/_ 만 가능합니다' });
        if (BAD.test(nick)) return json({ ok: false, error: '사용할 수 없는 닉네임입니다' });
        const ap = { body: (appearance?.body | 0) % 2, skin: (appearance?.skin | 0) % 5, hair: (appearance?.hair | 0) % 6, hairColor: (appearance?.hairColor | 0) % 8, outfit: (appearance?.outfit | 0) % 6 };
        const ch = newCharacter(nick, ap);
        const ins = await db.from('tcr_characters').insert({ player_id: playerId, secret_hash: await sha(secret), nickname: nick, data: ch });
        if (ins.error) return json({ ok: false, error: ins.error.code === '23505' ? '이미 사용 중인 닉네임입니다' : ins.error.message });
        return json({ ok: true, character: ch });
      }
      case 'me': {
        const me = await auth(body.playerId, body.secret); if (!me) return json({ ok: false, error: '인증 실패' });
        return json({ ok: true, character: me.data, isAdmin: me.is_admin });
      }
      case 'list': {
        const since = new Date(now - 30 * 60_000).toISOString();
        const { data } = await db.from('tcr_rooms').select('id, code, state').eq('is_private', false).gt('updated_at', since).order('updated_at', { ascending: false }).limit(20);
        return json({ ok: true, rooms: (data ?? []).map((r) => ({ id: r.id, code: r.code, name: r.state.name, players: Object.keys(r.state.players).length, max: r.state.maxPlayers, started: r.state.started })) });
      }
      case 'create': {
        const me = await auth(body.playerId, body.secret); if (!me) return json({ ok: false, error: '인증 실패' });
        for (let i = 0; i < 5; i++) {
          const id = crypto.randomUUID(); const c = code();
          const s = createRoom(id, c, String(body.name ?? ''), me.player_id, Number(body.maxPlayers) || 6, body.isPrivate !== false, now);
          joinRoom(s, me.player_id, me.data, now);
          const { error } = await db.from('tcr_rooms').insert({ id, code: c, is_private: s.isPrivate, state: s, version: 0 });
          if (!error) return json({ ok: true, roomId: id, code: c, state: s });
        }
        return json({ ok: false, error: '서버 생성 실패' });
      }
      case 'join': {
        const me = await auth(body.playerId, body.secret); if (!me) return json({ ok: false, error: '인증 실패' });
        const c = String(body.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const { data: row } = await db.from('tcr_rooms').select('id').eq('code', c).maybeSingle();
        if (!row) { await new Promise((r) => setTimeout(r, 400)); return json({ ok: false, error: '초대 코드가 올바르지 않습니다' }); }
        const r = await mutate(row.id, (s) => { const st = structuredClone(s); const e = joinRoom(st, me.player_id, me.data, now); return e ? { ok: false, error: e, state: s } : { ok: true, state: st }; });
        return json({ ...r, roomId: row.id });
      }
      case 'act': {
        const me = await auth(body.playerId, body.secret); if (!me) return json({ ok: false, error: '인증 실패' });
        if (!UUID.test(body.roomId ?? '')) return json({ ok: false, error: '잘못된 방' });
        const action = body.action as Action;
        const r = await mutate(body.roomId, (s) => action?.t === 'tick' ? (() => { const st = structuredClone(s); return tick(st, now) ? { ok: true, state: st } : { ok: false, error: 'no-op', state: s }; })() : applyAction(s, me.player_id, action, now, rng));
        return json(r);
      }
      case 'report': {
        const me = await auth(body.playerId, body.secret); if (!me) return json({ ok: false, error: '인증 실패' });
        await db.from('tcr_reports').insert({ reporter: me.player_id, target_nickname: String(body.target ?? '').slice(0, 12), reason: String(body.reason ?? '').slice(0, 200) });
        return json({ ok: true });
      }
      case 'admin': {
        const me = await auth(body.playerId, body.secret); if (!me?.is_admin) return json({ ok: false, error: '관리자 권한 없음' });
        if (body.cmd === 'status') {
          const [{ count: rooms }, { count: chars }, { data: reports }] = await Promise.all([
            db.from('tcr_rooms').select('*', { count: 'exact', head: true }), db.from('tcr_characters').select('*', { count: 'exact', head: true }), db.from('tcr_reports').select('*').order('id', { ascending: false }).limit(30)]);
          return json({ ok: true, rooms, chars, reports });
        }
        if (body.cmd === 'ban') { await db.from('tcr_characters').update({ banned: !!body.value }).eq('nickname', String(body.nickname)); return json({ ok: true }); }
        if (body.cmd === 'announce') { await db.from('tcr_announcements').insert({ text: String(body.text).slice(0, 300) }); return json({ ok: true }); }
        return json({ ok: false, error: 'unknown cmd' });
      }
    }
    return json({ ok: false, error: 'unknown op' }, 400);
  } catch (e) {
    return json({ ok: false, error: String((e as Error).message ?? e) }, 500);
  }
};
}
