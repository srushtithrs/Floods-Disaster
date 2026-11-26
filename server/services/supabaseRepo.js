const supabase = require("../config/supabase");

function unwrap(res) {
  if (res.error) throw new Error(res.error.message || "Supabase query error");
  return res.data;
}

function formatEmergency(row) {
  if (!row) return null;
  const { reporter, ...rest } = row;
  return {
    ...rest,
    reporter_name: reporter?.name || rest.reporter_name || null,
    reporter_phone: reporter?.phone || rest.reporter_phone || null
  };
}

// ---------- AUTH ----------
async function findUserByEmail(email) {
  return unwrap(
    await supabase.from("users").select("*").eq("email", email).maybeSingle()
  );
}

async function findUserById(id) {
  return unwrap(
    await supabase.from("users").select("*").eq("id", id).maybeSingle()
  );
}

async function createUser(payload) {
  return unwrap(
    await supabase.from("users").insert(payload).select("*").single()
  );
}

async function updateUser(id, fields) {
  return unwrap(
    await supabase.from("users").update(fields).eq("id", id).select("*").single()
  );
}

async function findVolunteerByUserId(userId) {
  return unwrap(
    await supabase.from("volunteers").select("*").eq("user_id", userId).maybeSingle()
  );
}

async function createVolunteer(payload) {
  return unwrap(
    await supabase.from("volunteers").insert(payload).select("*").single()
  );
}

// ---------- EMERGENCIES ----------
async function getEmergencies({ user, status, type, priority, mine }) {
  let query = supabase
    .from("emergency_requests")
    .select("*, reporter:users!user_id(name, phone)")
    .order("created_at", { ascending: false });

  if (status) query = query.eq("status", status);
  if (type) query = query.eq("emergency_type", type);
  if (priority) query = query.eq("priority", priority);

  const rows = unwrap(await query).map(formatEmergency);

  if (mine === "true" && user) {
    return rows.filter((r) => r.user_id === user.id);
  }
  if (!user || user.role === "affected" || user.role === "donor") {
    const publicStatuses = new Set(["verified", "assigned", "in_progress", "completed"]);
    return rows.filter((r) => publicStatuses.has(r.status) || (user && r.user_id === user.id));
  }
  return rows;
}

async function createEmergency(payload) {
  const created = unwrap(
    await supabase
      .from("emergency_requests")
      .insert(payload)
      .select("*, reporter:users!user_id(name, phone)")
      .single()
  );
  return formatEmergency(created);
}

async function getEmergencyById(id) {
  return unwrap(
    await supabase.from("emergency_requests").select("*").eq("id", id).maybeSingle()
  );
}

async function getActiveEmergenciesForDuplicateCheck() {
  return unwrap(
    await supabase
      .from("emergency_requests")
      .select("id, emergency_type, description, latitude, longitude, address, status, created_at")
      .not("status", "in", "(completed,cancelled,rejected)")
      .not("latitude", "is", null)
      .not("longitude", "is", null)
  );
}

async function getTasksForAssignments() {
  const rows = unwrap(
    await supabase
      .from("rescue_tasks")
      .select(`
        request_id, task_status, completion_notes, assigned_at,
        volunteer:volunteers!volunteer_id(
          skills,
          vuser:users!user_id(name, phone)
        )
      `)
      .neq("task_status", "declined")
      .order("assigned_at", { ascending: false })
  );

  return rows.map((r) => ({
    request_id: r.request_id,
    task_status: r.task_status,
    completion_notes: r.completion_notes,
    assigned_at: r.assigned_at,
    skills: r.volunteer?.skills || "",
    volunteer_name: r.volunteer?.vuser?.name || null,
    volunteer_phone: r.volunteer?.vuser?.phone || null
  }));
}

async function updateEmergency(id, fields) {
  const updated = unwrap(
    await supabase
      .from("emergency_requests")
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("*, reporter:users!user_id(name, phone)")
      .single()
  );
  return formatEmergency(updated);
}

// ---------- VOLUNTEERS & TASKS ----------
async function getVolunteers() {
  const [vols, activeTasks] = await Promise.all([
    supabase
      .from("volunteers")
      .select("*, user:users!user_id(name, email, phone)")
      .order("verified", { ascending: false })
      .order("availability", { ascending: false })
      .order("completed_tasks", { ascending: false }),
    supabase
      .from("rescue_tasks")
      .select("volunteer_id")
      .in("task_status", ["assigned", "in_progress"])
  ]);

  const volRows = unwrap(vols);
  const taskRows = unwrap(activeTasks);
  const countMap = new Map();
  for (const t of taskRows) {
    countMap.set(t.volunteer_id, (countMap.get(t.volunteer_id) || 0) + 1);
  }

  return volRows.map(({ user, ...v }) => ({
    ...v,
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    active_tasks: countMap.get(v.id) || 0
  }));
}

