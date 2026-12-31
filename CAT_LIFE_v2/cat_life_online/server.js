const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const PORT = process.env.PORT || 3000;
app.use(express.static("public"));

const players = new Map();
const homes = new Map();
let nextHome = 0;
const WORLD_LIMIT = 70;

function safeName(value) {
  return String(value || "Cat").trim().replace(/[<>]/g, "").slice(0, 16) || "Cat";
}
function homePosition(slot) {
  const cols = 5, spacing = 19;
  const col = slot % cols, row = Math.floor(slot / cols);
  return { x: (col - 2) * spacing, z: -25 - row * spacing };
}
function snapshot() { return [...players.values()]; }

io.on("connection", socket => {
  socket.on("join-world", (data = {}) => {
    if (players.has(socket.id)) return;
    const slot = nextHome++;
    const home = { id: `home-${slot}`, ownerId: socket.id, ownerName: safeName(data.name), slot, ...homePosition(slot) };
    homes.set(home.id, home);
    const player = {
      id: socket.id, name: safeName(data.name),
      color: ["#c58b58","#d6d0c5","#9d826c","#a9b6c8","#b68c9f","#d0ad67"][slot % 6],
      x: home.x, z: home.z + 5, rotation: Math.PI, homeId: home.id
    };
    players.set(socket.id, player);
    socket.emit("world-state", { players: snapshot(), homes: [...homes.values()] });
    socket.broadcast.emit("player-joined", player);
    io.emit("home-added", home);
  });

  socket.on("move", data => {
    const p = players.get(socket.id); if (!p) return;
    const x = Number(data?.x), z = Number(data?.z), rotation = Number(data?.rotation);
    if (![x,z,rotation].every(Number.isFinite)) return;
    p.x = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, x));
    p.z = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, z));
    p.rotation = rotation;
    socket.broadcast.emit("player-moved", p);
  });

  socket.on("chat", message => {
    const p = players.get(socket.id); if (!p) return;
    const clean = String(message || "").trim().replace(/[<>]/g, "").slice(0,120);
    if (clean) io.emit("chat", { name:p.name, message:clean });
  });

  socket.on("disconnect", () => {
    const p = players.get(socket.id);
    if (p) { players.delete(socket.id); homes.delete(p.homeId); io.emit("home-removed", p.homeId); }
    io.emit("player-left", socket.id);
  });
});
server.listen(PORT, "0.0.0.0", () => console.log(`CAT LIFE running on ${PORT}`));
