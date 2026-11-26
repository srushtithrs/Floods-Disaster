import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Clock,
  HeartHandshake,
  MapPin,
  MapPinned,
  Package,
  Radio,
  ShieldCheck,
  Siren,
  Sparkles,
  Users
} from "lucide-react";
import api from "../services/api";
import EmergencyCard from "../components/EmergencyCard";
import "./Home.css";

function AnimatedNumber({ target, prefix = "", suffix = "" }) {
  const [display, setDisplay] = useState(0);
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    const end = Number(target) || 0;
    const duration = 900;
    const startTime = performance.now();

    let rafId;
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(end * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [visible, target]);

  return (
    <span ref={ref}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

const KEY_SERVICES = [
  {
    title: "Real-Time Disaster Map",
    desc: "View disaster locations, safe relief camps, trauma hospitals, and active emergency hazard zones.",
    icon: MapPinned,
    to: "/map"
  },
  {
    title: "Volunteer Coordination",
    desc: "Connect verified rescue volunteers with affected communities based on proximity and skills.",
    icon: Users,
    to: "/volunteer"
  },
  {
    title: "Emergency Assistance",
    desc: "Submit instant SOS requests with GPS coordinates, Voice SOS, and live status tracking.",
    icon: Siren,
    to: "/sos"
  },
  {
    title: "Donations & Support",
    desc: "Contribute essential relief supplies and transparent financial assistance with instant receipts.",
    icon: HeartHandshake,
    to: "/donations"
  },
  {
    title: "Resource Management",
    desc: "Track drinking water, food packets, medicines, blankets, and predicted supply shortages.",
    icon: Package,
    to: "/resources"
  }
];

const WHY_RESQLINK = [
  {
    title: "Fast Emergency Response",
    desc: "AI-assisted priority triage helps dispatchers verify and act on critical SOS reports within minutes.",
    icon: Clock
  },
  {
    title: "Real-Time Coordination",
    desc: "Live Socket.IO messaging and map markers keep citizens, field units, and command hubs aligned.",
    icon: Radio
  },
  {
    title: "Verified Volunteer Support",
    desc: "Skill-tagged and coordinator-verified responders are matched accurately to nearby emergencies.",
    icon: ShieldCheck
  },
  {
    title: "Transparent Resource Tracking",
    desc: "Every donation receipt and relief supply distribution is logged with a verifiable audit trail.",
    icon: CheckCircle2
  }
];

export default function Home() {
  const [liveAlerts, setLiveAlerts] = useState([]);
  const [hazards, setHazards] = useState([]);
  const [stats, setStats] = useState({
    affectedPeople: 1240,
    activeVolunteers: 85,
    reliefMaterials: 1125,
    totalDonations: 150000,
    isLiveFromDb: false
  });
  const [showAlertsDrawer, setShowAlertsDrawer] = useState(false);

  useEffect(() => {
    Promise.allSettled([api.get("/emergency"), api.get("/map"), api.get("/resources")]).then(
      ([emRes, mapRes, resRes]) => {
        let affectedCount = 0;
        let resourceCount = 0;
        let hasLive = false;

        if (emRes.status === "fulfilled") {
          const list = emRes.value.data.emergencies || [];
          setLiveAlerts(list);
          affectedCount = list.reduce((sum, e) => sum + Number(e.people_count || 0), 0);
          if (list.length > 0) hasLive = true;
        }
        if (mapRes.status === "fulfilled") {
          setHazards(mapRes.value.data.hazards || []);
        }
        if (resRes.status === "fulfilled") {
          const resList = resRes.value.data.resources || [];
          resourceCount = resList.reduce((sum, r) => sum + Number(r.quantity || 0), 0);
          if (resList.length > 0) hasLive = true;
        }

        if (hasLive) {
          setStats((prev) => ({
            ...prev,
            affectedPeople: affectedCount || prev.affectedPeople,
            reliefMaterials: resourceCount || prev.reliefMaterials,
            isLiveFromDb: true
          }));
        }
      }
    );
  }, []);

  const statCards = [
    {
      title: "Affected People",
      value: stats.affectedPeople,
      desc: stats.isLiveFromDb
        ? "Reported across verified API incidents"
        : "Demo baseline • Connect API for live count",
      icon: AlertTriangle,
      badge: stats.isLiveFromDb ? "Live API" : "Demo Data"
    },
    {
      title: "Active Volunteers",
      value: stats.activeVolunteers,
      desc: "Demo baseline • Verified responders on standby",
      icon: Users,
      badge: "Demo Baseline"
    },
    {
      title: "Relief Materials",
      value: stats.reliefMaterials,
      desc: stats.isLiveFromDb
        ? "Live water, rations & medical kits in stock"
        : "Demo baseline • Tracked supply units",
      icon: Package,
      badge: stats.isLiveFromDb ? "Live API" : "Demo Data"
    },
    {
      title: "Total Donations",
      value: stats.totalDonations,
      prefix: "₹",
      desc: "Demo baseline • Transparent relief contributions",
      icon: HeartHandshake,
      badge: "Demo Baseline"
    }
  ];

  return (
    <div className="bg-[#071426] text-slate-100">
      {/* 1. Cinematic Hero Section */}
      <section className="relative min-h-[580px] lg:min-h-[640px] flex items-center overflow-hidden border-b border-white/10">
        <img
          src="/hero-rescue.jpg"
          alt="Disaster rescue workers, emergency vehicles, and helicopter rescue operations"
          className="absolute inset-0 w-full h-full object-cover object-center scale-105 resq-fade-in"
        />
        {/* Dark Navy Gradient Overlay for Readability */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#071426]/95 via-[#071426]/80 to-[#071426]/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071426] via-transparent to-[#071426]/40" />
        <div className="absolute -bottom-24 right-10 w-80 h-80 rounded-full bg-[#FF6B35]/20 blur-3xl resq-glow-orb pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FF6B35]/15 border border-[#FF6B35]/40 text-[#FF6B35] text-xs sm:text-sm font-semibold resq-slide-up">
              <Sparkles className="w-4 h-4" />
              <span>Help Today... Hope Tomorrow...</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-display font-bold text-white leading-[1.1] tracking-tight resq-slide-up resq-delay-1">
              Together We Respond.{" "}
              <span className="text-[#FF6B35]">Together We Recover.</span>
            </h1>

            <p className="text-base sm:text-xl text-slate-300 max-w-2xl leading-relaxed resq-slide-up resq-delay-2">
              Real-time disaster relief coordination for a safer, stronger community.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2 resq-slide-up resq-delay-3">
              <Link
                to="/sos"
                className="inline-flex items-center gap-2.5 px-7 py-4 rounded-2xl bg-[#FF6B35] hover:bg-[#ff7e4f] text-white font-display font-bold text-base shadow-2xl shadow-[#FF6B35]/35 transition transform hover:-translate-y-0.5"
              >
                <AlertTriangle className="w-5 h-5" />
                <span>Emergency SOS</span>
              </Link>

              <Link
                to="/map"
                className="inline-flex items-center gap-2.5 px-7 py-4 rounded-2xl border border-white/25 bg-[#10243B]/60 hover:bg-[#10243B] hover:border-[#FF6B35]/60 backdrop-blur-md text-white font-display font-semibold text-base transition transform hover:-translate-y-0.5"
              >
                <MapPin className="w-5 h-5 text-[#FF6B35]" />
                <span>View Live Map</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Live Statistics Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="resq-glass-card rounded-2xl p-6 space-y-3 shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-xl bg-[#FF6B35]/15 border border-[#FF6B35]/30 text-[#FF6B35]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/10 text-slate-300">
                    {card.badge}
                  </span>
                </div>
                <div>
                  <p className="text-3xl font-display font-bold text-white">
                    <AnimatedNumber target={card.value} prefix={card.prefix || ""} />
                  </p>
                  <p className="text-sm font-semibold text-slate-200 mt-1">{card.title}</p>
                  <p className="text-xs text-slate-400 mt-1">{card.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Our Key Services Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-[#FF6B35]">
            Integrated Relief Modules
          </span>
          <h2 className="text-3xl sm:text-4xl font-display font-bold text-white">
            Our Key Services
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            Everything responders, citizens, donors, and command coordinators need in one platform.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {KEY_SERVICES.map((svc) => {
            const Icon = svc.icon;
            return (
              <div
                key={svc.title}
                className="resq-glass-card rounded-2xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#FF6B35]/15 border border-[#FF6B35]/30 flex items-center justify-center text-[#FF6B35]">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-display font-bold text-white">{svc.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{svc.desc}</p>
                </div>

                <Link
                  to={svc.to}
                  className="inline-flex items-center gap-2 text-sm font-bold text-[#FF6B35] hover:text-[#ff8b60] transition group"
                >
                  <span>Explore</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Emergency Alert Banner Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 space-y-6">
        <div className="rounded-3xl border border-[#FF6B35]/40 bg-gradient-to-r from-[#FF6B35]/20 via-[#10243B] to-[#071426] p-8 sm:p-10 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
              <BellRing className="w-4 h-4 animate-pulse" />
              <span>Verified Alert Feed</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-white">
              Stay Alert. Stay Safe.
            </h2>
            <p className="text-sm sm:text-base text-slate-300">
              Get important disaster updates and emergency notifications.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowAlertsDrawer((v) => !v)}
              className="px-6 py-3.5 rounded-xl bg-[#FF6B35] hover:bg-[#ff7e4f] text-white font-display font-bold text-sm shadow-lg shadow-[#FF6B35]/30 transition"
            >
              {showAlertsDrawer ? "Hide Latest Alerts" : "View Latest Alerts"}
            </button>
            <Link
              to="/map"
              className="px-5 py-3.5 rounded-xl border border-white/15 bg-[#10243B] hover:border-[#FF6B35]/50 text-white font-semibold text-sm transition"
            >
              Alert Map
            </Link>
          </div>
        </div>

        {showAlertsDrawer && (
          <div className="space-y-4 resq-fade-in">
            <div className="flex items-center justify-between text-xs text-slate-400 px-1">
              <span>
                {liveAlerts.length > 0
                  ? "Verified incidents & advisories from your ResQLink backend:"
                  : "Sample alert feed (demo preview until verified API alerts are posted):"}
              </span>
              <span>{hazards.length} hazard zone(s) active</span>
            </div>

            {liveAlerts.length > 0 ? (
              <div className="grid md:grid-cols-3 gap-5">
                {liveAlerts.slice(0, 3).map((em) => (
                  <EmergencyCard key={em.id} emergency={em} showTimeline={false} />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-[#10243B] p-5 text-sm text-slate-300">
                <span className="text-[11px] uppercase font-bold text-[#FF6B35] mr-2">
                  [Sample Advisory]
                </span>
                Heavy rainfall advisory in low-lying zones. Check the Live Map for verified relief
                camps and shelter capacities.
              </div>
            )}
          </div>
        )}
      </section>

      {/* 5. About ResQLink & Why Choose Us */}
      <section id="about" className="relative overflow-hidden border-t border-white/10 bg-[#10243B]/45 py-20">
        <div className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#FF6B35]/10 blur-3xl resq-glow-orb" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="text-center max-w-3xl mx-auto space-y-3 resq-slide-up">
            <span className="text-xs font-bold uppercase tracking-widest text-[#FF6B35]">
              About ResQLink
            </span>
            <h2 className="text-3xl sm:text-4xl font-display font-bold text-white">
              Why Choose ResQLink?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              During floods, earthquakes, landslides, and fires, communication delays cost lives.
              ResQLink unifies SOS reporting, live GPS mapping, AI triage, verified volunteers, and
              transparent aid logistics into one rapid-response platform.
            </p>
          </div>

          {/* Problem vs Solution + Mission Highlights */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="resq-glass-card rounded-2xl p-6 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FF6B35]">
                The Challenge We Solve
              </span>
              <h3 className="text-xl font-display font-bold text-white">
                Eliminating Fragmented Disaster Response
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Affected citizens often struggle to reach rescue teams while volunteers, NGOs, and
                donors operate in disconnected groups without real-time visibility into urgent
                locations or relief stock shortages.
              </p>
            </div>

            <div className="resq-glass-card rounded-2xl p-6 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Our Architecture
              </span>
              <h3 className="text-xl font-display font-bold text-white">
                Centralized Coordination from SOS to Recovery
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Built with React, Leaflet OpenStreetMap, Socket.IO real-time messaging, AI priority
                classification, multilingual support (English, Kannada, Hindi), and offline SOS
                queuing so help remains reachable even during weak connectivity.
              </p>
            </div>
          </div>

          {/* 4 Core Pillars */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {WHY_RESQLINK.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  style={{ animationDelay: `${idx * 0.1}s` }}
                  className="resq-glass-card resq-slide-up rounded-2xl p-6 space-y-3"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#FF6B35]/15 border border-[#FF6B35]/30 flex items-center justify-center text-[#FF6B35]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-display font-bold text-white">{feat.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Animated End-to-End Rescue Workflow Strip */}
          <div className="rounded-3xl border border-white/10 bg-[#071426]/80 p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-display font-bold text-white">
                End-to-End Coordinated Rescue Lifecycle
              </h3>
              <span className="text-xs text-[#FF6B35] font-semibold">
                Human-Verified Dispatch Guarantee
              </span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { step: "01", title: "SOS + GPS Submitted", text: "Citizen submits SOS via form, Voice SOS, or offline queue." },
                { step: "02", title: "AI Triage & Verify", text: "AI suggests severity while coordinators verify authenticity." },
                { step: "03", title: "Smart Volunteer Match", text: "Nearest verified responder is matched by skills & distance." },
                { step: "04", title: "Rescue & Relief Audit", text: "Real-time chat, safe zone routing & transparent stock logs." }
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-white/10 bg-[#10243B]/60 p-4 space-y-1.5 hover:border-[#FF6B35]/50 transition transform hover:-translate-y-1"
                >
                  <span className="text-xs font-bold text-[#FF6B35]">STEP {item.step}</span>
                  <p className="text-sm font-bold text-white">{item.title}</p>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
