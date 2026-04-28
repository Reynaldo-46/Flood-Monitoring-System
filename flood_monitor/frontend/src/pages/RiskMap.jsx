import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MapContainer, TileLayer, Circle, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { getRiskAreas, createRiskArea, updateRiskArea, deleteRiskArea } from '../api/risk';
import { Modal } from '../components/ui/Modal';
import { Card } from '../components/ui/Card';
import toast from 'react-hot-toast';
import { Plus, Edit2, Trash2, MapPin } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

const LUMBAN_CENTER = [14.291969, 121.460112];

const RISK_CONFIG = {
  VERY_HIGH: { color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.35, label: 'Very High Risk', bg: 'bg-red-900',    text: 'text-red-300'    },
  HIGH:      { color: '#f97316', fillColor: '#f97316', fillOpacity: 0.30, label: 'High Risk',      bg: 'bg-orange-900', text: 'text-orange-300' },
  MODERATE:  { color: '#f59e0b', fillColor: '#f59e0b', fillOpacity: 0.25, label: 'Moderate Risk',  bg: 'bg-amber-900',  text: 'text-amber-300'  },
  LOW:       { color: '#22c55e', fillColor: '#22c55e', fillOpacity: 0.20, label: 'Low Risk',       bg: 'bg-green-900',  text: 'text-green-300'  },
};

const EMPTY = { name: '', risk_level: 'MODERATE', lat: '', lng: '', radius: '250', note: '' };

const inputCls = 'w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500';
const labelCls = 'text-xs text-slate-400 block mb-1';

function FieldInput({ label, children }) {
  return (
    <div>
      <span className={labelCls}>{label}</span>
      {children}
    </div>
  );
}

function Legend() {
  return (
    <div style={{
      position: 'absolute', bottom: 20, right: 12, zIndex: 1000,
      backgroundColor: 'rgba(15,23,42,0.93)',
      border: '1px solid #334155', borderRadius: 12,
      padding: '12px 14px', minWidth: 156,
    }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: '#64748b', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>
        Risk Legend
      </div>
      {Object.entries(RISK_CONFIG).map(([k, c]) => (
        <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <div style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c.fillColor, border: `2px solid ${c.color}`, flexShrink: 0 }} />
          <span style={{ fontSize: 11, color: '#e2e8f0' }}>{c.label}</span>
        </div>
      ))}
    </div>
  );
}

