import { io, Socket } from 'socket.io-client';
import { getStoredToken } from './api';

export function createGameSocket(): Socket {
  const token = getStoredToken();
  return io('/', {
    auth: token ? { token } : undefined,
    transports: ['websocket', 'polling'],
  });
}
