import { Link } from "react-router-dom";
import {
  Globe,
  Mail,
  MapPin,
  PhoneCall,
  Radio,
  Share2,
  ShieldAlert
} from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#050E1B] text-slate-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Brand & Description */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF6B35] to-red-600 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <span className="font-display font-bold text-white text-xl">
              ResQ<span className="text-[#FF6B35]">Link</span>
            </span>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed">
            Smart Disaster Relief & Emergency Coordination Platform connecting affected citizens,
            verified volunteers, donors, and emergency teams in real time.
          </p>
          <div className="flex items-center gap-2.5 pt-1">
            {[
              { icon: Globe, label: "Website", href: "/" },
              { icon: Radio, label: "Live Alerts", href: "/map" },
              { icon: Share2, label: "Community", href: "/volunteer" }
            ].map((soc) => {
              const Icon = soc.icon;
              return (
                <Link
                  key={soc.label}
                  to={soc.href}
                  aria-label={soc.label}
                  className="w-9 h-9 rounded-lg bg-[#10243B] border border-white/10 flex items-center justify-center text-slate-300 hover:text-[#FF6B35] hover:border-[#FF6B35]/40 transition"
                >
                  <Icon className="w-4 h-4" />
                </Link>
              );
            })}
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h4 className="text-sm font-display font-bold text-white uppercase tracking-wider mb-4">
            Quick Links
          </h4>
          <ul className="space-y-2.5 text-sm text-slate-400">
            <li><Link to="/" className="hover:text-[#FF6B35] transition">Home</Link></li>
            <li><Link to="/map" className="hover:text-[#FF6B35] transition">Live Disaster Map</Link></li>
            <li><Link to="/volunteer" className="hover:text-[#FF6B35] transition">Volunteer Network</Link></li>
            <li><Link to="/donations" className="hover:text-[#FF6B35] transition">Donations & Aid</Link></li>
            <li><Link to="/resources" className="hover:text-[#FF6B35] transition">Relief Resources</Link></li>
            <li><Link to="/login" className="hover:text-[#FF6B35] transition">Command Login</Link></li>
          </ul>
        </div>

        {/* Emergency Services */}
        <div>
          <h4 className="text-sm font-display font-bold text-white uppercase tracking-wider mb-4">
            Emergency Services
          </h4>
          <ul className="space-y-3 text-sm text-slate-300">
            <li className="flex items-center gap-2.5">
              <PhoneCall className="w-4 h-4 text-[#FF6B35]" />
              <span>National Emergency: <strong className="text-white">112</strong></span>
            </li>
            <li className="flex items-center gap-2.5">
              <PhoneCall className="w-4 h-4 text-sky-400" />
              <span>Disaster Control (NDRF): <strong className="text-white">1070 / 1077</strong></span>
            </li>
            <li className="flex items-center gap-2.5">
              <PhoneCall className="w-4 h-4 text-emerald-400" />
              <span>Medical Ambulance: <strong className="text-white">108</strong></span>
            </li>
            <li className="flex items-center gap-2.5">
              <PhoneCall className="w-4 h-4 text-red-400" />
              <span>Fire & Rescue: <strong className="text-white">101</strong></span>
            </li>
          </ul>
        </div>

        {/* Contact Information */}
        <div>
          <h4 className="text-sm font-display font-bold text-white uppercase tracking-wider mb-4">
            Contact Information
          </h4>
          <ul className="space-y-3 text-sm text-slate-400">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#FF6B35] shrink-0 mt-0.5" />
              <span>Emergency Operations Center, Bengaluru, Karnataka, India</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#FF6B35] shrink-0" />
              <span>command@resqlink.org</span>
            </li>
            <li className="flex items-center gap-2.5">
              <PhoneCall className="w-4 h-4 text-[#FF6B35] shrink-0" />
              <span>+91-80-2553-0001 (24/7 Desk)</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-5 text-center text-xs text-slate-400">
        © 2026 ResQLink. All Rights Reserved.
      </div>
    </footer>
  );
}
