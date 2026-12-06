# Gift Swap Showdown

Live holiday gift swaps with playful bluffing: wrap a gift with a cheeky hint, unwrap or steal, and let a hidden joy score crown the real winner.

**Play it:** https://gift-swap-showdown.netlify.app
Built for [Netlify Unwrapped](https://www.netlify.com/unwrapped/), Track 1 (gifting and holiday games), using **Netlify Server**.

![Demo: solo game against bots](docs/demo.gif)

![Lobby with four bots](docs/lobby.png)
![Results with confetti](docs/results.png)
![On a phone](docs/mobile.png)

## How to play

1. **Wrap.** Pick a gift from the catalog and write a hint. Bluff all you like: nobody knows which parcel is yours, and everyone reads the hints before choosing.
2. **Unwrap.** On your turn, open a mystery parcel. Everyone sees the gift and the hint.
3. **Steal.** Or take an opened gift from someone. They get a turn right away. A gift is locked after 2 steals.
4. **Joy.** Each gift hides a joy score from 0 to 10. When the last gift is open, the most joy wins.

**Playing alone?** Press the gold **Play solo vs bots** button. Four bots (marked with a robot icon in the player list) join you. Bots fill empty seats in any room, 3 to 8 players total. Friends join with the 4-letter room code or the invite link.

## Extras

- Bots have names and styles (Greedy Gus steals the best gift, Nice Nora almost never steals, Chaos Cass does whatever), shown in the lobby.
- Every wrapped parcel shows its hint before anyone opens it, so bluffing matters.
- The ending is a ceremony: scores reveal one by one, lowest first, the list re-sorts live, then the winner and a "Most Misleading Hint" award.
- A live Netlify Server chip shows WebSocket latency, rooms live and your room's players.
- A 45 second turn timer keeps rooms moving: if someone dozes off, a parcel is opened for them.
- Sound effects for unwrap, steal, your turn and the win (tiny WebAudio synth, mute button top right).
- Big banners for every unwrap and steal, a flip animation on reveal, and confetti for the winner.
- Bots react with emoji, so a solo game still feels like a party.
- Tie on joy? The most stolen gift wins the tie-break.
- "Share result" button (native share sheet on phones, copy on desktop).
- The home page shows how many rooms are live right now, read from the server.
- Works on phones: 2-column table, large buttons, vibration on your turn.

## How it uses Netlify Server

Netlify Server runs a long-lived process, so game rooms can live in memory and talk over WebSockets.

- `netlify/server/index.mjs` handles `/api/ws` with `upgradeWebSocket` from `@netlify/server`, plus `/api/health`.
- `netlify/server/rooms.mjs` keeps rooms, players and reconnect keys in memory. Rooms expire when idle.
- `netlify/server/game.mjs` is the pure game engine (phases, turns, steals, scoring, bot moves). It has no network code, so it is easy to test.
- `public/` is a plain HTML, CSS and JS client. No framework, no build step.

Every move goes to the server, which owns the state and broadcasts it to the room.

**Joy is fixed at wrap time.** When a gift is wrapped, the server sets its joy (the item's base value, nudged by at most 1 point) and keeps it hidden. Nothing is random at reveal.

**Bots are plain rules, not AI.** Solo mode adds 4 bots. Greedy Gus and Sneaky Sam steal the best opened gift, Nice Nora almost never steals, Chaos Cass flips a coin, Careful Cleo only steals big joy. They see only public information: the emoji and the hint, never the hidden joy. You cannot open your own parcel while others remain, so the bluff stays honest.

**Idle players don't freeze the table.** A turn lasts 45 seconds. Hints can be up to 80 characters, with a live counter. If you don't move, the server plays for you and says so in the log ("ran out of time, so the game auto-played their turn: opened ...") with the same rule the bots use (never your own parcel while another exists). The deadline is part of the very first state message of your turn and survives a reconnect.

**If the room creator leaves** before the game starts, hosting passes to the next human. During a game, anyone who disconnects can rejoin with their saved key, and after the game any human player can press Play again, so a missing host never blocks the table. Idle rooms expire. Each gift's joy score (a base value plus a little luck) is never sent to clients until the game ends, so nobody can peek.

No accounts, no database, no data kept after the game.

## Run locally

```bash
npm install
npx netlify dev          # http://localhost:8888
npm test                 # engine tests, 500 simulated games
node test/e2e.mjs ws://localhost:8888/api/ws   # end-to-end game over WebSocket
```

## AI use

This app was built by an AI coding assistant working for Ahmed Alsharqwi. Ahmed chose the contest, tracks and theme, and reviews and approves what is submitted. The game has no AI features at runtime: the bots follow simple scripted rules.

## License

MIT
