import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { formatDateTime } from '../../utils/floodUtils';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl:       'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl:     'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const SOS_ICON = L.divIcon({
  html: `<div style="
    width:24px;height:24px;border-radius:50%;
    background:#ef4444;border:3px solid white;
    box-shadow:0 0 0 4px rgba(239,68,68,0.4);
  "></div>`,
  className: '',
  iconSize:  [24, 24],
  iconAnchor:[12, 12],
});

const CAMERA_ICON = L.divIcon({
  html: `<div style="
    width:22px;height:22px;border-radius:50%;
    background:#3b82f6;border:3px solid white;
    box-shadow:0 0 0 4px rgba(59,130,246,0.4);
    display:flex;align-items:center;justify-content:center;
    font-size:10px;color:white;
  ">📷</div>`,
  className: '',
  iconSize:  [22, 22],
  iconAnchor:[11, 11],
});

const LUMBAN_CENTER = [14.291969, 121.460112];

export function RescueMap({ sosList = [], evacuationCenters = [], onRespond, onComplete }) {
  return (
    <MapContainer
      center={LUMBAN_CENTER}
      zoom={14}
      style={{ height: '450px', width: '100%', borderRadius: '12px' }}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />

      <Marker position={[14.291969, 121.460112]} icon={CAMERA_ICON}>
  <Popup>
    <div style={{ fontSize: '13px' }}>
      <strong>📷 CAM-LUMBAN-01</strong><br />
      Lumban Bridge<br />
      Pagsanjan–Lumban River<br />
      <span style={{ color: '#16a34a', fontWeight: 'bold' }}>● Active Monitoring</span>
    </div>
  </Popup>
</Marker>

      {evacuationCenters.map(center => (
        <Marker
          key={center.id}
          position={[center.lat, center.lng]}
          icon={L.divIcon({
            html: `<div style="
              width:28px;height:28px;border-radius:6px;
              background:${center.is_open ? '#22c55e' : '#6b7280'};
              border:2px solid white;
              box-shadow:0 2px 8px rgba(0,0,0,0.3);
              display:flex;align-items:center;justify-content:center;
              font-size:14px;
            ">🏠</div>`,
            className: '',
            iconSize:  [28, 28],
            iconAnchor:[14, 14],
          })}
        >
          <Popup>
            <div style={{ minWidth: '180px', fontSize: '13px' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>
                🏠 {center.name}
              </div>
              <div style={{ color: '#666', marginBottom: '2px' }}>
                Barangay: {center.barangay_name || center.barangay || '--'}
              </div>
              <div style={{ marginBottom: '2px' }}>
                Capacity: {center.capacity_current} / {center.capacity_total}
              </div>
              <div style={{ marginBottom: '4px' }}>
                Contact: {center.contact_person || '--'}
              </div>
              <div style={{
                display: 'inline-block',
                padding: '2px 8px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: 'bold',
                background: center.is_open ? '#dcfce7' : '#f3f4f6',
                color: center.is_open ? '#16a34a' : '#6b7280',
              }}>
                {center.is_open ? '✓ OPEN' : '✗ CLOSED'}
              </div>
            </div>
          </Popup>
        </Marker>
      ))}

      {sosList.map(sos => (
        <Marker key={sos.id} position={[sos.lat, sos.lng]} icon={SOS_ICON}>
          <Popup>
            <div style={{ minWidth: '180px', fontSize: '13px' }}>
              <div style={{ fontWeight: 'bold', color: '#dc2626', marginBottom: '4px' }}>
                🆘 SOS Request
              </div>
              <div><strong>Name:</strong> {sos.citizen_name || 'Unknown'}</div>
              <div><strong>Phone:</strong> {sos.citizen_phone || '--'}</div>
              <div><strong>Barangay:</strong> {sos.barangay_name || '--'}</div>
              <div><strong>Time:</strong> {formatDateTime(sos.created_at)}</div>
              {sos.message && <div><strong>Message:</strong> {sos.message}</div>}
              <div style={{ marginTop: '8px', display: 'flex', gap: '6px' }}>
                {sos.status === 'PENDING' && (
                  <button
                    onClick={() => onRespond?.(sos.id)}
                    style={{
                      background: '#2563eb', color: 'white',
                      border: 'none', borderRadius: '6px',
                      padding: '4px 10px', fontSize: '12px', cursor: 'pointer',
                    }}>
                    Respond
                  </button>
                )}
                {sos.status === 'RESPONDING' && (
                  <button
                    onClick={() => onComplete?.(sos.id)}
                    style={{
                      background: '#16a34a', color: 'white',
                      border: 'none', borderRadius: '6px',
                      padding: '4px 10px', fontSize: '12px', cursor: 'pointer',
                    }}>
                    ✓ Rescue Completed
                  </button>
                )}
              </div>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}