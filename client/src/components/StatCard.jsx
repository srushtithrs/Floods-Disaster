export default function StatCard({ title, value, subtitle, icon: Icon, accent = "orange" }) {
  const accents = {
    orange: "text-orange-400 bg-orange-500/10 border-orange-500/20",
    red: "text-red-400 bg-red-500/10 border-red-500/20",
    emerald: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    sky: "text-sky-400 bg-sky-500/10 border-sky-500/20",
    amber: "text-amber-400 bg-amber-500/10 border-amber-500/20"
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 flex items-start justify-between gap-4 hover:border-slate-700 transition">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</p>
        <p className="mt-2 text-2xl sm:text-3xl font-display font-bold text-white">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`p-3 rounded-xl border ${accents[accent] || accents.orange}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
