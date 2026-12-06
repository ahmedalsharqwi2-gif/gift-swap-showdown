import * as G from '../netlify/server/game.mjs';
for (let run=0; run<500; run++){
  const {room,player}=G.createRoom('ABCD','Host','🎅');
  const n=2+G.rand(6); for(let i=0;i<n;i++) G.addBot(room,player.id);
  G.start(room,player.id);
  G.wrap(room,player.id,'cocoa','hi');
  let guard=0;
  while(room.phase==='play'){
    if(guard++>200) throw new Error('stuck');
    let mv;
    if(room.current===player.id){ // human: random
      const un0=room.gifts.filter(g=>!g.opened), un=un0.some(g=>g.by!==player.id)?un0.filter(g=>g.by!==player.id):un0, st=room.gifts.filter(g=>G.canSteal(room,player.id,g));
      mv = st.length&&Math.random()<.5?{t:'steal',gift:st[0].id}:un.length?{t:'unwrap',gift:un[0].id}:{t:'steal',gift:st[0].id};
    } else mv=G.botMove(room);
    if(!mv) throw new Error('no move '+JSON.stringify(room.gifts));
    G[mv.t==='steal'?'steal':'unwrap'](room,room.current,mv.gift);
  }
  if(room.phase!=='done') throw new Error('not done');
  const owners=room.gifts.map(g=>g.owner); if(new Set(owners).size!==room.players.length||owners.includes(null)) throw new Error('owners');
}
// own-gift rule
{ const {room,player}=G.createRoom('WXYZ','H','🎅'); for(let i=0;i<4;i++) G.addBot(room,player.id); G.start(room,player.id); G.wrap(room,player.id,'cocoa','x');
  room.current=player.id; const mine=room.gifts.find(g=>g.by===player.id); let blocked=false; try{G.unwrap(room,player.id,mine.id)}catch(e){blocked=true}
  if(!blocked) throw new Error('own gift not blocked'); }
console.log('500 games + own-gift rule ok');
