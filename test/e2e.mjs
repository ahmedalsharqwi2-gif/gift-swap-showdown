// End-to-end, two humans in one room + 1 bot: node test/e2e.mjs wss://host/api/ws
const url = process.argv[2];
const mk = (name) => { const c = { name, st: null, code: null, steals: 0, errs: [] }; c.ws = new WebSocket(url);
  c.send = (o) => c.ws.send(JSON.stringify(o));
  c.ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'state') c.st = m.state; if (m.t === 'joined') c.code = m.code; if (m.t === 'error') c.errs.push(m.msg); };
  return new Promise((r) => (c.ws.onopen = () => r(c))); };
const wait = (f, ms = 30000, tag = '') => new Promise((res, rej) => { const t = Date.now(); const i = setInterval(() => { if (f()) { clearInterval(i); res(); } else if (Date.now() - t > ms) { clearInterval(i); rej(new Error('timeout ' + tag)); } }, 100); });
const A = await mk('Alice'), B = await mk('Bob');
A.send({ t: 'create', name: 'Alice', avatar: '🎅' }); await wait(() => A.st && A.code, 10000, 'create');
B.send({ t: 'join', code: A.code, name: 'Bob', avatar: '🦊' }); await wait(() => B.st && A.st.players.length === 2, 10000, 'join');
A.send({ t: 'addBot' }); await wait(() => A.st.players.length === 3, 10000, 'bot');
A.send({ t: 'start' }); await wait(() => A.st.phase === 'wrap' && B.st.phase === 'wrap', 10000, 'wrap');
A.send({ t: 'wrap', item: 'robot', hint: 'a' }); B.send({ t: 'wrap', item: 'coal', hint: 'b' });
await wait(() => A.st.phase === 'play' && B.st.phase === 'play', 10000, 'play');
let moves = 0, stealsSeen = 0;
while (A.st.phase === 'play') {
  const c = A.st.current === A.st.you ? A : B.st.current === B.st.you ? B : null;
  if (!c) { await new Promise((r) => setTimeout(r, 200)); continue; }
  const prev = JSON.stringify(c.st.gifts);
  const wr = c.st.gifts.filter((g) => !g.opened && !g.mine)[0] || c.st.gifts.find((g) => !g.opened);
  const st = c.st.gifts.find((g) => g.canSteal);
  if (st && stealsSeen === 0) { c.send({ t: 'steal', gift: st.id }); stealsSeen++; } else if (wr) c.send({ t: 'unwrap', gift: wr.id }); else if (st) c.send({ t: 'steal', gift: st.id });
  await wait(() => JSON.stringify(c.st.gifts) !== prev || c.st.phase !== 'play', 10000, 'move ' + c.name + ' ' + c.errs.join('|')); moves++;
}
await wait(() => A.st.phase === 'done' && B.st.phase === 'done', 10000, 'done');
const same = JSON.stringify(A.st.winners) === JSON.stringify(B.st.winners);
console.log('E2E OK 2 humans+bot', 'moves=' + moves, 'steal-by-human=' + stealsSeen, 'winners-agree=' + same, 'room=' + A.code);
process.exit(0);
