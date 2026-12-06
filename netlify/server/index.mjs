// Gift Swap Showdown: a long-running Netlify Server. It holds every room in memory
// and keeps one WebSocket open per player so moves reach the whole table instantly.
import { upgradeWebSocket } from '@netlify/server';
import { handle, closed, stats } from './rooms.mjs';

export default async (req) => {
  const { pathname } = new URL(req.url);

  if (pathname === '/api/ws' && req.headers.get('upgrade') === 'websocket') {
    const { socket, response } = upgradeWebSocket(req);
    socket.onmessage = (ev) => handle(socket, ev.data);
    socket.onclose = () => closed(socket);
    socket.onerror = () => closed(socket);
    return response;
  }

  if (pathname === '/api/health') {
    return Response.json({ ok: true, ...stats(), startedAt });
  }
  return new Response('Not found', { status: 404 });
};

const startedAt = new Date().toISOString();
