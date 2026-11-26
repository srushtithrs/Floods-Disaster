import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../services/api";

const QUEUE_KEY = "resqlink_offline_sos_queue";
const OfflineContext = createContext(null);

export function OfflineProvider({ children }) {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [queue, setQueue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    } catch {
      return [];
    }
  });
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  }, [queue]);

  const queueRequest = useCallback((payload) => {
    const entry = {
      localId: `offline-${Date.now()}`,
      queuedAt: new Date().toISOString(),
      payload
    };
    setQueue((prev) => [...prev, entry]);
    return entry;
  }, []);

  const syncQueue = useCallback(async () => {
    const token = sessionStorage.getItem("resqlink_token");
    if (!navigator.onLine || !token || queue.length === 0 || syncing) return 0;

    setSyncing(true);
    let syncedCount = 0;
    const remaining = [];

    for (const item of queue) {
      try {
        await api.post("/emergency", item.payload);
        syncedCount += 1;
      } catch {
        remaining.push(item);
      }
    }

    setQueue(remaining);
    setSyncing(false);
    return syncedCount;
  }, [queue, syncing]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [syncQueue]);

  return (
    <OfflineContext.Provider value={{ isOnline, queue, syncing, queueRequest, syncQueue }}>
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline() {
  return useContext(OfflineContext);
}