async function getVolunteerById(id) {
  return unwrap(
    await supabase
      .from("volunteers")
      .select("*, user:users!user_id(name, email, phone)")
      .eq("id", id)
      .maybeSingle()
  );
}

async function updateVolunteer(id, fields) {
  const updated = unwrap(
    await supabase
      .from("volunteers")
      .update(fields)
      .eq("id", id)
      .select("*, user:users!user_id(name, email, phone)")
      .single()
  );
  const { user, ...v } = updated;
  return { ...v, name: user?.name || "", email: user?.email || "", phone: user?.phone || "" };
}

async function getTasks(user) {
  const rows = unwrap(
    await supabase
      .from("rescue_tasks")
      .select(`
        *,
        emergency:emergency_requests!request_id(
          emergency_type, description, priority, address, latitude, longitude, people_count, contact_phone, status,
          reporter:users!user_id(name)
        ),
        volunteer:volunteers!volunteer_id(
          user_id,
          vuser:users!user_id(name)
        )
      `)
      .order("assigned_at", { ascending: false })
  );

  const formatted = rows.map(({ emergency, volunteer, ...t }) => ({
    ...t,
    emergency_type: emergency?.emergency_type,
    description: emergency?.description,
    priority: emergency?.priority,
    address: emergency?.address,
    latitude: emergency?.latitude,
    longitude: emergency?.longitude,
    people_count: emergency?.people_count,
    contact_phone: emergency?.contact_phone,
    request_status: emergency?.status,
    reporter_name: emergency?.reporter?.name || null,
    volunteer_user_id: volunteer?.user_id,
    volunteer_name: volunteer?.vuser?.name || null
  }));

  if (user?.role === "volunteer") {
    return formatted.filter((t) => t.volunteer_user_id === user.id);
  }
  return formatted;
}

async function findActiveTask(requestId, volunteerId) {
  return unwrap(
    await supabase
      .from("rescue_tasks")
      .select("*")
      .eq("request_id", requestId)
      .eq("volunteer_id", volunteerId)
      .in("task_status", ["assigned", "in_progress"])
  );
}

async function createTask(requestId, volunteerId) {
  const created = unwrap(
    await supabase
      .from("rescue_tasks")
      .insert({ request_id: requestId, volunteer_id: volunteerId, task_status: "assigned" })
      .select(`
        *,
        emergency:emergency_requests!request_id(emergency_type, description, priority, address, latitude, longitude, people_count),
        volunteer:volunteers!volunteer_id(user_id, vuser:users!user_id(name))
      `)
      .single()
  );

  await supabase
    .from("emergency_requests")
    .update({ status: "assigned", updated_at: new Date().toISOString() })
    .eq("id", requestId);

  const { emergency, volunteer, ...t } = created;
  return {
    ...t,
    ...emergency,
    volunteer_user_id: volunteer?.user_id,
    volunteer_name: volunteer?.vuser?.name || null
  };
}

async function getTaskById(id) {
  const row = unwrap(
    await supabase
      .from("rescue_tasks")
      .select("*, volunteer:volunteers!volunteer_id(user_id, completed_tasks)")
      .eq("id", id)
      .maybeSingle()
  );
  if (!row) return null;
  const { volunteer, ...t } = row;
  return {
    ...t,
    volunteer_user_id: volunteer?.user_id,
    volunteer_completed_tasks: volunteer?.completed_tasks || 0
  };
}

async function updateTaskStatus(task, task_status, completion_notes) {
  unwrap(
    await supabase
      .from("rescue_tasks")
      .update({
        task_status,
        completion_notes: completion_notes || task.completion_notes,
        updated_at: new Date().toISOString()
      })
      .eq("id", task.id)
  );

  if (task_status === "in_progress") {
    await supabase
      .from("emergency_requests")
      .update({ status: "in_progress", updated_at: new Date().toISOString() })
      .eq("id", task.request_id);
  } else if (task_status === "completed") {
    await supabase
      .from("emergency_requests")
      .update({ status: "completed", updated_at: new Date().toISOString() })
      .eq("id", task.request_id);
    await supabase
      .from("volunteers")
      .update({ completed_tasks: Number(task.volunteer_completed_tasks || 0) + 1 })
      .eq("id", task.volunteer_id);
  } else if (task_status === "declined") {
    await supabase
      .from("emergency_requests")
      .update({ status: "verified", updated_at: new Date().toISOString() })
      .eq("id", task.request_id);
  }
}

