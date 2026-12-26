import { Server } from 'socket.io';

let ioInstance = null;

export function initSocket(httpServer, clientOrigin = '*') {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: clientOrigin === '*' ? true : clientOrigin.split(','),
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    },
  });

  ioInstance.on('connection', (socket) => {
    socket.on('queue:subscribe', (doctorId) => {
      if (doctorId) socket.join(`doctor:${doctorId}`);
    });

    socket.on('queue:unsubscribe', (doctorId) => {
      if (doctorId) socket.leave(`doctor:${doctorId}`);
    });

    socket.on('hospital:subscribe', (hospitalId) => {
      if (hospitalId) socket.join(`hospital:${hospitalId}`);
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

export function emitQueueUpdate(payload) {
  if (!ioInstance) return;
  ioInstance.emit('queue:updated', payload);
  if (payload?.doctorId) {
    ioInstance.to(`doctor:${payload.doctorId}`).emit('queue:doctorUpdated', payload);
  }
}

export function emitTokenCalled(payload) {
  if (!ioInstance) return;
  ioInstance.emit('token:called', payload);
}

export function emitResourceUpdate(payload) {
  if (!ioInstance) return;
  ioInstance.emit('resources:updated', payload);
}

export function emitEmergencyUpdate(payload) {
  if (!ioInstance) return;
  ioInstance.emit('emergency:updated', payload);
}
