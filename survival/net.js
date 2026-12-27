// The line to the other players: finds a room, keeps the connection alive, and comes back to the same seat when it drops.
const HOME = 'yavatmal.vercel.app';      // where the rooms live when the page itself is served from somewhere that has none (GitHub Pages, the Android app)
const q = new URLSearchParams(location.search), local = /^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname), host = q.get('server') || (/github\.io$|androidplatform\.net$/.test(location.hostname) ? HOME : location.host);
export const ROOMS = `${local && !q.get('secure') ? 'ws' : 'wss'}://${host}/api/room`;
const secret = () => { const b = new Uint8Array(12); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };
let id = null; try { id = sessionStorage.getItem('ytl.seat'); } catch (e) { /* private window */ } if (!id) { id = secret(); try { sessionStorage.setItem('ytl.seat', id); } catch (e) { /* private window */ } }

export function createNet(on) {
  const N = { ws: null, state: 'off', seat: -1, code: '', open: false, ping: 0, players: new Map(), me: { name: '', look: 'heros' }, since: 0, inst: '' }; let ask = null, tries = 0, lost = 0, timer = 0, beat = 0, pinged = 0, spare = null;
  const lead = () => { let b = null; for (const p of N.players.values()) if (p.here !== false && (!b || p.n < b.n)) b = p; return b ? b.seat : -1; };

  // open a line and say who we are; the promise is kept when the room answers
  function dial(m) {
    return new Promise((ok, no) => {
      let ws, done = false; const end = (f, v) => { if (!done) { done = true; clearTimeout(t); f(v); } }, t = setTimeout(() => { end(no, 'slow'); try { ws.close(); } catch (e) { /* never opened */ } }, 9000);
      try { ws = new WebSocket(ROOMS); } catch (e) { return end(no, 'blocked'); }
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', id, ...N.me, ...m })); ws.onerror = () => end(no, 'line'); ws.onclose = () => end(no, 'closed');
      ws.onmessage = (e) => { if (done || e.data === '.') return; const r = JSON.parse(e.data); if (r.t === 'hi') end(ok, { ws, r }); else if (r.t === 'elsewhere') { end(no, r.code ? 'elsewhere:' + r.code : 'elsewhere'); ws.close(); } else if (r.t === 'no') { end(no, r.why); ws.close(); } };
    });
  }
  async function find(m) {      // a few copies of the room server may be up: knock again until the right one answers
    let why = 'line'; for (let k = 0; k < 9; k++) { try { return await dial({ ...m, force: k === 8 }); } catch (e) { why = String(e); if (why.startsWith('elsewhere:')) m = { want: 'code', code: why.slice(10) }; if (!/^(elsewhere|line|closed|slow)/.test(why) || (!why.startsWith('elsewhere') && k >= 3)) break; await new Promise((r) => setTimeout(r, 250 + k * 150)); } } throw why;
  }
  function take({ ws, r }, renewed) {
    const old = N.ws; N.ws = ws; N.state = 'on'; N.seat = r.seat; N.code = r.code; N.open = r.open; N.inst = r.inst; N.since = performance.now(); tries = 0; lost = 0; N.players.clear(); for (const p of r.players) N.players.set(p.seat, p); if (old && old !== ws) { old.onclose = old.onmessage = null; try { old.close(); } catch (e) { /* already closed */ } }
    ws.onmessage = (e) => hear(e.data); ws.onclose = (e) => { if (N.ws !== ws) return; if (e.code !== 4002) drop(); else if (!spare) over(); }; clearTimeout(timer);      // 4002: this seat was taken over by a newer line
    clearInterval(beat); beat = setInterval(() => { if (ws.readyState === 1) { pinged = performance.now(); ws.send('.'); } }, 4000); on.room(renewed, r);
  }
  function drop() { N.state = 'lost'; if (!lost) lost = performance.now(); on.line(false); if (performance.now() - lost > 11000) return over(); clearTimeout(timer); timer = setTimeout(async () => { try { const r = await dial({ want: 'code', code: N.code, force: ++tries > 6 }); if (N.state !== 'lost') return r.ws.close(); take(r, true); on.line(true); } catch (e) { if (N.state === 'lost') drop(); } }, Math.min(1500, 200 + tries * 250)); }
  function over() { N.state = 'off'; N.ws = null; clearInterval(beat); N.players.clear(); on.over(); }
  function hear(s) {
    if (s === '.') { const d = performance.now() - pinged; N.ping = N.ping ? N.ping * 0.7 + d * 0.3 : d; return; } if (s[0] === '[') return on.move(JSON.parse(s)); const m = JSON.parse(s), p = N.players.get(m.s);
    if (m.t === 'in') { const had = N.players.has(m.seat); N.players.set(m.seat, m); return on.people(had ? null : m, null); } if (m.t === 'out') { N.players.delete(m.s); return on.people(null, p || { seat: m.s }); }
    if (m.t === 'lost') { if (p) p.here = false; on.lost(m.s); return on.people(null, null); } if (m.t === 'back') { if (p) p.here = true; return on.people(null, null); } on.message(m);
  }
  Object.defineProperties(N, { lead: { get: lead }, isLead: { get: () => N.seat >= 0 && lead() === N.seat } });
  return Object.assign(N, {
    async join(want, code) { N.leave(); N.state = 'dial'; ask = { want, code }; try { const r = await find(ask); if (N.state !== 'dial') { r.ws.close(); return; } take(r, false); } catch (e) { if (N.state === 'dial') N.state = 'off'; throw e; } },
    // a connection lives five minutes at most on the server: ask for a new one before each match, while the old one still works
    async renew() { if (N.state !== 'on' || spare || performance.now() - N.since < 8000) return; spare = true; try { for (let k = 0; k < 4; k++) { try { take(await dial({ want: 'code', code: N.code }), true); break; } catch (e) { await new Promise((r) => setTimeout(r, 300)); } } } finally { spare = null; } },
    send(m) { const w = N.ws; if (w && w.readyState === 1) w.send(typeof m === 'string' ? m : JSON.stringify(m)); },
    leave() { clearTimeout(timer); clearInterval(beat); if (N.ws) { const w = N.ws; w.onclose = w.onmessage = null; N.ws = null; try { w.send('{"t":"bye"}'); w.close(); } catch (e) { /* already closed */ } } N.state = 'off'; N.players.clear(); N.seat = -1; N.code = ''; },
  });
}
