const CATALOG = [
  ['sweater','🧶','Itchy Reindeer Sweater'],['cocoa','☕','Cocoa Bomb Box'],['fruitcake','🍰','Ancient Fruitcake'],
  ['console','🎮','Mini Game Console'],['socks','🧦','Fuzzy Socks'],['candle','🕯️','Pine Candle'],
  ['globe','🔮','Snow Globe'],['kazoo','🎺','Loud Kazoo'],['cookies','🍪','Cookie Tin'],['scarf','🧣','Cozy Scarf'],
  ['puzzle','🧩','1000-Piece Puzzle'],['lights','💡','Tangled Lights'],['book','📚','Mystery Novel'],
  ['gift_card','💳','Coffee Gift Card'],['robot','🤖','Dancing Robot'],['coal','🪨','Lump of Coal'],
  ['fish','🐟','Singing Fish'],['casserole','🥘','Suspicious Casserole'],['spatula','🍳','Left-Handed Spatula'],['dino','🦖','Inflatable Dino Suit'],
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
    if (m.t === 'pong') { rtt = Math.round(performance.now() - pingAt); chip(); return; }
    if (m.t === 'joined') { ui.roomEnded = false; if (window.__solo) { window.__solo = false; for (let i = 0; i < 4; i++) send({ t: 'addBot' }); send({ t: 'start' }); } sess = { code: m.code, key: m.key, pid: m.pid }; localStorage.setItem('gss', JSON.stringify(sess)); history.replaceState(null, '', `?room=${m.code}`); }
    else if (m.t === 'state') { state = m.state; narrate(); render(); }
    else if (m.t === 'error') { if (!/No room|expired|Join a room first/.test(m.msg)) toast(m.msg); if (/No room|expired/.test(m.msg)) { sess = null; state = null; localStorage.removeItem('gss'); ui.roomEnded = true; toast('That room has ended. Start a new one or join another.'); render(); } }
    else if (m.t === 'react') { floatEmoji(m.e, m.name); sfx.react(); }
  };
  ws.onclose = () => { connected = false; setTimeout(connect, Math.min(4000, 400 * ++retry)); render(); };
}
function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); else { pending = o; } }
let rtt = null, pingAt = 0, liveRooms = null;
function chip() {
  const el = document.getElementById('srv'); if (!el) return;
  const mine = state ? ` · room ${state.code}, ${state.players.filter((p) => !p.bot).length} human${state.players.filter((p) => !p.bot).length === 1 ? '' : 's'} + ${state.players.filter((p) => p.bot).length} bots` : '';
  el.textContent = connected ? `⚡ Live on Netlify Server (WebSocket) · ${rtt != null ? rtt + ' ms' : '…'}${liveRooms != null ? ' · ' + liveRooms + ' room' + (liveRooms === 1 ? '' : 's') + ' live' : ''}${mine}` : '⚡ Reconnecting to Netlify Server…';
}
setInterval(() => { if (ws && ws.readyState === 1) { pingAt = performance.now(); send({ t: 'ping' }); } chip(); }, 5000);
setInterval(async () => { try { liveRooms = (await (await fetch('/api/health')).json()).rooms; chip(); } catch (e) { /* offline */ } }, 12000);


