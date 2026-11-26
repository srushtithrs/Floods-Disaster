const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const sb = require("../services/supabaseRepo");
const { JWT_SECRET } = require("../middleware/authMiddleware");

const ALLOWED_PUBLIC_ROLES = ["affected", "volunteer", "donor"];

function signUserToken(user) {
  return jwt.sign(
    { id: user.id, name: user.name, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    language: user.language || "en",
    created_at: user.created_at
  };
}

async function register(req, res) {
  try {
    const { name, email, password, phone = "", role = "affected", skills = "", language = "en" } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const safeRole = ALLOWED_PUBLIC_ROLES.includes(role) ? role : "affected";
    const hashedPassword = await bcrypt.hash(password, 10);

    let user;
    if (db.isSupabase()) {
      const existing = await sb.findUserByEmail(normalizedEmail);
      if (existing) {
        return res.status(409).json({ message: "An account with this email already exists." });
      }
      user = await sb.createUser({
        name: String(name).trim(),
        email: normalizedEmail,
        password: hashedPassword,
        phone: String(phone).trim(),
        role: safeRole,
        language
      });
      if (safeRole === "volunteer") {
        await sb.createVolunteer({
          user_id: user.id,
          skills: skills || "General Rescue, First Aid",
          availability: true,
          latitude: 12.9716,
          longitude: 77.5946,
          verified: false
        });
      }
    } else {
      const [existing] = await db.query("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
      if (existing.length > 0) {
        return res.status(409).json({ message: "An account with this email already exists." });
      }
      const [result] = await db.query(
        "INSERT INTO users (name, email, password, phone, role, language) VALUES (?, ?, ?, ?, ?, ?)",
        [String(name).trim(), normalizedEmail, hashedPassword, String(phone).trim(), safeRole, language]
      );
      if (safeRole === "volunteer") {
        await db.query(
          "INSERT INTO volunteers (user_id, skills, availability, latitude, longitude, verified) VALUES (?, ?, ?, ?, ?, ?)",
          [result.insertId, skills || "General Rescue, First Aid", true, 12.9716, 77.5946, false]
        );
      }
      const [rows] = await db.query("SELECT * FROM users WHERE id = ?", [result.insertId]);
      user = rows[0];
    }

    const token = signUserToken(user);
    return res.status(201).json({
      message: "Account registered successfully.",
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    console.error("Register error:", err);
    return res.status(500).json({ message: "Server error during registration." });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = db.isSupabase()
      ? await sb.findUserByEmail(normalizedEmail)
      : (await db.query("SELECT * FROM users WHERE email = ?", [normalizedEmail]))[0][0];

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const token = signUserToken(user);
    return res.json({
      message: "Login successful.",
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "Server error during login." });
  }
}

async function getMe(req, res) {
  try {
    const rawUser = db.isSupabase()
      ? await sb.findUserById(req.user.id)
      : (await db.query("SELECT * FROM users WHERE id = ?", [req.user.id]))[0][0];

    if (!rawUser) {
      return res.status(404).json({ message: "User not found." });
    }

    const user = sanitizeUser(rawUser);
    if (user.role === "volunteer") {
      user.volunteerProfile = db.isSupabase()
        ? await sb.findVolunteerByUserId(user.id)
        : (await db.query("SELECT * FROM volunteers WHERE user_id = ?", [user.id]))[0][0] || null;
    }
    return res.json({ user });
  } catch (err) {
    console.error("GetMe error:", err);
    return res.status(500).json({ message: "Failed to fetch profile." });
  }
}

async function updateProfile(req, res) {
  try {
    const { name, phone, language } = req.body;
    let updatedUser;
    if (db.isSupabase()) {
      const fields = {};
      if (name) fields.name = String(name).trim();
      if (phone !== undefined) fields.phone = String(phone).trim();
      if (language) fields.language = language;
      updatedUser = await sb.updateUser(req.user.id, fields);
    } else {
      await db.query(
        "UPDATE users SET name = COALESCE(?, name), phone = COALESCE(?, phone), language = COALESCE(?, language) WHERE id = ?",
        [name ? String(name).trim() : null, phone !== undefined ? String(phone).trim() : null, language || null, req.user.id]
      );
      const [rows] = await db.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
      updatedUser = rows[0];
    }
    return res.json({ message: "Profile updated.", user: sanitizeUser(updatedUser) });
  } catch (err) {
    console.error("UpdateProfile error:", err);
    return res.status(500).json({ message: "Failed to update profile." });
  }
}

async function recoverPassword(req, res) {
  try {
    const { email, phone, newPassword } = req.body;
    if (!email || !newPassword) {
      return res.status(400).json({ message: "Email and new password are required." });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters." });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = db.isSupabase()
      ? await sb.findUserByEmail(normalizedEmail)
      : (await db.query("SELECT * FROM users WHERE email = ?", [normalizedEmail]))[0][0];

    if (!user) {
      return res.status(404).json({ message: "No account found with that email." });
    }

    if (user.phone && phone && user.phone.trim() !== String(phone).trim()) {
      return res.status(403).json({ message: "Phone number verification failed." });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    if (db.isSupabase()) {
      await sb.updateUser(user.id, { password: hashed });
    } else {
      await db.query("UPDATE users SET password = ? WHERE id = ?", [hashed, user.id]);
    }

    return res.json({ message: "Password has been reset successfully. You may now log in." });
  } catch (err) {
    console.error("RecoverPassword error:", err);
    return res.status(500).json({ message: "Password recovery failed." });
  }
}

module.exports = { register, login, getMe, updateProfile, recoverPassword };
