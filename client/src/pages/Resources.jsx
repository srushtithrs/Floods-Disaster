import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  HeartHandshake,
  MapPin,
  PackageCheck,
  Plus,
  Search,
  ShieldAlert,
  TrendingDown,
  Truck
} from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import StatCard from "../components/StatCard";

export default function Resources() {
  const { user } = useAuth();
  const [resources, setResources] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [adjustments, setAdjustments] = useState({});
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");
  const [newItem, setNewItem] = useState({
    resource_name: "",
    category: "Food",
    quantity: 100,
    unit: "packets",
    min_threshold: 40,
    location: "Central Relief Hub"
  });

  const loadResources = async () => {
    try {
      const res = await api.get("/resources");
      setResources(res.data.resources || []);
      setTransactions(res.data.transactions || []);
    } catch {}
  };

  useEffect(() => {
    loadResources();
  }, []);

  const handleStockUpdate = async (id, transaction_type) => {
    const amount = Number(adjustments[id] || 10);
    const res = await api.put(`/resources/${id}`, {
      change_amount: amount,
      transaction_type,
      notes: `Coordinator ${transaction_type} of ${amount}`
    });
    setToast(res.data.message);
    setTimeout(() => setToast(""), 3500);
    loadResources();
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newItem.resource_name.trim()) return;
    const res = await api.post("/resources", newItem);
    setToast(res.data.message);
    setTimeout(() => setToast(""), 3500);
    setNewItem({ ...newItem, resource_name: "" });
    loadResources();
  };

  const categories = useMemo(() => {
    const set = new Set(resources.map((r) => r.category || "General"));
    return ["ALL", ...Array.from(set)];
  }, [resources]);

  const filteredResources = useMemo(() => {
    return resources.filter((r) => {
      const matchesCat = categoryFilter === "ALL" || r.category === categoryFilter;
      const matchesSearch =
        !search.trim() ||
        `${r.resource_name} ${r.category} ${r.location}`.toLowerCase().includes(search.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [resources, categoryFilter, search]);

  const totalUnits = resources.reduce((sum, r) => sum + Number(r.quantity || 0), 0);
  const shortageCount = resources.filter((r) => r.riskLevel !== "healthy").length;
  const healthyCount = resources.filter((r) => r.riskLevel === "healthy").length;
  const depotCount = new Set(resources.map((r) => r.location)).size;

  const chartData = useMemo(
    () =>
      resources.map((r) => ({
        name: r.resource_name,
        Available: Number(r.quantity || 0),
        EstimatedDemand: Number(r.estimatedDemand || 0)
      })),
    [resources]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
            <Truck className="w-4 h-4" /> Supply Chain &amp; Depot Logistics
          </span>
          <h1 className="text-3xl font-display font-bold text-white flex items-center gap-2 mt-1">
            Relief Resource Inventory &amp; AI Shortage Prediction
          </h1>
          <p className="text-sm text-slate-400">
            Real-time stock availability, active disaster demand forecasting, depot readiness, and full audit log.
          </p>
        </div>

        <Link
          to="/donations"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-emerald-500/20"
        >
          <HeartHandshake className="w-4 h-4" /> Contribute Supplies
        </Link>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2 resq-fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Stock Units" value={totalUnits.toLocaleString()} subtitle="Across all relief depots" icon={Boxes} accent="orange" />
        <StatCard title="Healthy Categories" value={healthyCount} subtitle="Above minimum threshold" icon={PackageCheck} accent="emerald" />
        <StatCard title="Shortage Alerts" value={shortageCount} subtitle="Predicted demand pressure" icon={AlertTriangle} accent="red" />
        <StatCard title="Active Relief Depots" value={depotCount} subtitle="Verified distribution hubs" icon={MapPin} accent="sky" />
      </div>

      {/* Stock vs Demand Chart + Depot Readiness */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#10243B]/75 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-display font-bold text-white">
                Available Stock vs. Estimated Emergency Demand
              </h2>
              <p className="text-xs text-slate-400">
                Forecasted from active people-affected reports in the database
              </p>
            </div>
            <ShieldAlert className="w-5 h-5 text-[#FF6B35]" />
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#071426",
                    borderColor: "rgba(255,255,255,0.15)",
                    borderRadius: "12px",
                    fontSize: "12px"
                  }}
                />
                <Bar dataKey="Available" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="EstimatedDemand" fill="#FF6B35" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#10243B]/75 p-6 space-y-4">
          <h2 className="text-base font-display font-bold text-white">
            Priority Restock &amp; Threshold Health
          </h2>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {resources.map((r) => {
              const target = Math.max(Number(r.min_threshold || 50) * 2, Number(r.quantity || 1));
              const pct = Math.min(100, Math.round((Number(r.quantity || 0) / target) * 100));
              const barColor =
                r.riskLevel === "critical"
                  ? "bg-red-500"
                  : r.riskLevel === "warning"
                  ? "bg-amber-400"
                  : "bg-emerald-500";

              return (
                <div
                  key={`prog-${r.id}`}
                  className="rounded-xl border border-white/10 bg-[#071426]/75 p-3 space-y-2 hover:border-[#FF6B35]/40 transition"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{r.resource_name}</span>
                    <span className="text-slate-300">
                      {r.quantity} {r.unit} (Min: {r.min_threshold})
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-2xl border border-white/10 bg-[#10243B]/60 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                categoryFilter === cat
                  ? "bg-[#FF6B35] border-[#FF6B35] text-white shadow"
                  : "bg-[#071426] border-white/10 text-slate-300 hover:border-white/25"
              }`}
            >
              {cat === "ALL" ? "All Categories" : cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search resource or hub..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#071426] border border-white/15 text-xs text-white focus:border-[#FF6B35] focus:outline-none"
          />
        </div>
      </div>

      {/* Resource Table */}
      <div className="rounded-2xl border border-white/10 bg-[#10243B]/75 p-6 overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="text-slate-400 border-b border-white/10 text-xs uppercase">
            <tr>
              <th className="py-3 pr-4">Resource</th>
              <th className="py-3 pr-4">Depot Location</th>
              <th className="py-3 pr-4">Available</th>
              <th className="py-3 pr-4">Est. Demand</th>
              <th className="py-3 pr-4">Risk Status</th>
              {user?.role === "admin" && <th className="py-3">Stock Controls</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {filteredResources.map((r) => (
              <tr key={r.id} className="hover:bg-white/[0.03] transition">
                <td className="py-3.5 pr-4">
                  <p className="font-semibold text-white">{r.resource_name}</p>
                  <p className="text-xs text-slate-400">{r.category}</p>
                </td>
                <td className="py-3.5 pr-4 text-slate-300 text-xs">{r.location}</td>
                <td className="py-3.5 pr-4 font-bold text-white">
                  {r.quantity} <span className="font-normal text-slate-400">{r.unit}</span>
                </td>
                <td className="py-3.5 pr-4 text-slate-300">
                  {r.estimatedDemand} {r.unit}
                </td>
                <td className="py-3.5 pr-4">
                  {r.riskLevel === "critical" ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500/15 text-red-400 text-xs font-bold animate-pulse">
                      <AlertTriangle className="w-3.5 h-3.5" /> Critical Shortage
                    </span>
                  ) : r.riskLevel === "warning" ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 text-xs font-bold">
                      <TrendingDown className="w-3.5 h-3.5" /> Low Stock Warning
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-bold">
                      Healthy
                    </span>
                  )}
                </td>
                {user?.role === "admin" && (
                  <td className="py-3.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        value={adjustments[r.id] ?? 10}
                        onChange={(e) => setAdjustments({ ...adjustments, [r.id]: e.target.value })}
                        className="w-16 px-2 py-1 rounded-lg bg-[#071426] border border-white/15 text-xs text-white"
                      />
                      <button
                        onClick={() => handleStockUpdate(r.id, "received")}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-xs font-semibold"
                      >
                        + Receive
                      </button>
                      <button
                        onClick={() => handleStockUpdate(r.id, "distributed")}
                        className="px-2.5 py-1 rounded-lg bg-[#FF6B35]/20 text-[#FF6B35] hover:bg-[#FF6B35]/30 text-xs font-semibold"
                      >
                        - Dispatch
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Item + Audit Trail */}
      <div className="grid lg:grid-cols-12 gap-6">
        {user?.role === "admin" && (
          <form
            onSubmit={handleCreate}
            className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#10243B]/75 p-6 space-y-3"
          >
            <h2 className="text-base font-display font-bold text-white flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#FF6B35]" /> Add New Relief Item
            </h2>
            <input
              type="text"
              required
              value={newItem.resource_name}
              onChange={(e) => setNewItem({ ...newItem, resource_name: e.target.value })}
              placeholder="Resource Name (e.g., Solar Lanterns)"
              className="w-full px-3.5 py-2 rounded-xl bg-[#071426] border border-white/15 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={newItem.category}
                onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                placeholder="Category"
                className="px-3.5 py-2 rounded-xl bg-[#071426] border border-white/15 text-xs text-white"
              />
              <input
                type="number"
                value={newItem.quantity}
                onChange={(e) => setNewItem({ ...newItem, quantity: Number(e.target.value) })}
                placeholder="Initial Quantity"
                className="px-3.5 py-2 rounded-xl bg-[#071426] border border-white/15 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={newItem.unit}
                onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
                placeholder="Unit"
                className="px-3.5 py-2 rounded-xl bg-[#071426] border border-white/15 text-xs text-white"
              />
              <input
                type="text"
                value={newItem.location}
                onChange={(e) => setNewItem({ ...newItem, location: e.target.value })}
                placeholder="Depot Location"
                className="px-3.5 py-2 rounded-xl bg-[#071426] border border-white/15 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#FF6B35] hover:bg-[#ff7e4f] text-white font-bold text-xs transition"
            >
              Add Resource Stock
            </button>
          </form>
        )}

        <div
          className={`${
            user?.role === "admin" ? "lg:col-span-7" : "lg:col-span-12"
          } rounded-2xl border border-white/10 bg-[#10243B]/75 p-6 space-y-3`}
        >
          <h2 className="text-base font-display font-bold text-white">Stock Transaction Audit History</h2>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between text-xs rounded-xl bg-[#071426]/80 border border-white/10 px-3.5 py-2.5"
              >
                <div>
                  <p className="font-semibold text-white">
                    {tx.resource_name} •{" "}
                    <span className={tx.change_amount >= 0 ? "text-emerald-400" : "text-[#FF6B35]"}>
                      {tx.change_amount >= 0 ? `+${tx.change_amount}` : tx.change_amount}
                    </span>
                  </p>
                  <p className="text-slate-400">{tx.notes}</p>
                </div>
                <span className="text-[11px] text-slate-400">
                  {new Date(tx.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
