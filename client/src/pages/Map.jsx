import { useEffect, useMemo, useState } from "react";
import { Circle, MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import { Compass, Filter, Flame, Hospital, Layers, MapPin, Shield } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

// Clean SVG divIcons so Leaflet markers never break on bundler asset paths
function makePin(color, label) {
  return L.divIcon({
    className: "custom-pin",
    html: `<div style="background:${color};width:26px;height:26px;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;font-weight:700;box-shadow:0 2px 10px rgba(0,0,0,.5)">${label}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13]
  });
}

const ICONS = {
  critical: makePin("#dc2626", "!"),
  high: makePin("#f97316", "!"),
  medium: makePin("#eab308", "•"),
  low: makePin("#38bdf8", "•"),
  camp: makePin("#10b981", "S"),
  hospital: makePin("#0ea5e9", "+"),
  volunteer: makePin("#a855f7", "V"),
  user: makePin("#f43f5e", "U")
};

function distanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function MapPage() {
  const { user } = useAuth();
  const [data, setData] = useState({ camps: [], hazards: [], emergencies: [], volunteers: [] });
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showHazards, setShowHazards] = useState(true);
  const [showCamps, setShowCamps] = useState(true);
  const [userPos, setUserPos] = useState([12.9716, 77.5946]);

  useEffect(() => {
    api
      .get("/map")
      .then((res) => setData(res.data))
      .catch(() => {});
  }, [user]);

  const locateMe = () => {
    navigator.geolocation?.getCurrentPosition((pos) => {
      setUserPos([pos.coords.latitude, pos.coords.longitude]);
    });
  };

  const filteredEmergencies = useMemo(() => {
    if (typeFilter === "ALL") return data.emergencies;
    return data.emergencies.filter((e) => e.emergency_type === typeFilter);
  }, [data.emergencies, typeFilter]);

  const nearestSafeZone = useMemo(() => {
    if (!data.camps.length) return null;
    return data.camps
      .map((c) => ({
        ...c,
        dist: distanceKm(userPos[0], userPos[1], c.latitude, c.longitude)
      }))
      .sort((a, b) => a.dist - b.dist)[0];
  }, [data.camps, userPos]);

  const emergencyTypes = useMemo(() => {
    const set = new Set(data.emergencies.map((e) => e.emergency_type));
    return ["ALL", ...Array.from(set)];
  }, [data.emergencies]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-white flex items-center gap-2">
            <MapPin className="w-6 h-6 text-orange-400" />
            Live Disaster Relief & Safe Zone Map
          </h1>
          <p className="text-sm text-slate-400">
            OpenStreetMap live view of emergencies, hazard zones, hospitals, and verified shelters
          </p>
        </div>

        <button
          onClick={locateMe}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-semibold hover:bg-sky-500/25"
        >
          <Compass className="w-4 h-4" /> Center on My GPS
        </button>
      </div>

      {/* Filter & Layer Controls */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="w-4 h-4 text-orange-400" />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
          >
            {emergencyTypes.map((t) => (
              <option key={t} value={t}>
                {t === "ALL" ? "All Emergency Types" : t}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 cursor-pointer">
            <input type="checkbox" checked={showCamps} onChange={(e) => setShowCamps(e.target.checked)} />
            <Shield className="w-3.5 h-3.5 text-emerald-400" /> Camps & Hospitals
          </label>

          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 cursor-pointer">
            <input type="checkbox" checked={showHazards} onChange={(e) => setShowHazards(e.target.checked)} />
            <Flame className="w-3.5 h-3.5 text-red-400" /> Hazard Zones
          </label>

          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 cursor-pointer">
            <input type="checkbox" checked={showHeatmap} onChange={(e) => setShowHeatmap(e.target.checked)} />
            <Layers className="w-3.5 h-3.5 text-orange-400" /> Intensity Heatmap
          </label>
        </div>

        {nearestSafeZone && (
          <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-xl">
            Nearest Safe Zone: <strong>{nearestSafeZone.camp_name}</strong> ({nearestSafeZone.dist.toFixed(1)} km away •{" "}
            {nearestSafeZone.available_places} places)
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-9 rounded-2xl overflow-hidden border border-slate-800 h-[540px]">
          <MapContainer center={userPos} zoom={12} className="w-full h-full">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <Marker position={userPos} icon={ICONS.user}>
              <Popup>Your Reference Location</Popup>
            </Marker>

            {filteredEmergencies.map((em) => (
              <div key={`em-${em.id}`}>
                <Marker
                  position={[em.latitude, em.longitude]}
                  icon={ICONS[em.priority] || ICONS.high}
                >
                  <Popup>
                    <div className="space-y-1 text-xs">
                      <p className="font-bold text-orange-400">
                        {em.emergency_type} ({em.priority.toUpperCase()})
                      </p>
                      <p>{em.description}</p>
                      <p className="text-slate-400">
                        People: {em.people_count} • Status: {em.status}
                      </p>
                    </div>
                  </Popup>
                </Marker>
                {showHeatmap && (
                  <Circle
                    center={[em.latitude, em.longitude]}
                    radius={em.priority === "critical" ? 1300 : 800}
                    pathOptions={{
                      color: em.priority === "critical" ? "#ef4444" : "#f97316",
                      fillColor: em.priority === "critical" ? "#ef4444" : "#f97316",
                      fillOpacity: 0.18,
                      weight: 1
                    }}
                  />
                )}
              </div>
            ))}

            {showCamps &&
              data.camps.map((camp) => (
                <Marker
                  key={`camp-${camp.id}`}
                  position={[camp.latitude, camp.longitude]}
                  icon={camp.camp_type === "hospital" ? ICONS.hospital : ICONS.camp}
                >
                  <Popup>
                    <div className="text-xs space-y-1">
                      <p className="font-bold text-emerald-400">{camp.camp_name}</p>
                      <p>{camp.address}</p>
                      <p>
                        Available Spots: <strong>{camp.available_places}</strong> / {camp.capacity}
                      </p>
                      <p>Contact: {camp.contact_phone}</p>
                    </div>
                  </Popup>
                </Marker>
              ))}

            {showHazards &&
              data.hazards.map((hz) => (
                <Circle
                  key={`hz-${hz.id}`}
                  center={[hz.latitude, hz.longitude]}
                  radius={hz.radius_meters || 1200}
                  pathOptions={{
                    color: "#eab308",
                    fillColor: "#eab308",
                    fillOpacity: 0.14,
                    dashArray: "6 6"
                  }}
                >
                  <Popup>
                    <div className="text-xs space-y-1">
                      <p className="font-bold text-amber-400">{hz.title}</p>
                      <p>{hz.advisory}</p>
                    </div>
                  </Popup>
                </Circle>
              ))}

            {user?.role === "admin" &&
              data.volunteers.map((v) => (
                <Marker
                  key={`vol-${v.id}`}
                  position={[v.latitude, v.longitude]}
                  icon={ICONS.volunteer}
                >
                  <Popup>
                    <div className="text-xs space-y-1">
                      <p className="font-bold text-purple-300">Volunteer: {v.name}</p>
                      <p>Skills: {v.skills}</p>
                      <p>Status: {v.availability ? "Available" : "Busy"}</p>
                    </div>
                  </Popup>
                </Marker>
              ))}
          </MapContainer>
        </div>

        {/* Legend & Safe Zone List */}
        <div className="lg:col-span-3 space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-2.5 text-xs">
            <h3 className="font-display font-bold text-white text-sm">Map Legend</h3>
            <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-red-600" /> Critical SOS</div>
            <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-orange-500" /> High Priority SOS</div>
            <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-emerald-500" /> Safe Zone / Relief Camp</div>
            <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-sky-500" /> Hospital / Trauma Center</div>
            <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-amber-400" /> Hazard / Weather Zone</div>
            {user?.role === "admin" && (
              <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-purple-500" /> Volunteer Unit (Admin Only)</div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3">
            <h3 className="font-display font-bold text-white text-sm flex items-center gap-1.5">
              <Hospital className="w-4 h-4 text-emerald-400" /> Verified Safe Zones
            </h3>
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {data.camps.map((c) => (
                <div key={c.id} className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 text-xs space-y-1">
                  <p className="font-semibold text-white">{c.camp_name}</p>
                  <p className="text-slate-400">{c.address}</p>
                  <p className="text-emerald-400 font-semibold">
                    {c.available_places} / {c.capacity} beds open
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