// ---------- DONATIONS ----------
async function getDonations(user) {
  let query = supabase
    .from("donations")
    .select("*, donor:users!donor_id(name, email)")
    .order("created_at", { ascending: false });

  if (user.role !== "admin") {
    query = query.eq("donor_id", user.id);
  }

  const [rowsRes, allSummaryRes] = await Promise.all([
    query,
    supabase.from("donations").select("amount, donation_type")
  ]);

  const donations = unwrap(rowsRes).map(({ donor, ...d }) => ({
    ...d,
    donor_name: donor?.name || null,
    donor_email: donor?.email || null
  }));

  const allDonations = unwrap(allSummaryRes);
  const total_funds = allDonations
    .filter((d) => d.donation_type === "Money")
    .reduce((sum, d) => sum + Number(d.amount || 0), 0);

  return {
    donations,
    summary: { total_funds, total_donations: allDonations.length }
  };
}

async function createDonation(donorId, payload) {
  const created = unwrap(
    await supabase
      .from("donations")
      .insert({ donor_id: donorId, ...payload })
      .select("*, donor:users!donor_id(name)")
      .single()
  );

  if (payload.donation_type !== "Money") {
    const allRes = unwrap(await supabase.from("resources").select("*"));
    const match = allRes.find(
      (r) => String(r.category || "").toLowerCase() === String(payload.donation_type).toLowerCase()
    );
    if (match) {
      await supabase
        .from("resources")
        .update({ quantity: Number(match.quantity) + Number(payload.quantity), updated_at: new Date().toISOString() })
        .eq("id", match.id);
      await supabase.from("resource_transactions").insert({
        resource_id: match.id,
        change_amount: Number(payload.quantity),
        transaction_type: "received",
        notes: `Donor contribution (${payload.receipt_code}): ${payload.item_name}`,
        performed_by: donorId
      });
    }
  }

  const { donor, ...d } = created;
  return { ...d, donor_name: donor?.name || null };
}

async function updateDonationStatus(id, status) {
  return unwrap(
    await supabase.from("donations").update({ status }).eq("id", id).select("*").maybeSingle()
  );
}

// ---------- RESOURCES ----------
async function getResourcesBundle() {
  const [resRows, emRows, txRows] = await Promise.all([
    supabase.from("resources").select("*").order("category", { ascending: true }).order("resource_name", { ascending: true }),
    supabase.from("emergency_requests").select("id, people_count, status").not("status", "in", "(completed,cancelled,rejected)"),
    supabase
      .from("resource_transactions")
      .select("*, resource:resources!resource_id(resource_name), actor:users!performed_by(name)")
      .order("created_at", { ascending: false })
      .limit(30)
  ]);

  const transactions = unwrap(txRows).map(({ resource, actor, ...t }) => ({
    ...t,
    resource_name: resource?.resource_name || null,
    performed_by_name: actor?.name || null
  }));

  return {
    resources: unwrap(resRows),
    activeRequests: unwrap(emRows),
    transactions
  };
}

async function createResource(userId, payload) {
  const created = unwrap(
    await supabase.from("resources").insert(payload).select("*").single()
  );
  if (payload.quantity > 0) {
    await supabase.from("resource_transactions").insert({
      resource_id: created.id,
      change_amount: payload.quantity,
      transaction_type: "received",
      notes: "Initial stock added",
      performed_by: userId
    });
  }
  return created;
}

async function getResourceById(id) {
  return unwrap(await supabase.from("resources").select("*").eq("id", id).maybeSingle());
}

async function updateResourceStock(id, userId, { nextQty, signedDelta, transaction_type, notes, location, min_threshold }) {
  const updateFields = {
    quantity: nextQty,
    updated_at: new Date().toISOString()
  };
  if (location) updateFields.location = location;
  if (min_threshold !== undefined) updateFields.min_threshold = Number(min_threshold);

  const updated = unwrap(
    await supabase.from("resources").update(updateFields).eq("id", id).select("*").single()
  );

  if (signedDelta !== 0) {
    await supabase.from("resource_transactions").insert({
      resource_id: Number(id),
      change_amount: signedDelta,
      transaction_type,
      notes: notes || `${transaction_type} update`,
      performed_by: userId
    });
  }
  return updated;
}

// ---------- MAP ----------
async function getMapData(user) {
  const [campsRes, hazardsRes, emRes] = await Promise.all([
    supabase.from("relief_camps").select("*").order("camp_name", { ascending: true }),
    supabase.from("hazard_zones").select("*").eq("active", true).order("created_at", { ascending: false }),
    supabase
      .from("emergency_requests")
      .select("id, user_id, emergency_type, description, priority, latitude, longitude, address, people_count, status, created_at")
      .not("latitude", "is", null)
      .not("longitude", "is", null)
  ]);

  let emergencies = unwrap(emRes);
  if (!user || (user.role !== "admin" && user.role !== "volunteer")) {
    const publicStatuses = new Set(["verified", "assigned", "in_progress", "completed"]);
    emergencies = emergencies.filter((e) => publicStatuses.has(e.status) || (user && e.user_id === user.id));
  }

  let volunteers = [];
  if (user && user.role === "admin") {
    const volRows = unwrap(
      await supabase
        .from("volunteers")
        .select("id, skills, availability, latitude, longitude, verified, user:users!user_id(name)")
        .not("latitude", "is", null)
        .not("longitude", "is", null)
    );
    volunteers = volRows.map(({ user: u, ...v }) => ({ ...v, name: u?.name || "" }));
  }

  return {
    camps: unwrap(campsRes),
    hazards: unwrap(hazardsRes),
    emergencies,
    volunteers
  };
}

