import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { getEvacuationCenters, updateEvacuationCenter } from '../api/evacuation';
import api from '../api/axios';
import { Modal } from '../components/ui/Modal';
import toast from 'react-hot-toast';
import { Plus, Edit2, Users } from 'lucide-react';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl:       'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl:     'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const LUMBAN_CENTER = [14.291969, 121.460112];

const EMPTY_FORM = {
  name: '', barangay: '', address: '',
  lat: '', lng: '', capacity_total: '',
  contact_person: '', contact_number: '', is_open: false,
};

const BARANGAYS = [
  'Bagong Silang','Balimbingan','Balubad','Caliraya',
  'Concepcion','Lewin','Maracta','Maytalang I','Maytalang II',
  'Poblacion','Primera Parang','Primera Pulo','Salac',
  'Segunda Parang','Segunda Pulo','Santo Niño','Wawa',
];

const inputClass = "w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500";

function Field({ label, required, children }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-slate-400">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
      </span>
      {children}
    </div>
  );
}

function Input({ value, onChange, placeholder, type = 'text' }) {
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      autoComplete="off"
      className={inputClass}
    />
  );
}

function LocationPicker({ onPick }) {
  useMapEvents({
    click(e) { onPick(e.latlng.lat, e.latlng.lng); },
  });
  return null;
}

