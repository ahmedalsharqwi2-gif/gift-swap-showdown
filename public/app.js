const CATALOG = [
  ['sweater','🧶','Itchy Reindeer Sweater'],['cocoa','☕','Cocoa Bomb Box'],['fruitcake','🍰','Ancient Fruitcake'],
  ['console','🎮','Mini Game Console'],['socks','🧦','Fuzzy Socks'],['candle','🕯️','Pine Candle'],
  ['globe','🔮','Snow Globe'],['kazoo','🎺','Loud Kazoo'],['cookies','🍪','Cookie Tin'],['scarf','🧣','Cozy Scarf'],
  ['puzzle','🧩','1000-Piece Puzzle'],['lights','💡','Tangled Lights'],['book','📚','Mystery Novel'],
  ['gift_card','💳','Coffee Gift Card'],['robot','🤖','Dancing Robot'],['coal','🪨','Lump of Coal'],
];
const AVATARS = ['🦌','🎅','⛄','🧝','🐧','🦊','🐻','🦉'];
const REACTS = ['🎉','😂','😱','🔥','❤️','🥶'];
const $app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

let ws, state = null, sess = JSON.parse(localStorage.getItem('gss') || 'null');
let ui = { name: localStorage.getItem('gss-name') || '', avatar: localStorage.getItem('gss-av') || AVATARS[Math.floor(Math.random()*AVATARS.length)], pick: null, hint: '', joinCode: new URLSearchParams(location.search).get('room') || '' };
let pending = null, connected = false, retry = 0;

function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800); }
function save() { localStorage.setItem('gss-name', ui.name); localStorage.setItem('gss-av', ui.avatar); }

function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/api/ws`);
  ws.onopen = () => {
    connected = true; retry = 0;
    if (pending) { send(pending); pending = null; }
    else if (sess) send({ t: 'join', code: sess.code, key: sess.key, name: ui.name, avatar: ui.avatar });
    render();
  };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.t === 'joined') { if (window.__solo) { window.__solo = false; send({ t: 'addBot' }); send({ t: 'addBot' }); } sess = { code: m.code, key: m.key, pid: m.pid }; localStorage.setItem('gss', JSON.stringify(sess)); history.replaceState(null, '', `?room=${m.code}`); }
    else if (m.t === 'state') { state = m.state; render(); }
    else if (m.t === 'error') { toast(m.msg); if (/No room|expired/.test(m.msg)) { sess = null; state = null; localStorage.removeItem('gss'); render(); } }
    else if (m.t === 'react') floatEmoji(m.e, m.name);
  };
  ws.onclose = () => { connected = false; setTimeout(connect, Math.min(4000, 400 * ++retry)); render(); };
}
function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); else { pending = o; } }
setInterval(() => { if (ws && ws.readyState === 1) send({ t: 'ping' }); }, 25000);

function floatEmoji(e, name) {
  const d = document.createElement('div'); d.className = 'float';
  d.style.left = 8 + Math.random() * 80 + '%'; d.innerHTML = `${e}<small>${esc(name || '')}</small>`;
  document.getElementById('fx').append(d); setTimeout(() => d.remove(), 2700);
}

const me = () => state?.players.find((p) => p.id === state.you);
const pname = (id) => state?.players.find((p) => p.id === id);
const isHost = () => state && state.host === state.you;
const playersBar = () => `<div class="players">${state.players.map((p) => `<div class="pl ${state.current === p.id ? 'turn' : ''} ${p.online ? '' : 'off'}"><span class="av">${p.avatar}</span><div>${esc(p.name)}${p.id === state.host ? ' 👑' : ''}${p.bot ? ' 🤖' : ''}<small>${state.phase === 'wrap' ? (p.wrapped ? 'wrapped ✔' : 'wrapping…') : state.current === p.id ? 'their turn' : p.online ? '' : 'offline'}</small></div></div>`).join('')}</div>`;
const reactBar = () => `<div class="react" aria-label="Reactions">${REACTS.map((e) => `<button data-react="${e}" aria-label="React ${e}">${e}</button>`).join('')}</div>`;

function viewHome() {
  return `<h1>🎁 Gift Swap <span>Showdown</span></h1>
