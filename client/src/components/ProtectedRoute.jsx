import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-400 text-sm">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="max-w-xl mx-auto my-16 rounded-2xl border border-red-500/30 bg-[#0B1324] p-8 text-center">
        <h2 className="text-xl font-display font-bold text-red-400 mb-2">Access Restricted</h2>
        <p className="text-sm text-slate-300">
          Your account role (<strong className="uppercase">{user.role}</strong>) does not have
          permission to view this page.
        </p>
      </div>
    );
  }

  return children;
}
