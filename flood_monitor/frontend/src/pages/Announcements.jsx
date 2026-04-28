import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAnnouncements, createAnnouncement, deactivateAnnouncement } from '../api/announcements';
import { formatDateTime } from '../utils/floodUtils';
import toast from 'react-hot-toast';
import { Send, X } from 'lucide-react';

export default function Announcements() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ title: '', message: '', type: 'GENERAL' });

  const { data: announcements = [] } = useQuery({
    queryKey: ['announcements'],
    queryFn:  getAnnouncements,
  });

  const create = useMutation({
    mutationFn: createAnnouncement,
    onSuccess:  () => {
      toast.success('Announcement sent to all users');
      setForm({ title: '', message: '', type: 'GENERAL' });
      qc.invalidateQueries(['announcements']);
    },
    onError: () => toast.error('Failed to send'),
  });

  const deactivate = useMutation({
    mutationFn: deactivateAnnouncement,
    onSuccess:  () => { toast.success('Removed'); qc.invalidateQueries(['announcements']); },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">MDRRMO Announcements</h1>

      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Send Announcement
        </h3>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Title</label>
              <input value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Announcement title"
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Type</label>
              <select value={form.type}
                onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500">
                <option value="GENERAL">General</option>
                <option value="FLOOD_WARNING">Flood Warning</option>
                <option value="EVACUATION_ORDER">Evacuation Order</option>
                <option value="ALL_CLEAR">All Clear</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Message</label>
            <textarea value={form.message} rows={3}
              onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
              placeholder="Type your announcement here..."
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 resize-none"
            />
          </div>
          <button
            onClick={() => create.mutate(form)}
            disabled={!form.title || !form.message || create.isPending}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors">
            <Send size={14} />
            {create.isPending ? 'Sending...' : 'Send to All Users'}
          </button>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Active Announcements
        </h3>
        <div className="space-y-3">
          {announcements.map(a => (
            <div key={a.id}
              className="flex items-start justify-between p-4 bg-slate-900 rounded-xl">
              <div className="flex-1 mr-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-semibold text-white">{a.title}</span>
                  <span className="text-xs bg-blue-900 text-blue-300 px-2 py-0.5 rounded-full">
                    {a.type}
                  </span>
                </div>
                <p className="text-sm text-slate-400">{a.message}</p>
                <p className="text-xs text-slate-600 mt-1">
                  By {a.created_by_name} • {formatDateTime(a.created_at)}
                </p>
              </div>
              <button onClick={() => deactivate.mutate(a.id)}
                className="text-slate-500 hover:text-red-400 transition-colors p-1 shrink-0">
                <X size={16} />
              </button>
            </div>
          ))}
          {announcements.length === 0 && (
            <p className="text-slate-500 text-sm text-center py-8">No active announcements</p>
          )}
        </div>
      </div>
    </div>
  );
}