const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  maxHttpBufferSize: 1e6,
  pingInterval: 25000,
  pingTimeout: 20000
});

const PORT = Number(process.env.PORT) || 3000;
const rooms = new Map();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

app.get('/', (_req, res) => res.json({
  name: 'Battle Games relay', status: 'ok', activeRooms: rooms.size
}));
app.get('/health', (_req, res) => res.json({ status: 'ok', activeRooms: rooms.size }));

function makeCode() {
  let code;
  do {
    code = Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function leaveRoom(socket, reason = 'disconnected') {
  const code = socket.data.roomCode;
  const role = socket.data.role;
  if (!code || !rooms.has(code)) return;
  const room = rooms.get(code);
  socket.leave(code);
  socket.data.roomCode = null;
  socket.data.role = null;

  if (role === 'host') {
    if (room.guestId) {
      io.to(room.guestId).emit('room-ended', { reason: 'host-left' });
    }
    rooms.delete(code);
    console.log(`[room ${code}] host left; room deleted`);
    return;
  }

  if (role === 'guest') {
    room.guestId = null;
    io.to(room.hostId).emit('player-left', { reason });
    console.log(`[room ${code}] guest left`);
  }
}

io.on('connection', (socket) => {
  console.log(`[socket] connected ${socket.id}`);

  socket.on('create-room', (payload = {}, ack = () => {}) => {
    if (socket.data.roomCode) leaveRoom(socket);
    const game = payload.game;
    if (!['golf', 'tether'].includes(game)) {
      return ack({ ok: false, error: 'Неизвестная игра.' });
    }
    const code = makeCode();
    rooms.set(code, { game, hostId: socket.id, guestId: null });
    socket.data.roomCode = code;
    socket.data.role = 'host';
    socket.data.game = game;
    socket.join(code);
    console.log(`[room ${code}] created (${game})`);
    ack({ ok: true, code });
  });

  socket.on('join-room', (payload = {}, ack = () => {}) => {
    const code = String(payload.code || '').trim().toUpperCase();
    const game = payload.game;
    const room = rooms.get(code);
    if (!room) return ack({ ok: false, error: 'Комната не найдена. Проверь код или попроси друга создать новую.' });
    if (room.game !== game) return ack({ ok: false, error: 'Это комната другой игры.' });
    if (room.guestId) return ack({ ok: false, error: 'В комнате уже есть второй игрок.' });
    if (room.hostId === socket.id) return ack({ ok: false, error: 'Нельзя войти в собственную комнату.' });

    room.guestId = socket.id;
    socket.data.roomCode = code;
    socket.data.role = 'guest';
    socket.data.game = game;
    socket.join(code);
    ack({ ok: true, code });
    io.to(room.hostId).emit('player-joined');
    console.log(`[room ${code}] guest joined`);
  });

  socket.on('game-data', (data) => {
    const code = socket.data.roomCode;
    if (!code) return;
    const room = rooms.get(code);
    if (!room) return;
    const targetId = socket.data.role === 'host' ? room.guestId : room.hostId;
    if (targetId) io.to(targetId).emit('game-data', data);
  });

  socket.on('leave-room', () => leaveRoom(socket, 'left'));
  socket.on('disconnect', (reason) => {
    leaveRoom(socket, reason);
    console.log(`[socket] disconnected ${socket.id}: ${reason}`);
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Battle Games server listening on http://localhost:${PORT}`);
});
