import 'dotenv/config';
import http from 'http';
import { Server } from 'socket.io';
import { createApp } from './app';
import { setupGameSocket } from './realtime/gameSocket';

const PORT = Number(process.env.PORT || 4000);

const app = createApp();
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || true,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

setupGameSocket(io);

httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
