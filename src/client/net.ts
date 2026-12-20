import { createClient, type RealtimeChannel } from '@supabase/supabase-js';
import type { Action, Appearance, CharacterData, RoomState } from '../core/types.ts';

const URL = import.meta.env.VITE_SUPABASE_URL as string;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
const FN = (import.meta.env.VITE_GAME_FUNCTION as string) || 'tcr-game';
export const sb = createClient(URL, KEY, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 10 } } });

/** 개인정보 없는 기기 계정: 무작위 playerId + secret (서버엔 secret 해시만 저장) */
export interface Identity { playerId: string; secret: string }
const ID_KEY = 'tcr.identity';
export function identity(): Identity {
  const raw = localStorage.getItem(ID_KEY);
  if (raw) return JSON.parse(raw);
  const id: Identity = { playerId: crypto.randomUUID(), secret: [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('') };
  localStorage.setItem(ID_KEY, JSON.stringify(id)); return id;
}
export function exportCode() { const i = identity(); return btoa(JSON.stringify(i)); }
export function importCode(code: string) { const i = JSON.parse(atob(code.trim())); if (!i.playerId || !i.secret) throw new Error('잘못된 복구 코드'); localStorage.setItem(ID_KEY, JSON.stringify(i)); }

async function call<T = any>(body: Record<string, unknown>): Promise<T & { ok: boolean; error?: string }> {
  const res = await fetch(`${URL}/functions/v1/${FN}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: `Bearer ${KEY}` }, body: JSON.stringify({ ...identity(), ...body }) });
  try { return await res.json(); } catch { return { ok: false, error: `서버 오류 (${res.status})` } as any; }
}

export const api = {
  register: (nickname: string, appearance: Appearance) => call<{ character: CharacterData }>({ op: 'register', nickname, appearance }),
  me: () => call<{ character: CharacterData; isAdmin: boolean }>({ op: 'me' }),
  list: () => call<{ rooms: { id: string; code: string; name: string; players: number; max: number; started: boolean }[] }>({ op: 'list' }),
  create: (name: string, maxPlayers: number, isPrivate: boolean) => call<{ roomId: string; code: string; state: RoomState }>({ op: 'create', name, maxPlayers, isPrivate }),
  join: (code: string) => call<{ roomId: string; state: RoomState }>({ op: 'join', code }),
  act: (roomId: string, action: Action) => call<{ state: RoomState }>({ op: 'act', roomId, action }),
  report: (target: string, reason: string) => call({ op: 'report', target, reason }),
  admin: (cmd: string, extra: Record<string, unknown> = {}) => call<any>({ op: 'admin', cmd, ...extra }),
};

export function subscribeRoom(roomId: string, onState: (s: RoomState) => void): RealtimeChannel {
  const ch = sb.channel(`room:${roomId}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'tcr_rooms', filter: `id=eq.${roomId}` }, (p: any) => onState(p.new.state as RoomState))
    .subscribe();
  return ch;
}
export async function fetchRoom(roomId: string): Promise<RoomState | null> {
  const { data } = await sb.from('tcr_rooms').select('state').eq('id', roomId).maybeSingle();
  return (data?.state as RoomState) ?? null;
}
