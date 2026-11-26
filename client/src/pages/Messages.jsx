import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  HeartPulse,
  MessageSquare,
  Package,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Truck,
  User
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const COORDINATION_CHANNELS = [
  {
    id: "group:coordination",
    name: "Global Emergency Command",
    desc: "All-hands alerts, priority dispatches & situation updates",
    icon: Radio
  },
  {
    id: "group:rescue",
    name: "Field Rescue Operations",
    desc: "Boat, evacuation & search-and-rescue teams",
    icon: Truck
  },
  {
    id: "group:medical",
    name: "Medical & Trauma Triage",
    desc: "Paramedics, ambulance routing & urgent medicine",
    icon: HeartPulse
  },
  {
    id: "group:logistics",
    name: "Food, Water & Camp Logistics",
    desc: "Relief camp supplies & distribution coordination",
    icon: Package
  }
];

const QUICK_SNIPPETS = [
  "En route to affected sector with rescue kit.",
  "Requesting additional drinking water & food packets.",
  "Evacuation completed — moving civilians to nearest safe zone.",
  "Medical triage team needed at reported GPS pin."
];

export default function Messages() {
  const { user, socket } = useAuth();
  const [contacts, setContacts] = useState([]);
  const [activeTarget, setActiveTarget] = useState({
    type: "room",
    id: "group:coordination",
    name: "Global Emergency Command",
    desc: "All-hands alerts, priority dispatches & situation updates"
  });
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [typingUser, setTypingUser] = useState(null);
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

    const onTyping = (payload) => {
      const matchesRoom = activeTarget.type === "room" && payload.room_id === activeTarget.id;
      const matchesDm = activeTarget.type === "dm" && payload.userId === activeTarget.id;
      if ((matchesRoom || matchesDm) && payload.userId !== user?.id) {
        setTypingUser(payload.name);
        setTimeout(() => setTypingUser(null), 2200);
      }
    };

    socket.on("chat:message", onMessage);
    socket.on("chat:typing", onTyping);
    return () => {
      socket.off("chat:message", onMessage);
      socket.off("chat:typing", onTyping);
    };
  }, [socket, activeTarget, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleDraftChange = (val) => {
    setDraft(val);
    if (socket?.connected && val.trim()) {
      socket.emit("chat:typing", {
        room_id: activeTarget.type === "room" ? activeTarget.id : null,
        receiver_id: activeTarget.type === "dm" ? activeTarget.id : null
      });
    }
  };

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

  const filteredContacts = useMemo(() => {
    return contacts.filter((c) => {
      const matchRole = roleFilter === "ALL" || c.role === roleFilter;
      const matchSearch =
        !contactSearch.trim() ||
        `${c.name} ${c.role} ${c.email}`.toLowerCase().includes(contactSearch.toLowerCase());
      return matchRole && matchSearch;
    });
  }, [contacts, roleFilter, contactSearch]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header & Radio Protocol Strip */}
      <div className="rounded-2xl border border-white/10 bg-[#10243B]/80 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
            <Activity className="w-4 h-4 animate-pulse" />
            <span>Real-Time Emergency Comms</span>
          </div>
          <h1 className="text-2xl font-display font-bold text-white">
            Rescue Coordination &amp; Dispatch Messaging
          </h1>
          <p className="text-xs text-slate-300">
            Keep updates concise: state sector/GPS, people affected, and supply or medical needs.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#071426] border border-white/10 text-emerald-300 font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            Socket.IO {socket?.connected ? "Connected" : "Active"}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#071426] border border-white/10 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-[#FF6B35]" /> Encrypted JWT Session
          </span>
        </div>
      </div>

      <div className="grid md:grid-cols-12 gap-5 h-[650px]">
        {/* Channels & Contacts */}
        <div className="md:col-span-4 rounded-2xl border border-white/10 bg-[#10243B]/75 p-4 flex flex-col gap-3 overflow-y-auto">
          <h2 className="text-xs font-display font-bold text-[#FF6B35] uppercase tracking-wider px-1">
            Emergency Channels
          </h2>
          <div className="space-y-1.5">
            {COORDINATION_CHANNELS.map((ch) => {
              const Icon = ch.icon;
              const isSelected = activeTarget.type === "room" && activeTarget.id === ch.id;
              return (
                <button
                  key={ch.id}
                  onClick={() => setActiveTarget({ type: "room", ...ch })}
                  className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-2.5 transition ${
                    isSelected
                      ? "bg-[#FF6B35]/20 border border-[#FF6B35]/45 text-white shadow"
                      : "bg-[#071426]/70 text-slate-300 hover:bg-[#071426]"
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#FF6B35] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{ch.name}</p>
                    <p className="text-[10px] text-slate-400 truncate">{ch.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-white/10 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
              Direct Responder Contacts ({filteredContacts.length})
            </p>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Filter contacts..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#071426] border border-white/10 text-xs text-white"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {["ALL", "admin", "volunteer", "affected", "donor"].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold uppercase ${
                    roleFilter === r
                      ? "bg-[#FF6B35] text-white"
                      : "bg-[#071426] text-slate-400 hover:text-white"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 flex-1 overflow-y-auto pr-1">
            {filteredContacts.map((c) => (
              <button
                key={c.id}
                onClick={() =>
                  setActiveTarget({
                    type: "dm",
                    id: c.id,
                    name: c.name,
                    desc: `${c.role.toUpperCase()} • ${c.phone || c.email}`
                  })
                }
                className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between transition ${
                  activeTarget.type === "dm" && activeTarget.id === c.id
                    ? "bg-[#FF6B35]/20 border border-[#FF6B35]/45 text-white"
                    : "bg-[#071426]/65 text-slate-300 hover:bg-[#071426]"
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
                  <span className="px-2 py-0.5 rounded-full bg-[#FF6B35] text-white text-[10px] font-bold animate-bounce">
                    {c.unread_count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Chat Thread */}
        <div className="md:col-span-8 rounded-2xl border border-white/10 bg-[#10243B]/75 flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-[#071426]/50">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-[#FF6B35]/15 text-[#FF6B35]">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-white text-sm">{activeTarget.name}</h3>
                <p className="text-[11px] text-slate-400">{activeTarget.desc}</p>
              </div>
            </div>
            <span className="text-[11px] text-slate-400">{messages.length} messages</span>
          </div>

          <div className="flex-1 p-5 space-y-3 overflow-y-auto">
            {messages.length === 0 ? (
              <p className="text-center text-xs text-slate-400 mt-10">
                No messages in this channel yet. Use a quick dispatch template below or send a message.
              </p>
            ) : (
              messages.map((m) => {
                const isMine = m.sender_id === user?.id;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col resq-fade-in ${isMine ? "items-end" : "items-start"}`}
                  >
                    <span className="text-[10px] text-slate-400 mb-1">
                      {m.sender_name} ({m.sender_role}) •{" "}
                      {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <div
                      className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm shadow ${
                        isMine
                          ? "bg-[#FF6B35] text-white font-medium rounded-br-sm"
                          : "bg-[#071426] border border-white/10 text-slate-100 rounded-bl-sm"
                      }`}
                    >
                      {m.message}
                    </div>
                  </div>
                );
              })
            )}
            {typingUser && (
              <p className="text-xs text-sky-300 italic animate-pulse">
                {typingUser} is typing...
              </p>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick Operational Templates + Input */}
          <div className="p-4 border-t border-white/10 bg-[#071426]/40 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SNIPPETS.map((snippet) => (
                <button
                  key={snippet}
                  type="button"
                  onClick={() => handleDraftChange(snippet)}
                  className="px-2.5 py-1 rounded-lg bg-[#071426] border border-white/10 hover:border-[#FF6B35]/50 text-[11px] text-slate-300 hover:text-white transition"
                >
                  + {snippet}
                </button>
              ))}
            </div>

            <form onSubmit={handleSend} className="flex gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => handleDraftChange(e.target.value)}
                placeholder="Type an operational message..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#071426] border border-white/15 text-sm text-white focus:border-[#FF6B35] focus:outline-none"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#FF6B35] hover:bg-[#ff7e4f] text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-lg shadow-[#FF6B35]/20 transition"
              >
                <Send className="w-4 h-4" /> Send
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
