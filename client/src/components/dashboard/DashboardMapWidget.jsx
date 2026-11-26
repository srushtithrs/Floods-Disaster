import { Circle, MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import { Link } from "react-router-dom";
import { ExternalLink, MapPin } from "lucide-react";

function makePin(color, label) {
  return L.divIcon({
    className: "custom-pin",
    html: `<div style="background:${color};width:22px;height:22px;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:700;box-shadow:0 2px 6px rgba(15,23,42,.35)">${label}</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11]
  });
}

const ICONS = {
  critical: makePin("#dc2626", "!"),
  high: makePin("#2563eb", "!"),
  medium: makePin("#0284c7", "•"),
  low: makePin("#38bdf8", "•"),
  camp: makePin("#059669", "S"),
  hospital: makePin("#0ea5e9", "+")
};

export default function DashboardMapWidget({ emergencies = [], camps = [], hazards = [] }) {
  const center = emergencies[0]?.latitude
    ? [emergencies[0].latitude, emergencies[0].longitude]
    : [12.9716, 77.5946];

  return (
    <div className="rounded-2xl border border-blue-100 bg-white shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-display font-bold text-slate-900">
              Live Relief & Hazard Map
            </h3>
            <p className="text-xs text-slate-500">
              {emergencies.length} active markers • {camps.length} verified shelters
            </p>
          </div>
        </div>
        <Link
          to="/map"
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
        >
          Full Map <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="h-72 w-full">
        <MapContainer center={center} zoom={11} className="w-full h-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {emergencies
            .filter((e) => e.latitude && e.longitude)
            .map((em) => (
              <Marker
                key={`em-${em.id}`}
                position={[em.latitude, em.longitude]}
                icon={ICONS[em.priority] || ICONS.high}
              >
                <Popup>
                  <div className="text-xs space-y-1 text-slate-900">
                    <p className="font-bold text-blue-700">
                      {em.emergency_type} ({em.priority})
                    </p>
                    <p>{em.address || em.description?.slice(0, 60)}</p>
                  </div>
                </Popup>
              </Marker>
            ))}

          {camps.map((c) => (
            <Marker
              key={`camp-${c.id}`}
              position={[c.latitude, c.longitude]}
              icon={c.camp_type === "hospital" ? ICONS.hospital : ICONS.camp}
            >
              <Popup>
                <div className="text-xs space-y-1 text-slate-900">
                  <p className="font-bold text-emerald-700">{c.camp_name}</p>
                  <p>
                    Open spaces: {c.available_places} / {c.capacity}
                  </p>
                </div>
              </Popup>
            </Marker>
          ))}

          {hazards.map((hz) => (
            <Circle
              key={`hz-${hz.id}`}
              center={[hz.latitude, hz.longitude]}
              radius={hz.radius_meters || 1200}
              pathOptions={{
                color: "#2563eb",
                fillColor: "#3b82f6",
                fillOpacity: 0.14,
                weight: 1.5
              }}
            />
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
