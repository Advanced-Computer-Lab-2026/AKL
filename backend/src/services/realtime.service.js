/**
 * @file realtime.service.js
 * @description Live connections (socket.io): pushes new messages to people and relays the
 * signalling of video calls. A call is a WebRTC mesh between the browsers; the server only
 * introduces the peers and forwards their offers, answers and network candidates, and keeps no
 * media or history. Anyone allowed to read a chat can join its call.
 */

const { Server } = require("socket.io");
const env = require("../config/env");
const { userFromToken } = require("../middleware/auth.middleware");
const { Role } = require("../models/enums");
const { setIo, emitToUsers } = require("../utils/socketHub");
const { getChatForCall } = require("./messaging.service");

/** How many browsers one call connects. */
const MAX_CALL_PEERS = 15;

/** conversationId -> the socket ids in its call. */
const calls = new Map();

const roomOf = (conversationId) => `call:${conversationId}`;

const leaveCall = (io, socket) => {
  const conversationId = socket.data.callId;
  if (!conversationId) return;
  socket.data.callId = null;
  socket.leave(roomOf(conversationId));

  const peers = calls.get(conversationId);
  peers?.delete(socket.id);
  io.to(roomOf(conversationId)).emit("call:peer-left", { peerId: socket.id });
  if (peers?.size === 0) {
    calls.delete(conversationId);
    emitToUsers(socket.data.callParticipants, "call:ended", { conversationId });
  }
};

/** Attaches socket.io to the HTTP server. Connections sign in with the same token as the API. */
const attachRealtime = (httpServer) => {
  const io = new Server(httpServer, { cors: { origin: env.clientOrigin } });
  setIo(io);

  io.use(async (socket, next) => {
    try {
      const user = await userFromToken(socket.handshake.auth?.token);
      if (user.role !== Role.STUDENT && user.role !== Role.ADVISOR) {
        return next(new Error("FORBIDDEN"));
      }
      socket.data.user = user;
      return next();
    } catch (error) {
      return next(new Error(error.code ?? "UNAUTHENTICATED"));
    }
  });

  io.on("connection", (socket) => {
    const { user } = socket.data;
    socket.join(`user:${user._id}`);

    /** Is a call running in this chat? Tells the chat whether to offer "Join call". */
    socket.on("call:status", async ({ conversationId } = {}, ack) => {
      try {
        await getChatForCall(user, conversationId);
        ack?.({ active: calls.has(String(conversationId)) });
      } catch {
        ack?.({ error: "CHAT_NOT_FOUND" });
      }
    });

    socket.on("call:join", async ({ conversationId } = {}, ack) => {
      try {
        const { participants } = await getChatForCall(user, conversationId);
        const id = String(conversationId);
        leaveCall(io, socket);

        const peers = calls.get(id) ?? new Set();
        if (peers.size >= MAX_CALL_PEERS) return ack?.({ error: "CALL_FULL" });

        const existing = [...peers].map((peerId) => ({
          peerId,
          name: io.sockets.sockets.get(peerId)?.data.user.fullName ?? "Participant",
        }));
        const started = peers.size === 0;
        peers.add(socket.id);
        calls.set(id, peers);
        socket.data.callId = id;
        socket.data.callParticipants = participants;
        socket.join(roomOf(id));
        if (started) emitToUsers(participants, "call:started", { conversationId: id });
        return ack?.({ peers: existing });
      } catch {
        return ack?.({ error: "CHAT_NOT_FOUND" });
      }
    });

    /** Forwards an offer, answer or candidate, only to someone in the same call. */
    socket.on("call:signal", ({ to, data } = {}) => {
      const target = io.sockets.sockets.get(to);
      if (!socket.data.callId || target?.data.callId !== socket.data.callId) return;
      target.emit("call:signal", { from: socket.id, name: user.fullName, data });
    });

    socket.on("call:leave", () => leaveCall(io, socket));
    socket.on("disconnect", () => leaveCall(io, socket));
  });

  return io;
};

module.exports = { attachRealtime, MAX_CALL_PEERS };
