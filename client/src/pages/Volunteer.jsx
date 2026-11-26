import { useEffect, useState } from "react";
import { CheckCircle2, ClipboardList, MapPin, ShieldCheck, ToggleLeft, ToggleRight, Users } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import StatCard from "../components/StatCard";

export default function Volunteer() {
  const { user, refreshUser } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [nearbyEmergencies, setNearbyEmergencies] = useState([]);
  const [volProfile, setVolProfile] = useState(null);
  const [skillsInput, setSkillsInput] = useState("Flood Rescue, First Aid, Logistics");
  const [notesByTask, setNotesByTask] = useState({});
  const [statusMsg, setStatusMsg] = useState("");

  const loadData = async () => {
    try {
      const emRes = await api.get("/emergency");
      setNearbyEmergencies((emRes.data.emergencies || []).filter((e) => e.status === "verified" || e.status === "pending"));
      if (user) {
        const [taskRes, volRes] = await Promise.all([api.get("/tasks"), api.get("/volunteers")]);
        setTasks(taskRes.data.tasks || []);
        const mine = (volRes.data.volunteers || []).find((v) => v.user_id === user.id);
        setVolProfile(mine || null);
        if (mine?.skills) setSkillsInput(mine.skills);
      }
    } catch {}
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleApplyOrUpdate = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    await api.post("/volunteers/apply", { skills: skillsInput, availability: true });
    await refreshUser();
    setStatusMsg("Volunteer profile saved and active.");
    loadData();
  };

  const toggleAvailability = async () => {
    if (!volProfile) return;
    await api.put(`/volunteers/${volProfile.id}`, { availability: !volProfile.availability });
    loadData();
  };

  const handleTaskAction = async (taskId, task_status) => {
    await api.put(`/tasks/${taskId}/status`, {
      task_status,
      completion_notes: notesByTask[taskId] || ""
    });
    loadData();
  };

  const activeTasks = tasks.filter((t) => ["assigned", "in_progress"].includes(t.task_status));
  const completedTasks = tasks.filter((t) => t.task_status === "completed");

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white flex items-center gap-2">
              <Users className="w-6 h-6 text-orange-400" />
              Volunteer Operations Hub
            </h1>
            <p className="text-sm text-slate-400">
              Manage availability, accept assigned rescue missions, and report field completion.
            </p>
          </div>

          {volProfile && (
            <button
              onClick={toggleAvailability}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold transition ${
                volProfile.availability
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-slate-800 border-slate-700 text-slate-400"
              }`}
            >
              {volProfile.availability ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
              <span>{volProfile.availability ? "Available for Dispatch" : "Currently Unavailable"}</span>
            </button>
          )}
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <StatCard title="Assigned / Active Tasks" value={activeTasks.length} icon={ClipboardList} accent="orange" />
          <StatCard title="Verified Emergencies Open" value={nearbyEmergencies.length} icon={MapPin} accent="sky" />
          <StatCard
            title="Completed Rescues"
            value={volProfile?.completed_tasks ?? completedTasks.length}
            icon={CheckCircle2}
            accent="emerald"
          />
        </div>

        {!user ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6 text-sm text-slate-300">
            Please log in or register as a volunteer to receive rescue tasks and coordinate with command.
          </div>
        ) : !volProfile ? (
          <form
            onSubmit={handleApplyOrUpdate}
            className="rounded-2xl border border-orange-500/30 bg-[#0B1324] p-6 space-y-4"
          >
            <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-orange-400" /> Register Your Volunteer Profile
            </h2>
            <p className="text-sm text-slate-400">
              List your rescue certifications or skills so AI matching can connect you with nearby emergencies.
            </p>
            <input
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="e.g., Flood Rescue, Boat Operations, Trauma First Aid"
              className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white"
            />
            {statusMsg && <p className="text-xs text-emerald-400">{statusMsg}</p>}
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs"
            >
              Activate Volunteer Profile
            </button>
          </form>
        ) : null}

        {/* Assigned Tasks */}
        {user && (
          <div className="space-y-4">
            <h2 className="text-xl font-display font-bold text-white">Assigned Rescue Tasks</h2>
            {tasks.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6 text-sm text-slate-400">
                No rescue tasks assigned yet. Keep your availability turned ON to receive dispatches.
              </div>
            ) : (
              <div className="space-y-4">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-orange-500/20 text-orange-300 border border-orange-500/40">
                          {task.priority}
                        </span>
                        <h3 className="font-display font-bold text-white">{task.emergency_type}</h3>
                        <span className="text-xs text-slate-400">• Volunteer: {task.volunteer_name}</span>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg text-xs font-semibold capitalize bg-slate-800 text-slate-200">
                        {task.task_status.replace("_", " ")}
                      </span>
                    </div>

                    <p className="text-sm text-slate-300">{task.description}</p>
                    <div className="text-xs text-slate-400 flex flex-wrap gap-4">
                      <span>Location: {task.address || `${task.latitude}, ${task.longitude}`}</span>
                      <span>Affected: {task.people_count}</span>
                      {task.contact_phone && <span>Contact: {task.contact_phone}</span>}
                    </div>

                    {["assigned", "in_progress"].includes(task.task_status) && (
                      <div className="pt-3 border-t border-slate-800 space-y-2">
                        <input
                          type="text"
                          value={notesByTask[task.id] || ""}
                          onChange={(e) => setNotesByTask({ ...notesByTask, [task.id]: e.target.value })}
                          placeholder="Add field update or completion report..."
                          className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                        />
                        <div className="flex flex-wrap gap-2">
                          {task.task_status === "assigned" && (
                            <button
                              onClick={() => handleTaskAction(task.id, "in_progress")}
                              className="px-3.5 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs"
                            >
                              Accept & Start Mission
                            </button>
                          )}
                          <button
                            onClick={() => handleTaskAction(task.id, "completed")}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs"
                          >
                            Mark Completed
                          </button>
                          <button
                            onClick={() => handleTaskAction(task.id, "declined")}
                            className="px-3.5 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-red-300 text-xs"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    )}

                    {task.completion_notes && (
                      <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2">
                        Field Note: {task.completion_notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Open Emergencies Feed */}
        <div className="space-y-4">
          <h2 className="text-xl font-display font-bold text-white">Open Incidents Nearby</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {nearbyEmergencies.map((em) => (
              <div key={em.id} className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-sm">{em.emergency_type}</span>
                  <span className="text-[11px] uppercase font-bold text-orange-400">{em.priority}</span>
                </div>
                <p className="text-xs text-slate-300">{em.description}</p>
                <p className="text-[11px] text-slate-400">
                  {em.address} • {em.people_count} people • Status: {em.status}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
