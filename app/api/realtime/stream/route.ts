import { NextRequest } from 'next/server';
import { io } from 'socket.io-client';
import { API_BASE_URL, getSessionToken } from '@/lib/server-api';

export async function GET(request: NextRequest) {
  const token = await getSessionToken();
  if (!token) {
    return new Response(JSON.stringify({ errorMessage: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const socketUrl =
    process.env.SOCKET_URL ||
    process.env.NEXT_PUBLIC_SOCKET_URL ||
    API_BASE_URL;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;

      const sendEvent = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          closed = true;
        }
      };

      const socket = io(socketUrl, {
        transports: ['websocket'],
        auth: { token },
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1500,
      });

      const heartbeat = setInterval(() => {
        if (!closed) {
          try {
            controller.enqueue(encoder.encode(': keepalive\n\n'));
          } catch {
            closed = true;
          }
        }
      }, 15000);

      socket.on('connect', () => {
        sendEvent('status', { connected: true });
      });

      socket.on('disconnect', () => {
        sendEvent('status', { connected: false });
      });

      socket.on('connect_error', (err) => {
        sendEvent('status', {
          connected: false,
          error: err?.message || 'Socket connection error',
        });
      });

      socket.on('alert', (payload) => {
        sendEvent('alert', payload);
      });

      socket.on('live_occupancy', (payload) => {
        sendEvent('live_occupancy', payload);
      });

      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        socket.removeAllListeners();
        socket.disconnect();
        try {
          controller.close();
        } catch {
          // stream already closed
        }
      };

      request.signal.addEventListener('abort', cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