async function createCamp(payload) {
  return unwrap(await supabase.from("relief_camps").insert(payload).select("*").single());
}

// ---------- MESSAGES ----------
async function getContacts(userId) {
  const [usersRes, unreadRes] = await Promise.all([
    supabase.from("users").select("id, name, role, phone, email").neq("id", userId).order("role").order("name"),
    supabase.from("messages").select("sender_id").eq("receiver_id", userId).eq("is_read", false)
  ]);

  const unreadMap = new Map();
  for (const r of unwrap(unreadRes)) {
    unreadMap.set(r.sender_id, (unreadMap.get(r.sender_id) || 0) + 1);
  }

  return unwrap(usersRes).map((u) => ({
    ...u,
    unread_count: unreadMap.get(u.id) || 0
  }));
}

async function getMessages(userId, { peerId, roomId }) {
  if (roomId) {
    const rows = unwrap(
      await supabase
        .from("messages")
        .select("*, sender:users!sender_id(name, role)")
        .eq("room_id", roomId)
        .order("created_at", { ascending: true })
    );
    return rows.map(({ sender, ...m }) => ({
      ...m,
      sender_name: sender?.name || null,
      sender_role: sender?.role || null
    }));
  }

  const targetId = Number(peerId);
  const rows = unwrap(
    await supabase
      .from("messages")
      .select("*, sender:users!sender_id(name, role)")
      .or(`and(sender_id.eq.${userId},receiver_id.eq.${targetId}),and(sender_id.eq.${targetId},receiver_id.eq.${userId})`)
      .order("created_at", { ascending: true })
  );

  await supabase
    .from("messages")
    .update({ is_read: true })
    .eq("sender_id", targetId)
    .eq("receiver_id", userId)
    .eq("is_read", false);

  return rows.map(({ sender, ...m }) => ({
    ...m,
    sender_name: sender?.name || null,
    sender_role: sender?.role || null
  }));
}

async function sendMessage(senderId, { receiver_id, room_id, message }) {
  const created = unwrap(
    await supabase
      .from("messages")
      .insert({
        sender_id: senderId,
        receiver_id: receiver_id ? Number(receiver_id) : null,
        room_id: room_id || null,
        message
      })
      .select("*, sender:users!sender_id(name, role)")
      .single()
  );
  const { sender, ...m } = created;
  return {
    ...m,
    sender_name: sender?.name || null,
    sender_role: sender?.role || null
  };
}

// ---------- ADMIN ANALYTICS ----------
async function getAdminRawData() {
  const [usersRes, emRes, volRes, donRes, resRes, campRes, taskRes] = await Promise.all([
    supabase.from("users").select("id", { count: "exact", head: true }),
    supabase.from("emergency_requests").select("*").order("created_at", { ascending: true }),
    supabase.from("volunteers").select("*, user:users!user_id(name)"),
    supabase.from("donations").select("*"),
    supabase.from("resources").select("*"),
    supabase.from("relief_camps").select("*").eq("status", "active"),
    supabase.from("rescue_tasks").select("*")
  ]);

  if (usersRes.error) throw new Error(usersRes.error.message);

  return {
    totalUsers: usersRes.count || 0,
    emergencies: unwrap(emRes),
    volunteers: unwrap(volRes).map(({ user, ...v }) => ({ ...v, name: user?.name || "" })),
    donations: unwrap(donRes),
    resources: unwrap(resRes),
    camps: unwrap(campRes),
    tasks: unwrap(taskRes)
  };
}

module.exports = {
  findUserByEmail,
  findUserById,
  createUser,
  updateUser,
  findVolunteerByUserId,
  createVolunteer,
  getEmergencies,
  createEmergency,
  getEmergencyById,
  getActiveEmergenciesForDuplicateCheck,
  getTasksForAssignments,
  updateEmergency,
  getVolunteers,
  getVolunteerById,
  updateVolunteer,
  getTasks,
  findActiveTask,
  createTask,
  getTaskById,
  updateTaskStatus,
  getDonations,
  createDonation,
  updateDonationStatus,
  getResourcesBundle,
  createResource,
  getResourceById,
  updateResourceStock,
  getMapData,
  createCamp,
  getContacts,
  getMessages,
  sendMessage,
  getAdminRawData
};
