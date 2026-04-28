import { MapContainer, TileLayer, Circle, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useState } from 'react';

const LUMBAN_CENTER = [14.291969, 121.460112];

const RISK_CONFIG = {
  VERY_HIGH: { color: '#ef4444', fillColor: '#ef4444', label: 'Very High Risk',  fillOpacity: 0.35 },
  HIGH:      { color: '#f97316', fillColor: '#f97316', label: 'High Risk',       fillOpacity: 0.30 },
  MODERATE:  { color: '#f59e0b', fillColor: '#f59e0b', label: 'Moderate Risk',   fillOpacity: 0.25 },
  LOW:       { color: '#22c55e', fillColor: '#22c55e', label: 'Low Risk',        fillOpacity: 0.20 },
};

const FLOOD_RISK_AREAS = [
  {
    name:      'Concepcion',
    level:     'VERY_HIGH',
    lat:       14.2965,
    lng:       121.4620,
    radius:    280,
    note:      'Very high flood exposure — near river',
  },
  {
    name:      'Wawa',
    level:     'VERY_HIGH',
    lat:       14.2935,
    lng:       121.4580,
    radius:    300,
    note:      'Very high risk — low-lying zone near water',
  },
  {
    name:      'Bagong Silang',
    level:     'VERY_HIGH',
    lat:       14.2950,
    lng:       121.4645,
    radius:    250,
    note:      'Very high exposure to flooding',
  },
  {
    name:      'Balimbingan (Poblacion)',
    level:     'VERY_HIGH',
    lat:       14.2990,
    lng:       121.4615,
    radius:    220,
    note:      'Very high risk — Poblacion flood zone',
  },
  {
    name:      'Balubad',
    level:     'VERY_HIGH',
    lat:       14.2975,
    lng:       121.4590,
    radius:    200,
    note:      'Very high flood exposure',
  },
  {
    name:      'Maracta (Poblacion)',
    level:     'VERY_HIGH',
    lat:       14.3005,
    lng:       121.4600,
    radius:    210,
    note:      'Very high risk — Poblacion area',
  },
  {
    name:      'Primera Pulo (Poblacion)',
    level:     'VERY_HIGH',
    lat:       14.2945,
    lng:       121.4635,
    radius:    190,
    note:      'Very high flood zone',
  },
  {
    name:      'Salac (Poblacion)',
    level:     'VERY_HIGH',
    lat:       14.2920,
    lng:       121.4610,
    radius:    200,
    note:      'Very high risk near river banks',
  },
  {
    name:      'Segunda Pulo (Poblacion)',
    level:     'VERY_HIGH',
    lat:       14.2930,
    lng:       121.4650,
    radius:    185,
    note:      'Very high flood exposure',
  },
  {
    name:      'Maytalang I',
    level:     'HIGH',
    lat:       14.2870,
    lng:       121.4680,
    radius:    320,
    note:      'High risk — flood-prone agricultural area',
  },
  {
    name:      'Primera Parang (Poblacion)',
    level:     'HIGH',
    lat:       14.3020,
    lng:       121.4580,
    radius:    240,
    note:      'High flood risk zone',
  },
  {
    name:      'Segunda Parang (Poblacion)',
    level:     'HIGH',
    lat:       14.3035,
    lng:       121.4565,
    radius:    220,
    note:      'High flood risk — Poblacion boundary',
  },
  {
    name:      'Maytalang II',
    level:     'MODERATE',
    lat:       14.2840,
    lng:       121.4710,
    radius:    300,
    note:      'Moderate flood risk',
  },
  {
    name:      'Santo Niño (Poblacion)',
    level:     'MODERATE',
    lat:       14.3010,
    lng:       121.4555,
    radius:    210,
    note:      'Moderate risk — residential area',
  },
  {
    name:      'Lewin (Residential)',
    level:     'MODERATE',
    lat:       14.3050,
    lng:       121.4530,
    radius:    280,
    note:      'Moderate risk — main residential areas',
  },
  {
    name:      'Caliraya',
    level:     'LOW',
    lat:       14.2680,
    lng:       121.4820,
    radius:    400,
    note:      'Low flood risk — elevated area',
  },
  {
    name:      'Upland Portions of Lewin',
    level:     'LOW',
    lat:       14.3080,
    lng:       121.4490,
    radius:    350,
    note:      'Low risk — upland zone',
  },
];

function Legend() {
  return (
    <div style={{
      position:        'absolute',
      bottom:          24,
      right:           16,
      zIndex:          1000,
      backgroundColor: 'rgba(15,23,42,0.92)',
      border:          '1px solid #334155',
      borderRadius:    12,
      padding:         '12px 16px',
      minWidth:        160,
    }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 1 }}>
        Flood Risk Legend
      </div>
      {Object.entries(RISK_CONFIG).map(([key, cfg]) => (
        <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7 }}>
          <div style={{
            width: 14, height: 14, borderRadius: 3,
            backgroundColor: cfg.fillColor,
            opacity: 0.85,
            border: `2px solid ${cfg.color}`,
            flexShrink: 0,
          }} />
          <span style={{ fontSize: 12, color: '#e2e8f0' }}>{cfg.label}</span>
        </div>
      ))}
    </div>
  );
}

export function RiskMap({ height = '500px' }) {
  const [selected, setSelected] = useState(null);

  return (
    <div style={{ position: 'relative', height }}>
      <MapContainer
        center={LUMBAN_CENTER}
        zoom={14}
        style={{ height: '100%', width: '100%', borderRadius: '12px' }}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />

        {FLOOD_RISK_AREAS.map(area => {
          const cfg = RISK_CONFIG[area.level];
          return (
            <Circle
              key={area.name}
              center={[area.lat, area.lng]}
              radius={area.radius}
              pathOptions={{
                color:       cfg.color,
                fillColor:   cfg.fillColor,
                fillOpacity: cfg.fillOpacity,
                weight:      2,
                dashArray:   area.level === 'LOW' ? '6 4' : undefined,
              }}
              eventHandlers={{
                click: () => setSelected(area),
              }}>
              <Popup>
                <div style={{ minWidth: 180, fontSize: 13 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6, color: cfg.color }}>
                    {area.name}
                  </div>
                  <div style={{ marginBottom: 4 }}>
                    <span style={{
                      backgroundColor: cfg.fillColor + '33',
                      color:           cfg.color,
                      padding:         '2px 8px',
                      borderRadius:    999,
                      fontSize:        11,
                      fontWeight:      700,
                      border:          `1px solid ${cfg.color}`,
                    }}>
                      {cfg.label}
                    </span>
                  </div>
                  <div style={{ color: '#64748b', marginTop: 6, lineHeight: 1.5 }}>
                    {area.note}
                  </div>
                </div>
              </Popup>
            </Circle>
          );
        })}

        <Marker
          position={[14.291969, 121.460112]}
          icon={L.divIcon({
            html: `<div style="width:28px;height:28px;border-radius:50%;background:#3b82f6;border:3px solid white;box-shadow:0 0 0 4px rgba(59,130,246,0.4);display:flex;align-items:center;justify-content:center;font-size:13px;">📷</div>`,
            className: '', iconSize: [28, 28], iconAnchor: [14, 14],
          })}>
          <Popup>
            <strong>📷 CAM-LUMBAN-01</strong><br />
            Lumban Bridge — Active Monitoring
          </Popup>
        </Marker>
      </MapContainer>
      <Legend />
    </div>
  );
}