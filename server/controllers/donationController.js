const crypto = require("crypto");
const db = require("../config/db");
const sb = require("../services/supabaseRepo");

function generateReceiptCode() {
  const rand = crypto.randomInt(1000, 9999);
  return `RQL-${new Date().getFullYear()}-${rand}-${Date.now().toString().slice(-3)}`;
}

async function getDonations(req, res) {
  try {
    if (db.isSupabase()) {
      const result = await sb.getDonations(req.user);
      return res.json(result);
    }

    let sql = `
      SELECT d.*, u.name AS donor_name, u.email AS donor_email
      FROM donations d
      JOIN users u ON d.donor_id = u.id
    `;
    const params = [];

    if (req.user.role !== "admin") {
      sql += " WHERE d.donor_id = ?";
      params.push(req.user.id);
    }

    sql += " ORDER BY d.created_at DESC";
    const [rows] = await db.query(sql, params);

    const [summaryRows] = await db.query(`
      SELECT
        COALESCE(SUM(CASE WHEN donation_type = 'Money' THEN amount ELSE 0 END), 0) AS total_funds,
        COUNT(*) AS total_donations
      FROM donations
    `);

    return res.json({
      donations: rows,
      summary: summaryRows[0] || { total_funds: 0, total_donations: 0 }
    });
  } catch (err) {
    console.error("getDonations error:", err);
    return res.status(500).json({ message: "Failed to load donations." });
  }
}

async function createDonation(req, res) {
  try {
    const {
      amount = 0,
      donation_type = "Money",
      item_name = "",
      quantity = 1,
      unit = "units",
      notes = ""
    } = req.body;

    const validTypes = ["Money", "Food", "Water", "Medicine", "Clothing", "Shelter"];
    if (!validTypes.includes(donation_type)) {
      return res.status(400).json({ message: "Invalid donation type." });
    }
    if (donation_type === "Money" && Number(amount) <= 0) {
      return res.status(400).json({ message: "Donation amount must be greater than zero." });
    }
    if (donation_type !== "Money" && Number(quantity) <= 0) {
      return res.status(400).json({ message: "Donation quantity must be greater than zero." });
    }

    const receiptCode = generateReceiptCode();
    const cleanAmount = donation_type === "Money" ? Number(amount) : 0;
    const cleanQty = donation_type === "Money" ? 1 : Number(quantity);
    const cleanItem = item_name || (donation_type === "Money" ? "Emergency Relief Fund" : donation_type);
    const cleanUnit = donation_type === "Money" ? "INR" : unit;

    let donation;
    if (db.isSupabase()) {
      donation = await sb.createDonation(req.user.id, {
        amount: cleanAmount,
        donation_type,
        item_name: cleanItem,
        quantity: cleanQty,
        unit: cleanUnit,
        notes,
        receipt_code: receiptCode,
        status: "received"
      });
    } else {
      const [result] = await db.query(
        `INSERT INTO donations (donor_id, amount, donation_type, item_name, quantity, unit, notes, receipt_code, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'received')`,
        [req.user.id, cleanAmount, donation_type, cleanItem, cleanQty, cleanUnit, notes, receiptCode]
      );

      if (donation_type !== "Money") {
        const [matchingRes] = await db.query(
          "SELECT * FROM resources WHERE LOWER(category) = LOWER(?) LIMIT 1",
          [donation_type]
        );
        if (matchingRes.length > 0) {
          const resItem = matchingRes[0];
          await db.query(
            "UPDATE resources SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [cleanQty, resItem.id]
          );
          await db.query(
            "INSERT INTO resource_transactions (resource_id, change_amount, transaction_type, notes, performed_by) VALUES (?, ?, 'received', ?, ?)",
            [resItem.id, cleanQty, `Donor contribution (${receiptCode}): ${cleanItem}`, req.user.id]
          );
        }
      }

      const [rows] = await db.query(
        "SELECT d.*, u.name AS donor_name FROM donations d JOIN users u ON d.donor_id = u.id WHERE d.id = ?",
        [result.insertId]
      );
      donation = rows[0];
    }

    return res.status(201).json({
      message: "Thank you! Your donation has been recorded.",
      donation
    });
  } catch (err) {
    console.error("createDonation error:", err);
    return res.status(500).json({ message: "Failed to submit donation." });
  }
}

async function updateDonationStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const allowed = ["pending", "received", "distributed"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: "Invalid donation status." });
    }

    let donation;
    if (db.isSupabase()) {
      donation = await sb.updateDonationStatus(id, status);
    } else {
      await db.query("UPDATE donations SET status = ? WHERE id = ?", [status, id]);
      const [rows] = await db.query("SELECT * FROM donations WHERE id = ?", [id]);
      donation = rows[0];
    }

    if (!donation) {
      return res.status(404).json({ message: "Donation not found." });
    }
    return res.json({ message: "Donation status updated.", donation });
  } catch (err) {
    console.error("updateDonationStatus error:", err);
    return res.status(500).json({ message: "Failed to update donation status." });
  }
}

module.exports = { getDonations, createDonation, updateDonationStatus };
