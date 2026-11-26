const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const supabase = require("./supabase");
require("dotenv").config();

const DB_DRIVER = (process.env.DB_DRIVER || "sqlite").toLowerCase();

let mysqlPool = null;
let sqliteDb = null;
let supabaseReady = false;
let supabaseLastError = null;

function sanitizeParam(val) {
  if (val === undefined) return null;
  if (typeof val === "boolean") return val ? 1 : 0;
  return val;
}

function initSqlite() {
  const { DatabaseSync } = require("node:sqlite");
  const dataDir = path.join(__dirname, "..", "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, "resqlink.db");
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      phone TEXT,
      role TEXT CHECK(role IN ('affected', 'volunteer', 'donor', 'admin')) DEFAULT 'affected',
      language TEXT DEFAULT 'en',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS emergency_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      emergency_type TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT CHECK(priority IN ('critical', 'high', 'medium', 'low')) DEFAULT 'high',
      latitude REAL,
      longitude REAL,
      address TEXT,
      people_count INTEGER DEFAULT 1,
      contact_phone TEXT,
      image_data TEXT,
      ai_classification TEXT,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS volunteers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      skills TEXT DEFAULT 'General Rescue',
      availability INTEGER DEFAULT 1,
      latitude REAL,
      longitude REAL,
      verified INTEGER DEFAULT 0,
      completed_tasks INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS donations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      donor_id INTEGER NOT NULL,
      amount REAL DEFAULT 0,
      donation_type TEXT NOT NULL,
      item_name TEXT,
      quantity INTEGER DEFAULT 1,
      unit TEXT,
      notes TEXT,
      receipt_code TEXT UNIQUE,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER,
      room_id TEXT,
      message TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS resources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_name TEXT NOT NULL,
      category TEXT DEFAULT 'General',
      quantity INTEGER DEFAULT 0,
      unit TEXT DEFAULT 'units',
      min_threshold INTEGER DEFAULT 50,
      location TEXT DEFAULT 'Central Relief Hub',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS resource_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_id INTEGER NOT NULL,
      change_amount INTEGER NOT NULL,
      transaction_type TEXT NOT NULL,
      notes TEXT,
      performed_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE CASCADE,
      FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS relief_camps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      camp_name TEXT NOT NULL,
      camp_type TEXT DEFAULT 'camp',
      address TEXT,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      capacity INTEGER DEFAULT 100,
      available_places INTEGER DEFAULT 100,
      contact_phone TEXT,
      status TEXT DEFAULT 'active'
    );

    CREATE TABLE IF NOT EXISTS rescue_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL,
      volunteer_id INTEGER NOT NULL,
      task_status TEXT DEFAULT 'assigned',
      completion_notes TEXT,
      assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (request_id) REFERENCES emergency_requests(id) ON DELETE CASCADE,
      FOREIGN KEY (volunteer_id) REFERENCES volunteers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS hazard_zones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      hazard_type TEXT NOT NULL,
      severity TEXT DEFAULT 'high',
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      radius_meters INTEGER DEFAULT 1500,
      advisory TEXT,
      active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  seedSqliteIfEmpty(db);
  return db;
}

