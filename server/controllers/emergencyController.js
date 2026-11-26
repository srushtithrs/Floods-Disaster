const db = require("../config/db");
const sb = require("../services/supabaseRepo");
const { classifyEmergency, haversineKm } = require("../services/aiService");

const VALID_STATUSES = [
  "pending",
  "verified",
  "assigned",
  "in_progress",
  "completed",
  "cancelled",
  "rejected"
];

function parseAiJson(raw) {
  if (!raw) return null;
  try {
    return typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
}

async function attachAssignments(rows, user) {
  if (!rows.length) return rows;

  let tasks = [];
  if (db.isSupabase()) {
    tasks = await sb.getTasksForAssignments();
  } else {
    tasks = (
      await db.query(`
        SELECT rt.request_id, rt.task_status, rt.completion_notes, rt.assigned_at,
               vu.name AS volunteer_name, vu.phone AS volunteer_phone, v.skills
        FROM rescue_tasks rt
        JOIN volunteers v ON rt.volunteer_id = v.id
        JOIN users vu ON v.user_id = vu.id
        WHERE rt.task_status != 'declined'
        ORDER BY rt.assigned_at DESC
      `)
    )[0];
  }

  const taskByReq = new Map();
  for (const t of tasks) {
    if (!taskByReq.has(t.request_id)) {
      taskByReq.set(t.request_id, t);
    }
  }

  return rows.map((row) => {
    const task = taskByReq.get(row.id);
    const canSeeContact =
      user && (user.role === "admin" || user.role === "volunteer" || row.user_id === user.id);

    return {
      ...row,
      ai_classification: parseAiJson(row.ai_classification),
      assigned_team: task
        ? {
            volunteer_name: task.volunteer_name,
            volunteer_phone: canSeeContact ? task.volunteer_phone : null,
            skills: task.skills,
            task_status: task.task_status,
            completion_notes: task.completion_notes,
            assigned_at: task.assigned_at
          }
        : null
    };
  });
}

async function getEmergencies(req, res) {
  try {
    const { status, type, priority, mine } = req.query;
    let rows;

    if (db.isSupabase()) {
      rows = await sb.getEmergencies({ user: req.user, status, type, priority, mine });
    } else {
      let sql = `
        SELECT e.*, u.name AS reporter_name, u.phone AS reporter_phone
        FROM emergency_requests e
        JOIN users u ON e.user_id = u.id
        WHERE 1=1
      `;
      const params = [];

      if (mine === "true" && req.user) {
        sql += " AND e.user_id = ?";
        params.push(req.user.id);
      } else if (!req.user || req.user.role === "affected" || req.user.role === "donor") {
        if (req.user) {
          sql += " AND (e.status IN ('verified','assigned','in_progress','completed') OR e.user_id = ?)";
          params.push(req.user.id);
        } else {
          sql += " AND e.status IN ('verified','assigned','in_progress','completed')";
        }
      }

      if (status) {
        sql += " AND e.status = ?";
        params.push(status);
      }
      if (type) {
        sql += " AND e.emergency_type = ?";
        params.push(type);
      }
      if (priority) {
        sql += " AND e.priority = ?";
        params.push(priority);
      }

      sql += " ORDER BY e.created_at DESC";
      rows = (await db.query(sql, params))[0];
    }

    const enriched = await attachAssignments(rows, req.user);
    return res.json({ emergencies: enriched });
  } catch (err) {
    console.error("getEmergencies error:", err);
    return res.status(500).json({ message: "Failed to load emergency requests." });
  }
}

async function findNearbyDuplicates({ latitude, longitude, emergency_type }) {
  if (latitude === null || longitude === null) return [];

  let activeRows;
  if (db.isSupabase()) {
    activeRows = await sb.getActiveEmergenciesForDuplicateCheck();
  } else {
    activeRows = (
      await db.query(
        "SELECT id, emergency_type, description, latitude, longitude, address, status, created_at FROM emergency_requests WHERE status NOT IN ('completed','cancelled','rejected') AND latitude IS NOT NULL AND longitude IS NOT NULL"
      )
    )[0];
  }

  return activeRows
    .map((item) => ({
      ...item,
      distanceKm: haversineKm(latitude, longitude, item.latitude, item.longitude)
    }))
    .filter(
      (item) =>
        item.distanceKm !== null &&
        item.distanceKm <= 0.35 &&
        (!emergency_type || item.emergency_type === emergency_type)
    );
}

async function checkDuplicateSOS(req, res) {
  try {
    const { latitude, longitude, emergency_type } = req.body;
    const lat = latitude !== undefined && latitude !== "" ? Number(latitude) : null;
    const lng = longitude !== undefined && longitude !== "" ? Number(longitude) : null;

    if (lat === null || lng === null || Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.json({ duplicates: [] });
    }

    const duplicates = await findNearbyDuplicates({
      latitude: lat,
      longitude: lng,
      emergency_type
    });

    return res.json({ duplicates });
  } catch (err) {
    console.error("checkDuplicateSOS error:", err);
    return res.status(500).json({ message: "Duplicate check failed." });
  }
}

async function getNearbyVolunteers(req, res) {
  try {
    const lat = req.query.lat !== undefined ? Number(req.query.lat) : 12.9716;
    const lng = req.query.lng !== undefined ? Number(req.query.lng) : 77.5946;

    const volRows = db.isSupabase()
      ? await sb.getVolunteers()
      : (
          await db.query(`
            SELECT v.id, v.user_id, v.skills, v.availability, v.latitude, v.longitude, v.verified, v.completed_tasks,
                   u.name, u.phone
            FROM volunteers v
            JOIN users u ON v.user_id = u.id
            WHERE v.verified = 1
          `)
        )[0];

    const canSeeContacts = req.user && req.user.role === "admin";

    const volunteers = volRows
      .filter((v) => Boolean(v.verified) && Boolean(v.availability))
      .map((v) => ({
        id: v.id,
        name: v.name,
        skills: v.skills,
        completed_tasks: v.completed_tasks || 0,
        distanceKm: haversineKm(lat, lng, v.latitude, v.longitude),
        phone: canSeeContacts ? v.phone : null
      }))
      .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

    return res.json({ volunteers });
  } catch (err) {
    console.error("getNearbyVolunteers error:", err);
    return res.status(500).json({ message: "Failed to load nearby rescue volunteers." });
  }
}

async function createEmergency(req, res) {
  try {
    const {
      emergency_type,
      description,
      priority,
      latitude,
      longitude,
      address = "",
      people_count = 1,
      contact_phone = "",
      image_data = null,
      medical_needs = "",
      assistance_requirements = [],
      alt_contact_name = "",
      alt_contact_phone = ""
    } = req.body;

    if (!description || String(description).trim().length < 5) {
      return res.status(400).json({ message: "Please provide a clear description of the emergency." });
    }

    const parsedLat = latitude !== undefined && latitude !== "" ? Number(latitude) : null;
    const parsedLng = longitude !== undefined && longitude !== "" ? Number(longitude) : null;

    if (parsedLat !== null && (Number.isNaN(parsedLat) || parsedLat < -90 || parsedLat > 90)) {
      return res.status(400).json({ message: "Invalid latitude coordinate." });
    }
    if (parsedLng !== null && (Number.isNaN(parsedLng) || parsedLng < -180 || parsedLng > 180)) {
      return res.status(400).json({ message: "Invalid longitude coordinate." });
    }

    const aiAnalysis = classifyEmergency({
      description,
      emergencyType: emergency_type,
      peopleCount: people_count
    });

    const finalType = emergency_type || aiAnalysis.suggestedType;
    const finalPriority = ["critical", "high", "medium", "low"].includes(priority)
      ? priority
      : aiAnalysis.suggestedPriority;
    const finalPeople = Math.max(1, Number(people_count) || aiAnalysis.extractedPeopleCount);

    const nearbyDuplicates = await findNearbyDuplicates({
      latitude: parsedLat,
      longitude: parsedLng,
      emergency_type: finalType
    });

    const enrichedMeta = {
      ...aiAnalysis,
      medicalNeeds: String(medical_needs || "").trim(),
      assistanceRequirements: Array.isArray(assistance_requirements) ? assistance_requirements : [],
      altContact:
        alt_contact_name || alt_contact_phone
          ? { name: String(alt_contact_name).trim(), phone: String(alt_contact_phone).trim() }
          : null,
      possibleDuplicateIds: nearbyDuplicates.map((d) => d.id)
    };

    let createdRaw;
    if (db.isSupabase()) {
      createdRaw = await sb.createEmergency({
        user_id: req.user.id,
        emergency_type: finalType,
        description: String(description).trim(),
        priority: finalPriority,
        latitude: parsedLat,
        longitude: parsedLng,
        address: String(address || "").trim(),
        people_count: finalPeople,
        contact_phone: String(contact_phone || "").trim(),
        image_data: image_data || null,
        ai_classification: JSON.stringify(enrichedMeta),
        status: "pending"
      });
    } else {
      const [result] = await db.query(
        `INSERT INTO emergency_requests
        (user_id, emergency_type, description, priority, latitude, longitude, address, people_count, contact_phone, image_data, ai_classification, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [
          req.user.id,
          finalType,
          String(description).trim(),
          finalPriority,
          parsedLat,
          parsedLng,
          String(address || "").trim(),
          finalPeople,
          String(contact_phone || "").trim(),
          image_data || null,
          JSON.stringify(enrichedMeta)
        ]
      );
      const [rows] = await db.query(
        `SELECT e.*, u.name AS reporter_name, u.phone AS reporter_phone
         FROM emergency_requests e JOIN users u ON e.user_id = u.id WHERE e.id = ?`,
        [result.insertId]
      );
      createdRaw = rows[0];
    }

    const created = { ...createdRaw, ai_classification: parseAiJson(createdRaw.ai_classification), assigned_team: null };
    const io = req.app.get("io");
    if (io) io.emit("emergency:new", created);

    return res.status(201).json({
      message: "SOS request submitted. Coordinators have been alerted.",
      emergency: created,
      duplicateWarning: nearbyDuplicates.length > 0 ? nearbyDuplicates : null
    });
  } catch (err) {
    console.error("createEmergency error:", err);
    return res.status(500).json({ message: "Failed to submit SOS request." });
  }
}

async function updateEmergencyStatus(req, res) {
  try {
    const { id } = req.params;
    const { status, priority } = req.body;

    const existing = db.isSupabase()
      ? await sb.getEmergencyById(id)
      : (await db.query("SELECT * FROM emergency_requests WHERE id = ?", [id]))[0][0];

    if (!existing) {
      return res.status(404).json({ message: "Emergency request not found." });
    }

    if (req.user.role !== "admin" && req.user.role !== "volunteer") {
      if (existing.user_id !== req.user.id || status !== "cancelled") {
        return res.status(403).json({ message: "Only coordinators can verify or update request status." });
      }
    }

    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: `Invalid status. Allowed: ${VALID_STATUSES.join(", ")}` });
    }

    let updatedRaw;
    if (db.isSupabase()) {
      const fields = {};
      if (status) fields.status = status;
      if (priority) fields.priority = priority;
      updatedRaw = await sb.updateEmergency(id, fields);
    } else {
      await db.query(
        "UPDATE emergency_requests SET status = COALESCE(?, status), priority = COALESCE(?, priority), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [status || null, priority || null, id]
      );
      const [updatedRows] = await db.query(
        `SELECT e.*, u.name AS reporter_name, u.phone AS reporter_phone
         FROM emergency_requests e JOIN users u ON e.user_id = u.id WHERE e.id = ?`,
        [id]
      );
      updatedRaw = updatedRows[0];
    }

    const updated = { ...updatedRaw, ai_classification: parseAiJson(updatedRaw.ai_classification) };
    const io = req.app.get("io");
    if (io) io.emit("emergency:updated", updated);

    return res.json({ message: "Emergency request updated.", emergency: updated });
  } catch (err) {
    console.error("updateEmergencyStatus error:", err);
    return res.status(500).json({ message: "Failed to update emergency request." });
  }
}

async function previewClassification(req, res) {
  try {
    const { description = "", emergency_type = "", people_count = 1 } = req.body;
    if (!description.trim()) {
      return res.status(400).json({ message: "Description is required for AI analysis." });
    }
    const analysis = classifyEmergency({
      description,
      emergencyType: emergency_type,
      peopleCount: people_count
    });
    return res.json({ analysis });
  } catch (err) {
    console.error("previewClassification error:", err);
    return res.status(500).json({ message: "AI classification failed." });
  }
}

module.exports = {
  getEmergencies,
  createEmergency,
  updateEmergencyStatus,
  previewClassification,
  checkDuplicateSOS,
  getNearbyVolunteers
};
