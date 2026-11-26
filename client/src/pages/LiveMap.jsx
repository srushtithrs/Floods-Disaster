import React, { useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Circle,
  useMap
} from "react-leaflet";
import L from "leaflet";
import {
  Activity, AlertTriangle, Bell, Box,
  ChevronDown, Heart, Hospital, Layers, LocateFixed,
  MapPin, Navigation, RefreshCw, Search,
  ShieldCheck, Siren, Tent, Truck, Users, Droplets,
  X, Menu
} from "lucide-react";
import "leaflet/dist/leaflet.css";
import "./LiveMap.css";

// DEMO DATA ONLY. Replace these records with your backend API data.
const demoIncidents = [
  {
    id: "ER-1024",
    type: "Flood Rescue",
    location: "Yelahanka, Bengaluru",
    description: "Demonstration incident: rescue assistance requested.",
    priority: "Critical",
    people: 4,
    status: "Pending",
    time: "Demo record",
    lat: 13.1007,
    lng: 77.5963
  },
  {
    id: "ER-1023",
    type: "Medical Help",
    location: "Hebbal, Bengaluru",
    description: "Demonstration medical assistance request.",
    priority: "High",
    people: 2,
    status: "Assigned",
    time: "Demo record",
    lat: 13.0358,
    lng: 77.597
  },
  {
    id: "ER-1022",
    type: "Food Supply",
    location: "Indiranagar, Bengaluru",
    description: "Demonstration food supply request.",
    priority: "Medium",
    people: 8,
    status: "In Progress",
    time: "Demo record",
    lat: 12.9784,
    lng: 77.6408
  },
  {
    id: "ER-1021",
    type: "Shelter Needed",
    location: "Electronic City, Bengaluru",
    description: "Demonstration shelter assistance request.",
    priority: "Low",
    people: 3,
    status: "Pending",
    time: "Demo record",
    lat: 12.8399,
    lng: 77.677
  }
];

const demoPlaces = [
  { id: "team1", name: "Rescue Team Alpha", type: "team", lat: 12.991, lng: 77.57 },
  { id: "team2", name: "Rescue Team Bravo", type: "team", lat: 13.055, lng: 77.62 },
  { id: "camp1", name: "Yelahanka Relief Camp", type: "camp", lat: 13.112, lng: 77.58 },
  { id: "hospital1", name: "Demo Hospital Location", type: "hospital", lat: 12.96, lng: 77.61 },
  { id: "water1", name: "Water Distribution Point", type: "water", lat: 12.95, lng: 77.55 }
];

const markerStyles = {
  Critical: { symbol: "!", color: "#ef4444" },
  High: { symbol: "!", color: "#f97316" },
  Medium: { symbol: "●", color: "#eab308" },
  Low: { symbol: "●", color: "#3b82f6" },
  team: { symbol: "🚚", color: "#22c55e" },
  camp: { symbol: "⛺", color: "#a855f7" },
  hospital: { symbol: "✚", color: "#38bdf8" },
  water: { symbol: "💧", color: "#06b6d4" }
};

