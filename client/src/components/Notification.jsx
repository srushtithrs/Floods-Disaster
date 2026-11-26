import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Notification() {
  const { socket } = useAuth();
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    if (!socket) return;

    const pushAlert = (title, body) => {
      const id = Date.now() + Math.random();
      setAlerts((prev) => [{ id, title, body }, ...prev].slice(0, 4));
      setTimeout(() => {
        setAlerts((prev) => prev.filter((a) => a.id !== id));
      }, 6500);
    };

    const onNewEmergency = (e) => {
      pushAlert(
        `New ${String(e.priority || "").toUpperCase()} SOS: ${e.emergency_type}`,
        e.address || e.description?.slice(0, 70)
      );
    };

    const onTaskAssigned = (task) => {
      pushAlert("Rescue Task Assigned", `${task.volunteer_name} assigned to ${task.emergency_type}`);
    };

    socket.on("emergency:new", onNewEmergency);
    socket.on("task:assigned", onTaskAssigned);

    return () => {
      socket.off("emergency:new", onNewEmergency);
      socket.off("task:assigned", onTaskAssigned);
    };
  }, [socket]);

  if (alerts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full px-4 sm:px-0">
      {alerts.map((alert) => (
        <div
          key={alert.id}
          className="rounded-xl border border-orange-500/40 bg-[#0B1324]/95 backdrop-blur-md p-3.5 shadow-2xl flex items-start gap-3"
        >
          <Bell className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-white">{alert.title}</p>
            <p className="text-xs text-slate-300 truncate">{alert.body}</p>
          </div>
          <button
            onClick={() => setAlerts((prev) => prev.filter((a) => a.id !== alert.id))}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