// ---- Sound (tiny WebAudio synth, no files) ----
let muted = localStorage.getItem('gss-mute') === '1', actx;
function tone(freq, dur = 0.12, type = 'sine', vol = 0.08, when = 0) {
  if (muted) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime + when, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur);
  } catch (e) { /* audio blocked */ }
}
const sfx = {
  unwrap: () => { tone(520, .1, 'triangle'); tone(780, .16, 'triangle', .08, .09); },
  steal: () => { tone(300, .12, 'sawtooth', .06); tone(200, .2, 'sawtooth', .06, .1); },
  turn: () => { tone(660, .09, 'sine', .07); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .25, 'triangle', .09, i * .14)),
  react: () => tone(900, .06, 'sine', .05),
};
function banner(html, kind = '') {
  const b = document.getElementById('banner'); if (!b) return;
  b.className = 'show ' + kind; b.innerHTML = html;
  clearTimeout(banner.t); banner.t = setTimeout(() => { b.className = ''; }, 2300);
}
function confetti(n = 70) {
  const fx = document.getElementById('fx'); const cols = ['#f2b84b', '#d6383a', '#1f8a5b', '#fff', '#5bc0eb'];
  for (let i = 0; i < n; i++) {
    const d = document.createElement('i'); d.className = 'conf';
    d.style.left = Math.random() * 100 + '%'; d.style.background = cols[i % cols.length];
    d.style.animationDelay = Math.random() * 0.6 + 's'; d.style.setProperty('--dx', (Math.random() * 200 - 100) + 'px');
    fx.append(d); setTimeout(() => d.remove(), 3600);
  }
}
function tutorial() {
  const o = document.createElement('div'); o.className = 'tut';
  o.innerHTML = `<div class="tutbox"><h2>Quick rules 🎀</h2><ol><li><b>Wrap:</b> pick a gift and write a hint. Bluff if you dare.</li><li><b>Unwrap:</b> on your turn open a parcel, or <b>steal</b> an opened gift. A gift locks after 2 steals.</li><li><b>Joy:</b> every gift hides 0 to 10 joy. Most joy wins. Bots play too.</li></ol><button class="btn green" id="tutok">Got it</button></div>`;
  document.body.append(o); o.querySelector('#tutok').onclick = () => { localStorage.setItem('gss-tut', '1'); o.remove(); };
}
let seenLog = null, seenOpen = new Set(), lastPhase = null, lastCurrent = null;
function narrate() {
  if (!state) { seenLog = null; return; }
  const last = state.log[state.log.length - 1] || '';
  if (seenLog !== null && last !== seenLog) {
    if (/STOLE/.test(last)) { banner(`🥷 ${esc(last.replace(/\s*It is locked now\.!?$/, ' (locked)').replace(/[.!]+$/, ''))}!`, 'steal'); sfx.steal(); }
    else if (/unwrapped/.test(last)) { banner(`🎁 ${esc(last.split(' Hint')[0])}`, 'open'); sfx.unwrap(); }
  }
  seenLog = last;
  if (state.phase === 'done' && lastPhase !== 'done') ceremony();
  if (state.phase !== 'done') ui.reveal = undefined;
  if (state.phase === 'play' && state.current === state.you && lastCurrent !== state.you) { sfx.turn(); if ('vibrate' in navigator) navigator.vibrate?.(60); }
  if (state.phase === 'wrap' && lastPhase !== 'wrap' && !localStorage.getItem('gss-tut')) tutorial();
  lastPhase = state.phase; lastCurrent = state.current;
}

function floatEmoji(e, name) {
  const d = document.createElement('div'); d.className = 'float';
  d.style.left = 8 + Math.random() * 80 + '%'; d.innerHTML = `${e}<small>${esc(name || '')}</small>`;
  document.getElementById('fx').append(d); setTimeout(() => d.remove(), 2700);
}

const me = () => state?.players.find((p) => p.id === state.you);
const pname = (id) => state?.players.find((p) => p.id === id);
const isHost = () => state && state.host === state.you;
const playersBar = () => `<div class="players">${state.players.map((p) => `<div class="pl ${state.current === p.id ? 'turn' : ''} ${p.online ? '' : 'off'}"><span class="av">${p.avatar}</span><div>${esc(p.name)}${p.id === state.host ? ' 👑' : ''}${p.bot ? ' 🤖' : ''}<small>${p.bot && state.phase === 'lobby' ? esc(p.tag || '') : state.phase === 'wrap' ? (p.wrapped ? 'wrapped ✔' : 'wrapping…') : state.current === p.id ? 'their turn' : p.online ? '' : 'offline'}</small></div></div>`).join('')}</div>`;
const reactBar = () => `<div class="react" aria-label="Reactions">${REACTS.map((e) => `<button data-react="${e}" aria-label="React ${e}">${e}</button>`).join('')}</div>`;

