import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  Globe,
  HeartPulse,
  Layers,
  MapPin,
  Mic,
  MicOff,
  PhoneCall,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Truck,
  Users,
  WifiOff,
  X
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useOffline } from "../context/OfflineContext";
import EmergencyCard from "../components/EmergencyCard";

const EMERGENCY_TYPES = [
  "Flood",
  "Fire",
  "Earthquake",
  "Landslide",
  "Accident",
  "Medical Emergency",
  "Food & Water Shortage",
  "Missing Person",
  "Other"
];

const SEVERITY_OPTIONS = [
  { value: "critical", label: "Critical", desc: "Immediate life-threatening danger", badge: "border-red-500 bg-red-500/20 text-red-300" },
  { value: "high", label: "High", desc: "Urgent rescue required", badge: "border-[#FF6B35] bg-[#FF6B35]/20 text-[#FF6B35]" },
  { value: "medium", label: "Medium", desc: "Assistance needed soon", badge: "border-amber-400 bg-amber-500/20 text-amber-300" },
  { value: "low", label: "Low", desc: "Non-urgent support", badge: "border-sky-400 bg-sky-500/20 text-sky-300" }
];

const SPECIAL_ASSISTANCE = [
  "Medical assistance",
  "Food and drinking water",
  "Rescue from buildings",
  "Shelter requirements",
  "Child or elderly assistance",
  "Missing person report"
];

const SOS_LABELS = {
  en: {
    heading: "Submit Emergency SOS Request",
    sub: "Report emergencies with live GPS coordinates, interactive map pin adjustment, AI triage, and offline queue support.",
    submit: "Submit Emergency SOS",
    queue: "Queue SOS Offline",
    myRequests: "My SOS Requests & Tracking"
  },
  kn: {
    heading: "ತುರ್ತು SOS ವಿನಂತಿ ಸಲ್ಲಿಸಿ",
    sub: "ಲೈವ್ GPS, ನಕ್ಷೆ ಸ್ಥಳ, AI ಆದ್ಯತೆ ಮತ್ತು ಆಫ್‌ಲೈನ್ ಸೇವೆಯೊಂದಿಗೆ ತುರ್ತು ವಿನಂತಿಯನ್ನು ಸಲ್ಲಿಸಿ.",
    submit: "ತುರ್ತು SOS ಕಳುಹಿಸಿ",
    queue: "ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಉಳಿಸಿ",
    myRequests: "ನನ್ನ SOS ವಿನಂತಿಗಳು"
  },
  hi: {
    heading: "आपातकालीन SOS अनुरोध भेजें",
    sub: "लाइव GPS, इंटरैक्टिव मैप, AI प्राथमिकता और ऑफ़लाइन सहायता के साथ SOS भेजें।",
    submit: "आपातकालीन SOS भेजें",
    queue: "ऑफ़लाइन सहेजें",
    myRequests: "मेरे SOS अनुरोध"
  }
};

const DRAFT_KEY = "resqlink_sos_draft_v2";

