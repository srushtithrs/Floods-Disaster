import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BellRing,
  Boxes,
  CheckCircle2,
  ClipboardList,
  HeartHandshake,
  MapPin,
  MessageSquare,
  Save,
  ShieldCheck,
  Sparkles,
  User,
  Users
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import DashboardMapWidget from "../components/dashboard/DashboardMapWidget";

const CHART_COLORS = ["#2563eb", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444"];

const STATUS_BADGE = {
  pending: "bg-slate-100 text-slate-700",
  verified: "bg-blue-100 text-blue-700",
  assigned: "bg-indigo-100 text-indigo-700",
  in_progress: "bg-amber-100 text-amber-800",
  completed: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-slate-200 text-slate-600",
  rejected: "bg-red-100 text-red-700"
};

const PRIORITY_BADGE = {
  critical: "bg-red-100 text-red-700 border-red-200",
  high: "bg-blue-100 text-blue-700 border-blue-200",
  medium: "bg-sky-100 text-sky-700 border-sky-200",
  low: "bg-slate-100 text-slate-700 border-slate-200"
};

function WhiteStatCard({ title, value, subtitle, icon: Icon, tone = "blue" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-600 border-blue-100",
    sky: "bg-sky-50 text-sky-600 border-sky-100",
    emerald: "bg-emerald-50 text-emerald-600 border-emerald-100",
    red: "bg-red-50 text-red-600 border-red-100"
  };

  return (
    <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm hover:shadow-md transition flex items-start justify-between gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
        <p className="mt-2 text-2xl sm:text-3xl font-display font-bold text-slate-900">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`p-3 rounded-xl border ${tones[tone] || tones.blue}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user, socket, refreshUser } = useAuth();
  const [myRequests, setMyRequests] = useState([]);
  const [liveAlerts, setLiveAlerts] = useState([]);
  const [mapData, setMapData] = useState({ emergencies: [], camps: [], hazards: [] });
  const [resources, setResources] = useState([]);
  const [messages, setMessages] = useState([]);
  const [donations, setDonations] = useState([]);
  const [donationSummary, setDonationSummary] = useState({ total_funds: 0, total_donations: 0 });
  const [tasks, setTasks] = useState([]);
  const [adminStats, setAdminStats] = useState(null);

  const [profile, setProfile] = useState({ name: user?.name || "", phone: user?.phone || "" });
  const [savedMsg, setSavedMsg] = useState("");

  const loadDashboard = async () => {
    try {
      const requests = [
        api.get("/emergency?mine=true"),
        api.get("/emergency"),
        api.get("/map"),
        api.get("/resources"),
        api.get("/messages?roomId=group:coordination"),
        api.get("/donations")
      ];

      if (user?.role === "volunteer" || user?.role === "admin") {
        requests.push(api.get("/tasks"));
      }
      if (user?.role === "admin") {
        requests.push(api.get("/admin/analytics"));
      }

      const results = await Promise.allSettled(requests);

      if (results[0].status === "fulfilled") setMyRequests(results[0].value.data.emergencies || []);
      if (results[1].status === "fulfilled") setLiveAlerts(results[1].value.data.emergencies || []);
      if (results[2].status === "fulfilled") setMapData(results[2].value.data);
      if (results[3].status === "fulfilled") setResources(results[3].value.data.resources || []);
      if (results[4].status === "fulfilled") setMessages((results[4].value.data.messages || []).slice(-5));
      if (results[5].status === "fulfilled") {
        setDonations(results[5].value.data.donations || []);
        setDonationSummary(results[5].value.data.summary || { total_funds: 0, total_donations: 0 });
      }
      if (results[6]?.status === "fulfilled") {
        setTasks(results[6].value.data.tasks || []);
      }
      if (results[7]?.status === "fulfilled") {
        setAdminStats(results[7].value.data);
      }
    } catch {}
  };

  useEffect(() => {
    if (user) {
      setProfile({ name: user.name || "", phone: user.phone || "" });
      loadDashboard();
    }
  }, [user]);

  useEffect(() => {
    if (!socket) return;
    const onNewMsg = (msg) => {
      if (msg.room_id === "group:coordination") {
        setMessages((prev) => [...prev.slice(-4), msg]);
      }
    };
    const onUpdate = () => loadDashboard();

    socket.on("chat:message", onNewMsg);
    socket.on("emergency:new", onUpdate);
    socket.on("emergency:updated", onUpdate);
    return () => {
      socket.off("chat:message", onNewMsg);
      socket.off("emergency:new", onUpdate);
      socket.off("emergency:updated", onUpdate);
    };
  }, [socket]);

  const handleCancel = async (id) => {
    await api.put(`/emergency/${id}/status`, { status: "cancelled" });
    loadDashboard();
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavedMsg("");
    await api.put("/auth/profile", profile);
    await refreshUser();
    setSavedMsg("Profile updated.");
  };

  const activeAlertsCount = liveAlerts.filter(
    (e) => !["completed", "cancelled", "rejected"].includes(e.status)
  ).length;
  const shortageItems = resources.filter((r) => r.riskLevel !== "healthy");

  const statusChartData = useMemo(() => {
    const counts = {};
    for (const item of liveAlerts) {
      const key = String(item.status || "pending").replace("_", " ");
      counts[key] = (counts[key] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [liveAlerts]);

  const categoryChartData = useMemo(() => {
    const counts = {};
    for (const item of liveAlerts) {
      counts[item.emergency_type] = (counts[item.emergency_type] || 0) + 1;
    }
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [liveAlerts]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/50 to-white text-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
        {/* White + Blue Command Header */}
        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-700 via-blue-600 to-sky-600 p-6 sm:p-7 text-white shadow-lg shadow-blue-600/15 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="uppercase tracking-wider">{user?.role} Command Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold">
              Welcome back, {user?.name}
            </h1>
            <p className="text-sm text-blue-100">
              Real-time disaster coordination, live telemetry map, relief inventory, and role actions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/sos"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-red-600 hover:bg-blue-50 font-bold text-xs sm:text-sm shadow transition"
            >
              <AlertTriangle className="w-4 h-4" /> Submit SOS
            </Link>
            <Link
              to="/map"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-900/40 hover:bg-blue-900/60 border border-white/25 text-white font-semibold text-xs sm:text-sm transition"
            >
              <MapPin className="w-4 h-4" /> Live Map
            </Link>
            <Link
              to="/messages"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-900/40 hover:bg-blue-900/60 border border-white/25 text-white font-semibold text-xs sm:text-sm transition"
            >
              <MessageSquare className="w-4 h-4" /> Chat
            </Link>
          </div>
        </div>

        {/* Active Hazard Banner */}
        {mapData.hazards?.length > 0 && (
          <div className="rounded-2xl border border-blue-200 bg-white px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                <BellRing className="w-4 h-4" />
              </div>
              <div className="text-xs sm:text-sm">
                <span className="font-bold text-slate-900">Active Advisory: </span>
                <span className="text-slate-600">
                  {mapData.hazards[0].title} — {mapData.hazards[0].advisory}
                </span>
              </div>
            </div>
            <Link to="/map" className="text-xs font-bold text-blue-600 hover:underline shrink-0">
              View All {mapData.hazards.length} Advisories →
            </Link>
          </div>
        )}

        {/* Role-Adaptive KPI Strip */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <WhiteStatCard
            title="Active Incidents"
            value={activeAlertsCount}
            subtitle={`${liveAlerts.length} total tracked alerts`}
            icon={Activity}
            tone="red"
          />
          {user?.role === "volunteer" ? (
            <WhiteStatCard
              title="My Rescue Tasks"
              value={tasks.length}
              subtitle={`${tasks.filter((t) => t.task_status === "completed").length} completed`}
              icon={ClipboardList}
              tone="blue"
            />
          ) : (
            <WhiteStatCard
              title="My SOS Requests"
              value={myRequests.length}
              subtitle={`${myRequests.filter((r) => r.status === "completed").length} resolved`}
              icon={AlertTriangle}
              tone="blue"
            />
          )}
          <WhiteStatCard
            title="Relief Funds Raised"
            value={`₹${Number(donationSummary.total_funds || 0).toLocaleString()}`}
            subtitle={`${donationSummary.total_donations || 0} verified donations`}
            icon={HeartHandshake}
            tone="emerald"
          />
          <WhiteStatCard
            title="Safe Zones & Stock"
            value={`${mapData.camps?.length || 0} Shelters`}
            subtitle={
              shortageItems.length > 0
                ? `${shortageItems.length} resource alert(s)`
                : "All stock levels healthy"
            }
            icon={Boxes}
            tone="sky"
          />
        </div>

        {/* Command Center Row: Interactive Map + Charts */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <DashboardMapWidget
              emergencies={mapData.emergencies}
              camps={mapData.camps}
              hazards={mapData.hazards}
            />
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-display font-bold text-slate-900">
                  Live Incident Breakdown
                </h3>
                <p className="text-xs text-slate-500">By disaster category & operational status</p>
              </div>
              <Sparkles className="w-4 h-4 text-blue-600" />
            </div>

            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData}>
                  <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} name="Reports" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 items-center">
              <div className="h-24">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusChartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={22}
                      outerRadius={38}
                    >
                      {statusChartData.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1 text-xs">
                {statusChartData.slice(0, 4).map((s, idx) => (
                  <div key={s.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 capitalize text-slate-600">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ background: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      {s.name}
                    </span>
                    <span className="font-bold text-slate-900">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Role-Adaptive Operations + Recent Messages & Stock Summary */}
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Primary Role-Adaptive Panel */}
          <div className="lg:col-span-7 space-y-5">
            {user?.role === "volunteer" && (
              <div className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-display font-bold text-slate-900 flex items-center gap-2">
                    <Users className="w-5 h-5 text-blue-600" /> Assigned Rescue Missions
                  </h2>
                  <Link to="/volunteer" className="text-xs font-bold text-blue-600 hover:underline">
                    Manage All Tasks →
                  </Link>
                </div>
                {tasks.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No tasks assigned yet. Visit the Volunteer Hub to toggle availability.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {tasks.slice(0, 3).map((t) => (
                      <div
                        key={t.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {t.emergency_type} • <span className="text-blue-600 uppercase text-xs">{t.priority}</span>
                          </p>
                          <p className="text-xs text-slate-600">{t.address || t.description?.slice(0, 75)}</p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-blue-100 text-blue-700 text-xs font-semibold capitalize">
                          {t.task_status.replace("_", " ")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {user?.role === "donor" && (
              <div className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-display font-bold text-slate-900 flex items-center gap-2">
                    <HeartHandshake className="w-5 h-5 text-emerald-600" /> My Recent Contributions
                  </h2>
                  <Link to="/donations" className="text-xs font-bold text-blue-600 hover:underline">
                    Donate More →
                  </Link>
                </div>
                {donations.length === 0 ? (
                  <p className="text-sm text-slate-500">You have not made a donation yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {donations.slice(0, 4).map((d) => (
                      <div
                        key={d.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900">{d.donation_type} — {d.item_name}</p>
                          <p className="text-slate-500 font-mono">{d.receipt_code}</p>
                        </div>
                        <span className="font-bold text-emerald-700">
                          {d.donation_type === "Money" ? `₹${d.amount}` : `${d.quantity} ${d.unit}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {user?.role === "admin" && adminStats && (
              <div className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-display font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-blue-600" /> Admin Command Snapshot
                  </h2>
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                  >
                    Open Full Admin Center <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-blue-50 p-3">
                    <p className="text-xl font-bold text-blue-700">{adminStats.stats?.totalUsers}</p>
                    <p className="text-xs text-slate-600">Total Users</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <p className="text-xl font-bold text-emerald-700">
                      {adminStats.stats?.verifiedVolunteers}
                    </p>
                    <p className="text-xs text-slate-600">Verified Volunteers</p>
                  </div>
                  <div className="rounded-xl bg-sky-50 p-3">
                    <p className="text-xl font-bold text-sky-700">
                      {adminStats.stats?.completedRescues}
                    </p>
                    <p className="text-xs text-slate-600">Completed Rescues</p>
                  </div>
                </div>
              </div>
            )}

            {/* SOS Tracker (for all users, primary for Affected Citizens) */}
            <div className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-display font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-blue-600" /> My Emergency SOS Requests
                </h2>
                <Link to="/sos" className="text-xs font-bold text-blue-600 hover:underline">
                  + New SOS
                </Link>
              </div>

              {myRequests.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                  No SOS requests submitted from your account.
                </div>
              ) : (
                <div className="space-y-3">
                  {myRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase border ${
                              PRIORITY_BADGE[req.priority] || PRIORITY_BADGE.high
                            }`}
                          >
                            {req.priority}
                          </span>
                          <span className="font-bold text-slate-900 text-sm">
                            {req.emergency_type}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold capitalize ${
                            STATUS_BADGE[req.status] || STATUS_BADGE.pending
                          }`}
                        >
                          {String(req.status).replace("_", " ")}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{req.description}</p>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                        <span>
                          {req.people_count} affected • {req.address || "GPS Coordinates"}
                        </span>
                        {["pending", "verified"].includes(req.status) && (
                          <button
                            onClick={() => handleCancel(req.id)}
                            className="text-red-600 hover:underline font-semibold"
                          >
                            Cancel Request
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Recent Messages, Resource Summary & Profile */}
          <div className="lg:col-span-5 space-y-5">
            {/* Recent Coordination Messages */}
            <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-blue-600" /> Recent Coordination Feed
                </h3>
                <Link to="/messages" className="text-xs font-bold text-blue-600 hover:underline">
                  Open Chat →
                </Link>
              </div>
              <div className="space-y-2">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-500">No recent channel messages.</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs">
                      <div className="flex items-center justify-between text-slate-500 mb-0.5">
                        <span className="font-bold text-slate-800">{m.sender_name}</span>
                        <span className="uppercase text-[10px] text-blue-600 font-semibold">
                          {m.sender_role}
                        </span>
                      </div>
                      <p className="text-slate-600">{m.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Relief Stock & Shortage Summary */}
            <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
                  <Boxes className="w-4 h-4 text-blue-600" /> Relief Inventory Summary
                </h3>
                <Link to="/resources" className="text-xs font-bold text-blue-600 hover:underline">
                  Full Inventory →
                </Link>
              </div>
              <div className="space-y-2">
                {resources.slice(0, 4).map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between text-xs rounded-xl bg-slate-50 px-3.5 py-2.5 border border-slate-100"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{r.resource_name}</p>
                      <p className="text-[11px] text-slate-500">{r.location}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-900">
                        {r.quantity} {r.unit}
                      </p>
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          r.riskLevel === "critical"
                            ? "text-red-600"
                            : r.riskLevel === "warning"
                            ? "text-amber-600"
                            : "text-emerald-600"
                        }`}
                      >
                        {r.riskLevel}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Profile Settings */}
            <form
              onSubmit={handleProfileSave}
              className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm space-y-3.5"
            >
              <h3 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
                <User className="w-4 h-4 text-blue-600" /> Quick Profile Settings
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Name</label>
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Phone</label>
                  <input
                    type="text"
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
              {savedMsg && (
                <p className="text-xs text-emerald-600 flex items-center gap-1 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {savedMsg}
                </p>
              )}
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition"
              >
                <Save className="w-3.5 h-3.5" /> Save Changes
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