function viewHome() {
  return `<h1>🎁 Gift Swap <span>Showdown</span></h1>
<p class="lead">The office holiday swap, live. Everyone wraps a gift and writes a hint (bluffing is half the fun). Playing alone? Hit the gold button: four friendly bots join you. Take turns unwrapping or stealing. When the last gift opens, the hidden joy score decides who really won.</p>
${ui.roomEnded ? '<p class="ended">That room has ended (the server may have restarted). Your session was cleared, so start a new room below.</p>' : ''}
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
  <p class="live" id="live" aria-live="polite"></p>
  ${connected ? '' : '<p class="lead">Connecting to the server…</p>'}
</div>
<div class="panel"><b>How it works</b><div class="how">
  <div><b>1. Wrap</b><br>Pick a gift and write a hint. Bluff all you like: nobody knows which parcel is yours, and everyone reads the hints.</div>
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
<input id="hint" type="text" maxlength="80" value="${esc(ui.hint)}" placeholder="Tell the truth. Or bluff."><small id="hc" class="hc">${(ui.hint || '').length}/80 characters</small>
<div class="row" style="margin-top:14px"><button class="btn green" id="wrap" ${ui.pick ? '' : 'disabled'}>Wrap it</button></div></div>`}${reactBar()}`;
}

function giftCard(g) {
  const mineTurn = state.current === state.you && state.phase === 'play';
  if (!g.opened) return `<div class="gift wrapped"><div class="bow">🎀</div><div class="whint">"${esc(g.hint || '')}"</div><div>${g.mine && state.gifts.some((x) => !x.opened && !x.mine) ? '<small>your parcel (hands off)</small>' : mineTurn ? '<button class="btn green" data-unwrap="' + g.id + '">Unwrap</button>' : '<small>mystery</small>'}</div></div>`;
  const o = pname(g.owner);
  const fresh = !seenOpen.has(g.id); seenOpen.add(g.id);
  return `<div class="gift open ${g.locked ? 'locked' : ''} ${fresh ? 'fresh' : ''}">${g.locked ? '<span class="tag">🔒 locked</span>' : g.steals ? `<span class="tag">stolen ${g.steals}×</span>` : ''}
   <div class="e">${g.emoji}</div><div><b>${esc(g.name)}</b><span class="hint">"${esc(g.hint)}"</span></div>
   <div>${o ? `<span class="own">${o.avatar} ${esc(o.name)}</span>` : ''}</div>
   ${mineTurn && g.canSteal ? `<button class="btn" data-steal="${g.id}">Steal!</button>` : ''}</div>`;
}

function viewPlay() {
  const cur = pname(state.current); const mineTurn = state.current === state.you;
  const left = state.gifts.filter((g) => !g.opened).length;
  return `<h1>The Swap 🎁</h1>${playersBar()}
<div class="status" style="margin-top:14px">${mineTurn ? '👉 Your turn: unwrap a parcel or steal an opened gift <span class="timer" id="timer"></span>' : `${cur ? cur.avatar + ' ' + esc(cur.name) : '…'} is choosing…`}</div>
<div class="table">${state.gifts.map(giftCard).join('')}</div>
<div class="panel" style="margin-top:18px"><b>${left} parcel${left === 1 ? '' : 's'} still wrapped</b><div class="log">${state.log.slice().reverse().map((l) => `<div>${esc(l)}</div>`).join('')}</div>${reactBar()}</div>`;
}

function viewDone() {
  const all = state.players.map((p) => ({ p, g: state.gifts.find((g) => g.owner === p.id) })).sort((a, b) => (b.g?.joy ?? 0) - (a.g?.joy ?? 0));
  const n = ui.reveal ?? all.length, fin = n >= all.length;
  const shown = all.slice(all.length - n);   // lowest joy is revealed first, list re-sorts live
  const names = state.winners.map((id) => pname(id)?.name).join(' & ');
  const most = state.gifts.slice().sort((a, b) => b.steals - a.steals)[0];
  const fooled = state.gifts.filter((g) => g.joy <= 4 && g.steals > 0).sort((a, b) => b.steals - a.steals || a.joy - b.joy)[0];
  const bluff = fooled || state.gifts.slice().sort((a, b) => a.joy - b.joy)[0];
  const wrapper = bluff && pname(bluff.by);
  const newest = all[all.length - n];
  const row = ({ p, g }) => { const w = pname(g?.by); return `<div class="res ${!fin && newest && newest.p === p ? 'new' : ''} ${fin && state.winners.includes(p.id) ? 'win' : ''}"><span class="e">${g?.emoji ?? '🫥'}</span><div class="grow"><b>${p.avatar} ${esc(p.name)}</b> got ${esc(g?.name ?? 'nothing')}<br><small>wrapped by ${w ? esc(w.name) : '?'} · hint: "${esc(g?.hint ?? '')}"${g?.joke ? ' · ' + esc(g.joke) : ''}</small><div class="meter"><i style="width:${(g?.joy ?? 0) * 10}%"></i></div></div><b style="font-size:1.6rem">${g?.joy ?? 0}/10</b></div>`; };
  const hidden = all.length - n;
  return `<h1>${fin ? `🏆 ${esc(names)} ${state.winners.length > 1 ? 'tie' : 'wins'}!` : 'Who got the joy? 🥁'}</h1>
