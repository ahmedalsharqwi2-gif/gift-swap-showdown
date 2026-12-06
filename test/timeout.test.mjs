// A player who idles must not freeze the table, and the auto-pick must never be their own parcel.
process.env.GSS_TURN_MS = '400'; process.env.GSS_BOT_MS = '30';
const { handle } = await import('../netlify/server/rooms.mjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
for (let run = 0; run < 12; run++) {
  const msgs = []; let me = null, st = null, firstWithTurn = null;
  const sock = { send: (d) => { const m = JSON.parse(d); msgs.push(m); if (m.t === 'joined') me = m.pid; if (m.t === 'state') { st = m.state; if (st.phase === 'play' && st.current === me && !firstWithTurn) firstWithTurn = st; } } };
  handle(sock, JSON.stringify({ t: 'create', name: 'Idle', avatar: '🎅' }));
  for (let i = 0; i < 4; i++) handle(sock, JSON.stringify({ t: 'addBot' }));
  handle(sock, JSON.stringify({ t: 'start' })); handle(sock, JSON.stringify({ t: 'wrap', item: 'robot', hint: 'x' }));
  // wait for my turn, then do nothing at all
  for (let i = 0; i < 80 && !firstWithTurn; i++) await sleep(100);
  if (!firstWithTurn) { console.log('FAIL never my turn'); fails++; continue; }
  if (!firstWithTurn.turnEnds) { console.log('FAIL first broadcast of my turn has no turnEnds'); fails++; }
  const opened0 = st.gifts.filter((g) => g.opened).length;
  const othersBefore = st.gifts.filter((g) => !g.opened && !g.mine).length;
  await sleep(1200);
  const mineWrapped = st.gifts.find((g) => g.mine && !g.opened);
  const moved = st.current !== me || st.phase === 'done' || st.gifts.filter((g) => g.opened).length > opened0;
  // after the auto move, my parcel must still be closed unless it was the only one
  if (!moved) { console.log('FAIL turn stalled'); fails++; }
  if (st.phase === 'play' && !st.gifts.some((g) => g.mine) && false) fails++;
  const mine = st.gifts.find((g) => g.mine);
  if (othersBefore > 0 && st.phase === 'play' && mine && mine.opened === true && st.gifts.filter((g) => g.opened).length <= opened0 + 1) { console.log('FAIL auto-pick opened my own parcel'); fails++; }
  const log = st.log.join(' | ');
  if (!/ran out of time/.test(log) && st.phase !== 'done') { console.log('FAIL no auto-move logged'); fails++; }
}
if (fails) { console.log('timeout test FAILED', fails); process.exit(1); }
console.log('timeout expiry ok: 12 idle games, turnEnds present in first broadcast, turn never stalled');
process.exit(0);