const pinIcon = L.divIcon({
  className: "sos-pin",
  html: `<div style="background:#FF6B35;width:28px;height:28px;border-radius:50%;border:3px solid #fff;box-shadow:0 3px 12px rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:13px;">!</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

function LocationPickerEvents({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    }
  });
  return null;
}

function MapFlyTo({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (lat && lng) {
      map.flyTo([Number(lat), Number(lng)], 13, { duration: 0.8 });
    }
  }, [lat, lng, map]);
  return null;
}

export default function SOS() {
  const { user, socket } = useAuth();
  const { lang, changeLanguage } = useLanguage();
  const { isOnline, queue, queueRequest, syncQueue } = useOffline();

  const labels = SOS_LABELS[lang] || SOS_LABELS.en;

  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      reporter_name: user?.name || "",
      reporter_email: user?.email || "",
      contact_phone: user?.phone || "",
      emergency_type: "Flood",
      priority: "high",
      people_count: 1,
      medical_needs: "",
      assistance_requirements: [],
      alt_contact_name: "",
      alt_contact_phone: "",
      description: "",
      latitude: 12.9716,
      longitude: 77.5946,
      address: "",
      image_data: ""
    };
  });

  const [aiPreview, setAiPreview] = useState(null);
  const [duplicates, setDuplicates] = useState([]);
  const [nearbyVolunteers, setNearbyVolunteers] = useState([]);
  const [mapEmergencies, setMapEmergencies] = useState([]);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [listening, setListening] = useState(false);
  const [gpsStatus, setGpsStatus] = useState("");
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState("");
  const [statusBanner, setStatusBanner] = useState("");
  const [error, setError] = useState("");

  const [myRequests, setMyRequests] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  // Prefill user profile details once user loads
  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        reporter_name: prev.reporter_name || user.name || "",
        reporter_email: prev.reporter_email || user.email || "",
        contact_phone: prev.contact_phone || user.phone || ""
      }));
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
  }, [form]);

  const loadSosContext = async () => {
    try {
      const requests = [
        api.get(`/emergency/nearby-volunteers?lat=${form.latitude}&lng=${form.longitude}`),
        api.get("/emergency")
      ];
      if (user) {
        requests.push(api.get(user.role === "admin" ? "/emergency" : "/emergency?mine=true"));
      }
      const [volRes, allEmRes, mineRes] = await Promise.allSettled(requests);
      if (volRes.status === "fulfilled") {
        setNearbyVolunteers(volRes.value.data.volunteers || []);
      }
      if (allEmRes.status === "fulfilled") {
        setMapEmergencies(allEmRes.value.data.emergencies || []);
      }
      if (mineRes?.status === "fulfilled") {
        setMyRequests(mineRes.value.data.emergencies || []);
      }
    } catch {}
  };

  useEffect(() => {
    loadSosContext();
  }, [user]);

  // Real-time Socket.IO status updates
  useEffect(() => {
    if (!socket) return;
    const handleUpdate = (updated) => {
      setStatusBanner(`Live status update: Request #${updated.id} is now ${String(updated.status).replace("_", " ").toUpperCase()}.`);
      loadSosContext();
    };
    socket.on("emergency:updated", handleUpdate);
    socket.on("task:assigned", handleUpdate);
    return () => {
      socket.off("emergency:updated", handleUpdate);
      socket.off("task:assigned", handleUpdate);
    };
  }, [socket]);

  // Check duplicate SOS when coordinates or category change
  useEffect(() => {
    if (!isOnline || !form.latitude || !form.longitude) return;
    const timer = setTimeout(() => {
      api
        .post("/emergency/check-duplicate", {
          latitude: form.latitude,
          longitude: form.longitude,
          emergency_type: form.emergency_type
        })
        .then((res) => setDuplicates(res.data.duplicates || []))
        .catch(() => {});
    }, 500);
    return () => clearTimeout(timer);
  }, [form.latitude, form.longitude, form.emergency_type, isOnline]);

  const detectGPS = () => {
    if (!navigator.geolocation) {
      setGpsStatus("Geolocation is not supported in this browser.");
      return;
    }
    setGpsStatus("Detecting GPS coordinates...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6))
        }));
        setGpsStatus("GPS location detected. Click on the map below to fine-tune if needed.");
      },
      (err) => {
        setGpsStatus(`Location unavailable (${err.message}). Click the map to set your position.`);
      }
    );
  };

  const copyCoordinates = async () => {
    try {
      await navigator.clipboard.writeText(`${form.latitude}, ${form.longitude}`);
      setCopiedCoords(true);
      setTimeout(() => setCopiedCoords(false), 2000);
    } catch {}
  };

  const toggleAssistance = (item) => {
    setForm((prev) => {
      const exists = prev.assistance_requirements.includes(item);
      return {
        ...prev,
        assistance_requirements: exists
          ? prev.assistance_requirements.filter((x) => x !== item)
          : [...prev.assistance_requirements, item]
      };
    });
  };

  const startVoiceSOS = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Voice recognition is not supported in this browser. Try Chrome or Edge.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = lang === "kn" ? "kn-IN" : lang === "hi" ? "hi-IN" : "en-IN";
    recognition.interimResults = false;
    setListening(true);
    setError("");

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setForm((prev) => ({
        ...prev,
        description: prev.description ? `${prev.description} ${transcript}` : transcript
      }));
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setError("Photo must be smaller than 1 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((prev) => ({ ...prev, image_data: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const runAiClassification = async () => {
    if (!form.description.trim()) return;
    try {
      const res = await api.post("/emergency/classify", {
        description: form.description,
        emergency_type: form.emergency_type,
        people_count: form.people_count
      });
      setAiPreview(res.data.analysis);
      setForm((prev) => ({
        ...prev,
        emergency_type: res.data.analysis.suggestedType,
        priority: res.data.analysis.suggestedPriority,
        people_count: res.data.analysis.extractedPeopleCount
      }));
    } catch {}
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setResultMsg("");

    if (!user) {
      setError("Please log in first so your SOS request is linked securely to your verified account.");
      return;
    }

    if (!isOnline) {
      queueRequest(form);
      setResultMsg("Offline mode: SOS request queued locally and will auto-sync when connectivity returns.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/emergency", form);
      const dupMsg = res.data.duplicateWarning?.length
        ? ` Note: ${res.data.duplicateWarning.length} similar active report(s) exist nearby.`
        : "";
      setResultMsg(`${res.data.message}${dupMsg}`);
      localStorage.removeItem(DRAFT_KEY);
      setForm((prev) => ({
        ...prev,
        description: "",
        medical_needs: "",
        assistance_requirements: [],
        address: "",
        image_data: ""
      }));
      setAiPreview(res.data.emergency?.ai_classification || null);
      loadSosContext();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to submit SOS request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id, nextStatus) => {
    await api.put(`/emergency/${id}/status`, { status: nextStatus });
    loadSosContext();
  };

  const filteredRequests = useMemo(() => {
    return myRequests.filter((r) => {
      const q = searchTerm.toLowerCase();
      const matchText =
        !q ||
        `${r.id} ${r.emergency_type} ${r.description} ${r.address || ""}`.toLowerCase().includes(q);
      const matchStatus = statusFilter === "ALL" || r.status === statusFilter;
      const matchPriority = priorityFilter === "ALL" || r.priority === priorityFilter;
      return matchText && matchStatus && matchPriority;
    });
  }, [myRequests, searchTerm, statusFilter, priorityFilter]);

  return (
    <div className="bg-[#071426] min-h-screen text-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* India 112 Demonstration Notice & Language Bar */}
        <div className="rounded-2xl border border-red-500/40 bg-gradient-to-r from-red-950/80 via-[#10243B] to-[#071426] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div className="flex items-start gap-3 max-w-3xl">
            <div className="p-2.5 rounded-xl bg-red-500/20 text-red-400 shrink-0">
              <PhoneCall className="w-5 h-5 animate-pulse" />
            </div>
            <div className="text-xs sm:text-sm space-y-1">
              <p className="font-bold text-white">
                For immediate life-threatening emergencies in India, dial <span className="text-[#FF6B35]">112</span> (Emergency) • <span className="text-sky-300">108</span> (Medical) • <span className="text-red-300">101</span> (Fire).
              </p>
              <p className="text-slate-300 text-xs">
                Demonstration platform notice: AI triage supports prioritization only; verified coordinators handle rescue dispatch.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-[#071426] border border-white/15 rounded-xl px-3 py-1.5">
            <Globe className="w-4 h-4 text-[#FF6B35]" />
            <select
              aria-label="SOS Language"
              value={lang}
              onChange={(e) => changeLanguage(e.target.value)}
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
            >
              <option value="en" className="bg-[#071426]">English</option>
              <option value="kn" className="bg-[#071426]">ಕನ್ನಡ (Kannada)</option>
              <option value="hi" className="bg-[#071426]">हिन्दी (Hindi)</option>
            </select>
          </div>
        </div>

        {/* Page Title */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
              <ShieldAlert className="w-4 h-4" /> Emergency Dispatch &amp; Coordination
            </span>
            <h1 className="text-3xl font-display font-bold text-white mt-1">{labels.heading}</h1>
            <p className="text-sm text-slate-300">{labels.sub}</p>
          </div>

          {!user && (
            <Link
              to="/login"
              className="px-4 py-2.5 rounded-xl bg-[#FF6B35] hover:bg-[#ff7e4f] text-white font-bold text-xs shadow-lg shadow-[#FF6B35]/25"
            >
              Sign In to Submit SOS →
            </Link>
          )}
        </div>

        {statusBanner && (
          <div className="rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-3 text-xs text-sky-200 flex items-center justify-between">
            <span>{statusBanner}</span>
            <button onClick={() => setStatusBanner("")} className="text-slate-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {queue.length > 0 && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-3">
            <span>
              <strong>{queue.length}</strong> offline SOS request(s) queued safely in local storage.
            </span>
            {isOnline && (
              <button
                onClick={syncQueue}
                className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-bold"
              >
                Sync Queued Requests Now
              </button>
            )}
          </div>
        )}

        {/* Main 2-Column Layout */}
        <div className="grid lg:grid-cols-12 gap-8">
          {/* Left: Comprehensive SOS Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#10243B]/75 p-6 space-y-6 shadow-2xl"
          >
            {error && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}
            {resultMsg && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{resultMsg}</span>
              </div>
            )}

            {/* Personal Details */}
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
                1. Personal Details
              </h2>
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={form.reporter_name}
                  onChange={(e) => setForm({ ...form, reporter_name: e.target.value })}
                  placeholder="Full Name"
                  className="px-3.5 py-2.5 rounded-xl bg-[#071426] border border-white/15 text-sm text-white"
                />
                <input
                  type="tel"
                  value={form.contact_phone}
                  onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                  placeholder="Phone Number"
                  className="px-3.5 py-2.5 rounded-xl bg-[#071426] border border-white/15 text-sm text-white"
                />
                <input
                  type="email"
                  value={form.reporter_email}
                  onChange={(e) => setForm({ ...form, reporter_email: e.target.value })}
                  placeholder="Email Address"
                  className="px-3.5 py-2.5 rounded-xl bg-[#071426] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            {/* Category, People Count & Severity */}
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
                2. Emergency Category &amp; Severity
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Emergency Category</label>
                  <select
                    value={form.emergency_type}
                    onChange={(e) => setForm({ ...form, emergency_type: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#071426] border border-white/15 text-sm text-white"
                  >
                    {EMERGENCY_TYPES.map((typeOpt) => (
                      <option key={typeOpt} value={typeOpt}>{typeOpt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">People Affected</label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={form.people_count}
                    onChange={(e) => setForm({ ...form, people_count: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#071426] border border-white/15 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SEVERITY_OPTIONS.map((sev) => (
                  <button
                    key={sev.value}
                    type="button"
                    onClick={() => setForm({ ...form, priority: sev.value })}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      form.priority === sev.value
                        ? sev.badge
                        : "border-white/10 bg-[#071426]/80 text-slate-300 hover:border-white/25"
                    }`}
                  >
                    <p className="text-xs font-bold">{sev.label}</p>
                    <p className="text-[10px] opacity-80 leading-tight mt-0.5">{sev.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Special Assistance & Medical Condition */}
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
                3. Special Assistance &amp; Medical Condition
              </h2>
              <div className="flex flex-wrap gap-2">
                {SPECIAL_ASSISTANCE.map((item) => {
                  const active = form.assistance_requirements.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleAssistance(item)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                        active
                          ? "bg-[#FF6B35]/20 border-[#FF6B35] text-white"
                          : "bg-[#071426]/80 border-white/10 text-slate-300 hover:border-white/25"
                      }`}
                    >
                      {active ? "✓ " : "+ "}
                      {item}
                    </button>
                  );
                })}
              </div>

              <div className="relative">
                <HeartPulse className="w-4 h-4 text-red-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={form.medical_needs}
                  onChange={(e) => setForm({ ...form, medical_needs: e.target.value })}
                  placeholder="Medical condition (injuries, disability, insulin/oxygen, urgent medicine)"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#071426] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            {/* Description + Voice SOS + AI Classification */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
                  4. Emergency Description
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={startVoiceSOS}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                      listening
                        ? "bg-red-500/20 border-red-500 text-red-300 animate-pulse"
                        : "bg-[#071426] border-white/15 text-slate-200 hover:border-white/30"
                    }`}
                  >
                    {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#FF6B35]" />}
                    {listening ? "Listening..." : "Voice SOS"}
                  </button>
                  <button
                    type="button"
                    onClick={runAiClassification}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#FF6B35]/15 border border-[#FF6B35]/40 text-[#FF6B35] hover:bg-[#FF6B35]/25"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Analyze with AI
                  </button>
                </div>
              </div>

              <textarea
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder='Example: "Flood water has entered my house. Four people are trapped on the first floor."'
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#071426] border border-white/15 text-sm text-white focus:border-[#FF6B35] focus:outline-none"
              />

              {aiPreview && (
                <div className="rounded-xl border border-[#FF6B35]/35 bg-[#FF6B35]/10 p-3.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between font-bold text-[#FF6B35]">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" /> AI Suggested: {aiPreview.suggestedType} ({aiPreview.suggestedPriority?.toUpperCase()})
                    </span>
                    <span>{Math.round((aiPreview.confidence || 0.85) * 100)}% confidence</span>
                  </div>
                  <p className="text-slate-200">{aiPreview.suggestedAction}</p>
                  <p className="text-[11px] text-slate-400 italic">{aiPreview.disclaimer}</p>
                </div>
              )}
            </div>

            {/* Location + Interactive Map Picker + Duplicate Check */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
                  5. Live GPS &amp; Interactive Map Location
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={detectGPS}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-500/15 border border-sky-500/35 text-sky-300 text-xs font-semibold hover:bg-sky-500/25"
                  >
                    <Crosshair className="w-3.5 h-3.5" /> Detect GPS
                  </button>
                  <button
                    type="button"
                    onClick={copyCoordinates}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#071426] border border-white/15 text-slate-200 text-xs font-semibold hover:border-white/30"
                  >
                    {copiedCoords ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCoords ? "Copied" : "Copy GPS"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowHeatmap((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                      showHeatmap
                        ? "bg-[#FF6B35]/20 border-[#FF6B35] text-[#FF6B35]"
                        : "bg-[#071426] border-white/15 text-slate-300"
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" /> Heatmap
                  </button>
                </div>
              </div>

              {gpsStatus && <p className="text-xs text-sky-300">{gpsStatus}</p>}

              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  type="number"
                  step="any"
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  placeholder="Latitude"
                  className="px-3 py-2 rounded-xl bg-[#071426] border border-white/15 text-xs text-white"
                />
                <input
                  type="number"
                  step="any"
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                  placeholder="Longitude"
                  className="px-3 py-2 rounded-xl bg-[#071426] border border-white/15 text-xs text-white"
                />
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Street / Landmark / Area"
                  className="px-3 py-2 rounded-xl bg-[#071426] border border-white/15 text-xs text-white"
                />
              </div>

              {/* Interactive Location Adjust Map */}
              <div className="rounded-xl overflow-hidden border border-white/15 h-56">
                <MapContainer
                  center={[Number(form.latitude) || 12.9716, Number(form.longitude) || 77.5946]}
                  zoom={12}
                  className="w-full h-full"
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapFlyTo lat={form.latitude} lng={form.longitude} />
                  <LocationPickerEvents
                    onPick={(lat, lng) => {
                      setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }));
                      setGpsStatus(`Pin updated to ${lat}, ${lng}`);
                    }}
                  />
                  <Marker
                    position={[Number(form.latitude) || 12.9716, Number(form.longitude) || 77.5946]}
                    icon={pinIcon}
                  >
                    <Popup>Reported SOS Location (click map anywhere to move)</Popup>
                  </Marker>

                  {showHeatmap &&
                    mapEmergencies
                      .filter((em) => em.latitude && em.longitude)
                      .map((em) => (
                        <Circle
                          key={`hm-${em.id}`}
                          center={[em.latitude, em.longitude]}
                          radius={700}
                          pathOptions={{
                            color: "#FF6B35",
                            fillColor: "#ef4444",
                            fillOpacity: 0.16,
                            weight: 1
                          }}
                        />
                      ))}
                </MapContainer>
              </div>
              <p className="text-[11px] text-slate-400">
                Tip: Click anywhere on the map to adjust your reported emergency coordinates.
              </p>

              {duplicates.length > 0 && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1">
                  <p className="font-bold">
                    Possible Duplicate Detection: {duplicates.length} active {form.emergency_type} SOS request(s) within 350m
                  </p>
                  {duplicates.slice(0, 2).map((d) => (
                    <p key={d.id} className="text-amber-100/80">
                      #{d.id} ({d.status}) — {d.address || d.description?.slice(0, 55)}
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* Alternative Contact & Photo Upload */}
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
                6. Alternative Contact &amp; Evidence Photo
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={form.alt_contact_name}
                  onChange={(e) => setForm({ ...form, alt_contact_name: e.target.value })}
                  placeholder="Alternative Contact Name"
                  className="px-3.5 py-2.5 rounded-xl bg-[#071426] border border-white/15 text-sm text-white"
                />
                <input
                  type="tel"
                  value={form.alt_contact_phone}
                  onChange={(e) => setForm({ ...form, alt_contact_phone: e.target.value })}
                  placeholder="Alternative Contact Phone"
                  className="px-3.5 py-2.5 rounded-xl bg-[#071426] border border-white/15 text-sm text-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-white/20 hover:border-[#FF6B35]/60 text-xs text-slate-200 cursor-pointer">
                  <Camera className="w-4 h-4 text-[#FF6B35]" />
                  <span>{form.image_data ? "Change photo" : "Attach incident photo (max 1MB)"}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
                {form.image_data && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, image_data: "" })}
                    className="text-xs text-red-400 hover:underline"
                  >
                    Remove photo
                  </button>
                )}
              </div>
              {form.image_data && (
                <img
                  src={form.image_data}
                  alt="Preview"
                  className="w-full max-h-44 object-cover rounded-xl border border-white/15"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 rounded-xl bg-[#FF6B35] hover:bg-[#ff7e4f] text-white font-display font-bold text-sm flex items-center justify-center gap-2 shadow-xl shadow-[#FF6B35]/30 transition disabled:opacity-60"
            >
              {!isOnline ? <WifiOff className="w-4 h-4" /> : <Send className="w-4 h-4" />}
              <span>
                {submitting ? "Dispatching SOS..." : !isOnline ? labels.queue : labels.submit}
              </span>
            </button>
          </form>

          {/* Right Column: Nearby Verified Volunteers + My SOS Requests & Tracking */}
          <div className="lg:col-span-5 space-y-6">
            {/* Nearby Verified Rescue Volunteers */}
            <div className="rounded-2xl border border-white/10 bg-[#10243B]/75 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-display font-bold text-white flex items-center gap-2">
                  <Truck className="w-4 h-4 text-emerald-400" /> Verified Volunteers Nearby
                </h2>
                <span className="text-[11px] text-slate-400">
                  {nearbyVolunteers.length} available in DB
                </span>
              </div>
              {nearbyVolunteers.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No verified available volunteers found in database for this area yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {nearbyVolunteers.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-xl bg-[#071426]/80 border border-white/10 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{v.name}</p>
                        <p className="text-slate-400 truncate">{v.skills}</p>
                        {v.phone && (
                          <p className="text-emerald-300 font-medium">Phone: {v.phone}</p>
                        )}
                      </div>
                      <span className="text-sky-300 font-bold shrink-0">
                        {v.distanceKm !== null ? `${v.distanceKm} km` : "Ready"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Search & Filters + SOS History */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#FF6B35]" /> {labels.myRequests}
                </h2>
                <span className="text-xs text-slate-400">{filteredRequests.length} request(s)</span>
              </div>

              {user && (
                <div className="rounded-2xl border border-white/10 bg-[#10243B]/60 p-3 space-y-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search by ID, category, or address..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#071426] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#071426] border border-white/10 text-xs text-white"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="pending">Pending Verification</option>
                      <option value="verified">Verified</option>
                      <option value="assigned">Team Assigned</option>
                      <option value="in_progress">Rescue In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                    <select
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#071426] border border-white/10 text-xs text-white"
                    >
                      <option value="ALL">All Priorities</option>
                      <option value="critical">Critical</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                </div>
              )}

              {!user ? (
                <div className="rounded-2xl border border-white/10 bg-[#10243B]/75 p-6 text-sm text-slate-300">
                  Sign in to submit SOS requests and track progress through{" "}
                  <span className="text-[#FF6B35] font-semibold">
                    Submitted → Pending Verification → Verified → Team Assigned → Rescue In Progress → Completed
                  </span>
                  .
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#10243B]/75 p-6 text-sm text-slate-400">
                  No SOS requests match your filter.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredRequests.map((req) => (
                    <EmergencyCard
                      key={req.id}
                      emergency={req}
                      actions={
                        <>
                          {user.role === "admin" && req.status === "pending" && (
                            <button
                              onClick={() => handleStatusChange(req.id, "verified")}
                              className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold text-xs"
                            >
                              Verify SOS
                            </button>
                          )}
                          {user.role === "admin" && req.status !== "completed" && (
                            <Link
                              to="/admin"
                              className="px-3 py-1.5 rounded-lg bg-[#FF6B35] text-white font-bold text-xs"
                            >
                              Assign Rescue Team →
                            </Link>
                          )}
                          {["pending", "verified"].includes(req.status) &&
                            (req.user_id === user.id || user.role === "admin") && (
                              <button
                                onClick={() => handleStatusChange(req.id, "cancelled")}
                                className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-slate-300 hover:text-red-300"
                              >
                                Cancel Request
                              </button>
                            )}
                        </>
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
