const db = require("../config/db");
const sb = require("../services/supabaseRepo");
const { predictResourceShortages } = require("../services/aiService");

async function getResources(req, res) {
  try {
    let resources, activeRequests, transactions;

    if (db.isSupabase()) {
      const bundle = await sb.getResourcesBundle();
      resources = bundle.resources;
      activeRequests = bundle.activeRequests;
      transactions = bundle.transactions;
    } else {
      resources = (await db.query("SELECT * FROM resources ORDER BY category ASC, resource_name ASC"))[0];
      activeRequests = (
        await db.query(
          "SELECT id, people_count, status FROM emergency_requests WHERE status NOT IN ('completed', 'cancelled', 'rejected')"
        )
      )[0];
      transactions = (
        await db.query(`
          SELECT rt.*, r.resource_name, u.name AS performed_by_name
          FROM resource_transactions rt
          JOIN resources r ON rt.resource_id = r.id
          LEFT JOIN users u ON rt.performed_by = u.id
          ORDER BY rt.created_at DESC
          LIMIT 30
        `)
      )[0];
    }

    const enriched = predictResourceShortages(resources, activeRequests);
    return res.json({ resources: enriched, transactions });
  } catch (err) {
    console.error("getResources error:", err);
    return res.status(500).json({ message: "Failed to load relief resources." });
  }
}

async function createResource(req, res) {
  try {
    const { resource_name, category = "General", quantity = 0, unit = "units", min_threshold = 50, location = "Central Hub" } = req.body;
    if (!resource_name) {
      return res.status(400).json({ message: "Resource name is required." });
    }

    const qty = Math.max(0, Number(quantity) || 0);
    let resource;

    if (db.isSupabase()) {
      resource = await sb.createResource(req.user.id, {
        resource_name: resource_name.trim(),
        category,
        quantity: qty,
        unit,
        min_threshold: Number(min_threshold) || 50,
        location
      });
    } else {
      const [result] = await db.query(
        "INSERT INTO resources (resource_name, category, quantity, unit, min_threshold, location) VALUES (?, ?, ?, ?, ?, ?)",
        [resource_name.trim(), category, qty, unit, Number(min_threshold) || 50, location]
      );
      if (qty > 0) {
        await db.query(
          "INSERT INTO resource_transactions (resource_id, change_amount, transaction_type, notes, performed_by) VALUES (?, ?, 'received', ?, ?)",
          [result.insertId, qty, "Initial stock added", req.user.id]
        );
      }
      const [rows] = await db.query("SELECT * FROM resources WHERE id = ?", [result.insertId]);
      resource = rows[0];
    }

    return res.status(201).json({ message: "Resource added to inventory.", resource });
  } catch (err) {
    console.error("createResource error:", err);
    return res.status(500).json({ message: "Failed to add resource." });
  }
}

async function updateResource(req, res) {
  try {
    const { id } = req.params;
    const { change_amount, transaction_type = "adjustment", notes = "", location, min_threshold } = req.body;

    const item = db.isSupabase()
      ? await sb.getResourceById(id)
      : (await db.query("SELECT * FROM resources WHERE id = ?", [id]))[0][0];

    if (!item) {
      return res.status(404).json({ message: "Resource item not found." });
    }

    const delta = Number(change_amount || 0);
    let signedDelta = delta;
    if (transaction_type === "distributed" && delta > 0) {
      signedDelta = -delta;
    } else if (transaction_type === "received" && delta < 0) {
      signedDelta = Math.abs(delta);
    }

    const nextQty = item.quantity + signedDelta;
    if (nextQty < 0) {
      return res.status(400).json({ message: `Insufficient stock. Only ${item.quantity} ${item.unit} available.` });
    }

    let updatedResource;
    if (db.isSupabase()) {
      updatedResource = await sb.updateResourceStock(id, req.user.id, {
        nextQty,
        signedDelta,
        transaction_type,
        notes,
        location,
        min_threshold
      });
    } else {
      await db.query(
        `UPDATE resources
         SET quantity = ?, location = COALESCE(?, location), min_threshold = COALESCE(?, min_threshold), updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [nextQty, location || null, min_threshold !== undefined ? Number(min_threshold) : null, id]
      );
      if (signedDelta !== 0) {
        await db.query(
          "INSERT INTO resource_transactions (resource_id, change_amount, transaction_type, notes, performed_by) VALUES (?, ?, ?, ?, ?)",
          [id, signedDelta, transaction_type, notes || `${transaction_type} update`, req.user.id]
        );
      }
      const [updated] = await db.query("SELECT * FROM resources WHERE id = ?", [id]);
      updatedResource = updated[0];
    }

    const io = req.app.get("io");
    if (io) io.emit("resource:updated", updatedResource);

    return res.json({ message: "Resource inventory updated.", resource: updatedResource });
  } catch (err) {
    console.error("updateResource error:", err);
    return res.status(500).json({ message: "Failed to update resource." });
  }
}

module.exports = { getResources, createResource, updateResource };
