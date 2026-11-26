import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  Boxes,
  Globe,
  HeartHandshake,
  Home,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  User,
  UserPlus,
  Users,
  WifiOff,
  X
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useOffline } from "../context/OfflineContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { lang, changeLanguage, t } = useLanguage();
  const { isOnline, queue, syncQueue } = useOffline();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentAlerts, setRecentAlerts] = useState([]);

  useEffect(() => {
    api
      .get("/map")
      .then((res) => setRecentAlerts((res.data.hazards || []).slice(0, 3)))
      .catch(() => {});
  }, []);

  const navLinks = [
    { to: "/", label: t("navHome"), icon: Home },
    { to: "/map", label: t("navMap"), icon: MapPin },
    { to: "/sos", label: "Emergency SOS", icon: AlertTriangle, highlight: true },
    { to: "/volunteer", label: "Volunteers", icon: Users },
    { to: "/donations", label: "Donations", icon: HeartHandshake },
    { to: "/resources", label: t("navResources"), icon: Boxes },
    { to: "/#about", label: "About Us", icon: Info, isAnchor: true },
    ...(user ? [{ to: "/messages", label: t("navMessages"), icon: MessageSquare }] : []),
    ...(user ? [{ to: "/dashboard", label: t("navDashboard"), icon: LayoutDashboard }] : []),
    ...(user?.role === "admin" ? [{ to: "/admin", label: t("navAdmin"), icon: ShieldCheck }] : [])
  ];

  const handleLogout = () => {
    logout();
    navigate("/login");
    setMobileOpen(false);
  };

  const renderColumnMenu = (onNavigate) => (
    <div className="flex flex-col h-full">
      {/* Logo + Notification Bell */}
      <div className="flex items-center justify-between gap-2 px-2 py-1 mb-4">
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF6B35] to-red-600 flex items-center justify-center shadow-lg shadow-[#FF6B35]/30 shrink-0">
            <ShieldAlert className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <span className="font-display text-lg font-bold tracking-tight text-white">
              ResQ<span className="text-[#FF6B35]">Link</span>
            </span>
            <p className="text-[10px] text-slate-400 leading-none truncate">{t("brandTag")}</p>
          </div>
        </Link>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="Emergency Notifications"
            className="relative p-2 rounded-lg bg-[#10243B] border border-white/10 text-slate-300 hover:text-white hover:border-[#FF6B35]/50 transition"
          >
            <Bell className="w-4 h-4" />
            {recentAlerts.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF6B35]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute left-0 lg:left-auto lg:right-0 mt-2 w-64 rounded-2xl border border-white/10 bg-[#10243B] p-4 shadow-2xl space-y-2.5 z-50">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
                  Latest Advisories
                </p>
                <button
                  onClick={() => setNotifOpen(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {recentAlerts.length === 0 ? (
                <p className="text-xs text-slate-300">No active advisories right now.</p>
              ) : (
                recentAlerts.map((hz) => (
                  <div key={hz.id} className="rounded-xl bg-[#071426]/80 p-2.5 text-xs space-y-1">
                    <p className="font-semibold text-white">{hz.title}</p>
                    <p className="text-slate-400">{hz.advisory}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Offline / Sync Status */}
      {!isOnline && (
        <div className="mb-3 rounded-xl bg-amber-500/15 border border-amber-500/35 px-3 py-2 text-[11px] text-amber-200 flex items-center gap-2">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Offline ({queue.length} queued)</span>
        </div>
      )}
      {isOnline && queue.length > 0 && (
        <div className="mb-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-[11px] text-emerald-200 flex items-center justify-between gap-2">
          <span>{queue.length} SOS queued</span>
          <button
            onClick={syncQueue}
            className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold"
          >
            Sync
          </button>
        </div>
      )}

      {/* Vertical Column Navigation Links */}
      <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
        Menu
      </p>
      <nav className="flex flex-col gap-1.5 flex-1 overflow-y-auto pr-1">
        {navLinks.map((item) => {
          const Icon = item.icon;
          if (item.isAnchor) {
            return (
              <a
                key={item.to}
                href={item.to}
                onClick={onNavigate}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-[#10243B] transition"
              >
                <Icon className="w-4 h-4 shrink-0 text-slate-400" />
                <span>{item.label}</span>
              </a>
            );
          }

          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  item.highlight
                    ? isActive
                      ? "bg-[#FF6B35] text-white font-bold shadow-lg shadow-[#FF6B35]/30"
                      : "bg-[#FF6B35]/15 text-[#FF6B35] border border-[#FF6B35]/35 hover:bg-[#FF6B35]/25 font-semibold"
                    : isActive
                    ? "bg-[#10243B] text-[#FF6B35] border border-[#FF6B35]/35 font-semibold"
                    : "text-slate-300 hover:text-white hover:bg-[#10243B]/80"
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Controls in Column: Language + Login / Sign Up or User */}
      <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
        <div className="flex items-center justify-between bg-[#10243B]/80 border border-white/10 rounded-xl px-3 py-2">
          <span className="flex items-center gap-1.5 text-xs text-slate-400">
            <Globe className="w-3.5 h-3.5" /> Language
          </span>
          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => changeLanguage(e.target.value)}
            className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer font-medium"
          >
            <option value="en" className="bg-[#071426]">English</option>
            <option value="kn" className="bg-[#071426]">ಕನ್ನಡ</option>
            <option value="hi" className="bg-[#071426]">हिन्दी</option>
          </select>
        </div>

        {user ? (
          <div className="rounded-xl bg-[#10243B]/90 border border-white/10 p-2.5 flex items-center justify-between gap-2">
            <Link to="/dashboard" onClick={onNavigate} className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#FF6B35]/20 border border-[#FF6B35]/35 flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-[#FF6B35]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{user.name}</p>
                <p className="text-[10px] uppercase tracking-wider text-[#FF6B35]">{user.role}</p>
              </div>
            </Link>
            <button
              onClick={handleLogout}
              title="Logout"
              className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-[#071426] transition shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Link
              to="/login"
              onClick={onNavigate}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 hover:border-[#FF6B35]/60 text-white text-sm font-semibold transition"
            >
              <LogIn className="w-4 h-4 text-[#FF6B35]" />
              <span>Login</span>
            </Link>
            <Link
              to="/register"
              onClick={onNavigate}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF6B35] hover:bg-[#ff7d4d] text-white text-sm font-bold shadow-lg shadow-[#FF6B35]/25 transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>Sign Up</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Vertical Column Menu */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-white/10 bg-[#071426]/95 backdrop-blur-md p-4 z-50">
        {renderColumnMenu(undefined)}
      </aside>

      {/* Mobile Top Bar + Vertical Column Drawer */}
      <header className="lg:hidden sticky top-0 z-50 border-b border-white/10 bg-[#071426]/95 backdrop-blur-md">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#FF6B35] to-red-600 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4 text-white" />
            </div>
            <span className="font-display text-base font-bold text-white">
              ResQ<span className="text-[#FF6B35]">Link</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              to="/sos"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FF6B35] text-white text-xs font-bold"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>SOS</span>
            </Link>
            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 rounded-lg text-slate-200 hover:bg-[#10243B]"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-white/10 bg-[#071426] p-4 max-h-[82vh] overflow-y-auto">
            {renderColumnMenu(() => setMobileOpen(false))}
          </div>
        )}
      </header>
    </>
  );
}