export default function Evacuation() {
  const qc = useQueryClient();

  const [showAddModal,  setShowAddModal]  = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTarget,    setEditTarget]    = useState(null);
  const [form,          setForm]          = useState(EMPTY_FORM);
  const [pinned,        setPinned]        = useState(null);

  const { data: centers = [] } = useQuery({
    queryKey: ['evacuation'],
    queryFn:  getEvacuationCenters,
    refetchInterval: 30000,
  });

  const addCenter = useMutation({
    mutationFn: (data) => api.post('/evacuation', data).then(r => r.data.data),
    onSuccess: () => {
      toast.success('Evacuation center added');
      qc.invalidateQueries(['evacuation']);
      setShowAddModal(false);
      setForm(EMPTY_FORM);
      setPinned(null);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to add'),
  });

  const updateCenter = useMutation({
    mutationFn: ({ id, data }) => updateEvacuationCenter(id, data),
    onSuccess: () => {
      toast.success('Center updated');
      qc.invalidateQueries(['evacuation']);
      setShowEditModal(false);
    },
    onError: () => toast.error('Update failed'),
  });

  const handleAddSubmit = () => {
    if (!form.name || !form.barangay || !form.lat || !form.lng || !form.capacity_total) {
      toast.error('Fill in all required fields and pick a location on the map');
      return;
    }
    addCenter.mutate({
      name:           form.name,
      barangay:       form.barangay,
      address:        form.address,
      lat:            parseFloat(form.lat),
      lng:            parseFloat(form.lng),
      capacity_total: parseInt(form.capacity_total),
      contact_person: form.contact_person,
      contact_number: form.contact_number,
      is_open:        form.is_open,
    });
  };

  const openEdit = (center) => {
    setEditTarget(center);
    setForm({
      name:             center.name,
      barangay:         center.barangay_name || '',
      address:          center.address || '',
      lat:              center.lat,
      lng:              center.lng,
      capacity_total:   center.capacity_total,
      capacity_current: center.capacity_current,
      contact_person:   center.contact_person || '',
      contact_number:   center.contact_number || '',
      is_open:          center.is_open,
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = () => {
    updateCenter.mutate({
      id: editTarget.id,
      data: {
        name:             form.name,
        address:          form.address,
        capacity_total:   parseInt(form.capacity_total),
        capacity_current: parseInt(form.capacity_current || 0),
        contact_person:   form.contact_person,
        contact_number:   form.contact_number,
        is_open:          form.is_open,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Evacuation Centers</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            {centers.filter(c => c.is_open).length} open · {centers.length} total
          </p>
        </div>
        <button
          onClick={() => { setForm(EMPTY_FORM); setPinned(null); setShowAddModal(true); }}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors">
          <Plus size={16} />
          Add Center
        </button>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-700">
          <h3 className="text-sm font-semibold text-slate-300">Map — Lumban, Laguna</h3>
          <p className="text-xs text-slate-500 mt-0.5">Click a marker to see details</p>
        </div>
        <MapContainer center={LUMBAN_CENTER} zoom={15} style={{ height: '420px', width: '100%' }}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          {centers.map(center => (
            <Marker
              key={center.id}
              position={[center.lat, center.lng]}
              icon={L.divIcon({
                html: `<div style="width:32px;height:32px;border-radius:8px;background:${center.is_open ? '#16a34a' : '#6b7280'};border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;font-size:15px;">🏠</div>`,
                className: '', iconSize: [32, 32], iconAnchor: [16, 32],
              })}
            >
              <Popup>
                <div style={{ minWidth: '200px', fontSize: '13px', lineHeight: '1.6' }}>
                  <strong style={{ fontSize: '14px' }}>{center.name}</strong><br />
                  📍 {center.barangay_name}<br />
                  {center.address && <>{center.address}<br /></>}
                  👥 {center.capacity_current} / {center.capacity_total}<br />
                  {center.contact_person && <>👤 {center.contact_person}<br /></>}
                  {center.contact_number && <>📞 {center.contact_number}<br /></>}
                  <span style={{
                    background: center.is_open ? '#dcfce7' : '#f3f4f6',
                    color: center.is_open ? '#16a34a' : '#6b7280',
                    padding: '2px 10px', borderRadius: '999px',
                    fontSize: '11px', fontWeight: 'bold',
                  }}>
                    {center.is_open ? '✓ OPEN' : '✗ CLOSED'}
                  </span>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {centers.map(center => {
          const pct  = center.capacity_total > 0 ? Math.round((center.capacity_current / center.capacity_total) * 100) : 0;
          const full = pct >= 100;
          return (
            <div key={center.id} className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1 min-w-0 pr-2">
                  <h3 className="text-sm font-semibold text-white truncate">{center.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">📍 {center.barangay_name}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${center.is_open ? full ? 'bg-red-900 text-red-300' : 'bg-green-900 text-green-300' : 'bg-slate-700 text-slate-400'}`}>
                    {center.is_open ? (full ? 'FULL' : 'OPEN') : 'CLOSED'}
                  </span>
                  <button onClick={() => openEdit(center)} className="text-slate-400 hover:text-blue-400 transition-colors">
                    <Edit2 size={14} />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <Users size={13} className="text-slate-500" />
                <span className="text-xs text-slate-400">{center.capacity_current} / {center.capacity_total} occupants</span>
              </div>
              <div className="mb-3">
                <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${pct >= 90 ? 'bg-red-500' : pct >= 70 ? 'bg-amber-500' : 'bg-green-500'}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                </div>
              </div>
              {center.contact_person && (
                <div className="text-xs text-slate-500">👤 {center.contact_person}{center.contact_number && ` · ${center.contact_number}`}</div>
              )}
              <div className="flex gap-2 mt-3">
                <button
                  onClick={() => updateCenter.mutate({ id: center.id, data: { is_open: !center.is_open } })}
                  className={`flex-1 text-xs py-2 rounded-lg font-medium transition-colors ${center.is_open ? 'bg-red-900 hover:bg-red-800 text-red-200' : 'bg-green-900 hover:bg-green-800 text-green-200'}`}>
                  {center.is_open ? 'Close Center' : 'Open Center'}
                </button>
                <div className="flex items-center gap-1">
                  <input
                    type="number" min="0" max={center.capacity_total}
                    defaultValue={center.capacity_current}
                    className="w-16 text-xs bg-slate-900 border border-slate-600 rounded-lg px-2 py-2 text-white text-center"
                    onBlur={e => updateCenter.mutate({ id: center.id, data: { capacity_current: parseInt(e.target.value) || 0 } })}
                  />
                  <span className="text-xs text-slate-500">pax</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add Evacuation Center">
        <div className="space-y-4">
          <div className="bg-blue-900/30 border border-blue-700 rounded-xl p-3 text-xs text-blue-300">
            📌 Click on the map below to pin the exact location.
          </div>

          <MapContainer center={LUMBAN_CENTER} zoom={15} style={{ height: '220px', width: '100%', borderRadius: '10px' }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap contributors' />
            <LocationPicker onPick={(lat, lng) => {
              setPinned({ lat, lng });
              setForm(f => ({ ...f, lat: lat.toFixed(6), lng: lng.toFixed(6) }));
            }} />
            {pinned && <Marker position={[pinned.lat, pinned.lng]}><Popup>📍 Selected location</Popup></Marker>}
          </MapContainer>

          {form.lat && (
            <div className="text-xs text-green-400 bg-green-900/20 rounded-lg px-3 py-2">
              ✓ Pinned: {parseFloat(form.lat).toFixed(5)}, {parseFloat(form.lng).toFixed(5)}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Center Name" required>
              <Input value={form.name} placeholder="e.g. Wawa Covered Court"
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </Field>
            <Field label="Barangay" required>
              <select value={form.barangay}
                onChange={e => setForm(f => ({ ...f, barangay: e.target.value }))}
                className={inputClass}>
                <option value="">Select barangay</option>
                {BARANGAYS.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </Field>
          </div>

          <Field label="Address / Landmark">
            <Input value={form.address} placeholder="e.g. Brgy. Hall Compound"
              onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Latitude" required>
              <Input value={form.lat} placeholder="Click map to set"
                onChange={e => setForm(f => ({ ...f, lat: e.target.value }))} />
            </Field>
            <Field label="Longitude" required>
              <Input value={form.lng} placeholder="Click map to set"
                onChange={e => setForm(f => ({ ...f, lng: e.target.value }))} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Total Capacity" required>
              <Input type="number" value={form.capacity_total} placeholder="e.g. 200"
                onChange={e => setForm(f => ({ ...f, capacity_total: e.target.value }))} />
            </Field>
            <Field label="Contact Person">
              <Input value={form.contact_person} placeholder="Brgy. Captain name"
                onChange={e => setForm(f => ({ ...f, contact_person: e.target.value }))} />
            </Field>
          </div>

          <Field label="Contact Number">
            <Input value={form.contact_number} placeholder="+639XXXXXXXXX"
              onChange={e => setForm(f => ({ ...f, contact_number: e.target.value }))} />
          </Field>

          <div className="flex items-center gap-3">
            <input type="checkbox" checked={form.is_open}
              onChange={e => setForm(f => ({ ...f, is_open: e.target.checked }))}
              className="w-4 h-4 rounded" />
            <span className="text-sm text-slate-300">Open immediately after adding</span>
          </div>

          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowAddModal(false)}
              className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-sm py-2.5 rounded-xl transition-colors">
              Cancel
            </button>
            <button onClick={handleAddSubmit} disabled={addCenter.isPending}
              className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium py-2.5 rounded-xl transition-colors">
              {addCenter.isPending ? 'Adding...' : 'Add Center'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Edit Evacuation Center">
        <div className="space-y-4">
          <Field label="Center Name">
            <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          </Field>
          <Field label="Address">
            <Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Total Capacity">
              <Input type="number" value={form.capacity_total} onChange={e => setForm(f => ({ ...f, capacity_total: e.target.value }))} />
            </Field>
            <Field label="Current Occupancy">
              <Input type="number" value={form.capacity_current} onChange={e => setForm(f => ({ ...f, capacity_current: e.target.value }))} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Contact Person">
              <Input value={form.contact_person} onChange={e => setForm(f => ({ ...f, contact_person: e.target.value }))} />
            </Field>
            <Field label="Contact Number">
              <Input value={form.contact_number} onChange={e => setForm(f => ({ ...f, contact_number: e.target.value }))} />
            </Field>
          </div>
          <div className="flex items-center gap-3">
            <input type="checkbox" checked={form.is_open}
              onChange={e => setForm(f => ({ ...f, is_open: e.target.checked }))}
              className="w-4 h-4 rounded" />
            <span className="text-sm text-slate-300">Center is Open</span>
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowEditModal(false)}
              className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-sm py-2.5 rounded-xl transition-colors">
              Cancel
            </button>
            <button onClick={handleEditSubmit} disabled={updateCenter.isPending}
              className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium py-2.5 rounded-xl transition-colors">
              {updateCenter.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}