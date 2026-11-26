const db = require("../config/db");
const sb = require("../services/supabaseRepo");
const { recommendVolunteers } = require("../services/aiService");

async function getVolunteers(req, res) {
  try {
    const rows = db.isSupabase()
      ? await sb.getVolunteers()
      : (
          await db.query(`
            SELECT v.*, u.name, u.email, u.phone,
              (SELECT COUNT(*) FROM rescue_tasks rt WHERE rt.volunteer_id = v.id AND rt.task_status IN ('assigned', 'in_progress')) AS active_tasks
            FROM volunteers v
            JOIN users u ON v.user_id = u.id
            ORDER BY v.verified DESC, v.availability DESC, v.completed_tasks DESC
          `)
        )[0];

    const formatted = rows.map((v) => ({
      ...v,
      availability: Boolean(v.availability),
      verified: Boolean(v.verified)
    }));

    return res.json({ volunteers: formatted });
  } catch (err) {
    console.error("getVolunteers error:", err);
    return res.status(500).json({ message: "Failed to load volunteers." });
  }
}

async function applyVolunteer(req, res) {
  try {
    const { skills = "General Rescue, First Aid", availability = true, latitude = 12.9716, longitude = 77.5946 } = req.body;

    if (db.isSupabase()) {
      const existing = await sb.findVolunteerByUserId(req.user.id);
      if (existing) {
        const updated = await sb.updateVolunteer(existing.id, {
          skills,
          availability: Boolean(availability),
          latitude: Number(latitude),
          longitude: Number(longitude)
        });
        return res.json({ message: "Volunteer profile updated.", volunteer: updated });
      }
      const created = await sb.createVolunteer({
        user_id: req.user.id,
        skills,
        availability: Boolean(availability),
        latitude: Number(latitude),
        longitude: Number(longitude),
        verified: false
      });
      if (req.user.role === "affected") {
        await sb.updateUser(req.user.id, { role: "volunteer" });
      }
      return res.status(201).json({ message: "Volunteer registration submitted.", volunteer: created });
    }

    const [existing] = await db.query("SELECT * FROM volunteers WHERE user_id = ?", [req.user.id]);
    if (existing.length > 0) {
      await db.query(
        "UPDATE volunteers SET skills = ?, availability = ?, latitude = ?, longitude = ? WHERE user_id = ?",
        [skills, Boolean(availability), Number(latitude), Number(longitude), req.user.id]
      );
      const [updated] = await db.query("SELECT * FROM volunteers WHERE user_id = ?", [req.user.id]);
      return res.json({ message: "Volunteer profile updated.", volunteer: updated[0] });
    }

    const [result] = await db.query(
      "INSERT INTO volunteers (user_id, skills, availability, latitude, longitude, verified) VALUES (?, ?, ?, ?, ?, ?)",
      [req.user.id, skills, Boolean(availability), Number(latitude), Number(longitude), false]
    );
    if (req.user.role === "affected") {
      await db.query("UPDATE users SET role = 'volunteer' WHERE id = ?", [req.user.id]);
    }
    const [created] = await db.query("SELECT * FROM volunteers WHERE id = ?", [result.insertId]);
    return res.status(201).json({ message: "Volunteer registration submitted.", volunteer: created[0] });
  } catch (err) {
    console.error("applyVolunteer error:", err);
    return res.status(500).json({ message: "Failed to save volunteer application." });
  }
}

