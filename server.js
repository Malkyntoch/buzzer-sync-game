const express = require('express');
const http = require('http');
const path = require('path');
const app = express();
const server = http.createServer(app);
const { Server } = require('socket.io');
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

let buzzLock = false;
let lastBuzz = null;

io.on('connection', (socket) => {
  console.log('client connected', socket.id);
  socket.emit('state', { buzzLock, lastBuzz });

  socket.on('buzz', (player) => {
    if (!buzzLock) {
      buzzLock = true;
      lastBuzz = { player, time: Date.now() };
      io.emit('buzzed', { player });
      setTimeout(() => {
        io.emit('resume');
        buzzLock = false;
        io.emit('state', { buzzLock, lastBuzz });
      }, 5000);
      io.emit('state', { buzzLock, lastBuzz });
    } else {
      socket.emit('buzzBlocked');
    }
  });

  socket.on('syncTime', (payload) => {
    io.emit('syncTime', payload);
  });

  socket.on('disconnect', () => {
    console.log('client disconnected', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
