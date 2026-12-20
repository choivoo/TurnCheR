// 라이브 서버: 10명 정상 입장, 11번째 거부, 동시 입장 원자성 검증
const URL = 'https://iihbhfrputcxxsbaphal.supabase.co/functions/v1/tcr-game';
const KEY = process.env.K;
const call = (id, b) => fetch(URL, { method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY }, body: JSON.stringify({ ...id, ...b }) }).then((r) => r.json());
const t = Date.now() % 100000;
const ids = Array.from({ length: 12 }, () => ({ playerId: crypto.randomUUID(), secret: crypto.randomUUID() + 'x' }));
await Promise.all(ids.map((id, i) => call(id, { op: 'register', nickname: `cap${t}_${i}`.slice(-12), appearance: {} })));
const c = await call(ids[0], { op: 'create', name: 'cap', maxPlayers: 10, isPrivate: true });
const joins = await Promise.all(ids.slice(1).map((id) => call(id, { op: 'join', code: c.code }))); // 11명 동시 요청
const ok = joins.filter((j) => j.ok).length; const full = joins.filter((j) => /가득/.test(j.error ?? '')).length;
console.log(`동시 입장 11건 → 성공 ${ok}, 정원초과 거부 ${full}, 기타 ${joins.length - ok - full}`, joins.filter((j) => !j.ok && !/가득/.test(j.error ?? '')).map((j) => j.error));
for (const id of ids.slice(0, 10)) await call(id, { op: 'act', roomId: c.roomId, action: { t: 'ready', ready: true } });
const st = await call(ids[0], { op: 'act', roomId: c.roomId, action: { t: 'start' } });
console.log('start', st.ok, 'turnOrder size', st.state?.turnOrder.length, 'shuffled', JSON.stringify(st.state?.turnOrder) !== JSON.stringify(Object.keys(st.state?.players ?? {})));
