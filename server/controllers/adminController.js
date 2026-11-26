const db = require("../config/db");
const sb = require("../services/supabaseRepo");
const { predictResourceShortages } = require("../services/aiService");

async function getAnalytics(req, res) {
  try {
    let totalUsers, emergencies, volunteers, donations, resources, camps, tasks;

    if (db.isSupabase()) {
      const raw = await sb.getAdminRawData();
      ({ totalUsers, emergencies, volunteers, donations, resources, camps, tasks } = raw);
    } else {
      const [usersCount] = await db.query("SELECT COUNT(*) AS count FROM users");
      totalUsers = Number(usersCount[0].count || 0);
      emergencies = (await db.query("SELECT * FROM emergency_requests ORDER BY created_at ASC"))[0];
      volunteers = (
        await db.query("SELECT v.*, u.name FROM volunteers v JOIN users u ON v.user_id = u.id")
      )[0];
      donations = (await db.query("SELECT * FROM donations"))[0];
      resources = (await db.query("SELECT * FROM resources"))[0];
      camps = (await db.query("SELECT * FROM relief_camps WHERE status = 'active'"))[0];
      tasks = (await db.query("SELECT * FROM rescue_tasks"))[0];
    }

    const activeEmergencies = emergencies.filter((e) => !["completed", "cancelled", "rejected"].includes(e.status));
    const completedRescues = emergencies.filter((e) => e.status === "completed").length;
    const totalAffectedPeople = emergencies.reduce((sum, e) => sum + Number(e.people_count || 0), 0);
    const totalDonationFunds = donations
      .filter((d) => d.donation_type === "Money")
      .reduce((sum, d) => sum + Number(d.amount || 0), 0);
    const totalResourceUnits = resources.reduce((sum, r) => sum + Number(r.quantity || 0), 0);

    const categoryCounts = {};
    for (const e of emergencies) {
      categoryCounts[e.emergency_type] = (categoryCounts[e.emergency_type] || 0) + 1;
    }
    const requestsByCategory = Object.entries(categoryCounts).map(([name, value]) => ({ name, value }));

    const dateCounts = {};
    for (const e of emergencies) {
      const dateStr = String(e.created_at || "").slice(0, 10) || new Date().toISOString().slice(0, 10);
      if (!dateCounts[dateStr]) {
        dateCounts[dateStr] = { date: dateStr, total: 0, critical: 0 };
      }
      dateCounts[dateStr].total += 1;
      if (e.priority === "critical") dateCounts[dateStr].critical += 1;
    }
    const requestsOverTime = Object.values(dateCounts).sort((a, b) => a.date.localeCompare(b.date));

    const volunteerTaskDistribution = volunteers.map((v) => {
      const assigned = tasks.filter((t) => t.volunteer_id === v.id && t.task_status !== "declined").length;
      return {
        name: v.name.split(" ")[0],
        completed: Number(v.completed_tasks || 0),
        active: assigned
      };
    });

    const resourceUtilization = resources.map((r) => ({
      name: r.resource_name,
      quantity: Number(r.quantity || 0),
      threshold: Number(r.min_threshold || 50)
    }));

    const shortagePredictions = predictResourceShortages(resources, activeEmergencies);

    return res.json({
      stats: {
        totalUsers,
        totalAffectedPeople,
        activeEmergencies: activeEmergencies.length,
        totalEmergencies: emergencies.length,
        verifiedVolunteers: volunteers.filter((v) => Boolean(v.verified)).length,
        totalVolunteers: volunteers.length,
        completedRescues,
        totalDonationFunds,
        totalDonationsCount: donations.length,
        availableResources: totalResourceUnits,
        activeReliefCamps: camps.length
      },
      charts: {
        requestsByCategory,
        requestsOverTime,
        volunteerTaskDistribution,
        resourceUtilization
      },
      shortagePredictions
    });
  } catch (err) {
    console.error("getAnalytics error:", err);
    return res.status(500).json({ message: "Failed to load admin analytics." });
  }
}

module.exports = { getAnalytics };
