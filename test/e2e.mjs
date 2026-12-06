// End-to-end check against a running server: node test/e2e.mjs ws://localhost:8888/api/ws
const url = process.argv[2];
const ws = new WebSocket(url); const log = []; let st, code;
const send = (o) => ws.send(JSON.stringify(o));
const wait = (f, ms = 20000) => new Promise((res, rej) => { const t = Date.now(); const i = setInterval(() => { if (f()) { clearInterval(i); res(); } else if (Date.now() - t > ms) { clearInterval(i); rej(new Error('timeout ' + JSON.stringify(st?.phase))); } }, 100); });
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'state') st = m.state; if (m.t === 'joined') code = m.code; if (m.t === 'error') console.log('ERR', m.msg); };
await new Promise((r) => (ws.onopen = r));
send({ t: 'create', name: 'Tester', avatar: '🎅' }); await wait(() => st);
send({ t: 'addBot' }); send({ t: 'addBot' }); await wait(() => st.players.length === 3);
send({ t: 'start' }); await wait(() => st.phase === 'wrap');
send({ t: 'wrap', item: 'robot', hint: 'e2e' }); await wait(() => st.phase === 'play');
while (st.phase === 'play') {
  await wait(() => st.phase !== 'play' || st.current === st.you, 30000);
  if (st.phase !== 'play') break;
  const prev = JSON.stringify(st.gifts);
  const wr = st.gifts.find((g) => !g.opened);
  send({ t: 'unwrap', gift: wr.id }); await wait(() => JSON.stringify(st.gifts) !== prev);
}
await wait(() => st.phase === 'done', 30000);
console.log('E2E OK phase=' + st.phase, 'winners=' + st.winners.length, 'room=' + code);
process.exit(0);