async function updateVolunteerStatus(req, res) {
  try {
    const { id } = req.params;
    const { availability, verified, skills, latitude, longitude } = req.body;

    const vol = db.isSupabase()
      ? await sb.getVolunteerById(id)
      : (await db.query("SELECT * FROM volunteers WHERE id = ?", [id]))[0][0];

    if (!vol) {
      return res.status(404).json({ message: "Volunteer record not found." });
    }

    if (req.user.role !== "admin" && vol.user_id !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to update this volunteer profile." });
    }

    const nextVerified = req.user.role === "admin" && verified !== undefined ? Boolean(verified) : Boolean(vol.verified);
    const nextAvail = availability !== undefined ? Boolean(availability) : Boolean(vol.availability);

    let updatedVol;
    if (db.isSupabase()) {
      const fields = { availability: nextAvail, verified: nextVerified };
      if (skills) fields.skills = skills;
      if (latitude !== undefined) fields.latitude = Number(latitude);
      if (longitude !== undefined) fields.longitude = Number(longitude);
      updatedVol = await sb.updateVolunteer(id, fields);
    } else {
      await db.query(
        `UPDATE volunteers
         SET availability = ?, verified = ?, skills = COALESCE(?, skills),
             latitude = COALESCE(?, latitude), longitude = COALESCE(?, longitude)
         WHERE id = ?`,
        [
          nextAvail,
          nextVerified,
          skills || null,
          latitude !== undefined ? Number(latitude) : null,
          longitude !== undefined ? Number(longitude) : null,
          id
        ]
      );
      const [updated] = await db.query(
        "SELECT v.*, u.name, u.email, u.phone FROM volunteers v JOIN users u ON v.user_id = u.id WHERE v.id = ?",
        [id]
      );
      updatedVol = updated[0];
    }

    return res.json({ message: "Volunteer updated.", volunteer: updatedVol });
  } catch (err) {
    console.error("updateVolunteerStatus error:", err);
    return res.status(500).json({ message: "Failed to update volunteer." });
  }
}

async function getRecommendationsForRequest(req, res) {
  try {
    const { requestId } = req.params;
    const reqItem = db.isSupabase()
      ? await sb.getEmergencyById(requestId)
      : (await db.query("SELECT * FROM emergency_requests WHERE id = ?", [requestId]))[0][0];

    if (!reqItem) {
      return res.status(404).json({ message: "Emergency request not found." });
    }

    const volRows = db.isSupabase()
      ? await sb.getVolunteers()
      : (
          await db.query(`
            SELECT v.*, u.name, u.phone, u.email,
              (SELECT COUNT(*) FROM rescue_tasks rt WHERE rt.volunteer_id = v.id AND rt.task_status IN ('assigned', 'in_progress')) AS active_tasks
            FROM volunteers v
            JOIN users u ON v.user_id = u.id
          `)
        )[0];

    const ranked = recommendVolunteers(
      reqItem,
      volRows.map((v) => ({ ...v, availability: Boolean(v.availability), verified: Boolean(v.verified) }))
    );

    return res.json({ request: reqItem, recommendations: ranked });
  } catch (err) {
    console.error("getRecommendations error:", err);
    return res.status(500).json({ message: "Failed to compute volunteer recommendations." });
  }
}

