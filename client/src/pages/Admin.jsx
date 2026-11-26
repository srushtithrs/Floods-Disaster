import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import {
  Activity,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users
} from "lucide-react";
import api from "../services/api";
import StatCard from "../components/StatCard";
import EmergencyCard from "../components/EmergencyCard";

const COLORS = ["#f97316", "#ef4444", "#38bdf8", "#10b981", "#eab308", "#a855f7"];

export default function Admin() {
  const [analytics, setAnalytics] = useState(null);
  const [emergencies, setEmergencies] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [recommendations, setRecommendations] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [toast, setToast] = useState("");

  const loadAll = async () => {
    try {
      const [anRes, emRes, volRes] = await Promise.all([
        api.get("/admin/analytics"),
        api.get("/emergency"),
        api.get("/volunteers")
      ]);
      setAnalytics(anRes.data);
      setEmergencies(emRes.data.emergencies || []);
      setVolunteers(volRes.data.volunteers || []);
    } catch {}
  };

  useEffect(() => {
    loadAll();
  }, []);

  const updateEmergency = async (id, status) => {
    await api.put(`/emergency/${id}/status`, { status });
    setToast(`Emergency #${id} updated to ${status}.`);
    loadAll();
  };

  const openRecommendations = async (reqItem) => {
    setSelectedRequest(reqItem);
    const res = await api.get(`/volunteers/recommend/${reqItem.id}`);
    setRecommendations(res.data.recommendations || []);
  };

  const assignVolunteer = async (volunteerId) => {
    if (!selectedRequest) return;
    const res = await api.post("/tasks/assign", {
      request_id: selectedRequest.id,
      volunteer_id: volunteerId
    });
    setToast(res.data.message);
    setSelectedRequest(null);
    setRecommendations(null);
    loadAll();
  };

  const toggleVerifyVolunteer = async (vol) => {
    await api.put(`/volunteers/${vol.id}`, { verified: !vol.verified });
    loadAll();
  };

  const stats = analytics?.stats || {};
  const charts = analytics?.charts || {};

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
            Centralized Disaster Command
          </span>
          <h1 className="text-3xl font-display font-bold text-white mt-1">
            Admin Analytics & Dispatch Center
          </h1>
          <p className="text-sm text-slate-400">
            Live database metrics, AI triage verification, smart volunteer assignment, and resource analytics.
          </p>
        </div>

        {toast && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
            {toast}
          </div>
        )}

        {/* KPI Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Active Emergencies" value={stats.activeEmergencies ?? 0} subtitle={`${stats.totalAffectedPeople ?? 0} people affected`} icon={AlertTriangle} accent="red" />
          <StatCard title="Verified Volunteers" value={`${stats.verifiedVolunteers ?? 0} / ${stats.totalVolunteers ?? 0}`} subtitle={`${stats.completedRescues ?? 0} rescues completed`} icon={Users} accent="orange" />
          <StatCard title="Total Funds Raised" value={`₹${Number(stats.totalDonationFunds || 0).toLocaleString()}`} subtitle={`${stats.totalDonationsCount ?? 0} total donations`} icon={HeartHandshake} accent="emerald" />
          <StatCard title="Available Stock Units" value={stats.availableResources ?? 0} subtitle={`${stats.activeReliefCamps ?? 0} active relief camps`} icon={Boxes} accent="sky" />
        </div>

        {/* 4 Recharts Analytics */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-3">
            <h3 className="text-sm font-display font-bold text-white">Emergency Requests by Category</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.requestsByCategory || []}
                    dataKey="value"
                    nameKey="name"
                    outerRadius={82}
                    label={({ name, value }) => `${name} (${value})`}
                  >
                    {(charts.requestsByCategory || []).map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-3">
            <h3 className="text-sm font-display font-bold text-white">Emergency Requests Over Time</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={charts.requestsOverTime || []}>
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="total" stroke="#f97316" strokeWidth={2.5} name="Total SOS" />
                  <Line type="monotone" dataKey="critical" stroke="#ef4444" strokeWidth={2} name="Critical" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-3">
            <h3 className="text-sm font-display font-bold text-white">Volunteer Task Distribution</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.volunteerTaskDistribution || []}>
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="completed" fill="#10b981" radius={[6, 6, 0, 0]} name="Completed" />
                  <Bar dataKey="active" fill="#f97316" radius={[6, 6, 0, 0]} name="Active" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-3">
            <h3 className="text-sm font-display font-bold text-white">Resource Stock Utilization (Donut)</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.resourceUtilization || []}
                    dataKey="quantity"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={82}
                    label={({ name, quantity }) => `${name}: ${quantity}`}
                  >
                    {(charts.resourceUtilization || []).map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Smart Volunteer Match Modal/Panel */}
        {selectedRequest && recommendations && (
          <div className="rounded-2xl border border-orange-500/40 bg-[#0F1930] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-orange-400" />
                Smart Volunteer Match for #{selectedRequest.id} ({selectedRequest.emergency_type})
              </h3>
              <button
                onClick={() => {
                  setSelectedRequest(null);
                  setRecommendations(null);
                }}
                className="text-xs text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="grid md:grid-cols-3 gap-3">
              {recommendations.map((v) => (
                <div
                  key={v.id}
                  className="rounded-xl border border-slate-700 bg-slate-900/90 p-4 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-sm">{v.name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300 font-bold">
                      {v.matchScore}% Match
                    </span>
                  </div>
                  <p className="text-slate-300">Skills: {v.skills}</p>
                  <p className="text-slate-400">
                    Distance: {v.distanceKm !== null ? `${v.distanceKm} km` : "N/A"} • Active tasks: {v.active_tasks}
                  </p>
                  <button
                    onClick={() => assignVolunteer(v.id)}
                    className="w-full py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold"
                  >
                    Assign Rescue Task
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Emergency Dispatch Queue */}
        <div className="space-y-4">
          <h2 className="text-xl font-display font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-orange-400" /> SOS Verification & Dispatch Queue
          </h2>
          <div className="grid lg:grid-cols-2 gap-4">
            {emergencies.map((em) => (
              <EmergencyCard
                key={em.id}
                emergency={em}
                actions={
                  <>
                    {em.status === "pending" && (
                      <button
                        onClick={() => updateEmergency(em.id, "verified")}
                        className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verify SOS
                      </button>
                    )}
                    {["pending", "verified"].includes(em.status) && (
                      <button
                        onClick={() => openRecommendations(em)}
                        className="px-3 py-1.5 rounded-lg bg-orange-500 text-slate-950 font-bold text-xs inline-flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Smart Assign Volunteer
                      </button>
                    )}
                    {em.status !== "completed" && em.status !== "rejected" && (
                      <button
                        onClick={() => updateEmergency(em.id, "completed")}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 font-semibold text-xs"
                      >
                        Mark Resolved
                      </button>
                    )}
                  </>
                }
              />
            ))}
          </div>
        </div>

        {/* Volunteer Verification Directory */}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6 space-y-4">
          <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" /> Volunteer Verification Roster
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {volunteers.map((v) => (
              <div key={v.id} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-sm">{v.name}</span>
                  <span className={v.verified ? "text-emerald-400 font-bold" : "text-amber-400 font-bold"}>
                    {v.verified ? "Verified" : "Unverified"}
                  </span>
                </div>
                <p className="text-slate-300">{v.skills}</p>
                <button
                  onClick={() => toggleVerifyVolunteer(v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
                >
                  <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                  {v.verified ? "Revoke Verification" : "Verify Volunteer"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