function seedSqliteIfEmpty(db) {
  const userCount = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
  if (userCount > 0) return;

  const passwordHash = bcrypt.hashSync("Password123!", 10);

  const insertUser = db.prepare(
    "INSERT INTO users (name, email, password, phone, role, language) VALUES (?, ?, ?, ?, ?, ?)"
  );

  const adminId = Number(
    insertUser.run("Command Coordinator", "admin@resqlink.org", passwordHash, "+91-9800000001", "admin", "en").lastInsertRowid
  );
  const vol1UserId = Number(
    insertUser.run("Arjun Rao", "arjun.volunteer@resqlink.org", passwordHash, "+91-9800000002", "volunteer", "kn").lastInsertRowid
  );
  const vol2UserId = Number(
    insertUser.run("Dr. Priya Nair", "priya.medic@resqlink.org", passwordHash, "+91-9800000003", "volunteer", "en").lastInsertRowid
  );
  const vol3UserId = Number(
    insertUser.run("Karthik Gowda", "karthik.logistics@resqlink.org", passwordHash, "+91-9800000004", "volunteer", "kn").lastInsertRowid
  );
  const affected1Id = Number(
    insertUser.run("Ravi Kumar", "ravi.citizen@resqlink.org", passwordHash, "+91-9800000005", "affected", "en").lastInsertRowid
  );
  const affected2Id = Number(
    insertUser.run("Lakshmi Devi", "lakshmi@resqlink.org", passwordHash, "+91-9800000006", "affected", "hi").lastInsertRowid
  );
  const donor1Id = Number(
    insertUser.run("Meera Sharma", "meera.donor@resqlink.org", passwordHash, "+91-9800000007", "donor", "en").lastInsertRowid
  );

  const insertVol = db.prepare(
    "INSERT INTO volunteers (user_id, skills, availability, latitude, longitude, verified, completed_tasks) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  const vol1Id = Number(
    insertVol.run(vol1UserId, "Flood Rescue, Boat Operations, First Aid", 1, 12.9410, 77.6210, 1, 7).lastInsertRowid
  );
  const vol2Id = Number(
    insertVol.run(vol2UserId, "Medical Emergency, Trauma Care, Triage", 1, 12.9615, 77.5855, 1, 11).lastInsertRowid
  );
  insertVol.run(vol3UserId, "Food & Water Distribution, Shelter Setup, Landslide", 1, 13.0210, 77.5900, 1, 5);

  const insertEmergency = db.prepare(`
    INSERT INTO emergency_requests
    (user_id, emergency_type, description, priority, latitude, longitude, address, people_count, contact_phone, ai_classification, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
  `);

  const e1Ai = JSON.stringify({
    suggestedType: "Flood",
    suggestedPriority: "critical",
    confidence: 0.94,
    extractedPeopleCount: 4,
    suggestedAction: "Immediate water rescue boat dispatch and coordinator verification.",
    status: "Verified by coordinator"
  });
  const e1Id = Number(
    insertEmergency.run(
      affected1Id,
      "Flood",
      "Flood water has entered my house near Bellandur Lake. Four people including an elderly person are trapped on the first floor.",
      "critical",
      12.9365,
      77.6682,
      "Bellandur Main Rd, Bengaluru",
      4,
      "+91-9800000005",
      e1Ai,
      "assigned",
      "-4 hours"
    ).lastInsertRowid
  );

  const e2Ai = JSON.stringify({
    suggestedType: "Medical Emergency",
    suggestedPriority: "high",
    confidence: 0.91,
    extractedPeopleCount: 2,
    suggestedAction: "Dispatch mobile medical responder with trauma kit.",
    status: "In progress"
  });
  const e2Id = Number(
    insertEmergency.run(
      affected2Id,
      "Medical Emergency",
      "Two people injured during wall collapse after heavy rain, urgent insulin and trauma dressing needed.",
      "high",
      12.9588,
      77.5912,
      "Shantinagar Cross, Bengaluru",
      2,
      "+91-9800000006",
      e2Ai,
      "in_progress",
      "-2 hours"
    ).lastInsertRowid
  );

  const e3Ai = JSON.stringify({
    suggestedType: "Food & Water Shortage",
    suggestedPriority: "high",
    confidence: 0.88,
    extractedPeopleCount: 18,
    suggestedAction: "Assign logistics unit for clean water & food packet delivery.",
    status: "Awaiting coordinator verification"
  });
  insertEmergency.run(
    affected1Id,
    "Food & Water Shortage",
    "18 residents sheltered in school building without clean drinking water or infant food since last night.",
    "high",
    13.0124,
    77.5810,
    "RT Nagar Block 2, Bengaluru",
    18,
    "+91-9800000005",
    e3Ai,
    "verified",
    "-1 hours"
  );

  const e4Ai = JSON.stringify({
    suggestedType: "Fire",
    suggestedPriority: "critical",
    confidence: 0.96,
    extractedPeopleCount: 6,
    suggestedAction: "Immediate fire & evacuation alert.",
    status: "Awaiting coordinator verification"
  });
  insertEmergency.run(
    affected2Id,
    "Fire",
    "Electrical short-circuit triggered warehouse fire near Peenya lane, heavy smoke with 6 workers nearby.",
    "critical",
    13.0281,
    77.5208,
    "Peenya 2nd Stage, Bengaluru",
    6,
    "+91-9800000006",
    e4Ai,
    "pending",
    "-25 minutes"
  );

  const e5Ai = JSON.stringify({
    suggestedType: "Landslide",
    suggestedPriority: "medium",
    confidence: 0.84,
    extractedPeopleCount: 3,
    suggestedAction: "Route clearance and safe zone transfer completed.",
    status: "Completed"
  });
  insertEmergency.run(
    affected1Id,
    "Landslide",
    "Small mudslide blocked access lane, 3 commuters assisted to shelter.",
    "medium",
    12.9195,
    77.4892,
    "Kengeri Satellite Town, Bengaluru",
    3,
    "+91-9800000005",
    e5Ai,
    "completed",
    "-1 days"
  );

  const insertTask = db.prepare(
    "INSERT INTO rescue_tasks (request_id, volunteer_id, task_status, completion_notes) VALUES (?, ?, ?, ?)"
  );
  insertTask.run(e1Id, vol1Id, "assigned", null);
  insertTask.run(e2Id, vol2Id, "in_progress", "En route with trauma kit and insulin supply.");

  const insertResource = db.prepare(
    "INSERT INTO resources (resource_name, category, quantity, unit, min_threshold, location) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const r1 = Number(insertResource.run("Drinking Water", "Water", 500, "bottles", 150, "Central Hub - Bengaluru").lastInsertRowid);
  const r2 = Number(insertResource.run("Food Packets", "Food", 250, "packets", 100, "Central Hub - Bengaluru").lastInsertRowid);
  const r3 = Number(insertResource.run("Medical Kits", "Medicine", 75, "kits", 60, "Victoria Medical Depot").lastInsertRowid);
  const r4 = Number(insertResource.run("Blankets", "Shelter", 120, "pieces", 50, "North Relief Camp").lastInsertRowid);
  const r5 = Number(insertResource.run("Clothes", "Clothing", 180, "sets", 60, "South Community Center").lastInsertRowid);

  const insertTx = db.prepare(
    "INSERT INTO resource_transactions (resource_id, change_amount, transaction_type, notes, performed_by) VALUES (?, ?, ?, ?, ?)"
  );
  insertTx.run(r1, 500, "received", "Initial disaster relief stock allocation", adminId);
  insertTx.run(r2, 250, "received", "Community kitchen emergency batch", adminId);
  insertTx.run(r3, 75, "received", "Red Cross medical kits restock", adminId);
  insertTx.run(r4, 120, "received", "Shelter woollen blanket reserve", adminId);
  insertTx.run(r5, 180, "received", "Dry clothing sets donated", adminId);

  const insertCamp = db.prepare(
    "INSERT INTO relief_camps (camp_name, camp_type, address, latitude, longitude, capacity, available_places, contact_phone, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  insertCamp.run("Koramangala Indoor Stadium Safe Zone", "camp", "Koramangala 4th Block, Bengaluru", 12.9352, 77.6245, 450, 210, "+91-80-25530001", "active");
  insertCamp.run("Victoria Emergency Medical Center", "hospital", "Fort Rd, Kalasipalyam, Bengaluru", 12.9634, 77.5742, 300, 85, "+91-80-26701150", "active");
  insertCamp.run("Hebbal Community Relief Shelter", "safe_zone", "Bellary Rd, Hebbal, Bengaluru", 13.0358, 77.5970, 320, 175, "+91-80-23334411", "active");
  insertCamp.run("Manipal Trauma & Rescue Hospital", "hospital", "HAL Old Airport Rd, Bengaluru", 12.9592, 77.6480, 250, 62, "+91-80-25024444", "active");

  const insertHazard = db.prepare(
    "INSERT INTO hazard_zones (title, hazard_type, severity, latitude, longitude, radius_meters, advisory, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );
  insertHazard.run("Bellandur Lake Overflow Zone", "Flood", "critical", 12.9372, 77.6695, 1800, "Heavy waterlogging along Outer Ring Road underpasses. Avoid low-lying roads.", 1);
  insertHazard.run("Peenya Industrial Smoke Advisory", "Fire", "high", 13.0285, 77.5197, 1100, "Fire response active. Maintain 1km clearance.", 1);
  insertHazard.run("Kengeri Heavy Rain Alert", "Weather", "medium", 12.9177, 77.4833, 2200, "IMD Orange Alert: Heavy rainfall expected over next 6 hours.", 1);

  const insertDonation = db.prepare(
    "INSERT INTO donations (donor_id, amount, donation_type, item_name, quantity, unit, notes, receipt_code, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  insertDonation.run(donor1Id, 15000, "Money", "Emergency Relief Fund", 1, "INR", "For flood rescue boats & food packets", "RQL-2026-8410", "received");
  insertDonation.run(donor1Id, 0, "Water", "Bottled Drinking Water", 120, "bottles", "Delivered to Koramangala Hub", "RQL-2026-8411", "distributed");

  const insertMsg = db.prepare(
    "INSERT INTO messages (sender_id, receiver_id, room_id, message) VALUES (?, ?, ?, ?)"
  );
  insertMsg.run(adminId, null, "group:coordination", "All rescue teams: Bellandur sector water levels rising. Prioritize first-floor evacuations.");
  insertMsg.run(vol1UserId, null, "group:coordination", "Copy Command. Inflatable boat unit #2 approaching Bellandur Main Rd now.");
  insertMsg.run(vol2UserId, affected2Id, null, "Hi Lakshmi, I am Dr. Priya. Reaching Shantinagar Cross in 12 minutes with trauma dressing and insulin.");
}

async function getMysqlPool() {
  if (!mysqlPool) {
    const mysql = require("mysql2/promise");
    mysqlPool = mysql.createPool({
      host: process.env.DB_HOST || "localhost",
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD || "",
      database: process.env.DB_NAME || "resqlink",
      waitForConnections: true,
      connectionLimit: 10
    });
  }
  return mysqlPool;
}

function getSqliteDb() {
  if (!sqliteDb) {
    sqliteDb = initSqlite();
  }
  return sqliteDb;
}

async function query(sql, params = []) {
  if (DB_DRIVER === "mysql") {
    const pool = await getMysqlPool();
    return pool.query(sql, params);
  }

  const db = getSqliteDb();
  const trimmed = sql.trim();
  const normalized = trimmed.toUpperCase();
  const cleanParams = params.map(sanitizeParam);

  if (
    normalized.startsWith("SELECT") ||
    normalized.startsWith("PRAGMA") ||
    normalized.startsWith("WITH")
  ) {
    const rows = db.prepare(trimmed).all(...cleanParams);
    return [rows];
  }

  const result = db.prepare(trimmed).run(...cleanParams);
  return [
    {
      insertId: Number(result.lastInsertRowid || 0),
      affectedRows: Number(result.changes || 0)
    }
  ];
}

async function testConnection() {
  if (DB_DRIVER === "supabase") {
    if (!supabase) {
      throw new Error("SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY missing in server/.env");
    }
    const { error } = await supabase.from("users").select("id").limit(1);
    if (!error) {
      supabaseReady = true;
      supabaseLastError = null;
      return { driver: "supabase", status: "connected", url: process.env.SUPABASE_URL };
    }
    supabaseReady = false;
    supabaseLastError = error.message;
    // Keep local SQLite alive as fallback until database/supabase_schema.sql is applied
    const db = getSqliteDb();
    db.prepare("SELECT 1").get();
    return {
      driver: "sqlite (supabase schema pending)",
      status: "connected",
      supabaseError: error.message
    };
  }

  if (DB_DRIVER === "mysql") {
    const pool = await getMysqlPool();
    await pool.query("SELECT 1");
    return { driver: "mysql", status: "connected" };
  }
  const db = getSqliteDb();
  db.prepare("SELECT 1").get();
  return { driver: "sqlite", status: "connected" };
}

function isSupabase() {
  return DB_DRIVER === "supabase" && supabaseReady;
}

module.exports = {
  query,
  testConnection,
  isSupabase,
  getSupabaseStatus: () => ({ ready: supabaseReady, error: supabaseLastError }),
  DB_DRIVER
};
