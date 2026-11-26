const db = require("../config/db");
const sb = require("../services/supabaseRepo");

async function getContacts(req, res) {
  try {
    if (db.isSupabase()) {
      const contacts = await sb.getContacts(req.user.id);
      return res.json({ contacts });
    }

    const [users] = await db.query(
      "SELECT id, name, role, phone, email FROM users WHERE id != ? ORDER BY role ASC, name ASC",
      [req.user.id]
    );

    const [unreadRows] = await db.query(
      "SELECT sender_id, COUNT(*) AS unread_count FROM messages WHERE receiver_id = ? AND is_read = 0 GROUP BY sender_id",
      [req.user.id]
    );
    const unreadMap = new Map(unreadRows.map((r) => [r.sender_id, Number(r.unread_count)]));

    return res.json({
      contacts: users.map((u) => ({
        ...u,
        unread_count: unreadMap.get(u.id) || 0
      }))
    });
  } catch (err) {
    console.error("getContacts error:", err);
    return res.status(500).json({ message: "Failed to load contacts." });
  }
}

async function getMessages(req, res) {
  try {
    const { peerId, roomId } = req.query;
    if (!roomId && !peerId) {
      return res.status(400).json({ message: "Specify either peerId or roomId." });
    }

    if (db.isSupabase()) {
      const messages = await sb.getMessages(req.user.id, { peerId, roomId });
      return res.json({ messages });
    }

    if (roomId) {
      const [rows] = await db.query(
        `SELECT m.*, s.name AS sender_name, s.role AS sender_role
         FROM messages m
         JOIN users s ON m.sender_id = s.id
         WHERE m.room_id = ?
         ORDER BY m.created_at ASC`,
        [roomId]
      );
      return res.json({ messages: rows });
    }

    const targetId = Number(peerId);
    const [rows] = await db.query(
      `SELECT m.*, s.name AS sender_name, s.role AS sender_role
       FROM messages m
       JOIN users s ON m.sender_id = s.id
       WHERE (m.sender_id = ? AND m.receiver_id = ?) OR (m.sender_id = ? AND m.receiver_id = ?)
       ORDER BY m.created_at ASC`,
      [req.user.id, targetId, targetId, req.user.id]
    );

    await db.query(
      "UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ? AND is_read = 0",
      [targetId, req.user.id]
    );

    return res.json({ messages: rows });
  } catch (err) {
    console.error("getMessages error:", err);
    return res.status(500).json({ message: "Failed to load messages." });
  }
}

async function sendMessage(req, res) {
  try {
    const { receiver_id = null, room_id = null, message } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ message: "Message text cannot be empty." });
    }
    if (!receiver_id && !room_id) {
      return res.status(400).json({ message: "Recipient or room_id is required." });
    }

    let saved;
    if (db.isSupabase()) {
      saved = await sb.sendMessage(req.user.id, {
        receiver_id,
        room_id,
        message: String(message).trim()
      });
    } else {
      const [result] = await db.query(
        "INSERT INTO messages (sender_id, receiver_id, room_id, message) VALUES (?, ?, ?, ?)",
        [req.user.id, receiver_id ? Number(receiver_id) : null, room_id || null, String(message).trim()]
      );
      const [rows] = await db.query(
        `SELECT m.*, s.name AS sender_name, s.role AS sender_role
         FROM messages m
         JOIN users s ON m.sender_id = s.id
         WHERE m.id = ?`,
        [result.insertId]
      );
      saved = rows[0];
    }

    const io = req.app.get("io");
    if (io) {
      if (room_id) {
        io.to(room_id).emit("chat:message", saved);
      } else if (receiver_id) {
        io.to(`user:${receiver_id}`).emit("chat:message", saved);
        io.to(`user:${req.user.id}`).emit("chat:message", saved);
      }
    }

    return res.status(201).json({ message: saved });
  } catch (err) {
    console.error("sendMessage error:", err);
    return res.status(500).json({ message: "Failed to send message." });
  }
}

module.exports = { getContacts, getMessages, sendMessage };
