const db = require("../config/db");
const sb = require("../services/supabaseRepo");

async function getMapData(req, res) {
  try {
    if (db.isSupabase()) {
      const data = await sb.getMapData(req.user);
      return res.json(data);
    }

    const [camps] = await db.query("SELECT * FROM relief_camps ORDER BY camp_name ASC");
    const [hazards] = await db.query("SELECT * FROM hazard_zones WHERE active = 1 ORDER BY created_at DESC");

    let emergencySql = `
      SELECT e.id, e.emergency_type, e.description, e.priority, e.latitude, e.longitude, e.address, e.people_count, e.status, e.created_at
      FROM emergency_requests e
      WHERE e.latitude IS NOT NULL AND e.longitude IS NOT NULL
    `;
    const params = [];

    if (!req.user || (req.user.role !== "admin" && req.user.role !== "volunteer")) {
      if (req.user) {
        emergencySql += " AND (e.status IN ('verified','assigned','in_progress','completed') OR e.user_id = ?)";
        params.push(req.user.id);
      } else {
        emergencySql += " AND e.status IN ('verified','assigned','in_progress','completed')";
      }
    }

    const [emergencies] = await db.query(emergencySql, params);

    let volunteers = [];
    if (req.user && req.user.role === "admin") {
      const [volRows] = await db.query(`
        SELECT v.id, v.skills, v.availability, v.latitude, v.longitude, v.verified, u.name
        FROM volunteers v
        JOIN users u ON v.user_id = u.id
        WHERE v.latitude IS NOT NULL AND v.longitude IS NOT NULL
      `);
      volunteers = volRows.map((v) => ({
        ...v,
        availability: Boolean(v.availability),
        verified: Boolean(v.verified)
      }));
    }

    return res.json({
      camps,
      hazards: hazards.map((h) => ({ ...h, active: Boolean(h.active) })),
      emergencies,
      volunteers
    });
  } catch (err) {
    console.error("getMapData error:", err);
    return res.status(500).json({ message: "Failed to load map layers." });
  }
}

async function createCamp(req, res) {
  try {
    const { camp_name, camp_type = "camp", address = "", latitude, longitude, capacity = 100, available_places = 100, contact_phone = "" } = req.body;
    if (!camp_name || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ message: "Camp name, latitude, and longitude are required." });
    }

    let camp;
    if (db.isSupabase()) {
      camp = await sb.createCamp({
        camp_name,
        camp_type,
        address,
        latitude: Number(latitude),
        longitude: Number(longitude),
        capacity: Number(capacity),
        available_places: Number(available_places),
        contact_phone,
        status: "active"
      });
    } else {
      const [result] = await db.query(
        "INSERT INTO relief_camps (camp_name, camp_type, address, latitude, longitude, capacity, available_places, contact_phone, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')",
        [camp_name, camp_type, address, Number(latitude), Number(longitude), Number(capacity), Number(available_places), contact_phone]
      );
      const [rows] = await db.query("SELECT * FROM relief_camps WHERE id = ?", [result.insertId]);
      camp = rows[0];
    }

    return res.status(201).json({ message: "Relief facility added.", camp });
  } catch (err) {
    console.error("createCamp error:", err);
    return res.status(500).json({ message: "Failed to add relief camp." });
  }
}

module.exports = { getMapData, createCamp };
