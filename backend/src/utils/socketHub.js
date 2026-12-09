/**
 * @file socketHub.js
 * @description Holds the socket.io server so services can push events to people without
 * importing the realtime setup (which imports the services). Before the server is attached,
 * for example in tests, pushing does nothing.
 */

let io = null;

const setIo = (server) => {
  io = server;
};

/** Sends `event` to every open connection of each user. */
const emitToUsers = (userIds, event, payload) => {
  if (!io) return;
  for (const id of userIds) io.to(`user:${id}`).emit(event, payload);
};

module.exports = { setIo, emitToUsers };
