const jwt = require("jsonwebtoken");
const db = require("../config/db");
const sb = require("../services/supabaseRepo");
const { JWT_SECRET } = require("../middleware/authMiddleware");

function setupSocket(io) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace("Bearer ", "");
    if (!token) {
      socket.user = null;
      return next();
    }
    try {
      socket.user = jwt.verify(token, JWT_SECRET);
    } catch {
      socket.user = null;
    }
    return next();
  });

  io.on("connection", (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user.id}`);
      socket.join(`role:${socket.user.role}`);
      socket.join("group:coordination");
    }

    socket.on("room:join", (roomId) => {
      if (roomId && socket.user) {
        socket.join(roomId);
      }
    });

    socket.on("chat:send", async (payload, callback) => {
      try {
        if (!socket.user) {
          return callback?.({ error: "Authentication required" });
        }
        const { receiver_id = null, room_id = null, message } = payload || {};
        if (!message || !String(message).trim()) {
          return callback?.({ error: "Empty message" });
        }

        let saved;
        if (db.isSupabase()) {
          saved = await sb.sendMessage(socket.user.id, {
            receiver_id,
            room_id,
            message: String(message).trim()
          });
        } else {
          const [result] = await db.query(
            "INSERT INTO messages (sender_id, receiver_id, room_id, message) VALUES (?, ?, ?, ?)",
            [socket.user.id, receiver_id ? Number(receiver_id) : null, room_id || null, String(message).trim()]
          );

          const [rows] = await db.query(
            `SELECT m.*, s.name AS sender_name, s.role AS sender_role
             FROM messages m JOIN users s ON m.sender_id = s.id WHERE m.id = ?`,
            [result.insertId]
          );
          saved = rows[0];
        }

        if (room_id) {
          io.to(room_id).emit("chat:message", saved);
        } else if (receiver_id) {
          io.to(`user:${receiver_id}`).emit("chat:message", saved);
          io.to(`user:${socket.user.id}`).emit("chat:message", saved);
        }

        return callback?.({ ok: true, message: saved });
      } catch (err) {
        console.error("Socket chat:send error:", err);
        return callback?.({ error: "Failed to send message" });
      }
    });

    socket.on("chat:typing", ({ receiver_id, room_id }) => {
      if (!socket.user) return;
      const payload = { userId: socket.user.id, name: socket.user.name, room_id, receiver_id };
      if (room_id) {
        socket.to(room_id).emit("chat:typing", payload);
      } else if (receiver_id) {
        io.to(`user:${receiver_id}`).emit("chat:typing", payload);
      }
    });
  });
}

module.exports = setupSocket;
