require("dotenv").config();
const http = require("http");
const express = require("express");
const cors = require("cors");
const { Server } = require("socket.io");

const db = require("./config/db");
const setupSocket = require("./socket/chat");

const authRoutes = require("./routes/authRoutes");
const emergencyRoutes = require("./routes/emergencyRoutes");
const volunteerRoutes = require("./routes/volunteerRoutes");
const taskRoutes = require("./routes/taskRoutes");
const donationRoutes = require("./routes/donationRoutes");
const resourceRoutes = require("./routes/resourceRoutes");
const mapRoutes = require("./routes/mapRoutes");
const messageRoutes = require("./routes/messageRoutes");
const adminRoutes = require("./routes/adminRoutes");

const app = express();
const server = http.createServer(app);

const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

const io = new Server(server, {
  cors: {
    origin: [CLIENT_ORIGIN, "http://127.0.0.1:5173"],
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
  }
});

app.set("io", io);
setupSocket(io);

app.use(
  cors({
    origin: [CLIENT_ORIGIN, "http://127.0.0.1:5173"],
    credentials: true
  })
);
app.use(express.json({ limit: "5mb" }));

app.get("/", (req, res) => {
  res.json({
    service: "ResQLink API Server",
    status: "running",
    databaseDriver: db.DB_DRIVER
  });
});

app.get("/api/health", async (req, res) => {
  try {
    const dbStatus = await db.testConnection();
    res.json({ ok: true, database: dbStatus });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/emergency", emergencyRoutes);
app.use("/api/volunteers", volunteerRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/donations", donationRoutes);
app.use("/api/resources", resourceRoutes);
app.use("/api/map", mapRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/admin", adminRoutes);

app.use((err, req, res, next) => {
  console.error("Unhandled server error:", err);
  res.status(500).json({ message: "Internal server error." });
});

const PORT = Number(process.env.PORT || 5000);

if (require.main === module) {
  db.testConnection()
    .then((info) => {
      console.log(`Database connected (${info.driver})`);
      if (info.supabaseError) {
        console.warn(`Supabase note: ${info.supabaseError}. Run database/supabase_schema.sql in Supabase SQL Editor to activate Supabase.`);
      }
      server.listen(PORT, () => {
        console.log(`ResQLink backend running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error("Database startup failed:", err);
      process.exit(1);
    });
}

module.exports = { app, server };
