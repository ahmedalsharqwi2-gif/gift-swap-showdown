import * as G from '../netlify/server/game.mjs';
let none=0, N=2000, stolen=0;
for(let r=0;r<N;r++){
  const {room,player}=G.createRoom('ABCD','Host','🎅'); for(let i=0;i<4;i++) G.addBot(room,player.id);
  G.start(room,player.id); G.wrap(room,player.id,'cocoa','hi'); let st=0,g=0;
  while(room.phase==='play'&&g++<200){ let mv; if(room.current===player.id){const un0=room.gifts.filter(x=>!x.opened); const un=un0.some(x=>x.by!==player.id)?un0.filter(x=>x.by!==player.id):un0; mv=un.length?{t:'unwrap',gift:un[0].id}:{t:'steal',gift:room.gifts.find(x=>G.canSteal(room,player.id,x)).id};} else mv=G.botMove(room); if(mv.t==='steal')st++; G[mv.t==='steal'?'steal':'unwrap'](room,room.current,mv.gift);}
  if(!st)none++; stolen+=st;
}
if (none) throw new Error('game without a steal'); console.log('2000 solo games, every one had a steal, avg', (stolen/N).toFixed(2));
