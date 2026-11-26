import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { OfflineProvider } from "./context/OfflineContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Notification from "./components/Notification";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import SOS from "./pages/SOS";
import LiveMap from "./pages/LiveMap";
import Volunteer from "./pages/Volunteer";
import Messages from "./pages/Messages";
import Donations from "./pages/Donations";
import Resources from "./pages/Resources";
import Admin from "./pages/Admin";

function AppShell() {
  const location = useLocation();
  const { user, loading } = useAuth();

  const isAuthPage = location.pathname === "/login" || location.pathname === "/register";

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#071426] text-slate-300 text-sm">
        Loading ResQLink...
      </div>
    );
  }

  // Show Login page first whenever user is not logged in
  if (!user && !isAuthPage) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  const showMenu = Boolean(user) && !isAuthPage;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#071426] text-slate-100">
      {showMenu && <Navbar />}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/sos" element={<SOS />} />
            <Route path="/map" element={<LiveMap />} />
            <Route path="/volunteer" element={<Volunteer />} />
            <Route path="/donations" element={<Donations />} />
            <Route path="/resources" element={<Resources />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/messages"
              element={
                <ProtectedRoute>
                  <Messages />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <Admin />
                </ProtectedRoute>
              }
            />
          </Routes>
        </main>
        {showMenu && <Footer />}
      </div>
      {showMenu && <Notification />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <OfflineProvider>
            <AppShell />
          </OfflineProvider>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}