<p class="lead">The office holiday swap, live. Everyone wraps a gift and writes a hint (lying is encouraged). Playing alone? Hit the gold button: two friendly bots join you. Take turns unwrapping or stealing. When the last gift opens, the hidden joy score decides who really won.</p>
<div class="panel">
  <label for="nm">Your name</label><input id="nm" type="text" maxlength="14" value="${esc(ui.name)}" placeholder="e.g. Sam" autocomplete="off">
  <label>Pick your holiday buddy</label>
  <div class="avatars">${AVATARS.map((a) => `<button aria-pressed="${ui.avatar === a}" data-av="${a}" aria-label="Avatar ${a}">${a}</button>`).join('')}</div>
  <div class="row" style="margin-top:18px">
    <button class="btn gold" id="solo">▶ Play solo vs bots</button>
    <button class="btn green" id="create">Start a room with friends</button>
    <span style="color:#9bb3c4">or join</span>
    <input id="jc" type="text" maxlength="4" value="${esc(ui.joinCode)}" placeholder="CODE" style="width:110px;text-transform:uppercase;text-align:center;letter-spacing:.2em" aria-label="Room code">
    <button class="btn" id="join">Join</button>
  </div>
  ${connected ? '' : '<p class="lead">Connecting to the server…</p>'}
</div>
<div class="panel"><b>How it works</b><div class="how">
  <div><b>1. Wrap</b><br>Pick a gift and write a hint. Lying is encouraged: nobody knows which parcel is yours.</div>
  <div><b>2. Unwrap</b><br>On your turn, open a mystery parcel for everyone to see, hint included.</div>
  <div><b>3. Steal</b><br>Or grab an opened gift from someone. They get a turn right away. A gift is locked after 2 steals.</div>
  <div><b>4. Joy</b><br>Each gift hides a joy score from 0 to 10. Most joy wins. Bots (marked 🤖) fill empty seats.</div></div></div>`;
}

function viewLobby() {
  const link = `${location.origin}/?room=${state.code}`;
  return `<h1>Room <span class="code">${state.code}</span></h1>
<p class="lead">Share the code or the link. 3 to 8 players. Bots fill empty seats.</p>
<div class="panel">${playersBar()}
 <div class="row" style="margin-top:16px">
  <button class="btn ghost" id="copy" data-link="${link}">Copy invite link</button>
  ${isHost() ? `<button class="btn ghost" id="bot" ${state.players.length >= 8 ? 'disabled' : ''}>＋ Add a bot</button>
  <button class="btn green" id="start" ${state.players.length < 3 ? 'disabled' : ''}>Start the swap</button>` : '<span class="lead">Waiting for the host to start…</span>'}
 </div>${isHost() && state.players.length < 3 ? '<p class="lead">Need 3 players. Add a bot or two to play solo.</p>' : ''}</div>${reactBar()}`;
}

function viewWrap() {
  const mine = me(); const done = mine?.wrapped;
  return `<h1>Wrap your gift 🎀</h1>${playersBar()}
${done ? `<div class="panel"><div class="status">Wrapped. Waiting for the others…</div></div>` : `
<div class="panel"><label>Choose what is inside</label>
<div class="picker">${CATALOG.map(([id, e, n]) => `<button class="pick" data-pick="${id}" aria-pressed="${ui.pick === id}"><span class="e">${e}</span>${n}</button>`).join('')}</div>
<label for="hint">Hint for the others (they will read it before they unwrap)</label>
<input id="hint" type="text" maxlength="48" value="${esc(ui.hint)}" placeholder="Tell the truth. Or don't.">
<div class="row" style="margin-top:14px"><button class="btn green" id="wrap" ${ui.pick ? '' : 'disabled'}>Wrap it</button></div></div>`}${reactBar()}`;
}

function giftCard(g) {
  const mineTurn = state.current === state.you && state.phase === 'play';
  if (!g.opened) return `<div class="gift wrapped"><div class="bow">🎀</div><div>${mineTurn ? '<button class="btn green" data-unwrap="' + g.id + '">Unwrap</button>' : '<small>mystery</small>'}</div></div>`;
  const o = pname(g.owner);
  return `<div class="gift open ${g.locked ? 'locked' : ''}">${g.locked ? '<span class="tag">🔒 locked</span>' : g.steals ? `<span class="tag">stolen ${g.steals}×</span>` : ''}
   <div class="e">${g.emoji}</div><div><b>${esc(g.name)}</b><span class="hint">"${esc(g.hint)}"</span></div>
   <div>${o ? `<span class="own">${o.avatar} ${esc(o.name)}</span>` : ''}</div>
   ${mineTurn && g.canSteal ? `<button class="btn" data-steal="${g.id}">Steal!</button>` : ''}</div>`;
}

function viewPlay() {
  const cur = pname(state.current); const mineTurn = state.current === state.you;
  const left = state.gifts.filter((g) => !g.opened).length;
  return `<h1>The Swap 🎁</h1>${playersBar()}
