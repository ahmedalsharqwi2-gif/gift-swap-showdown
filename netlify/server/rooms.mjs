// Room registry + message handling. Transport-agnostic: a "socket" needs send(str).
import * as G from './game.mjs';

const rooms = new Map();            // code -> room
const conns = new Map();           // socket -> { code, pid }
const online = new Map();          // code -> Set(pid)
const timers = new Map();          // code -> bot timer
const MAX_ROOMS = 200;
const TURN_MS = Number(process.env.GSS_TURN_MS) || 45000;
const BOT_MS = Number(process.env.GSS_BOT_MS) || 1400;
const IDLE_MS = 3 * 60 * 60 * 1000;

const send = (s, o) => { try { s.send(JSON.stringify(o)); } catch { /* socket gone */ } };
const onlineSet = (code) => online.get(code) || new Set();

export function stats() { return { rooms: rooms.size, sockets: conns.size }; }

// Decide (and remember) the human turn deadline BEFORE state goes out, so the first broadcast carries it.
// The deadline survives reconnects: a new broadcast for the same turn keeps the same end time.
function planTurn(room) {
  if (room.phase !== 'play') { room.turnEnds = null; room.turnKey = null; return; }
  const who = room.players.find((p) => p.id === room.current);
  if (!who || who.bot) { room.turnEnds = null; room.turnKey = null; return; }
  const key = `${room.round}:${room.current}:${room.gifts.filter((g) => g.opened).length}:${room.gifts.reduce((n, g) => n + g.steals, 0)}`;
  if (room.turnKey !== key || !room.turnEnds) { room.turnKey = key; room.turnEnds = Date.now() + TURN_MS; }
}

function broadcast(room) {
  planTurn(room);
  for (const [s, c] of conns) {
    if (c.code !== room.code) continue;
    send(s, { t: 'state', state: G.viewFor(room, c.pid, onlineSet(room.code)) });
  }
  scheduleBot(room);
}

function scheduleBot(room) {
  clearTimeout(timers.get(room.code));
  if (room.phase !== 'play') return;
  const mv = G.botMove(room);
  if (!mv) {
    // A human is up. If they doze off for 45s, the table moves on without them.
    const who = room.players.find((p) => p.id === room.current);
    if (!who || who.bot) return;
    const turnId = room.current, round = room.round, key = room.turnKey;
    timers.set(room.code, setTimeout(() => {
      try {
        if (room.phase !== 'play' || room.current !== turnId || room.round !== round || room.turnKey !== key) return;
        const mv2 = G.autoMove(room, turnId);
        if (!mv2) return;
        const gf = room.gifts.find((x) => x.id === mv2.gift);
        (mv2.t === 'steal' ? G.steal : G.unwrap)(room, turnId, mv2.gift);
        room.log.push(`⏰ ${who.name} ran out of time, so the game auto-played their turn: ${mv2.t === 'steal' ? 'stole' : 'opened'} ${gf ? gf.emoji + ' ' + gf.name : 'a gift'}.`);
        broadcast(room);
      } catch (e) { console.error('auto-move failed', e?.message); }
    }, Math.max(0, (room.turnEnds || Date.now() + TURN_MS) - Date.now())));
    return;
  }
  room.turnEnds = null;
  timers.set(room.code, setTimeout(() => {
    try {
      const m = G.botMove(room);
      if (!m) return;
      const botId = room.current, bot = room.players.find((x) => x.id === botId);
      (m.t === 'steal' ? G.steal : G.unwrap)(room, botId, m.gift);
      broadcast(room);
      // Bots join the banter: a quick emoji reaction to the whole table.
      if (Math.random() < 0.55) {
        const e = m.t === 'steal' ? ['😂', '🔥', '🥶'][Math.floor(Math.random() * 3)] : ['🎉', '😱', '❤️'][Math.floor(Math.random() * 3)];
        setTimeout(() => { for (const [s, cc] of conns) if (cc.code === room.code) send(s, { t: 'react', e, name: bot?.name, id: botId }); }, 500);
      }
    } catch (e) { /* ignore a stale bot move */ }
  }, BOT_MS + Math.random() * (BOT_MS * 0.6)));
}

function sweep() {
  const now = Date.now();
  for (const [code, r] of rooms) {
    if (now - r.touched > IDLE_MS && onlineSet(code).size === 0) {
      rooms.delete(code); online.delete(code); clearTimeout(timers.get(code)); timers.delete(code);
    }
  }
}

function bind(socket, room, p) {
  conns.set(socket, { code: room.code, pid: p.id });
  if (!online.has(room.code)) online.set(room.code, new Set());
  online.get(room.code).add(p.id);
  send(socket, { t: 'joined', code: room.code, pid: p.id, key: p.key });
}

export function handle(socket, raw) {
  let m;
  try { if (String(raw).length > 2000) return; m = JSON.parse(raw); } catch { return; }
  try {
    const c = conns.get(socket);
    if (m.t === 'create') {
      sweep();
      if (rooms.size >= MAX_ROOMS) throw new Error('Server is busy. Try again in a minute.');
      const code = G.makeCode((x) => rooms.has(x));
      const { room, player } = G.createRoom(code, m.name, m.avatar);
      rooms.set(code, room); bind(socket, room, player); return broadcast(room);
    }
    if (m.t === 'join') {
      const room = rooms.get(String(m.code || '').toUpperCase().trim());
      if (!room) throw new Error('No room with that code.');
      let p = m.key && room.players.find((x) => x.key === m.key);
      if (!p) p = G.addPlayer(room, m.name, m.avatar, false);
      bind(socket, room, p); return broadcast(room);
    }
    if (!c) throw new Error('Join a room first.');
    const room = rooms.get(c.code);
    if (!room) throw new Error('Room expired.');
    switch (m.t) {
      case 'addBot': G.addBot(room, c.pid); break;
      case 'start': G.start(room, c.pid); break;
      case 'wrap': G.wrap(room, c.pid, m.item, m.hint); break;
      case 'unwrap': G.unwrap(room, c.pid, m.gift); break;
      case 'steal': G.steal(room, c.pid, m.gift); break;
      case 'again': G.again(room, c.pid); break;
      case 'react': {
        const e = ['🎉', '😂', '😱', '🔥', '❤️', '🥶'].includes(m.e) ? m.e : null;
        if (!e) return;
        const who = room.players.find((p) => p.id === c.pid);
        for (const [s, cc] of conns) if (cc.code === room.code) send(s, { t: 'react', e, name: who?.name, id: c.pid });
        return;
      }
      case 'ping': return send(socket, { t: 'pong' });
      default: return;
    }
    G.touch(room);
    broadcast(room);
  } catch (err) {
    send(socket, { t: 'error', msg: err.message || 'Something went wrong.' });
  }
}

export function closed(socket) {
  const c = conns.get(socket);
  conns.delete(socket);
  if (!c) return;
  const set = online.get(c.code);
  // only mark offline if no other socket for the same player is still open
  const still = [...conns.values()].some((x) => x.code === c.code && x.pid === c.pid);
  if (set && !still) set.delete(c.pid);
  const room = rooms.get(c.code);
  if (!room) return;
  if (room.phase === 'lobby' && !still) {
    const empty = G.removePlayer(room, c.pid);
    if (empty) { rooms.delete(c.code); clearTimeout(timers.get(c.code)); return; }
  }
  broadcast(room);
}