function createMarkerIcon(type) {
  const style = markerStyles[type] || markerStyles.Low;

  return L.divIcon({
    className: "resqlink-marker-wrapper",
    html: `<div class="resqlink-marker" style="--marker-color:${style.color}">
      <span>${style.symbol}</span>
    </div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19]
  });
}

function MapController({ selected }) {
  const map = useMap();

  React.useEffect(() => {
    if (selected) {
      map.flyTo([selected.lat, selected.lng], 14, { duration: 1.2 });
    }
  }, [selected, map]);

  return null;
}

function MapEvents() {
  const map = useMap();

  React.useEffect(() => {
    const locateHandler = (event) => {
      const { lat, lng } = event.detail;
      map.flyTo([lat, lng], 15, { duration: 1.2 });
    };

    const resetHandler = () => {
      map.flyTo([12.9716, 77.5946], 11, { duration: 1.2 });
    };

    window.addEventListener("resqlink-locate", locateHandler);
    window.addEventListener("resqlink-reset-map", resetHandler);

    return () => {
      window.removeEventListener("resqlink-locate", locateHandler);
      window.removeEventListener("resqlink-reset-map", resetHandler);
    };
  }, [map]);

  return null;
}

function StatCard({ icon: Icon, value, label, color }) {
  return (
    <div className="lm-stat-card">
      <div className="lm-stat-icon" style={{ color }}>
        <Icon size={25} />
      </div>
      <div>
        <h2>{value}</h2>
        <p>{label}</p>
      </div>
    </div>
  );
}

export default function LiveMap() {
  const [selected, setSelected] = useState(demoIncidents[0]);
  const [search, setSearch] = useState("");
  const [showLayers, setShowLayers] = useState(true);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [filters, setFilters] = useState({
    incidents: true,
    teams: true,
    camps: true,
    hospitals: true,
    water: true
  });
  const [priority, setPriority] = useState("All Priorities");
  const [status, setStatus] = useState("All Status");

  const filteredIncidents = useMemo(() => {
    return demoIncidents.filter((item) => {
      const matchesSearch =
        `${item.id} ${item.type} ${item.location}`
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesPriority =
        priority === "All Priorities" || item.priority === priority;

      const matchesStatus =
        status === "All Status" || item.status === status;

      return matchesSearch && matchesPriority && matchesStatus;
    });
  }, [search, priority, status]);

  const toggleFilter = (name) => {
    setFilters((old) => ({ ...old, [name]: !old[name] }));
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by this browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const event = new CustomEvent("resqlink-locate", {
          detail: {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          }
        });
        window.dispatchEvent(event);
      },
      () => alert("Location permission was not granted.")
    );
  };

  const resetMap = () => {
    setSelected(null);
    window.dispatchEvent(new CustomEvent("resqlink-reset-map"));
  };

  return (
    <div className="lm-page">
      <header className="lm-header">
        <div className="lm-brand">
          <div className="lm-brand-icon"><Heart size={27} /></div>
          <div>
            <h2>ResQLink</h2>
            <span>Disaster Relief &amp; Emergency Coordination</span>
          </div>
        </div>

        <nav className="lm-nav">
          <a href="/">Home</a>
          <a className="active" href="/map"><MapPin size={17} /> Live Map</a>
          <a href="/sos"><Siren size={17} /> SOS</a>
          <a href="/volunteer"><Users size={17} /> Volunteer</a>
          <a href="/donations"><Heart size={17} /> Donate</a>
          <a href="/resources"><Box size={17} /> Resources</a>
        </nav>

        <div className="lm-header-right">
          <button className="lm-icon-button" aria-label="Notifications">
            <Bell size={21} /><span className="lm-notification-dot">3</span>
          </button>
          <div className="lm-profile">
            <div className="lm-avatar">A</div>
            <span>Admin</span>
            <ChevronDown size={16} />
          </div>
          <button className="lm-mobile-toggle" onClick={() => setShowMobileMenu(!showMobileMenu)}>
            <Menu />
          </button>
        </div>
      </header>

      {showMobileMenu && (
        <div className="lm-mobile-menu">
          <a href="/">Home</a>
          <a href="/sos">SOS</a>
          <a href="/volunteer">Volunteer</a>
          <a href="/donations">Donate</a>
          <a href="/resources">Resources</a>
        </div>
      )}

      <main className="lm-main">
        <aside className={`lm-left-panel ${showLayers ? "" : "collapsed"}`}>
          <div className="lm-panel-heading">
            <h3><Layers size={20} /> Map Layers</h3>
            <button onClick={() => setShowLayers(!showLayers)} aria-label="Toggle layers">
              <ChevronDown size={19} />
            </button>
          </div>

          {showLayers && (
            <>
              <div className="lm-layer-list">
                {[
                  ["incidents", "Emergency Requests", <AlertTriangle key="i" />],
                  ["teams", "Rescue Teams", <Truck key="t" />],
                  ["camps", "Relief Camps", <Tent key="c" />],
                  ["hospitals", "Hospitals", <Hospital key="h" />],
                  ["water", "Water Distribution", <Droplets key="w" />]
                ].map(([key, label, icon]) => (
                  <label className="lm-layer-option" key={key}>
                    <input
                      type="checkbox"
                      checked={filters[key]}
                      onChange={() => toggleFilter(key)}
                    />
                    <span className={`lm-layer-symbol ${key}`}>{icon}</span>
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="lm-heat-toggle">
                <span>Heatmap View</span>
                <button
                  className={`lm-switch ${showHeatmap ? "on" : ""}`}
                  onClick={() => setShowHeatmap(!showHeatmap)}
                  aria-label="Toggle demo heatmap"
                ><span /></button>
              </div>

              <label className="lm-filter-label">Filter by Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option>All Priorities</option>
                <option>Critical</option>
                <option>High</option>
                <option>Medium</option>
                <option>Low</option>
              </select>

              <label className="lm-filter-label">Filter by Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option>All Status</option>
                <option>Pending</option>
                <option>Assigned</option>
                <option>In Progress</option>
                <option>Completed</option>
              </select>

              <button className="lm-locate-button" onClick={locateMe}>
                <LocateFixed size={18} /> Locate Me
              </button>

              <div className="lm-demo-note">
                <Activity size={15} /> Demonstration data – not live emergency reports
              </div>
            </>
          )}
        </aside>

        <section className="lm-map-area">
          <div className="lm-map-search">
            <Search size={19} />
            <input
              placeholder="Search by location or Emergency ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && <button onClick={() => setSearch("")}><X size={17} /></button>}
          </div>

          <button className="lm-reset-button" onClick={resetMap}>
            <RefreshCw size={16} /> Reset Map
          </button>

          <div className="lm-map-legend">
            <span><i className="red" /> Critical</span>
            <span><i className="orange" /> High</span>
            <span><i className="yellow" /> Medium</span>
            <span><i className="green" /> Rescue Team</span>
          </div>

          <MapContainer
            center={[12.9716, 77.5946]}
            zoom={11}
            scrollWheelZoom={true}
            className="lm-leaflet-map"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <MapController selected={selected} />
            <MapEvents />

            {filters.incidents && filteredIncidents.map((incident) => (
              <Marker
                key={incident.id}
                position={[incident.lat, incident.lng]}
                icon={createMarkerIcon(incident.priority)}
                eventHandlers={{ click: () => setSelected(incident) }}
              >
                <Popup>
                  <div className="lm-popup">
                    <strong>{incident.id}</strong>
                    <p>{incident.type}</p>
                    <span>{incident.location}</span>
                    <br />
                    <button onClick={() => setSelected(incident)}>View Details</button>
                  </div>
                </Popup>
              </Marker>
            ))}

            {demoPlaces.map((place) => {
              const enabled =
                (place.type === "team" && filters.teams) ||
                (place.type === "camp" && filters.camps) ||
                (place.type === "hospital" && filters.hospitals) ||
                (place.type === "water" && filters.water);

              return enabled ? (
                <Marker
                  key={place.id}
                  position={[place.lat, place.lng]}
                  icon={createMarkerIcon(place.type)}
                >
                  <Popup>
                    <strong>{place.name}</strong>
                    <p>Demonstration location – verify before use.</p>
                  </Popup>
                </Marker>
              ) : null;
            })}

            {showHeatmap && demoIncidents.map((item) => (
              <Circle
                key={`heat-${item.id}`}
                center={[item.lat, item.lng]}
                radius={650}
                pathOptions={{
                  color: "#f97316",
                  fillColor: "#ef4444",
                  fillOpacity: 0.16
                }}
              />
            ))}
          </MapContainer>
        </section>

        <aside className="lm-right-panel">
          <div className="lm-panel-heading">
            <h3><Activity size={20} /> Emergency Overview</h3>
          </div>

          <div className="lm-stats-grid">
            <StatCard icon={AlertTriangle} value="Demo" label="Total Requests" color="#ff5555" />
            <StatCard icon={Siren} value="Demo" label="Critical Incidents" color="#ff8b35" />
            <StatCard icon={Truck} value="Demo" label="Rescue Teams" color="#36d783" />
            <StatCard icon={Users} value="Demo" label="Volunteers" color="#a879ff" />
            <StatCard icon={Tent} value="Demo" label="Relief Camps" color="#43a6ff" />
            <StatCard icon={Heart} value="Demo" label="Donations" color="#37d58b" />
          </div>

          <div className="lm-recent-heading">
            <h3><ShieldCheck size={18} /> Recent Emergency Requests</h3>
            <span>{filteredIncidents.length} demo records</span>
          </div>

          <div className="lm-recent-list">
            {filteredIncidents.map((item) => (
              <button
                key={item.id}
                className={`lm-recent-item ${selected?.id === item.id ? "selected" : ""}`}
                onClick={() => setSelected(item)}
              >
                <span className={`lm-priority-dot ${item.priority.toLowerCase()}`} />
                <span className="lm-recent-info">
                  <strong>{item.id}</strong>
                  <small>{item.type}</small>
                </span>
                <span className={`lm-priority-badge ${item.priority.toLowerCase()}`}>
                  {item.priority}
                </span>
              </button>
            ))}
            {filteredIncidents.length === 0 && (
              <p className="lm-empty">No matching demo requests found.</p>
            )}
          </div>
        </aside>
      </main>

      <section className="lm-details-bar">
        <div className="lm-rescue-photo">
          <div className="lm-photo-placeholder">
            <Siren size={35} />
            <span>Rescue Operations</span>
            <small>Illustrative image area</small>
          </div>
        </div>

        <div className="lm-incident-details">
          <h3><AlertTriangle size={19} /> Selected Incident Details</h3>
          {selected ? (
            <div className="lm-detail-grid">
              <p><span>Emergency ID</span><strong>{selected.id}</strong></p>
              <p><span>Category</span><strong>{selected.type}</strong></p>
              <p><span>Location</span><strong>{selected.location}</strong></p>
              <p><span>People Affected</span><strong>{selected.people}</strong></p>
              <p><span>Priority</span><strong>{selected.priority}</strong></p>
              <p><span>Status</span><strong>{selected.status}</strong></p>
              <p><span>Reported At</span><strong>{selected.time}</strong></p>
            </div>
          ) : (
            <p>Select an incident marker to view its information.</p>
          )}
        </div>

        <div className="lm-nearest">
          <h3><MapPin size={18} /> Nearby Resources</h3>
          <p><Tent size={15} /> Relief camp: Demo location</p>
          <p><Hospital size={15} /> Hospital: Demo location</p>
          <p><Truck size={15} /> Rescue team: Demo location</p>
          <small>Verify availability and distance before dispatch.</small>
        </div>

        <div className="lm-distance">
          <h3><Navigation size={18} /> Distance</h3>
          <strong>Not calculated</strong>
          <small>Requires verified coordinates and routing data.</small>
          <button onClick={() => alert("Connect a verified routing service to enable directions.")}>
            Get Directions <Navigation size={16} />
          </button>
        </div>
      </section>

      <footer className="lm-alert-footer">
        <div><Siren size={23} /><strong> DEMO ALERT:</strong></div>
        <p>This is a demonstration dashboard. No live disaster alert is currently connected.</p>
        <span>ResQLink</span>
      </footer>
    </div>
  );
}
