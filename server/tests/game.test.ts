import { execSync } from 'child_process';
import http from 'http';
import path from 'path';
import { Server } from 'socket.io';
import { io as ioClient, Socket } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/prisma';
import { setupGameSocket } from '../src/realtime/gameSocket';

let httpServer: http.Server;
let baseUrl: string;

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: 'file:./test.db' },
    stdio: 'pipe',
  });

  await prisma.soloAttempt.deleteMany();
  await prisma.gameSession.deleteMany();
  await prisma.quiz.deleteMany();
  await prisma.user.deleteMany();

  const app = createApp();
  httpServer = http.createServer(app);
  const io = new Server(httpServer, { cors: { origin: '*' } });
  setupGameSocket(io);

  await new Promise<void>((resolve) => {
    httpServer.listen(0, () => {
      const addr = httpServer.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://localhost:${addr.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  await prisma.$disconnect();
});

function waitForEvent<T = Record<string, unknown>>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (data: T) => resolve(data));
  });
}

describe('Quiz platform API and Host real-time flow', () => {
  let tokenA = '';
  let tokenB = '';
  let quizId = '';

  it('registers users, enforces private visibility, runs solo mode with lock, and completes Host multiplayer flow', async () => {
    const regA = await request(httpServer).post('/api/auth/register').send({
      username: 'usuarioA',
      email: 'a@example.com',
      password: 'password123',
    });
    expect(regA.status).toBe(201);
    tokenA = regA.body.token;

    const regB = await request(httpServer).post('/api/auth/register').send({
      username: 'usuarioB',
      email: 'b@example.com',
      password: 'password123',
    });
    expect(regB.status).toBe(201);
    tokenB = regB.body.token;

    // Create PRIVATE quiz with all 3 question types
    const createRes = await request(httpServer)
      .post('/api/quizzes')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Trivia Mixta',
        description: 'Prueba completa',
        visibility: 'PRIVATE',
        questionOrder: 'SEQUENTIAL',
        questions: [
          {
            type: 'SINGLE_CHOICE',
            prompt: '¿2 + 2?',
            timeLimitSec: 15,
            basePoints: 1000,
            options: [
              { text: '3', isCorrect: false },
              { text: '4', isCorrect: true },
            ],
          },
          {
            type: 'MULTIPLE_CHOICE',
            prompt: 'Vocales',
            timeLimitSec: 15,
            basePoints: 1000,
            options: [
              { text: 'A', isCorrect: true },
              { text: 'B', isCorrect: false },
              { text: 'E', isCorrect: true },
            ],
          },
          {
            type: 'MATCHING',
            prompt: 'Colores en inglés',
            timeLimitSec: 15,
            basePoints: 1000,
            options: [
              { text: 'Rojo', isCorrect: true, matchPairText: 'Red' },
              { text: 'Azul', isCorrect: true, matchPairText: 'Blue' },
            ],
          },
        ],
      });

    expect(createRes.status).toBe(201);
    quizId = createRes.body.quiz.id;

    // User B cannot see private quiz or play it solo
    const pubListEmpty = await request(httpServer).get('/api/quizzes/public');
    expect(pubListEmpty.body.quizzes).toHaveLength(0);

    const soloDenied = await request(httpServer)
      .post('/api/solo/start')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ quizId });
    expect(soloDenied.status).toBe(403);

    // Author (User A) CAN play private quiz in Solo
    const soloStart = await request(httpServer)
      .post('/api/solo/start')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ quizId });
    expect(soloStart.status).toBe(201);
    const attemptId = soloStart.body.attemptId;
    const q1 = soloStart.body.question;
    expect(q1.options[0].isCorrect).toBeUndefined();

    // Answer wrongly and verify re-answering is blocked
    const wrongOption = q1.options.find((o: { text: string }) => o.text === '3');
    const ansWrong = await request(httpServer)
      .post(`/api/solo/${attemptId}/answer`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ questionId: q1.id, selectedOptionIds: [wrongOption.id] });
    expect(ansWrong.status).toBe(200);
    expect(ansWrong.body.evaluation.score).toBe(0);

    const rightOption = q1.options.find((o: { text: string }) => o.text === '4');
    const ansRetry = await request(httpServer)
      .post(`/api/solo/${attemptId}/answer`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ questionId: q1.id, selectedOptionIds: [rightOption.id] });
    expect(ansRetry.status).toBe(409);

    // Make quiz PUBLIC
    const publishRes = await request(httpServer)
      .put(`/api/quizzes/${quizId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Trivia Mixta',
        description: 'Prueba completa',
        visibility: 'PUBLIC',
        questionOrder: 'SEQUENTIAL',
        questions: createRes.body.quiz.questions.map(
          (q: {
            type: string;
            prompt: string;
            timeLimitSec: number;
            basePoints: number;
            options: Array<{ text: string; isCorrect: boolean; matchPairText?: string | null }>;
          }) => ({
            type: q.type,
            prompt: q.prompt,
            timeLimitSec: q.timeLimitSec,
            basePoints: q.basePoints,
            options: q.options.map((o) => ({
              text: o.text,
              isCorrect: o.isCorrect,
              matchPairText: o.matchPairText,
            })),
          })
        ),
      });
    expect(publishRes.status).toBe(200);

    const pubList = await request(httpServer).get('/api/quizzes/public');
    expect(pubList.body.quizzes).toHaveLength(1);

    // Socket.IO Host Multiplayer flow
    const hostSocket = ioClient(baseUrl, { auth: { token: tokenA } });
    const playerBSocket = ioClient(baseUrl, { auth: { token: tokenB } });
    const guestSocket = ioClient(baseUrl);

    await Promise.all([
      waitForEvent(hostSocket, 'connect'),
      waitForEvent(playerBSocket, 'connect'),
      waitForEvent(guestSocket, 'connect'),
    ]);

    const roomCreated = await new Promise<{ ok: boolean; code: string }>((resolve) => {
      hostSocket.emit('host:create_room', { quizId }, resolve);
    });
    expect(roomCreated.ok).toBe(true);
    const code = roomCreated.code;

    const lobbyPromise = waitForEvent<{ playerCount: number }>(hostSocket, 'room:lobby_updated');
    const joinB = await new Promise<{ ok: boolean }>((resolve) => {
      playerBSocket.emit('player:join_room', { code }, resolve);
    });
    expect(joinB.ok).toBe(true);
    await lobbyPromise;

    const lobby2Promise = waitForEvent<{ playerCount: number }>(hostSocket, 'room:lobby_updated');
    const joinGuest = await new Promise<{ ok: boolean; nickname: string }>((resolve) => {
      guestSocket.emit('player:join_room', { code, nickname: 'InvitadoPro' }, resolve);
    });
    expect(joinGuest.ok).toBe(true);
    expect(joinGuest.nickname).toBe('InvitadoPro');
    const lobby2 = await lobby2Promise;
    expect(lobby2.playerCount).toBe(2);

    // Non-host cannot start
    const badStart = await new Promise<{ ok: boolean }>((resolve) => {
      playerBSocket.emit('host:start_game', { code }, resolve);
    });
    expect(badStart.ok).toBe(false);

    // Host starts game
    const q1HostP = waitForEvent<{ question: { id: string; options: Array<{ id: string; text: string }> } }>(
      hostSocket,
      'room:question_started'
    );
    const q1PlayerBP = waitForEvent<{ question: { id: string; options: Array<{ id: string; text: string }> } }>(
      playerBSocket,
      'room:question_started'
    );
    const startOk = await new Promise<{ ok: boolean }>((resolve) => {
      hostSocket.emit('host:start_game', { code }, resolve);
    });
    expect(startOk.ok).toBe(true);
    await q1HostP;
    const q1Player = await q1PlayerBP;

    // Player B answers right, Guest answers wrong
    const lb1P = waitForEvent<{
      durationMs: number;
      leaderboard: Array<{ nickname: string; totalScore: number }>;
    }>(hostSocket, 'room:question_leaderboard');

    const bCorrectOpt = q1Player.question.options.find((o) => o.text === '4')!;
    const gWrongOpt = q1Player.question.options.find((o) => o.text === '3')!;

    await new Promise((resolve) =>
      playerBSocket.emit(
        'player:submit_answer',
        { code, questionId: q1Player.question.id, selectedOptionIds: [bCorrectOpt.id] },
        resolve
      )
    );
    await new Promise((resolve) =>
      guestSocket.emit(
        'player:submit_answer',
        { code, questionId: q1Player.question.id, selectedOptionIds: [gWrongOpt.id] },
        resolve
      )
    );

    const lb1 = await lb1P;
    expect(lb1.durationMs).toBe(4000);
    expect(lb1.leaderboard[0].nickname).toBe('usuarioB');
    expect(lb1.leaderboard[0].totalScore).toBeGreaterThan(0);
    expect(lb1.leaderboard[1].totalScore).toBe(0);

    // Host skips the 4s leaderboard faster -> Q2 starts immediately
    const q2P = waitForEvent<{ question: { id: string; options: Array<{ id: string; text: string }> } }>(
      playerBSocket,
      'room:question_started'
    );
    const skip1 = await new Promise<{ ok: boolean }>((resolve) => {
      hostSocket.emit('host:next_question', { code }, resolve);
    });
    expect(skip1.ok).toBe(true);
    const q2 = await q2P;

    // Answer Q2
    const lb2P = waitForEvent(hostSocket, 'room:question_leaderboard');
    const optA = q2.question.options.find((o) => o.text === 'A')!;
    await new Promise((resolve) =>
      playerBSocket.emit(
        'player:submit_answer',
        { code, questionId: q2.question.id, selectedOptionIds: [optA.id] },
        resolve
      )
    );
    await new Promise((resolve) =>
      guestSocket.emit(
        'player:submit_answer',
        { code, questionId: q2.question.id, selectedOptionIds: [optA.id] },
        resolve
      )
    );
    await lb2P;

    // Skip to Q3
    const q3P = waitForEvent<{ question: { id: string; options: Array<{ id: string; text: string }> } }>(
      playerBSocket,
      'room:question_started'
    );
    await new Promise((resolve) => hostSocket.emit('host:next_question', { code }, resolve));
    const q3 = await q3P;

    const lb3P = waitForEvent(hostSocket, 'room:question_leaderboard');
    const rojo = q3.question.options.find((o) => o.text === 'Rojo')!;
    const azul = q3.question.options.find((o) => o.text === 'Azul')!;
    await new Promise((resolve) =>
      playerBSocket.emit(
        'player:submit_answer',
        {
          code,
          questionId: q3.question.id,
          matches: [
            { optionId: rojo.id, matchedText: 'Red' },
            { optionId: azul.id, matchedText: 'Blue' },
          ],
        },
        resolve
      )
    );
    await new Promise((resolve) =>
      guestSocket.emit(
        'player:submit_answer',
        {
          code,
          questionId: q3.question.id,
          matches: [{ optionId: rojo.id, matchedText: 'Blue' }],
        },
        resolve
      )
    );
    await lb3P;

    // Skip final leaderboard -> podium
    const finishedP = waitForEvent<{
      podium: Array<{ rank: number; nickname: string; medal: string }>;
    }>(hostSocket, 'room:game_finished');
    await new Promise((resolve) => hostSocket.emit('host:next_question', { code }, resolve));
    const finished = await finishedP;

    expect(finished.podium[0].nickname).toBe('usuarioB');
    expect(finished.podium[0].medal).toBe('GOLD');
    expect(finished.podium[1].nickname).toBe('InvitadoPro');
    expect(finished.podium[1].medal).toBe('SILVER');

    hostSocket.disconnect();
    playerBSocket.disconnect();
    guestSocket.disconnect();
  }, 15000);

  it('stores quiz cover, tags and question images, and toggles favorites', async () => {
    const createRes = await request(httpServer)
      .post('/api/quizzes')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Con Portada',
        description: 'Metadatos del cuestionario',
        visibility: 'PUBLIC',
        questionOrder: 'SEQUENTIAL',
        coverImageUrl: '/uploads/cover.png',
        tags: ['ciencia', 'general'],
        questions: [
          {
            type: 'SINGLE_CHOICE',
            prompt: '¿Cuál es el planeta rojo?',
            imageUrl: '/uploads/mars.png',
            timeLimitSec: 15,
            basePoints: 1000,
            options: [
              { text: 'Marte', isCorrect: true },
              { text: 'Venus', isCorrect: false },
            ],
          },
        ],
      });

    expect(createRes.status).toBe(201);
    const newQuizId = createRes.body.quiz.id;
    expect(createRes.body.quiz.coverImageUrl).toBe('/uploads/cover.png');
    expect(createRes.body.quiz.tags).toEqual(['ciencia', 'general']);

    const detail = await request(httpServer)
      .get(`/api/quizzes/${newQuizId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(detail.status).toBe(200);
    expect(detail.body.quiz.questions[0].imageUrl).toBe('/uploads/mars.png');

    const publicAsGuest = await request(httpServer).get('/api/quizzes/public');
    const guestEntry = publicAsGuest.body.quizzes.find(
      (q: { id: string }) => q.id === newQuizId
    );
    expect(guestEntry.tags).toEqual(['ciencia', 'general']);
    expect(guestEntry.isFavorite).toBe(false);

    const favoriteUnauthorized = await request(httpServer).post(
      `/api/quizzes/${newQuizId}/favorite`
    );
    expect(favoriteUnauthorized.status).toBe(401);

    const favorite = await request(httpServer)
      .post(`/api/quizzes/${newQuizId}/favorite`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(favorite.status).toBe(201);
    expect(favorite.body.isFavorite).toBe(true);

    const publicAsUserB = await request(httpServer)
      .get('/api/quizzes/public')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(
      publicAsUserB.body.quizzes.find((q: { id: string }) => q.id === newQuizId).isFavorite
    ).toBe(true);

    const favorites = await request(httpServer)
      .get('/api/quizzes/favorites')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(favorites.body.quizzes.some((q: { id: string }) => q.id === newQuizId)).toBe(true);

    const soloStart = await request(httpServer)
      .post('/api/solo/start')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ quizId: newQuizId });
    expect(soloStart.status).toBe(201);
    expect(soloStart.body.question.imageUrl).toBe('/uploads/mars.png');

    const unfavorite = await request(httpServer)
      .delete(`/api/quizzes/${newQuizId}/favorite`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(unfavorite.status).toBe(200);
    expect(unfavorite.body.isFavorite).toBe(false);

    const favoritesAfter = await request(httpServer)
      .get('/api/quizzes/favorites')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(favoritesAfter.body.quizzes.some((q: { id: string }) => q.id === newQuizId)).toBe(false);
  });
});
