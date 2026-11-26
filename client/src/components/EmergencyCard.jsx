import { Clock, MapPin, ShieldCheck, Sparkles, Truck, Users } from "lucide-react";

const PRIORITY_STYLES = {
  critical: "bg-red-500/15 text-red-400 border-red-500/40",
  high: "bg-orange-500/15 text-orange-400 border-orange-500/40",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  low: "bg-sky-500/15 text-sky-300 border-sky-500/40"
};

const STATUS_STYLES = {
  pending: "bg-slate-700/60 text-slate-200",
  verified: "bg-sky-500/20 text-sky-300",
  assigned: "bg-indigo-500/20 text-indigo-300",
  in_progress: "bg-amber-500/20 text-amber-300",
  completed: "bg-emerald-500/20 text-emerald-300",
  cancelled: "bg-slate-800 text-slate-400",
  rejected: "bg-red-500/20 text-red-300"
};

const TIMELINE_STEPS = [
  { key: "submitted", label: "Submitted" },
  { key: "pending", label: "Pending Verification" },
  { key: "verified", label: "Verified" },
  { key: "assigned", label: "Team Assigned" },
  { key: "in_progress", label: "Rescue In Progress" },
  { key: "completed", label: "Completed" }
];

export default function EmergencyCard({ emergency, actions, showTimeline = true }) {
  const ai = emergency.ai_classification;
  const team = emergency.assigned_team;
  const statusIndex = TIMELINE_STEPS.findIndex((s) => s.key === emergency.status);
  const activeStepIdx = statusIndex >= 0 ? statusIndex : emergency.status === "cancelled" ? -1 : 1;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#10243B]/75 p-5 space-y-3.5 hover:border-[#FF6B35]/40 transition">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase border ${
              PRIORITY_STYLES[emergency.priority] || PRIORITY_STYLES.high
            }`}
          >
            {emergency.priority}
          </span>
          <span className="text-base font-display font-bold text-white">
            {emergency.emergency_type}
          </span>
          <span className="text-xs text-slate-400">#{emergency.id}</span>
        </div>
        <span
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize ${
            STATUS_STYLES[emergency.status] || STATUS_STYLES.pending
          }`}
        >
          {String(emergency.status || "pending").replace("_", " ")}
        </span>
      </div>

      <p className="text-sm text-slate-200 leading-relaxed">{emergency.description}</p>

      {ai?.assistanceRequirements?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {ai.assistanceRequirements.map((reqTag) => (
            <span
              key={reqTag}
              className="px-2 py-0.5 rounded-md bg-[#071426] border border-white/10 text-[11px] text-sky-300"
            >
              {reqTag}
            </span>
          ))}
        </div>
      )}

      {ai?.medicalNeeds && (
        <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/25 rounded-lg px-3 py-1.5">
          Medical Needs: {ai.medicalNeeds}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[#FF6B35]" />
          {emergency.people_count || 1} affected
        </span>
        {(emergency.address || emergency.latitude) && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-sky-400" />
            {emergency.address ||
              `${Number(emergency.latitude).toFixed(4)}, ${Number(emergency.longitude).toFixed(4)}`}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-slate-400" />
          {new Date(emergency.created_at).toLocaleString()}
        </span>
      </div>

      {team && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs space-y-1">
          <div className="flex items-center justify-between text-emerald-300 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5" /> Assigned Rescue Team: {team.volunteer_name}
            </span>
            <span className="capitalize">{String(team.task_status || "").replace("_", " ")}</span>
          </div>
          {team.skills && <p className="text-slate-300">Skills: {team.skills}</p>}
          {team.volunteer_phone && (
            <p className="text-slate-200">
              Authorized Contact: <strong>{team.volunteer_phone}</strong>
            </p>
          )}
          {team.completion_notes && (
            <p className="text-emerald-200">Update: {team.completion_notes}</p>
          )}
        </div>
      )}

      {ai && (
        <div className="rounded-xl border border-[#FF6B35]/25 bg-[#FF6B35]/5 px-3.5 py-2.5 text-xs space-y-1">
          <div className="flex items-center gap-1.5 text-[#FF6B35] font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              AI Triage: {ai.suggestedPriority?.toUpperCase()} ({Math.round((ai.confidence || 0.85) * 100)}% confidence)
            </span>
          </div>
          <p className="text-slate-300">{ai.suggestedAction}</p>
        </div>
      )}

      {showTimeline && activeStepIdx >= 0 && (
        <div className="pt-1">
          <div className="grid grid-cols-6 gap-1">
            {TIMELINE_STEPS.map((step, idx) => (
              <div key={step.key} className="space-y-1">
                <div
                  className={`h-1.5 rounded-full ${
                    idx <= activeStepIdx ? "bg-[#FF6B35]" : "bg-slate-800"
                  }`}
                />
                <p
                  className={`text-[9px] text-center leading-tight ${
                    idx <= activeStepIdx ? "text-[#FF6B35] font-semibold" : "text-slate-500"
                  }`}
                >
                  {step.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {emergency.image_data && (
        <img
          src={emergency.image_data}
          alt="Incident evidence"
          className="w-full max-h-40 object-cover rounded-xl border border-white/10"
        />
      )}

      {actions && (
        <div className="pt-2 border-t border-white/10 flex flex-wrap gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}
