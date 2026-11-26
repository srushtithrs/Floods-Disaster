import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  HeartHandshake,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Users
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const ROLE_TABS = [
  { id: "affected", label: "Citizen", icon: AlertTriangle, subtitle: "SOS requests & shelter status" },
  { id: "volunteer", label: "Volunteer", icon: Users, subtitle: "Rescue dispatch & field tasks" },
  { id: "donor", label: "Donor", icon: HeartHandshake, subtitle: "Relief funds & supply receipts" },
  { id: "admin", label: "Admin", icon: ShieldCheck, subtitle: "Command analytics & verification" }
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = location.state?.from;

  const [selectedRole, setSelectedRole] = useState("affected");
  const [email, setEmail] = useState(() => localStorage.getItem("resqlink_last_email") || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [showRecover, setShowRecover] = useState(false);
  const [recPhone, setRecPhone] = useState("");
  const [recPassword, setRecPassword] = useState("");
  const [recMsg, setRecMsg] = useState("");

  const activeTab = ROLE_TABS.find((t) => t.id === selectedRole) || ROLE_TABS[0];
  const ActiveIcon = activeTab.icon;

  const redirectAfterLogin = (verifiedRole) => {
    if (returnTo && returnTo !== "/login") {
      navigate(returnTo, { replace: true });
      return;
    }
    if (verifiedRole === "admin") navigate("/admin");
    else if (verifiedRole === "volunteer") navigate("/volunteer");
    else if (verifiedRole === "donor") navigate("/donations");
    else navigate("/dashboard");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(email, password);
      if (rememberMe) {
        localStorage.setItem("resqlink_last_email", email);
      } else {
        localStorage.removeItem("resqlink_last_email");
      }
      redirectAfterLogin(user.role);
    } catch (err) {
      setError(err.response?.data?.message || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleRecover = async (e) => {
    e.preventDefault();
    setRecMsg("");
    setError("");
    try {
      const res = await api.post("/auth/recover-password", {
        email,
        phone: recPhone,
        newPassword: recPassword
      });
      setRecMsg(res.data.message);
      setShowRecover(false);
    } catch (err) {
      setError(err.response?.data?.message || "Password recovery failed.");
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50 to-sky-100 px-4 py-12 text-slate-900">
      {/* 3D Perspective Command Grid & Glass Depth Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-x-0 -bottom-24 h-[65%] opacity-35"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(37,99,235,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(37,99,235,0.22) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            transform: "perspective(900px) rotateX(62deg) scale(1.35)",
            transformOrigin: "bottom center"
          }}
        />
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-blue-400/25 blur-3xl" />
        <div className="absolute top-1/3 -right-24 w-96 h-96 rounded-full bg-sky-400/25 blur-3xl" />
        <div className="absolute -bottom-20 left-1/3 w-80 h-80 rounded-full bg-indigo-400/20 blur-3xl" />
      </div>

      {/* Minimal Centered 3D Glass Card */}
      <div className="relative w-full max-w-md rounded-3xl border border-white/80 bg-white/80 backdrop-blur-2xl p-7 sm:p-8 space-y-6 shadow-[0_25px_70px_-15px_rgba(37,99,235,0.28),0_0_0_1px_rgba(191,219,254,0.8)]">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-blue-600/30">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-display font-bold text-slate-900 tracking-tight">
            {showRecover ? "Password Recovery" : "ResQLink Command Sign In"}
          </h1>
          <p className="text-xs text-slate-500 flex items-center justify-center gap-1.5">
            <ActiveIcon className="w-3.5 h-3.5 text-blue-600" />
            <span>{activeTab.subtitle}</span>
          </p>
        </div>

        {/* Role Selector Tabs */}
        {!showRecover && (
          <div className="grid grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-blue-50/90 border border-blue-100 shadow-inner">
            {ROLE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = selectedRole === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedRole(tab.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[11px] font-semibold transition ${
                    isSelected
                      ? "bg-gradient-to-b from-blue-600 to-blue-700 text-white shadow-md shadow-blue-600/25"
                      : "text-slate-600 hover:text-blue-700 hover:bg-white/70"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        {recMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">
            {recMsg}
          </div>
        )}

        {!showRecover ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-blue-500 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@resqlink.org"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/90 border border-blue-200/80 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-blue-500 absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-white/90 border border-blue-200/80 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-2.5 p-1 text-slate-400 hover:text-blue-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-blue-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Remember email</span>
              </label>

              <button
                type="button"
                onClick={() => setShowRecover(true)}
                className="text-blue-600 hover:text-blue-700 font-semibold inline-flex items-center gap-1"
              >
                <KeyRound className="w-3.5 h-3.5" /> Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 via-blue-600 to-sky-500 hover:brightness-105 text-white font-bold text-sm shadow-lg shadow-blue-600/30 transition transform active:scale-[0.99] disabled:opacity-60"
            >
              {loading ? "Authenticating..." : `Sign In as ${activeTab.label}`}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRecover} className="space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Registered Email"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-blue-200 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
            <input
              type="text"
              value={recPhone}
              onChange={(e) => setRecPhone(e.target.value)}
              placeholder="Registered Phone (if set)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-blue-200 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
            <input
              type="password"
              required
              minLength={6}
              value={recPassword}
              onChange={(e) => setRecPassword(e.target.value)}
              placeholder="New Password (min 6 characters)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-blue-200 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowRecover(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20"
              >
                Reset Password
              </button>
            </div>
          </form>
        )}

        <p className="text-center text-xs text-slate-500 pt-1 border-t border-blue-100">
          Don&apos;t have an account?{" "}
          <Link
            to={`/register${selectedRole !== "admin" ? `?role=${selectedRole}` : ""}`}
            className="text-blue-600 font-bold hover:underline"
          >
            Create account
          </Link>
        </p>
      </div>
    </div>
  );
}