<p class="lead">${fin ? `Joy scores revealed. ${state.tieBreak ? 'Tie on joy, so the most stolen gift takes the crown. ' : ''}${most && most.steals ? `Most wanted gift: ${most.emoji} ${esc(most.name)} (stolen ${most.steals}×).` : ''}` : 'Opening the scores one by one, lowest first…'}</p>
${fin && bluff && wrapper ? `<div class="award">🎭 <b>${fooled ? 'Most Misleading Hint' : 'Boldest Bluff'}:</b> ${esc(wrapper.name)} wrapped ${bluff.emoji} ${esc(bluff.name)} with "${esc(bluff.hint)}"${fooled ? ` and it was stolen ${bluff.steals}× for just ${bluff.joy}/10 joy` : ` and it held only ${bluff.joy}/10 joy`}.</div>` : ''}
<div class="panel reveal"><b>🎭 Hints vs reality</b>${state.gifts.map((g) => { const w = pname(g.by); return `<div class="hv"><span>${w ? w.avatar + ' ' + esc(w.name) : '?'} said <i>"${esc(g.hint)}"</i></span><span>→ it was ${g.emoji} <b>${esc(g.name)}</b></span></div>`; }).join('')}</div>
<div class="podium">${shown.map(row).join('')}${Array.from({ length: hidden }, () => '<div class="res ghost"><span class="e">🎁</span><div class="grow"><b>???</b><br><small>score hidden</small></div><b style="font-size:1.6rem">?</b></div>').join('')}</div>
${fin ? `<div class="row" style="margin-top:18px"><button class="btn gold" id="share">Share result</button><button class="btn green" id="again">Play again</button><button class="btn ghost" id="leave">Leave room</button></div>` : ''}${reactBar()}`;
}

function ceremony() {
  const total = state.players.length; ui.reveal = 0;
  clearInterval(ceremony.t);
  ceremony.t = setInterval(() => {
    ui.reveal++; tone(300 + ui.reveal * 80, .18, 'triangle', .09); render();
    if (ui.reveal >= total) { clearInterval(ceremony.t); confetti(); sfx.win(); }
  }, 1100);
}

function render() {
  const active = document.activeElement?.id;
  const keep = { nm: document.getElementById('nm')?.value, jc: document.getElementById('jc')?.value, hint: document.getElementById('hint')?.value };
  if (keep.nm !== undefined) ui.name = keep.nm;
  if (keep.jc !== undefined) ui.joinCode = keep.jc;
  if (keep.hint !== undefined) ui.hint = keep.hint;
  $app.innerHTML = !state ? viewHome() : state.phase === 'lobby' ? viewLobby() : state.phase === 'wrap' ? viewWrap() : state.phase === 'play' ? viewPlay() : viewDone();
  chip();
  const mb = document.getElementById('mute'); if (mb) mb.textContent = muted ? '🔇' : '🔊';
  if (!state) liveStats();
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
  else if (t.id === 'share') {
    const w = state.winners.map((id) => pname(id)?.name).join(' & ');
    const top = state.gifts.find((g) => state.winners.includes(g.owner));
    const txt = `${w} won our Gift Swap Showdown with ${top ? top.emoji + ' ' + top.name : 'the best gift'} (${top?.joy ?? '?'}/10 joy)! Play: ${location.origin}`;
    if (navigator.share) navigator.share({ text: txt }).catch(() => {}); else navigator.clipboard?.writeText(txt).then(() => toast('Result copied!'), () => toast(txt));
  }
  else if (t.id === 'mute') { muted = !muted; localStorage.setItem('gss-mute', muted ? '1' : '0'); t.textContent = muted ? '🔇' : '🔊'; }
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

let statsAt = 0;
render(); connect();
async function liveStats() {
  if (Date.now() - statsAt < 8000) return; statsAt = Date.now();
  try { const r = await (await fetch('/api/health')).json(); const el = document.getElementById('live'); if (el) el.textContent = r.rooms ? `${r.rooms} room${r.rooms === 1 ? '' : 's'} swapping gifts right now` : 'No rooms yet. Start the first one!'; } catch (e) { /* offline */ }
}

setInterval(() => {
  const el = document.getElementById('timer'); if (!el || !state?.turnEnds) return;
  const sec = Math.max(0, Math.round((state.turnEnds - Date.now()) / 1000));
  el.textContent = sec <= 20 ? `⏳ ${sec}s` : ''; el.classList.toggle('hot', sec <= 10);
}, 500);

document.addEventListener('input', (e) => {
  if (e.target.id !== 'hint') return;
  const n = e.target.value.length, c = document.getElementById('hc');
  if (c) { c.textContent = `${n}/80 characters` + (n >= 80 ? ' (limit reached)' : ''); c.classList.toggle('full', n >= 76); }
});