export default function RiskMapPage() {
  const { user }  = useAuthStore();
  const qc        = useQueryClient();
  const isAdmin   = ['ADMIN','SUPER_ADMIN'].includes(user?.role);

  const [showAdd,  setShowAdd]  = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form,     setForm]     = useState(EMPTY);
  const [viewTab,  setViewTab]  = useState('map');

  const { data: areas = [] } = useQuery({
    queryKey: ['risk-areas'],
    queryFn:  getRiskAreas,
  });

  const create = useMutation({
    mutationFn: createRiskArea,
    onSuccess: () => {
      toast.success('Risk area added');
      qc.invalidateQueries(['risk-areas']);
      setShowAdd(false);
      setForm(EMPTY);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to add'),
  });

  const update = useMutation({
    mutationFn: ({ id, data }) => updateRiskArea(id, data),
    onSuccess: () => {
      toast.success('Risk area updated');
      qc.invalidateQueries(['risk-areas']);
      setShowEdit(false);
    },
    onError: () => toast.error('Update failed'),
  });

  const remove = useMutation({
    mutationFn: deleteRiskArea,
    onSuccess: () => {
      toast.success('Deleted');
      qc.invalidateQueries(['risk-areas']);
    },
  });

  const handleCreate = () => {
    if (!form.name || !form.risk_level || !form.lat || !form.lng) {
      toast.error('Name, risk level, lat, and lng are required');
      return;
    }
    create.mutate({
      name:       form.name,
      risk_level: form.risk_level,
      lat:        parseFloat(form.lat),
      lng:        parseFloat(form.lng),
      radius:     parseInt(form.radius || '250'),
      note:       form.note || null,
    });
  };

  const handleUpdate = () => {
    update.mutate({
      id: editItem.id,
      data: {
        name:       form.name,
        risk_level: form.risk_level,
        lat:        parseFloat(form.lat),
        lng:        parseFloat(form.lng),
        radius:     parseInt(form.radius || '250'),
        note:       form.note || null,
      },
    });
  };

  const openEdit = (area) => {
    setEditItem(area);
    setForm({
      name:       area.name,
      risk_level: area.risk_level,
      lat:        String(area.lat),
      lng:        String(area.lng),
      radius:     String(area.radius),
      note:       area.note || '',
    });
    setShowEdit(true);
  };

  const confirmDelete = (area) => {
    if (window.confirm(`Delete "${area.name}"?`)) {
      remove.mutate(area.id);
    }
  };

  const grouped = areas.reduce((acc, a) => {
    if (!acc[a.risk_level]) acc[a.risk_level] = [];
    acc[a.risk_level].push(a);
    return acc;
  }, {});

  const FormFields = ({ form, setForm }) => (
    <div className="space-y-3">
      <FieldInput label="Area Name *">
        <input
          className={inputCls}
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          placeholder="e.g. Wawa Riverside"
        />
      </FieldInput>

      <FieldInput label="Risk Level *">
        <select
          className={inputCls}
          value={form.risk_level}
          onChange={e => setForm(f => ({ ...f, risk_level: e.target.value }))}>
          <option value="VERY_HIGH">Very High Risk</option>
          <option value="HIGH">High Risk</option>
          <option value="MODERATE">Moderate Risk</option>
          <option value="LOW">Low Risk</option>
        </select>
      </FieldInput>

      <div className="grid grid-cols-2 gap-3">
        <FieldInput label="Latitude *">
          <input
            className={inputCls}
            type="number" step="any"
            value={form.lat}
            onChange={e => setForm(f => ({ ...f, lat: e.target.value }))}
            placeholder="14.291969"
          />
        </FieldInput>
        <FieldInput label="Longitude *">
          <input
            className={inputCls}
            type="number" step="any"
            value={form.lng}
            onChange={e => setForm(f => ({ ...f, lng: e.target.value }))}
            placeholder="121.460112"
          />
        </FieldInput>
      </div>

      <FieldInput label="Radius (meters)">
        <input
          className={inputCls}
          type="number"
          value={form.radius}
          onChange={e => setForm(f => ({ ...f, radius: e.target.value }))}
          placeholder="250"
        />
      </FieldInput>

      <FieldInput label="Notes">
        <textarea
          className={`${inputCls} resize-none`}
          rows={2}
          value={form.note}
          onChange={e => setForm(f => ({ ...f, note: e.target.value }))}
          placeholder="Optional description"
        />
      </FieldInput>

      <div className="text-xs text-slate-500 bg-slate-900 rounded-lg p-3">
        💡 To get coordinates: open{' '}
        <a href="https://www.openstreetmap.org" target="_blank" rel="noreferrer" className="text-blue-400">
          openstreetmap.org
        </a>
        , right-click any location → copy lat/lng.
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Flood Risk Map</h1>
          <p className="text-slate-400 text-sm mt-1">
            Lumban, Laguna — {areas.length} areas classified
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
            {['map', 'list'].map(tab => (
              <button
                key={tab}
                onClick={() => setViewTab(tab)}
                className={`px-4 py-2 text-sm font-medium transition-colors ${
                  viewTab === tab ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}>
                {tab === 'map' ? '🗺 Map' : '📋 List'}
              </button>
            ))}
          </div>
          {isAdmin && (
            <button
              onClick={() => { setForm(EMPTY); setShowAdd(true); }}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors">
              <Plus size={16} />
              Add Area
            </button>
          )}
        </div>
      </div>

      {viewTab === 'map' && (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-700 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-300">Interactive Risk Zone Map</span>
            <span className="text-xs text-slate-500">Click any zone for details</span>
          </div>
          <div style={{ position: 'relative', height: 520 }}>
            <MapContainer center={LUMBAN_CENTER} zoom={14} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; OpenStreetMap contributors'
              />

              {areas.map(area => {
                const cfg = RISK_CONFIG[area.risk_level] || RISK_CONFIG.MODERATE;
                return (
                  <Circle
                    key={area.id}
                    center={[area.lat, area.lng]}
                    radius={area.radius}
                    pathOptions={{
                      color:       cfg.color,
                      fillColor:   cfg.fillColor,
                      fillOpacity: cfg.fillOpacity,
                      weight:      2,
                      dashArray:   area.risk_level === 'LOW' ? '6 4' : undefined,
                    }}>
                    <Popup>
                      <div style={{ minWidth: 180, fontSize: 13 }}>
                        <div style={{ fontWeight: 700, fontSize: 14, color: cfg.color, marginBottom: 6 }}>
                          {area.name}
                        </div>
                        <div style={{ marginBottom: 6 }}>
                          <span style={{
                            background: cfg.fillColor + '30',
                            color: cfg.color,
                            padding: '2px 8px',
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 700,
                            border: `1px solid ${cfg.color}`,
                          }}>
                            {cfg.label}
                          </span>
                        </div>
                        {area.note && (
                          <div style={{ color: '#64748b', lineHeight: 1.5, marginTop: 4 }}>
                            {area.note}
                          </div>
                        )}
                        <div style={{ color: '#475569', fontSize: 11, marginTop: 6 }}>
                          📍 {area.lat.toFixed(5)}, {area.lng.toFixed(5)} · r={area.radius}m
                        </div>
                      </div>
                    </Popup>
                  </Circle>
                );
              })}

              <Marker
                position={[14.291969, 121.460112]}
                icon={L.divIcon({
                  html: `<div style="width:26px;height:26px;border-radius:50%;background:#3b82f6;border:3px solid white;box-shadow:0 0 0 4px rgba(59,130,246,0.4);display:flex;align-items:center;justify-content:center;font-size:12px;">📷</div>`,
                  className: '', iconSize: [26, 26], iconAnchor: [13, 13],
                })}>
                <Popup>
                  <strong>📷 CAM-LUMBAN-01</strong><br />
                  Lumban Bridge — Active Monitoring
                </Popup>
              </Marker>
            </MapContainer>
            <Legend />
          </div>
        </div>
      )}

      {viewTab === 'list' && (
        <div className="space-y-4">
          {Object.entries(RISK_CONFIG).map(([level, cfg]) => {
            const levelAreas = grouped[level] || [];
            if (!levelAreas.length) return null;
            return (
              <Card key={level}>
                <div className="flex items-center gap-3 mb-4">
                  <span className={`text-xs font-bold px-3 py-1 rounded-full ${cfg.bg} ${cfg.text}`}>
                    {cfg.label}
                  </span>
                  <span className="text-sm text-slate-500">{levelAreas.length} areas</span>
                </div>
                <div className="space-y-2">
                  {levelAreas.map(area => (
                    <div key={area.id}
                      className="flex items-center justify-between p-3 bg-slate-900 rounded-xl">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cfg.color }}
                          />
                          <span className="text-sm font-medium text-white truncate">
                            {area.name}
                          </span>
                        </div>
                        {area.note && (
                          <p className="text-xs text-slate-500 mt-1 ml-5 truncate">{area.note}</p>
                        )}
                        <p className="text-xs text-slate-600 mt-0.5 ml-5">
                          📍 {area.lat.toFixed(4)}, {area.lng.toFixed(4)} · r={area.radius}m
                        </p>
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-2 ml-3 shrink-0">
                          <button
                            onClick={() => openEdit(area)}
                            className="text-slate-400 hover:text-blue-400 transition-colors p-1">
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => confirmDelete(area)}
                            className="text-slate-400 hover:text-red-400 transition-colors p-1">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card>
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">
          Data Source
        </h3>
        <p className="text-sm text-slate-400 leading-relaxed">
          Risk classifications are based on the Climate and Disaster Risk Assessment (CDRA) included in the
          Local Disaster Risk Reduction and Management Plan (LDRRMP) of Lumban, Laguna.
        </p>
      </Card>

      <Modal isOpen={showAdd} onClose={() => setShowAdd(false)} title="Add Flood Risk Area">
        <div className="space-y-4">
          <FormFields form={form} setForm={setForm} />
          <div className="flex gap-3 pt-2">
            <button
              onClick={() => setShowAdd(false)}
              className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-sm py-2.5 rounded-xl">
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={create.isPending}
              className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium py-2.5 rounded-xl">
              {create.isPending ? 'Adding...' : 'Add Area'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={showEdit} onClose={() => setShowEdit(false)} title="Edit Flood Risk Area">
        <div className="space-y-4">
          <FormFields form={form} setForm={setForm} />
          <div className="flex gap-3 pt-2">
            <button
              onClick={() => setShowEdit(false)}
              className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-sm py-2.5 rounded-xl">
              Cancel
            </button>
            <button
              onClick={handleUpdate}
              disabled={update.isPending}
              className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium py-2.5 rounded-xl">
              {update.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}