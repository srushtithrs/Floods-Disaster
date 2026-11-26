import { useEffect, useRef, useState } from "react";
import { MessageSquare, Radio, Send, User } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function Messages() {
  const { user, socket } = useAuth();
  const [contacts, setContacts] = useState([]);
  const [activeTarget, setActiveTarget] = useState({ type: "room", id: "group:coordination", name: "Emergency Coordination Channel" });
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    api
      .get("/messages/contacts")
      .then((res) => setContacts(res.data.contacts || []))
      .catch(() => {});
  }, []);

  const loadMessages = async (target) => {
    try {
      const query = target.type === "room" ? `roomId=${target.id}` : `peerId=${target.id}`;
      const res = await api.get(`/messages?${query}`);
      setMessages(res.data.messages || []);
    } catch {}
  };

  useEffect(() => {
    loadMessages(activeTarget);
    if (socket && activeTarget.type === "room") {
      socket.emit("room:join", activeTarget.id);
    }
  }, [activeTarget, socket]);

  useEffect(() => {
    if (!socket) return;
    const onMessage = (msg) => {
      const belongsToRoom = activeTarget.type === "room" && msg.room_id === activeTarget.id;
      const belongsToDM =
        activeTarget.type === "dm" &&
        ((msg.sender_id === activeTarget.id && msg.receiver_id === user?.id) ||
          (msg.sender_id === user?.id && msg.receiver_id === activeTarget.id));

      if (belongsToRoom || belongsToDM) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    };
    socket.on("chat:message", onMessage);
    return () => socket.off("chat:message", onMessage);
  }, [socket, activeTarget, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!draft.trim()) return;

    const payload =
      activeTarget.type === "room"
        ? { room_id: activeTarget.id, message: draft }
        : { receiver_id: activeTarget.id, message: draft };

    setDraft("");
    if (socket?.connected) {
      socket.emit("chat:send", payload);
    } else {
      const res = await api.post("/messages", payload);
      setMessages((prev) => [...prev, res.data.message]);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid md:grid-cols-12 gap-5 h-[640px]">
        {/* Channels & Contacts */}
        <div className="md:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1324] p-4 flex flex-col gap-3 overflow-y-auto">
          <h2 className="text-sm font-display font-bold text-white uppercase tracking-wider px-2">
            Coordination Channels
          </h2>
          <button
            onClick={() =>
              setActiveTarget({ type: "room", id: "group:coordination", name: "Emergency Coordination Channel" })
            }
            className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-semibold transition ${
              activeTarget.id === "group:coordination"
                ? "bg-orange-500/20 border border-orange-500/40 text-orange-300"
                : "bg-slate-900/70 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Radio className="w-4 h-4 text-orange-400" />
            <span>Global Emergency Group</span>
          </button>

          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-2 pt-2">
            Direct Messages
          </p>
          <div className="space-y-1.5">
            {contacts.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveTarget({ type: "dm", id: c.id, name: c.name, role: c.role })}
                className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between transition ${
                  activeTarget.type === "dm" && activeTarget.id === c.id
                    ? "bg-orange-500/20 border border-orange-500/40 text-white"
                    : "bg-slate-900/60 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <User className="w-4 h-4 text-sky-400 shrink-0" />
                  <div className="truncate">
                    <p className="text-xs font-semibold truncate">{c.name}</p>
                    <p className="text-[10px] uppercase text-slate-400">{c.role}</p>
                  </div>
                </div>
                {c.unread_count > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-orange-500 text-slate-950 text-[10px] font-bold">
                    {c.unread_count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Chat Thread */}
        <div className="md:col-span-8 rounded-2xl border border-slate-800 bg-[#0B1324] flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="w-5 h-5 text-orange-400" />
              <div>
                <h3 className="font-display font-bold text-white text-sm">{activeTarget.name}</h3>
                <p className="text-[11px] text-emerald-400">Real-time Socket.IO active</p>
              </div>
            </div>
          </div>

          <div className="flex-1 p-5 space-y-3 overflow-y-auto">
            {messages.length === 0 ? (
              <p className="text-center text-xs text-slate-500 mt-10">
                No messages in this channel yet. Start coordinating below.
              </p>
            ) : (
              messages.map((m) => {
                const isMine = m.sender_id === user?.id;
                return (
                  <div key={m.id} className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}>
                    <span className="text-[10px] text-slate-400 mb-1">
                      {m.sender_name} ({m.sender_role}) •{" "}
                      {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <div
                      className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm ${
                        isMine
                          ? "bg-orange-500 text-slate-950 font-medium rounded-br-sm"
                          : "bg-slate-800 text-slate-100 rounded-bl-sm"
                      }`}
                    >
                      {m.message}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSend} className="p-4 border-t border-slate-800 flex gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type an operational message..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
