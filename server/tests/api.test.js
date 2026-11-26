const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const db = require("../config/db");
const { server } = require("../server");

let baseUrl = "";
let citizenToken = "";
let adminToken = "";
let volunteerToken = "";
let createdEmergencyId = null;
let assignedTaskId = null;

before(async () => {
  await db.testConnection();
  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function apiReq(path, { method = "GET", token = null, body = null } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  return { status: res.status, data };
}

describe("ResQLink Full-Stack API Integration Tests", () => {
  it("checks health endpoint", async () => {
    const res = await apiReq("/health");
    assert.equal(res.status, 200);
    assert.equal(res.data.ok, true);
  });

  it("prevents admin self-escalation during public registration", async () => {
    const email = `citizen_${Date.now()}@test.org`;
    const res = await apiReq("/auth/register", {
      method: "POST",
      body: {
        name: "Test Citizen",
        email,
        password: "Password123!",
        phone: "+91-9999999999",
        role: "admin"
      }
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.user.role, "affected");
    citizenToken = res.data.token;
  });

  it("rejects invalid password and logs in seeded admin & volunteer", async () => {
    const badLogin = await apiReq("/auth/login", {
      method: "POST",
      body: { email: "admin@resqlink.org", password: "WrongPassword" }
    });
    assert.equal(badLogin.status, 401);

    const adminLogin = await apiReq("/auth/login", {
      method: "POST",
      body: { email: "admin@resqlink.org", password: "Password123!" }
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, "admin");
    adminToken = adminLogin.data.token;

    const volLogin = await apiReq("/auth/login", {
      method: "POST",
      body: { email: "arjun.volunteer@resqlink.org", password: "Password123!" }
    });
    assert.equal(volLogin.status, 200);
    assert.equal(volLogin.data.user.role, "volunteer");
    volunteerToken = volLogin.data.token;
  });

  it("submits SOS request with AI emergency classification", async () => {
    const res = await apiReq("/emergency", {
      method: "POST",
      token: citizenToken,
      body: {
        emergency_type: "Flood",
        description: "Flood water has entered my house. Four people are trapped on the first floor.",
        latitude: 12.938,
        longitude: 77.665,
        address: "Bellandur Sector 4",
        people_count: 4
      }
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.emergency.priority, "critical");
    assert.equal(res.data.emergency.ai_classification.suggestedType, "Flood");
    assert.equal(res.data.emergency.ai_classification.extractedPeopleCount, 4);
    createdEmergencyId = res.data.emergency.id;

    const dupRes = await apiReq("/emergency/check-duplicate", {
      method: "POST",
      token: citizenToken,
      body: { latitude: 12.938, longitude: 77.665, emergency_type: "Flood" }
    });
    assert.equal(dupRes.status, 200);
    assert.ok(dupRes.data.duplicates.length >= 1);

    const nearbyPublic = await apiReq("/emergency/nearby-volunteers?lat=12.938&lng=77.665", {
      token: citizenToken
    });
    assert.equal(nearbyPublic.status, 200);
    assert.ok(nearbyPublic.data.volunteers.length >= 1);
    assert.equal(nearbyPublic.data.volunteers[0].phone, null);
  });

  it("restricts volunteer map positions to admin coordinators only", async () => {
    const publicMap = await apiReq("/map", { token: citizenToken });
    assert.equal(publicMap.status, 200);
    assert.equal(publicMap.data.volunteers.length, 0);

    const adminMap = await apiReq("/map", { token: adminToken });
    assert.equal(adminMap.status, 200);
    assert.ok(adminMap.data.volunteers.length >= 3);
  });

  it("runs full rescue workflow: verify -> smart match -> assign -> complete", async () => {
    const verifyRes = await apiReq(`/emergency/${createdEmergencyId}/status`, {
      method: "PUT",
      token: adminToken,
      body: { status: "verified" }
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.emergency.status, "verified");

    const recRes = await apiReq(`/volunteers/recommend/${createdEmergencyId}`, {
      token: adminToken
    });
    assert.equal(recRes.status, 200);
    assert.ok(recRes.data.recommendations.length > 0);
    const topVolunteer = recRes.data.recommendations.find((v) => v.email === "arjun.volunteer@resqlink.org") || recRes.data.recommendations[0];

    const assignRes = await apiReq("/tasks/assign", {
      method: "POST",
      token: adminToken,
      body: { request_id: createdEmergencyId, volunteer_id: topVolunteer.id }
    });
    assert.equal(assignRes.status, 201);
    assignedTaskId = assignRes.data.task.id;

    const completeRes = await apiReq(`/tasks/${assignedTaskId}/status`, {
      method: "PUT",
      token: volunteerToken,
      body: { task_status: "completed", completion_notes: "All 4 residents safely evacuated." }
    });
    assert.equal(completeRes.status, 200);
  });

  it("records donation receipt and updates resource inventory with audit trail", async () => {
    const donRes = await apiReq("/donations", {
      method: "POST",
      token: citizenToken,
      body: {
        donation_type: "Food",
        item_name: "Ready-to-eat meals",
        quantity: 25,
        unit: "packets",
        notes: "Test batch"
      }
    });
    assert.equal(donRes.status, 201);
    assert.ok(donRes.data.donation.receipt_code.startsWith("RQL-"));

    const resList = await apiReq("/resources");
    assert.equal(resList.status, 200);
    assert.ok(resList.data.resources.length >= 5);
    assert.ok(resList.data.transactions.length >= 5);
  });

  it("sends coordination message and loads admin analytics", async () => {
    const msgRes = await apiReq("/messages", {
      method: "POST",
      token: volunteerToken,
      body: { room_id: "group:coordination", message: "Rescue boat back at staging dock." }
    });
    assert.equal(msgRes.status, 201);

    const analyticsRes = await apiReq("/admin/analytics", { token: adminToken });
    assert.equal(analyticsRes.status, 200);
    assert.ok(analyticsRes.data.stats.totalUsers >= 7);
    assert.ok(analyticsRes.data.charts.requestsByCategory.length > 0);
  });
});
