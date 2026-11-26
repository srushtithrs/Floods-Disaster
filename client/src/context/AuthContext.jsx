import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import api, { SOCKET_URL } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("resqlink_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem("resqlink_token"));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("resqlink_token")));
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let active = true;
    api
      .get("/auth/me")
      .then((res) => {
        if (!active) return;
        setUser(res.data.user);
        localStorage.setItem("resqlink_user", JSON.stringify(res.data.user));
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem("resqlink_token");
        localStorage.removeItem("resqlink_user");
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!token) {
      setSocket((prev) => {
        prev?.disconnect();
        return null;
      });
      return;
    }

    const s = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"]
    });
    setSocket(s);

    return () => {
      s.disconnect();
    };
  }, [token]);

  const login = async (email, password) => {
    const res = await api.post("/auth/login", { email, password });
    localStorage.setItem("resqlink_token", res.data.token);
    localStorage.setItem("resqlink_user", JSON.stringify(res.data.user));
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await api.post("/auth/register", payload);
    localStorage.setItem("resqlink_token", res.data.token);
    localStorage.setItem("resqlink_user", JSON.stringify(res.data.user));
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem("resqlink_token");
    localStorage.removeItem("resqlink_user");
    setToken(null);
    setUser(null);
  };

  const refreshUser = async () => {
    if (!token) return;
    const res = await api.get("/auth/me");
    setUser(res.data.user);
    localStorage.setItem("resqlink_user", JSON.stringify(res.data.user));
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, socket, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