<div class="status" style="margin-top:14px">${mineTurn ? '👉 Your turn: unwrap a parcel or steal an opened gift' : `${cur ? cur.avatar + ' ' + esc(cur.name) : '…'} is choosing…`}</div>
<div class="table">${state.gifts.map(giftCard).join('')}</div>
<div class="panel" style="margin-top:18px"><b>${left} parcel${left === 1 ? '' : 's'} still wrapped</b><div class="log">${state.log.slice().reverse().map((l) => `<div>${esc(l)}</div>`).join('')}</div>${reactBar()}</div>`;
}

function viewDone() {
  const rows = state.players.map((p) => ({ p, g: state.gifts.find((g) => g.owner === p.id) })).sort((a, b) => (b.g?.joy ?? 0) - (a.g?.joy ?? 0));
  const names = state.winners.map((id) => pname(id)?.name).join(' & ');
  const most = state.gifts.slice().sort((a, b) => b.steals - a.steals)[0];
  return `<h1>🏆 ${esc(names)} ${state.winners.length > 1 ? 'tie' : 'wins'}!</h1>
<p class="lead">Joy scores revealed. ${most && most.steals ? `Most wanted gift: ${most.emoji} ${esc(most.name)} (stolen ${most.steals}×).` : ''}</p>
<div class="podium">${rows.map(({ p, g }) => { const w = pname(g?.by); return `<div class="res ${state.winners.includes(p.id) ? 'win' : ''}"><span class="e">${g?.emoji ?? '🫥'}</span><div class="grow"><b>${p.avatar} ${esc(p.name)}</b> got ${esc(g?.name ?? 'nothing')}<br><small>wrapped by ${w ? esc(w.name) : '?'} · hint: "${esc(g?.hint ?? '')}"</small><div class="meter"><i style="width:${(g?.joy ?? 0) * 10}%"></i></div></div><b style="font-size:1.6rem">${g?.joy ?? 0}/10</b></div>`; }).join('')}</div>
<div class="row" style="margin-top:18px">${isHost() ? '<button class="btn green" id="again">Play again</button>' : '<span class="lead">Host can start another round.</span>'}<button class="btn ghost" id="leave">Leave room</button></div>${reactBar()}`;
}

function render() {
  const active = document.activeElement?.id;
  const keep = { nm: document.getElementById('nm')?.value, jc: document.getElementById('jc')?.value, hint: document.getElementById('hint')?.value };
  if (keep.nm !== undefined) ui.name = keep.nm;
  if (keep.jc !== undefined) ui.joinCode = keep.jc;
  if (keep.hint !== undefined) ui.hint = keep.hint;
  $app.innerHTML = !state ? viewHome() : state.phase === 'lobby' ? viewLobby() : state.phase === 'wrap' ? viewWrap() : state.phase === 'play' ? viewPlay() : viewDone();
  if (active) document.getElementById(active)?.focus();
}

$app.addEventListener('click', (ev) => {
  const t = ev.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.av) { ui.avatar = d.av; save(); render(); }
  else if (t.id === 'create' || t.id === 'join' || t.id === 'solo') {
    ui.name = document.getElementById('nm').value.trim(); ui.joinCode = document.getElementById('jc').value.trim().toUpperCase();
    if (!ui.name) return toast('Type a name first.');
    save();
    if (t.id === 'create' || t.id === 'solo') { window.__solo = t.id === 'solo'; send({ t: 'create', name: ui.name, avatar: ui.avatar }); }
    else { if (ui.joinCode.length !== 4) return toast('Room codes have 4 letters.'); send({ t: 'join', code: ui.joinCode, name: ui.name, avatar: ui.avatar }); }
  }
  else if (t.id === 'bot') send({ t: 'addBot' });
  else if (t.id === 'start') send({ t: 'start' });
  else if (t.id === 'copy') { navigator.clipboard?.writeText(d.link).then(() => toast('Link copied!'), () => toast(d.link)); }
  else if (d.pick) { ui.hint = document.getElementById('hint')?.value ?? ui.hint; ui.pick = d.pick; render(); }
  else if (t.id === 'wrap') { ui.hint = document.getElementById('hint').value; send({ t: 'wrap', item: ui.pick, hint: ui.hint }); ui.pick = null; ui.hint = ''; }
  else if (d.unwrap) send({ t: 'unwrap', gift: d.unwrap });
  else if (d.steal) send({ t: 'steal', gift: d.steal });
  else if (d.react) send({ t: 'react', e: d.react });
  else if (t.id === 'again') send({ t: 'again' });
  else if (t.id === 'leave') { sess = null; state = null; localStorage.removeItem('gss'); history.replaceState(null, '', '/'); ws.close(); render(); }
});
$app.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'nm') document.getElementById('create')?.click(); });

render(); connect();
