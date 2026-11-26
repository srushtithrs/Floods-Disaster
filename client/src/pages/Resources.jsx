import { useEffect, useState } from "react";
import { AlertTriangle, Boxes, Plus, TrendingDown } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function Resources() {
  const { user } = useAuth();
  const [resources, setResources] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [adjustments, setAdjustments] = useState({});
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
    await api.put(`/resources/${id}`, {
      change_amount: amount,
      transaction_type,
      notes: `Coordinator ${transaction_type} of ${amount}`
    });
    loadResources();
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newItem.resource_name.trim()) return;
    await api.post("/resources", newItem);
    setNewItem({ ...newItem, resource_name: "" });
    loadResources();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-white flex items-center gap-2">
          <Boxes className="w-6 h-6 text-orange-400" />
          Relief Resource Inventory & AI Shortage Prediction
        </h1>
        <p className="text-sm text-slate-400">
          Real-time stock availability, demand forecasting against active emergencies, and full audit log.
        </p>
      </div>

      {/* Resource Table */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6 overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="text-slate-400 border-b border-slate-800 text-xs uppercase">
            <tr>
              <th className="py-3 pr-4">Resource</th>
              <th className="py-3 pr-4">Location</th>
              <th className="py-3 pr-4">Available</th>
              <th className="py-3 pr-4">Est. Demand</th>
              <th className="py-3 pr-4">Risk Status</th>
              {user?.role === "admin" && <th className="py-3">Stock Controls</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {resources.map((r) => (
              <tr key={r.id}>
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
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500/15 text-red-400 text-xs font-bold">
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
                        className="w-16 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      />
                      <button
                        onClick={() => handleStockUpdate(r.id, "received")}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-xs font-semibold"
                      >
                        + Receive
                      </button>
                      <button
                        onClick={() => handleStockUpdate(r.id, "distributed")}
                        className="px-2.5 py-1 rounded-lg bg-orange-500/20 text-orange-300 hover:bg-orange-500/30 text-xs font-semibold"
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

      <div className="grid lg:grid-cols-12 gap-6">
        {user?.role === "admin" && (
          <form
            onSubmit={handleCreate}
            className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1324] p-6 space-y-3"
          >
            <h2 className="text-base font-display font-bold text-white flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-orange-400" /> Add New Relief Item
            </h2>
            <input
              type="text"
              required
              value={newItem.resource_name}
              onChange={(e) => setNewItem({ ...newItem, resource_name: e.target.value })}
              placeholder="Resource Name (e.g., Solar Lanterns)"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={newItem.category}
                onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                placeholder="Category"
                className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              />
              <input
                type="number"
                value={newItem.quantity}
                onChange={(e) => setNewItem({ ...newItem, quantity: Number(e.target.value) })}
                placeholder="Initial Quantity"
                className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={newItem.unit}
                onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
                placeholder="Unit"
                className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              />
              <input
                type="text"
                value={newItem.location}
                onChange={(e) => setNewItem({ ...newItem, location: e.target.value })}
                placeholder="Depot Location"
                className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-orange-500 text-slate-950 font-bold text-xs"
            >
              Add Resource Stock
            </button>
          </form>
        )}

        <div
          className={`${
            user?.role === "admin" ? "lg:col-span-7" : "lg:col-span-12"
          } rounded-2xl border border-slate-800 bg-[#0B1324] p-6 space-y-3`}
        >
          <h2 className="text-base font-display font-bold text-white">Stock Transaction Audit History</h2>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between text-xs rounded-xl bg-slate-900/70 border border-slate-800 px-3.5 py-2.5"
              >
                <div>
                  <p className="font-semibold text-white">
                    {tx.resource_name} •{" "}
                    <span className={tx.change_amount >= 0 ? "text-emerald-400" : "text-orange-400"}>
                      {tx.change_amount >= 0 ? `+${tx.change_amount}` : tx.change_amount}
                    </span>
                  </p>
                  <p className="text-slate-400">{tx.notes}</p>
                </div>
                <span className="text-[11px] text-slate-500">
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
