'use strict';

const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 1e6,
  pingInterval: 25000,
  pingTimeout: 20000
});

const PORT = Number(process.env.PORT || 10000);
const PUBLIC_DIR = path.join(__dirname, 'public');
const rooms = new Map();
const joinAttempts = new Map();

app.disable('x-powered-by');
app.get('/health', (_req, res) => res.status(200).json({ ok: true, rooms: rooms.size }));
app.get('/config.js', (_req, res) => {
  res.type('application/javascript').set('Cache-Control', 'no-store');
  res.send(`window.KSOCCER_CONFIG = ${JSON.stringify({
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || ''
  })};`);
});
app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));
app.get('/', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));

function normalizedName(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').normalize('NFC').toLocaleLowerCase('pt-BR');
}

function validTeam(team) {
  if (!team || typeof team !== 'object' ||
      typeof team.id !== 'string' || team.id.length < 4 ||
      typeof team.name !== 'string' || team.name.trim().length < 3 || team.name.trim().length > 28 ||
      !Array.isArray(team.squad) || team.squad.length !== 11 ||
      !team.kits || !team.kits.home || !team.kits.away || !team.kits.gk) return false;

  const names = new Set();
  const numbers = new Set();
  for (const player of team.squad) {
    const name = normalizedName(player?.name);
    const number = Number(player?.num);
    const height = Number(player?.heightCm);
    const weight = Number(player?.weightKg);
    if (name.length < 2 || name.length > 28 || names.has(name)) return false;
    if (!Number.isInteger(number) || number < 1 || number > 99 || numbers.has(number)) return false;
    if (!Number.isFinite(height) || height < 120 || height > 220) return false;
    if (!Number.isFinite(weight) || weight < 30 || weight > 150) return false;
    if (!['GK', 'DEF', 'MID', 'FWD'].includes(player.role)) return false;
    names.add(name);
    numbers.add(number);
  }
  return true;
}

function createCode() {
  let code;
  do { code = String(crypto.randomInt(100000, 1000000)); } while (rooms.has(code));
  return code;
}

function rateAllowed(socket) {
  const key = socket.handshake.address || 'unknown';
  const now = Date.now();
  const old = joinAttempts.get(key) || { start: now, count: 0 };
  if (now - old.start > 5 * 60 * 1000) { old.start = now; old.count = 0; }
  old.count += 1;
  joinAttempts.set(key, old);
  return old.count <= 12;
}

function leaveRoom(socket, code, notify = true) {
  const room = rooms.get(String(code || ''));
  if (!room) return;
  socket.leave(room.code);
  if (room.hostSocket === socket.id) {
    if (notify && room.guestSocket) io.to(room.guestSocket).emit('room:closed');
    rooms.delete(room.code);
    return;
  }
  if (room.guestSocket === socket.id) {
    room.guestSocket = null;
    room.guestTeam = null;
    room.started = false;
    if (notify) io.to(room.hostSocket).emit('room:guest-left');
  }
}

io.on('connection', socket => {
  socket.on('room:create', (payload, ack = () => {}) => {
    if (!validTeam(payload?.team)) return ack({ error: 'O time precisa ter 11 jogadores válidos.' });
    if (socket.data.roomCode) leaveRoom(socket, socket.data.roomCode, false);
    const code = createCode();
    const room = {
      code,
      hostSocket: socket.id,
      hostTeam: payload.team,
      guestSocket: null,
      guestTeam: null,
      started: false
    };
    rooms.set(code, room);
    socket.data.roomCode = code;
    socket.join(code);
    ack({ code });
  });

  socket.on('room:join', (payload, ack = () => {}) => {
    const code = String(payload?.code || '').replace(/\D/g, '');
    if (!rateAllowed(socket)) return ack({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' });
    if (!/^\d{6}$/.test(code)) return ack({ error: 'Código inválido.' });
    if (!validTeam(payload?.team)) return ack({ error: 'Seu time precisa ter 11 jogadores válidos.' });
    const room = rooms.get(code);
    if (!room) return ack({ error: 'Sala não encontrada. Confira o código.' });
    if (room.guestSocket) return ack({ error: 'Essa sala já está cheia.' });
    if (room.hostSocket === socket.id) return ack({ error: 'Você já é o anfitrião desta sala.' });
    room.guestSocket = socket.id;
    room.guestTeam = payload.team;
    socket.data.roomCode = code;
    socket.join(code);
    io.to(room.hostSocket).emit('room:guest-joined', { team: payload.team });
    ack({ ok: true, code });
  });

  socket.on('match:start', (payload, ack = () => {}) => {
    const code = String(payload?.code || '');
    const room = rooms.get(code);
    if (!room || room.hostSocket !== socket.id) return ack({ error: 'Somente o anfitrião pode iniciar esta sala.' });
    const match = payload?.match;
    if (!room.guestSocket || !validTeam(match?.clubA) || !validTeam(match?.clubB)) {
      return ack({ error: 'A sala ainda não tem dois times completos.' });
    }
    if (match.clubA.id.startsWith('user-') && match.clubB.id.startsWith('user-')) {
      const namesA = new Set(match.clubA.squad.map(p => normalizedName(p.name)));
      if (match.clubB.squad.some(p => namesA.has(normalizedName(p.name)))) {
        return ack({ error: 'Os dois times não podem compartilhar nomes de jogadores. Atualize um dos elencos.' });
      }
    }
    room.started = true;
    io.to(room.guestSocket).emit('match:start', match);
    ack({ ok: true });
  });

  socket.on('match:input', payload => {
    const room = rooms.get(String(payload?.code || ''));
    if (!room || room.guestSocket !== socket.id || !room.started) return;
    io.to(room.hostSocket).emit('match:input', payload.input);
  });

  socket.on('match:state', payload => {
    const room = rooms.get(String(payload?.code || ''));
    if (!room || room.hostSocket !== socket.id || !room.started || !room.guestSocket) return;
    io.to(room.guestSocket).emit('match:state', payload.snapshot);
  });

  socket.on('room:leave', payload => {
    const code = String(payload?.code || socket.data.roomCode || '');
    leaveRoom(socket, code, true);
    if (socket.data.roomCode === code) delete socket.data.roomCode;
  });

  socket.on('disconnect', () => {
    if (socket.data.roomCode) leaveRoom(socket, socket.data.roomCode, true);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`PROJECT KSOCCER online listening on ${PORT}`);
});
