const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { nanoid } = require("nanoid");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

// Demo: las salas viven en memoria. Para producción usar Redis/PostgreSQL.
const rooms = new Map();
app.use(express.static("public"));

function publicState(room) {
  return {
    media: room.media,
    playing: room.playing,
    position: room.position,
    updatedAt: room.updatedAt,
    leaderPresent: !!room.leaderSocket
  };
}
function roomFor(id) {
  if (!rooms.has(id)) rooms.set(id, {
    leaderToken: nanoid(32), leaderSocket: null, media: null,
    playing: false, position: 0, updatedAt: Date.now(), chat: []
  });
  return rooms.get(id);
}
function isLeader(socket, room) {
  return socket.data.role === "leader" && socket.data.leaderToken === room.leaderToken;
}

app.get("/health", (_req, res) => res.json({ ok: true }));

io.on("connection", socket => {
  socket.on("room:create", (_payload, cb) => {
    const id = nanoid(8);
    const room = roomFor(id);
    room.leaderSocket = socket.id;
    socket.join(id);
    socket.data.roomId = id;
    socket.data.role = "leader";
    socket.data.leaderToken = room.leaderToken;
    cb?.({ ok: true, roomId: id, leaderToken: room.leaderToken, state: publicState(room) });
  });

  socket.on("room:join", ({ roomId, leaderToken }, cb) => {
    const room = rooms.get(roomId);
    if (!room) return cb?.({ ok: false, error: "La sala no existe o ya expiró." });
    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.data.role = leaderToken && leaderToken === room.leaderToken ? "leader" : "guest";
    if (socket.data.role === "leader") {
      room.leaderSocket = socket.id;
      socket.data.leaderToken = room.leaderToken;
    }
    cb?.({ ok: true, role: socket.data.role, state: publicState(room), chat: room.chat.slice(-80) });
    io.to(roomId).emit("room:presence", { count: io.sockets.adapter.rooms.get(roomId)?.size || 1 });
  });

  socket.on("media:set", ({ media }, cb) => {
    const room = rooms.get(socket.data.roomId);
    if (!room || !isLeader(socket, room)) return cb?.({ ok: false, error: "Solo el líder puede cambiar el video." });
    if (!media || !["youtube", "video", "embed"].includes(media.type) || typeof media.url !== "string" || media.url.length > 2000)
      return cb?.({ ok: false, error: "Enlace no válido." });
    room.media = media;
    room.playing = false;
    room.position = 0;
    room.updatedAt = Date.now();
    io.to(socket.data.roomId).emit("media:changed", publicState(room));
    cb?.({ ok: true });
  });

  socket.on("playback:control", ({ action, position }, cb) => {
    const room = rooms.get(socket.data.roomId);
    if (!room || !isLeader(socket, room)) return cb?.({ ok: false, error: "Solo el líder tiene controles." });
    if (!["play", "pause", "seek"].includes(action)) return cb?.({ ok: false });
    if (action === "play") room.playing = true;
    if (action === "pause") room.playing = false;
    if (action === "seek" && Number.isFinite(position)) room.position = Math.max(0, position);
    if (action !== "seek") room.position = Number.isFinite(position) ? Math.max(0, position) : room.position;
    room.updatedAt = Date.now();
    io.to(socket.data.roomId).emit("playback:sync", publicState(room));
    cb?.({ ok: true });
  });

  socket.on("chat:send", ({ text }, cb) => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const message = String(text || "").trim().slice(0, 500);
    if (!message) return;
    const item = { id: nanoid(8), text: message, role: socket.data.role === "leader" ? "Líder" : "Invitado", at: Date.now() };
    room.chat.push(item);
    room.chat = room.chat.slice(-100);
    io.to(socket.data.roomId).emit("chat:message", item);
    cb?.({ ok: true });
  });

  socket.on("disconnect", () => {
    const room = rooms.get(socket.data.roomId);
    if (room && room.leaderSocket === socket.id) {
      room.leaderSocket = null;
      io.to(socket.data.roomId).emit("room:leader", { present: false });
    }
  });
});

server.listen(PORT, "0.0.0.0", () => console.log(`WATCH PARTY listo en puerto ${PORT}`));
