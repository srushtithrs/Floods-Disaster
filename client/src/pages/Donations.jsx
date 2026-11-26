import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, HeartHandshake, Receipt } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import StatCard from "../components/StatCard";

const DONATION_TYPES = ["Money", "Food", "Water", "Medicine", "Clothing", "Shelter"];

export default function Donations() {
  const { user } = useAuth();
  const [donations, setDonations] = useState([]);
  const [summary, setSummary] = useState({ total_funds: 0, total_donations: 0 });
  const [form, setForm] = useState({
    donation_type: "Money",
    amount: 1000,
    item_name: "",
    quantity: 20,
    unit: "packets",
    notes: ""
  });
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState("");

  const loadDonations = async () => {
    if (!user) return;
    try {
      const res = await api.get("/donations");
      setDonations(res.data.donations || []);
      setSummary(res.data.summary || { total_funds: 0, total_donations: 0 });
    } catch {}
  };

  useEffect(() => {
    loadDonations();
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!user) {
      setError("Please sign in to submit a donation and generate your receipt.");
      return;
    }
    try {
      const res = await api.post("/donations", form);
      setReceipt(res.data.donation);
      loadDonations();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to record donation.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white flex items-center gap-2">
            <HeartHandshake className="w-6 h-6 text-emerald-400" />
            Relief Donation Center
          </h1>
          <p className="text-sm text-slate-400">
            Contribute funds, food, drinking water, medicines, or clothing with verified receipts.
          </p>
        </div>
        {!user && (
          <Link to="/login" className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
            Sign In to Donate →
          </Link>
        )}
      </div>

      {user && (
        <div className="grid sm:grid-cols-2 gap-4">
          <StatCard
            title="Total Relief Funds Raised"
            value={`₹${Number(summary.total_funds || 0).toLocaleString()}`}
            icon={HeartHandshake}
            accent="emerald"
          />
          <StatCard
            title="Total Verified Contributions"
            value={summary.total_donations || 0}
            icon={Receipt}
            accent="sky"
          />
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1324] p-6 space-y-4"
        >
          <h2 className="text-lg font-display font-bold text-white">Make a Contribution</h2>
          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Contribution Type</label>
            <div className="grid grid-cols-3 gap-2">
              {DONATION_TYPES.map((dt) => (
                <button
                  key={dt}
                  type="button"
                  onClick={() => setForm({ ...form, donation_type: dt })}
                  className={`py-2 rounded-xl text-xs font-semibold border transition ${
                    form.donation_type === dt
                      ? "bg-emerald-500/20 border-emerald-500 text-emerald-300"
                      : "bg-slate-900 border-slate-700 text-slate-400"
                  }`}
                >
                  {dt}
                </button>
              ))}
            </div>
          </div>

          {form.donation_type === "Money" ? (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Amount (INR ₹)</label>
              <input
                type="number"
                min={50}
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Item Description</label>
                <input
                  type="text"
                  value={form.item_name}
                  onChange={(e) => setForm({ ...form, item_name: e.target.value })}
                  placeholder={`e.g., ${form.donation_type} supplies`}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Quantity</label>
                  <input
                    type="number"
                    min={1}
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Unit</label>
                  <input
                    type="text"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    placeholder="bottles / packets / kits"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">Notes / Target Relief Camp</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional instructions or drop-off details"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition"
          >
            Submit Donation & Generate Receipt
          </button>

          {receipt && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-1 text-xs">
              <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Official Receipt: {receipt.receipt_code}
              </p>
              <p className="text-slate-200">
                Type: {receipt.donation_type} •{" "}
                {receipt.donation_type === "Money"
                  ? `₹${receipt.amount}`
                  : `${receipt.quantity} ${receipt.unit} (${receipt.item_name})`}
              </p>
              <p className="text-slate-400">Status: {receipt.status}</p>
            </div>
          )}
        </form>

        {/* Donation History */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1324] p-6 space-y-4">
          <h2 className="text-lg font-display font-bold text-white">Donation & Distribution Ledger</h2>
          {!user ? (
            <p className="text-sm text-slate-400">Sign in to view your donation receipts and distribution status.</p>
          ) : donations.length === 0 ? (
            <p className="text-sm text-slate-400">No donations recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-3">Receipt</th>
                    <th className="py-2.5 pr-3">Type</th>
                    <th className="py-2.5 pr-3">Details</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {donations.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 pr-3 font-mono text-orange-300">{d.receipt_code}</td>
                      <td className="py-3 pr-3 font-semibold text-white">{d.donation_type}</td>
                      <td className="py-3 pr-3 text-slate-300">
                        {d.donation_type === "Money"
                          ? `₹${Number(d.amount).toLocaleString()}`
                          : `${d.quantity} ${d.unit} (${d.item_name})`}
                      </td>
                      <td className="py-3 pr-3">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 capitalize">
                          {d.status}
                        </span>
                      </td>
                      <td className="py-3 text-slate-400">
                        {new Date(d.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
