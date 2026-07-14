// مەزادی هەمووان - سێرڤەری ڕیلەی سادە (Node.js + Socket.io)
// ئەم سێرڤەرە هیچ لۆجیکی یاری نایە بەئەرک — تەنها نامەکان دەگوازێتەوە نێوان یاریزانان.
// هەموو لۆجیکی یاری (host-authoritative) لە کلاینتی host جێبەجێ دەبێت.

const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.get('/', (req, res) => res.send('مەزادی هەمووان سێرڤەر چالاکە ✅'));

const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

// rooms[roomName] = { players: [{id, name}] }
const rooms = {};
const MAX_PLAYERS = 4;

io.on('connection', (socket) => {
  socket.on('joinRoom', ({ roomName, playerName }) => {
    if (!roomName) return;
    if (!rooms[roomName]) rooms[roomName] = { players: [] };
    const room = rooms[roomName];

    if (room.players.length >= MAX_PLAYERS) {
      socket.emit('room-full');
      return;
    }

    room.players.push({ id: socket.id, name: playerName || 'یاریزان' });
    socket.join(roomName);
    socket.data.roomName = roomName;

    io.to(roomName).emit('players-update', room.players);
  });

  // Generic relay: either to a specific player (targetId) or to the whole room except sender
  socket.on('relay', ({ roomName, targetId, event, data }) => {
    const payload = { event, data, from: socket.id };
    if (targetId) {
      io.to(targetId).emit('relay', payload);
    } else if (roomName) {
      socket.to(roomName).emit('relay', payload);
    }
  });

  socket.on('disconnect', () => {
    const roomName = socket.data.roomName;
    if (roomName && rooms[roomName]) {
      rooms[roomName].players = rooms[roomName].players.filter(p => p.id !== socket.id);
      io.to(roomName).emit('players-update', rooms[roomName].players);
      io.to(roomName).emit('relay', { event: 'player-left', data: { id: socket.id }, from: socket.id });
      if (rooms[roomName].players.length === 0) delete rooms[roomName];
    }
  });
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => console.log('سێرڤەر کارا دەکات لە پۆرتی ' + PORT));
