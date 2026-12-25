// Rooms of the online survival mode. The server only seats at most four players per room and passes their messages on; every player's own
// device works out its own movement and health (survival/match.js). Runs as one Vercel Function that holds the WebSocket connections.
//
// A player says { t: 'join', id, name, look, want: 'quick' | 'new' | 'code', code } first. id is a secret the player's page made up: the same id
// coming back (a dropped line, or the connection being renewed) gets the same seat. After that, text starting with '[' is a movement packet and is
// passed on as '[seat,…'; '.' is a ping; other messages are JSON and are passed on with s = the sender's seat.
import http from 'node:http';
import { WebSocketServer } from 'ws';

const MAX = 4, HOLD = 12000, LIMIT = 90, INST = Math.random().toString(36).slice(2, 9), LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const rooms = new Map();

// Several copies of this function may be running, and each knows only its own rooms. A small shared note says which copy holds which room, so that a
// friend who lands on another copy is told to knock again instead of being left in an empty room with the same code.
let notes = null; if (process.env.VERCEL) try { notes = (await import('@vercel/functions')).getCache({ namespace: 'yavatmal-rooms' }); } catch (e) { console.warn('no shared notes', e.message); }
const note = async (k, v) => { try { return v ? await notes?.set(k, v, { ttl: 30 }) : await notes?.get(k); } catch (e) { return null; } };
const fresh = (n) => n && n.inst !== INST && Date.now() - n.at < 25000;

const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
const all = (room, m, but = null) => { const s = typeof m === 'string' ? m : JSON.stringify(m); for (const p of room.seats) if (p && p !== but) send(p.ws, s); };
const count = (room) => room.seats.filter(Boolean).length, card = (p) => ({ seat: p.seat, name: p.name, look: p.look, n: p.n, here: !!p.ws });
const newCode = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join(''); while (rooms.has(c)); return c; };
const text = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>&"'`]/g, '').trim().slice(0, n);

function publish(room) { if (!notes || !count(room)) return; const v = { inst: INST, at: Date.now(), code: room.code }; note('r:' + room.code, v); if (room.open && !room.playing && count(room) < MAX) note('open', v); }
function leave(room, p) { if (room.seats[p.seat] !== p) return; clearTimeout(p.gone); room.seats[p.seat] = null; all(room, { t: 'out', s: p.seat }); if (!count(room)) rooms.delete(room.code); }

async function join(ws, m) {
  const id = text(m.id, 40), want = m.want, code = text(m.code, 4).toUpperCase(); if (id.length < 8) return ws.close(4000, 'id'); let room = null;
  if (want === 'code') {
    if (!/^[A-Z]{4}$/.test(code)) return send(ws, { t: 'no', why: 'code' });
    room = rooms.get(code); if (!room) { if (!m.force && fresh(await note('r:' + code))) { send(ws, { t: 'elsewhere', inst: INST }); return ws.close(4001, 'elsewhere'); } room = rooms.get(code); }
  } else if (want === 'quick') {
    const find = () => [...rooms.values()].find((r) => r.open && !r.playing && count(r) < MAX && !r.seats.some((p) => p && p.id === id)); room = find();
    if (!room) { const n = await note('open'); if (!m.force && fresh(n)) { send(ws, { t: 'elsewhere', inst: INST, code: n.code }); return ws.close(4001, 'elsewhere'); } room = find(); }
  }
  if (ws.readyState !== 1) return;
  if (!room) { room = { code: want === 'code' ? code : newCode(), open: want === 'quick', playing: false, seats: Array(MAX).fill(null), n: 0, taken: new Set(), start: null }; rooms.set(room.code, room); }
  let p = room.seats.find((q) => q && q.id === id);
  if (p) { clearTimeout(p.gone); const old = p.ws; p.ws = ws; p.name = text(m.name, 14) || p.name; p.look = text(m.look, 10) || p.look; if (old && old !== ws) { old.seat = null; old.close(4002, 'renewed'); } all(room, { t: 'back', s: p.seat }, p); }
  else {
    const seat = room.seats.indexOf(null); if (seat < 0) return send(ws, { t: 'no', why: 'full' });
    p = room.seats[seat] = { id, seat, ws, name: text(m.name, 14) || 'Player ' + (seat + 1), look: text(m.look, 10) || 'heros', n: room.n++ }; all(room, { t: 'in', ...card(p) }, p);
  }
  ws.seat = p; ws.room = room; send(ws, { t: 'hi', seat: p.seat, code: room.code, open: room.open, inst: INST, playing: room.playing, start: room.playing ? room.start : null, age: room.playing ? Date.now() - room.at : 0, taken: [...room.taken], players: room.seats.filter(Boolean).map(card) }); publish(room);
}

