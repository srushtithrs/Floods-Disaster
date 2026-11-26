import { NavLink } from "react-router-dom";
import {
  AlertTriangle,
  Boxes,
  HeartHandshake,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Users
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Sidebar() {
  const { user } = useAuth();
  if (!user) return null;

  const items = [
    { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { to: "/sos", label: "Emergency SOS", icon: AlertTriangle },
    { to: "/map", label: "Disaster Map", icon: MapPin },
    { to: "/volunteer", label: "Volunteer Ops", icon: Users },
    { to: "/messages", label: "Coordination Chat", icon: MessageSquare },
    { to: "/donations", label: "Donations", icon: HeartHandshake },
    { to: "/resources", label: "Resources", icon: Boxes },
    ...(user.role === "admin" ? [{ to: "/admin", label: "Command Admin", icon: ShieldCheck }] : [])
  ];

  return (
    <aside className="hidden xl:block w-60 shrink-0">
      <div className="sticky top-20 rounded-2xl border border-slate-800 bg-[#0B1324] p-3 space-y-1">
        <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Operations Menu
        </p>
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? "bg-orange-500/15 text-orange-400 border border-orange-500/30"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </aside>
  );
}
