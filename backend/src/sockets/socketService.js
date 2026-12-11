const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

let ioInstance = null;

function extractTokenFromCookie(cookieHeader = '') {
  if (!cookieHeader) return '';
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx > 0 && part.slice(0, idx).trim() === 'kottravai_token') {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return '';
}

function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    },
  });

  ioInstance.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '') ||
        extractTokenFromCookie(socket.handshake.headers?.cookie || '');
      if (!token) {
        return next(new Error('Unauthorized'));
      }
      const decoded = jwt.verify(token, env.jwtSecret);
      socket.user = decoded;
      return next();
    } catch {
      return next(new Error('Unauthorized'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const { sub, role, clusterId } = socket.user || {};
    if (role === 'company' && sub) {
      socket.join(`company:${sub}`);
    } else if (role === 'cluster_user') {
      if (clusterId) socket.join(`cluster:${clusterId}`);
      if (sub) socket.join(`user:${sub}`);
    } else if (role === 'customer' && sub) {
      socket.join(`customer:${sub}`);
    } else if (role === 'super_admin') {
      socket.join('admin:all');
    }

    socket.on('disconnect', () => {});
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

function emitToRoom(room, event, payload) {
  if (!ioInstance) return;
  ioInstance.to(room).emit(event, payload);
}

module.exports = {
  initSocket,
  getIO,
  emitToRoom,
};