function hear(ws, raw) {
  const now = Date.now(); if (now - ws.from > 1000) { ws.from = now; ws.heard = 0; } if (++ws.heard > LIMIT) return; ws.last = now;
  const s = raw.toString(); if (s === '.') return send(ws, '.'); const p = ws.seat, room = ws.room;
  if (s[0] === '[') { if (p) all(room, '[' + p.seat + ',' + s.slice(1), p); return; }
  let m; try { m = JSON.parse(s); } catch (e) { return; } if (!m || typeof m !== 'object') return;
  if (!p) { if (m.t === 'join' && !ws.asked) { ws.asked = true; join(ws, m).catch((e) => { console.error(e); ws.close(1011); }); } return; }
  const lead = room.seats.filter((q) => q && q.ws).sort((a, b) => a.n - b.n)[0];
  if (m.t === 'bye') { leave(room, p); ws.seat = null; return ws.close(1000); }
  if (m.t === 'take') { if (!room.playing || typeof m.i !== 'string' || room.taken.has(m.i) || room.taken.size > 600) return; room.taken.add(m.i.slice(0, 12)); return all(room, { t: 'took', i: m.i.slice(0, 12), s: p.seat, ...(Number.isInteger(m.b) ? { b: m.b } : {}) }); }      // whoever asks first has it
  if (m.t === 'go') { if (p !== lead || room.playing) return; room.playing = true; room.at = now; room.taken.clear(); room.start = { ...m, s: p.seat, players: room.seats.filter((q) => q && q.ws).map((q) => q.seat) }; return all(room, room.start); }
  if (m.t === 'end') { if (p !== lead) return; room.playing = false; room.start = null; publish(room); return all(room, { t: 'end', s: p.seat }, p); }
  if (m.t === 'me') { p.name = text(m.name, 14) || p.name; p.look = text(m.look, 10) || p.look; return all(room, { t: 'in', ...card(p) }, p); }
  m.s = p.seat; const to = Number.isInteger(m.to) ? room.seats[m.to] : null; if (to) send(to.ws, m); else if (m.to === undefined) all(room, m, p);
}

const server = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.setHeader('cache-control', 'no-store'); r.setHeader('access-control-allow-origin', '*'); r.end(JSON.stringify({ ok: true, inst: INST, rooms: rooms.size, players: [...rooms.values()].reduce((a, b) => a + count(b), 0), notes: !!notes })); });
const wss = new WebSocketServer({ server, maxPayload: 8192 });
wss.on('connection', (ws) => {
  Object.assign(ws, { last: Date.now(), from: 0, heard: 0 }); ws.on('message', (d) => hear(ws, d)); ws.on('error', () => {});
  ws.on('close', () => { const p = ws.seat, room = ws.room; if (!p || p.ws !== ws) return; p.ws = null; all(room, { t: 'lost', s: p.seat }); p.gone = setTimeout(() => leave(room, p), HOLD); });
});
setInterval(() => { const now = Date.now(); for (const ws of wss.clients) if (now - ws.last > 20000) ws.terminate(); for (const r of rooms.values()) publish(r); }, 8000).unref();

export default server;
if (process.env.ROOM_PORT) server.listen(+process.env.ROOM_PORT);      // for trying it on one's own computer
