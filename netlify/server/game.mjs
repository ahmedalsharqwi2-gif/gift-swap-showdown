// Pure game logic for Gift Swap Showdown. No I/O here, so it can be tested alone.
export const CATALOG = [
  { id: 'sweater', emoji: '🧶', name: 'Itchy Reindeer Sweater', joy: 3, joke: 'Itches in three languages.' },
  { id: 'cocoa', emoji: '☕', name: 'Cocoa Bomb Box', joy: 8, joke: 'Arrived warm. Left a legend.' },
  { id: 'fruitcake', emoji: '🍰', name: 'Ancient Fruitcake', joy: 1, joke: 'Older than the intern.' },
  { id: 'console', emoji: '🎮', name: 'Mini Game Console', joy: 10, joke: 'Productivity ends here.' },
  { id: 'socks', emoji: '🧦', name: 'Fuzzy Socks', joy: 6, joke: 'Warm toes, zero regrets.' },
  { id: 'candle', emoji: '🕯️', name: 'Pine Candle', joy: 5, joke: 'Smells like a forest that tried.' },
  { id: 'globe', emoji: '🔮', name: 'Snow Globe', joy: 7, joke: 'Shake it. Feel something.' },
  { id: 'kazoo', emoji: '🎺', name: 'Loud Kazoo', joy: 2, joke: 'Banned from two offices.' },
  { id: 'cookies', emoji: '🍪', name: 'Cookie Tin', joy: 9, joke: 'Gone in 4 minutes.' },
  { id: 'scarf', emoji: '🧣', name: 'Cozy Scarf', joy: 6, joke: 'Cozy beyond reason.' },
  { id: 'puzzle', emoji: '🧩', name: '1000-Piece Puzzle', joy: 4, joke: 'One piece is missing. Always.' },
  { id: 'lights', emoji: '💡', name: 'Tangled Lights', joy: 2, joke: 'Untangled by no one.' },
  { id: 'book', emoji: '📚', name: 'Mystery Novel', joy: 6, joke: 'Chapter 1 was enough.' },
  { id: 'gift_card', emoji: '💳', name: 'Coffee Gift Card', joy: 8, joke: 'Fuels the whole team.' },
  { id: 'robot', emoji: '🤖', name: 'Dancing Robot', joy: 9, joke: 'Dances better than you.' },
  { id: 'coal', emoji: '🪨', name: 'Lump of Coal', joy: 0, joke: 'Honest, at least.' },
  { id: 'fish', emoji: '🐟', name: 'Singing Fish', joy: 7, joke: 'Sings off key. Loves it.' },
  { id: 'casserole', emoji: '🥘', name: 'Suspicious Casserole', joy: 1, joke: 'Nobody asked what is in it.' },
  { id: 'spatula', emoji: '🍳', name: 'Left-Handed Spatula', joy: 3, joke: 'Only works in one hand.' },
  { id: 'dino', emoji: '🦖', name: 'Inflatable Dino Suit', joy: 8, joke: 'The party starts when it inflates.' },
];
export const AVATARS = ['🦌', '🎅', '⛄', '🧝', '🐧', '🦊', '🐻', '🦉'];
// Bots have a visible style so the table feels like real people.
export const BOTS = [
  { name: 'Greedy Gus', style: 'greedy', tag: 'steals the best gift, always' },
  { name: 'Nice Nora', style: 'nice', tag: 'almost never steals' },
  { name: 'Chaos Cass', style: 'chaos', tag: 'does whatever' },
  { name: 'Careful Cleo', style: 'careful', tag: 'only steals big joy' },
  { name: 'Sneaky Sam', style: 'greedy', tag: 'steals when it hurts most' },
];
export const BOT_NAMES = BOTS.map((b) => b.name);
export const BOT_HINTS = [
  'Definitely not socks.', 'Smells like a good time.', 'My grandma loved this one.',
  'Trust me, you want it.', 'Shakes a little.', 'Worth every penny.', 'Handle with care!',
];
export const MAX_STEALS = 2;
export const MAX_PLAYERS = 8;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const rand = (n) => Math.floor(Math.random() * n);
export const makeCode = (exists) => {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += ALPHABET[rand(ALPHABET.length)];
    if (!exists(c)) return c;
  }
};
const uid = () => Math.random().toString(36).slice(2, 10);
const clean = (s, n) => String(s ?? '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, n);

export function createRoom(code, hostName, avatar) {
  const room = {
    code, phase: 'lobby', players: [], gifts: [], order: [], current: null,
    log: [], createdAt: Date.now(), touched: Date.now(), round: 1,
  };
  const host = addPlayer(room, hostName, avatar, false);
  room.host = host.id;
  return { room, player: host };
}

const pickAvatar = (room) => { const free = AVATARS.filter((a) => !room.players.some((p) => p.avatar === a)); const pool = free.length ? free : AVATARS; return pool[rand(pool.length)]; };

export function addPlayer(room, name, avatar, bot) {
  if (room.phase !== 'lobby') throw new Error('Game already started.');
  if (room.players.length >= MAX_PLAYERS) throw new Error('Room is full (8 players).');
  let nm = clean(name, 14) || (bot ? BOT_NAMES[rand(BOT_NAMES.length)] : 'Elf');
  let base = nm, k = 2;
  while (room.players.some((p) => p.name === nm)) nm = `${base} ${k++}`;
  const p = {
    id: uid(), key: uid() + uid(), name: nm,
    avatar: AVATARS.includes(avatar) ? avatar : pickAvatar(room),
    bot: !!bot, giftId: null, wrapped: false,
  };
  room.players.push(p);
  touch(room);
  return p;
}

export const touch = (room) => { room.touched = Date.now(); };
const log = (room, text) => { room.log.push(text); if (room.log.length > 40) room.log.shift(); };
const byId = (room, id) => room.players.find((p) => p.id === id);

export function addBot(room, who) {
  if (who !== room.host) throw new Error('Only the host can add bots.');
  const used = new Set(room.players.map((p) => p.name));
  const persona = BOTS.find((b) => !used.has(b.name)) || { name: 'Bot', style: 'careful', tag: 'plays it safe' };
  const p = addPlayer(room, persona.name, null, true);
  p.style = persona.style; p.tag = persona.tag;
  return p;
}

export function start(room, who) {
  if (who !== room.host) throw new Error('Only the host can start.');
  if (room.phase !== 'lobby') throw new Error('Already started.');
  if (room.players.length < 3) throw new Error('Need at least 3 players. Add a bot!');
  room.phase = 'wrap';
  for (const p of room.players) { p.wrapped = false; p.giftId = null; }
  room.gifts = [];
  log(room, 'Everyone wrap a gift. Hints may bluff.');
  touch(room);
  // Bots wrap distinct gifts with distinct hints, so the table never looks copy-pasted.
  const items = CATALOG.map((c) => c.id), hints = BOT_HINTS.slice();
  for (const p of room.players.filter((x) => x.bot)) {
    const item = items.splice(rand(items.length), 1)[0];
    const hint = hints.length ? hints.splice(rand(hints.length), 1)[0] : BOT_HINTS[rand(BOT_HINTS.length)];
    wrap(room, p.id, item, hint);
  }
}

export function wrap(room, pid, itemId, hint) {
  if (room.phase !== 'wrap') throw new Error('Not wrapping now.');
  const p = byId(room, pid);
  if (!p || p.wrapped) throw new Error('You already wrapped a gift.');
  const item = CATALOG.find((c) => c.id === itemId);
  if (!item) throw new Error('Pick a gift from the list.');
  // hidden joy = the item's base value nudged by a little luck, kept in 0..10
  const joy = Math.max(0, Math.min(10, item.joy + rand(3) - 1));
  room.gifts.push({
    id: uid(), item: item.id, emoji: item.emoji, name: item.name, joy,
    hint: clean(hint, 80) || 'No hint. Brave.', by: pid, owner: null, opened: false,
    steals: 0, stolenFrom: null,
  });
  p.wrapped = true;
  touch(room);
  if (room.players.every((x) => x.wrapped)) beginPlay(room);
}

function beginPlay(room) {
  // shuffle gifts so wrapping order does not leak who made which parcel
  room.gifts.sort(() => Math.random() - 0.5);
  room.order = room.players.map((p) => p.id).sort(() => Math.random() - 0.5);
  room.phase = 'play';
  room.current = room.order[0];
  log(room, `Gifts are on the table. ${byId(room, room.current).name} goes first.`);
}

const holderGift = (room, pid) => room.gifts.find((g) => g.owner === pid);

function advance(room, afterSteal, victimId) {
  if (room.gifts.every((g) => g.opened)) { finish(room); return; }
  if (afterSteal) { room.current = victimId; return; }
  room.current = room.order.find((id) => !holderGift(room, id)) || null;
  if (!room.current) finish(room);
}

export function unwrap(room, pid, giftId) {
  if (room.phase !== 'play') throw new Error('Not playing.');
  if (room.current !== pid) throw new Error('Not your turn.');
  const g = room.gifts.find((x) => x.id === giftId);
  if (!g || g.opened) throw new Error('Pick a wrapped gift.');
  if (g.by === pid && room.gifts.some((x) => !x.opened && x.by !== pid)) throw new Error('That one is yours. Pick another parcel.');
  g.opened = true; g.owner = pid;
  for (const x of room.gifts) x.stolenFrom = null;
  log(room, `${byId(room, pid).name} unwrapped ${g.emoji} ${g.name}. Hint said: "${g.hint}"`);
  touch(room);
  advance(room, false);
}

export function canSteal(room, pid, g) {
  return g.opened && g.owner && g.owner !== pid && g.steals < MAX_STEALS && g.stolenFrom !== pid;
}

export function steal(room, pid, giftId) {
  if (room.phase !== 'play') throw new Error('Not playing.');
  if (room.current !== pid) throw new Error('Not your turn.');
  const g = room.gifts.find((x) => x.id === giftId);
  if (!g || !canSteal(room, pid, g)) throw new Error('You cannot steal that one.');
  const victim = g.owner;
  g.owner = pid; g.steals += 1; g.stolenFrom = victim;
  log(room, `${byId(room, pid).name} STOLE ${g.emoji} ${g.name} from ${byId(room, victim).name}!` + (g.steals >= MAX_STEALS ? ' It is locked now.' : ''));
  touch(room);
  advance(room, true, victim);
}

function finish(room) {
  room.phase = 'done'; room.current = null;
  const scores = room.players.map((p) => {
    const g = holderGift(room, p.id);
    return { id: p.id, joy: g ? g.joy : 0, steals: g ? g.steals : 0 };
  }).sort((a, b) => b.joy - a.joy || b.steals - a.steals);
  room.winner = scores[0].id;
  // Tie on joy? The gift that was fought over the most wins the tie-break.
  const top = scores[0];
  room.winners = scores.filter((s) => s.joy === top.joy && s.steals === top.steals).map((s) => s.id);
  room.tieBreak = scores.filter((s) => s.joy === top.joy).length > 1;
  log(room, 'All gifts are open. Time to see who got the joy.');
}

export function again(room, who) {
  const wp = byId(room, who); if (!wp || wp.bot) throw new Error('Only players can restart.');
  if (room.phase !== 'done') throw new Error('Game is not over.');
  room.phase = 'lobby'; room.gifts = []; room.order = []; room.current = null;
  room.winner = null; room.winners = []; room.round += 1; room.log = [];
  for (const p of room.players) { p.giftId = null; p.wrapped = false; }
  touch(room);
}

export function removePlayer(room, pid) {
  if (room.phase !== 'lobby') return false;
  room.players = room.players.filter((p) => p.id !== pid);
  if (room.host === pid) {
    const h = room.players.find((p) => !p.bot);
    if (!h) return true; // empty of humans: caller deletes room
    room.host = h.id;
  }
  return !room.players.some((p) => !p.bot);
}

// ---- Bot brain: returns an action or null. Bots only use public info (emoji + base joy). ----
export function botMove(room) {
  if (room.phase !== 'play') return null;
  const me = byId(room, room.current);
  if (!me || !me.bot) return null;
  const stealable = room.gifts.filter((g) => canSteal(room, me.id, g));
  const wrappedAll = room.gifts.filter((g) => !g.opened);
  const wrapped = wrappedAll.some((g) => g.by !== me.id) ? wrappedAll.filter((g) => g.by !== me.id) : wrappedAll;
  const best = stealable.sort((a, b) => baseJoy(b) - baseJoy(a))[0];
  const style = me.style || 'careful';
  // Make sure every game has drama: until someone has stolen, greedy bots always steal, and anyone does when few parcels are left.
  const noStealsYet = room.gifts.every((g) => g.steals === 0);
  if (noStealsYet && best && (style === 'greedy' || style === 'chaos' || wrapped.length <= 2)) return { t: 'steal', gift: best.id };
  const want = style === 'greedy' ? best && baseJoy(best) >= 5 && Math.random() < 0.95
    : style === 'nice' ? best && Math.random() < 0.1
    : style === 'chaos' ? best && Math.random() < 0.5
    : best && baseJoy(best) >= 7 && Math.random() < 0.7;
  if (best && (want || !wrapped.length)) return { t: 'steal', gift: (style === 'chaos' ? stealable[rand(stealable.length)] : best).id };
  if (wrapped.length) return { t: 'unwrap', gift: wrapped[rand(wrapped.length)].id };
  if (best) return { t: 'steal', gift: best.id };
  return null;
}
const baseJoy = (g) => CATALOG.find((c) => c.id === g.item)?.joy ?? 0;

// ---- Redacted view for clients ----
export function viewFor(room, pid, online) {
  const done = room.phase === 'done';
  return {
    code: room.code, phase: room.phase, host: room.host, current: room.current, round: room.round,
    you: pid, log: room.log.slice(-8),
    players: room.players.map((p) => ({
      id: p.id, name: p.name, avatar: p.avatar, bot: p.bot, tag: p.tag, wrapped: p.wrapped,
      online: p.bot || online.has(p.id),
    })),
    gifts: room.gifts.map((g) => g.opened || done ? {
      id: g.id, opened: true, emoji: g.emoji, name: g.name, hint: g.hint, owner: g.owner,
      steals: g.steals, locked: g.steals >= MAX_STEALS, canSteal: room.phase === 'play' && canSteal(room, pid, g),
      ...(done ? { joy: g.joy, by: g.by, joke: CATALOG.find((c) => c.id === g.item)?.joke } : {}),
    } : { id: g.id, opened: false, hint: g.hint, mine: g.by === pid }),
    winners: done ? room.winners : undefined,
    turnEnds: room.phase === 'play' ? room.turnEnds || null : null,
    tieBreak: done ? !!room.tieBreak : undefined,
  };
}

// Move for a player who ran out of time. Same filter as the bots: never your own parcel if another exists.
export function autoMove(room, pid) {
  if (room.phase !== 'play' || room.current !== pid) return null;
  const wrappedAll = room.gifts.filter((g) => !g.opened);
  const others = wrappedAll.filter((g) => g.by !== pid);
  const pool = others.length ? others : wrappedAll;
  if (pool.length) return { t: 'unwrap', gift: pool[rand(pool.length)].id };
  const best = room.gifts.filter((g) => canSteal(room, pid, g)).sort((a, b) => baseJoy(b) - baseJoy(a))[0];
  return best ? { t: 'steal', gift: best.id } : null;
}