async function assignTask(req, res) {
  try {
    const { request_id, volunteer_id } = req.body;
    if (!request_id || !volunteer_id) {
      return res.status(400).json({ message: "request_id and volunteer_id are required." });
    }

    let taskRow;
    let volName;

    if (db.isSupabase()) {
      const reqItem = await sb.getEmergencyById(request_id);
      if (!reqItem) return res.status(404).json({ message: "Emergency request not found." });

      const volItem = await sb.getVolunteerById(volunteer_id);
      if (!volItem) return res.status(404).json({ message: "Volunteer not found." });
      volName = volItem.user?.name || "Volunteer";

      const existingTask = await sb.findActiveTask(request_id, volunteer_id);
      if (existingTask.length > 0) {
        return res.status(409).json({ message: "This volunteer is already assigned to this request." });
      }
      taskRow = await sb.createTask(request_id, volunteer_id);
    } else {
      const [reqRows] = await db.query("SELECT * FROM emergency_requests WHERE id = ?", [request_id]);
      if (reqRows.length === 0) return res.status(404).json({ message: "Emergency request not found." });

      const [volRows] = await db.query(
        "SELECT v.*, u.name, u.id AS uid FROM volunteers v JOIN users u ON v.user_id = u.id WHERE v.id = ?",
        [volunteer_id]
      );
      if (volRows.length === 0) return res.status(404).json({ message: "Volunteer not found." });
      volName = volRows[0].name;

      const [existingTask] = await db.query(
        "SELECT * FROM rescue_tasks WHERE request_id = ? AND volunteer_id = ? AND task_status IN ('assigned', 'in_progress')",
        [request_id, volunteer_id]
      );
      if (existingTask.length > 0) {
        return res.status(409).json({ message: "This volunteer is already assigned to this request." });
      }

      const [result] = await db.query(
        "INSERT INTO rescue_tasks (request_id, volunteer_id, task_status) VALUES (?, ?, 'assigned')",
        [request_id, volunteer_id]
      );
      await db.query("UPDATE emergency_requests SET status = 'assigned', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [request_id]);

      const [taskRows] = await db.query(
        `SELECT rt.*, e.emergency_type, e.description, e.priority, e.address, e.latitude, e.longitude, e.people_count,
                v.user_id AS volunteer_user_id, u.name AS volunteer_name
         FROM rescue_tasks rt
         JOIN emergency_requests e ON rt.request_id = e.id
         JOIN volunteers v ON rt.volunteer_id = v.id
         JOIN users u ON v.user_id = u.id
         WHERE rt.id = ?`,
        [result.insertId]
      );
      taskRow = taskRows[0];
    }

    const io = req.app.get("io");
    if (io) {
      io.emit("task:assigned", taskRow);
      io.emit("emergency:updated", { id: Number(request_id), status: "assigned" });
    }

    return res.status(201).json({
      message: `Rescue task assigned to ${volName}.`,
      task: taskRow
    });
  } catch (err) {
    console.error("assignTask error:", err);
    return res.status(500).json({ message: "Failed to assign task." });
  }
}

async function getTasks(req, res) {
  try {
    if (db.isSupabase()) {
      const tasks = await sb.getTasks(req.user);
      return res.json({ tasks });
    }

    let sql = `
      SELECT rt.*, e.emergency_type, e.description, e.priority, e.address, e.latitude, e.longitude, e.people_count, e.contact_phone, e.status AS request_status,
             rep.name AS reporter_name,
             v.user_id AS volunteer_user_id, vu.name AS volunteer_name
      FROM rescue_tasks rt
      JOIN emergency_requests e ON rt.request_id = e.id
      JOIN users rep ON e.user_id = rep.id
      JOIN volunteers v ON rt.volunteer_id = v.id
      JOIN users vu ON v.user_id = vu.id
    `;
    const params = [];

    if (req.user.role === "volunteer") {
      sql += " WHERE v.user_id = ?";
      params.push(req.user.id);
    }

    sql += " ORDER BY rt.assigned_at DESC";
    const [rows] = await db.query(sql, params);
    return res.json({ tasks: rows });
  } catch (err) {
    console.error("getTasks error:", err);
    return res.status(500).json({ message: "Failed to load rescue tasks." });
  }
}

async function updateTaskStatus(req, res) {
  try {
    const { id } = req.params;
    const { task_status, completion_notes = "" } = req.body;
    const valid = ["assigned", "in_progress", "completed", "declined"];
    if (!valid.includes(task_status)) {
      return res.status(400).json({ message: "Invalid task status." });
    }

    const task = db.isSupabase()
      ? await sb.getTaskById(id)
      : (
          await db.query(
            "SELECT rt.*, v.user_id AS volunteer_user_id FROM rescue_tasks rt JOIN volunteers v ON rt.volunteer_id = v.id WHERE rt.id = ?",
            [id]
          )
        )[0][0];

    if (!task) {
      return res.status(404).json({ message: "Rescue task not found." });
    }

    if (req.user.role !== "admin" && task.volunteer_user_id !== req.user.id) {
      return res.status(403).json({ message: "You are only authorized to update your own rescue tasks." });
    }

    if (db.isSupabase()) {
      await sb.updateTaskStatus(task, task_status, completion_notes);
    } else {
      await db.query(
        "UPDATE rescue_tasks SET task_status = ?, completion_notes = COALESCE(?, completion_notes), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [task_status, completion_notes || null, id]
      );
      if (task_status === "in_progress") {
        await db.query("UPDATE emergency_requests SET status = 'in_progress', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [task.request_id]);
      } else if (task_status === "completed") {
        await db.query("UPDATE emergency_requests SET status = 'completed', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [task.request_id]);
        await db.query("UPDATE volunteers SET completed_tasks = completed_tasks + 1 WHERE id = ?", [task.volunteer_id]);
      } else if (task_status === "declined") {
        await db.query("UPDATE emergency_requests SET status = 'verified', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [task.request_id]);
      }
    }

    const io = req.app.get("io");
    if (io) io.emit("task:updated", { id: Number(id), request_id: task.request_id, task_status });

    return res.json({ message: `Task marked as ${task_status}.` });
  } catch (err) {
    console.error("updateTaskStatus error:", err);
    return res.status(500).json({ message: "Failed to update task." });
  }
}

module.exports = {
  getVolunteers,
  applyVolunteer,
  updateVolunteerStatus,
  getRecommendationsForRequest,
  assignTask,
  getTasks,
  updateTaskStatus
};
