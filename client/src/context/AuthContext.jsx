import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import api, { SOCKET_URL } from "../services/api";

const AuthContext = createContext(null);

// Clear any legacy persistent tokens so fresh browser opens always start at Login
localStorage.removeItem("resqlink_token");
localStorage.removeItem("resqlink_user");

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = sessionStorage.getItem("resqlink_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => sessionStorage.getItem("resqlink_token"));
  const [loading, setLoading] = useState(Boolean(sessionStorage.getItem("resqlink_token")));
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
        sessionStorage.setItem("resqlink_user", JSON.stringify(res.data.user));
      })
      .catch(() => {
        if (!active) return;
        sessionStorage.removeItem("resqlink_token");
        sessionStorage.removeItem("resqlink_user");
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
    sessionStorage.setItem("resqlink_token", res.data.token);
    sessionStorage.setItem("resqlink_user", JSON.stringify(res.data.user));
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await api.post("/auth/register", payload);
    sessionStorage.setItem("resqlink_token", res.data.token);
    sessionStorage.setItem("resqlink_user", JSON.stringify(res.data.user));
    setToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = () => {
    sessionStorage.removeItem("resqlink_token");
    sessionStorage.removeItem("resqlink_user");
    setToken(null);
    setUser(null);
  };

  const refreshUser = async () => {
    if (!token) return;
    const res = await api.get("/auth/me");
    setUser(res.data.user);
    sessionStorage.setItem("resqlink_user", JSON.stringify(res.data.user));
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
