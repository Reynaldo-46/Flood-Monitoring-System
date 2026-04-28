import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getActiveAlerts, getAlertHistory, resolveAlert } from '../api/alerts';
import { FloodBadge } from '../components/ui/Badge';
import { formatDateTime } from '../utils/floodUtils';
import toast from 'react-hot-toast';
import { CheckCircle } from 'lucide-react';

export default function Alerts() {
  const qc = useQueryClient();

  const { data: active = [] } = useQuery({
    queryKey: ['active-alerts'],
    queryFn:  getActiveAlerts,
    refetchInterval: 15000,
  });

  const { data: history = [] } = useQuery({
    queryKey: ['alert-history'],
    queryFn:  () => getAlertHistory({ limit: 20 }),
  });

  const resolve = useMutation({
    mutationFn: ({ id }) => resolveAlert(id, 'Manually resolved'),
    onSuccess: () => {
      toast.success('Alert resolved');
      qc.invalidateQueries(['active-alerts']);
      qc.invalidateQueries(['alert-history']);
    },
    onError: () => toast.error('Failed to resolve alert'),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Alerts</h1>

      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Active Alerts ({active.length})
        </h3>
        {active.length === 0 ? (
          <p className="text-slate-500 text-sm text-center py-8">No active alerts</p>
        ) : (
          <div className="space-y-3">
            {active.map(alert => (
              <div key={alert.id}
                className="flex items-center justify-between p-4 bg-slate-900 rounded-xl">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2 h-2 rounded-full bg-red-500 blink" />
                    <span className="text-sm font-medium text-white">{alert.location_name}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {alert.barangay_name} • Triggered: {formatDateTime(alert.triggered_at)}
                  </div>
                  {alert.siren_active && (
                    <div className="text-xs text-red-400 mt-1">🔊 Siren Active</div>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <FloodBadge level={alert.flood_level} size="sm" />
                  <button
                    onClick={() => resolve.mutate({ id: alert.id })}
                    className="flex items-center gap-1.5 text-xs bg-green-700 hover:bg-green-600 text-white px-3 py-1.5 rounded-lg transition-colors">
                    <CheckCircle size={12} />
                    Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Alert History
        </h3>
        <div className="space-y-2">
          {(history.data || history || []).slice(0, 20).map(alert => (
            <div key={alert.id}
              className="flex items-center justify-between py-3 border-b border-slate-700 last:border-0">
              <div>
                <div className="text-sm text-slate-300">{alert.location_name}</div>
                <div className="text-xs text-slate-500">{formatDateTime(alert.triggered_at)}</div>
              </div>
              <div className="flex items-center gap-2">
                <FloodBadge level={alert.flood_level} size="sm" />
                <span className={`text-xs px-2 py-0.5 rounded-full ${alert.is_active ? 'bg-red-900 text-red-300' : 'bg-green-900 text-green-300'}`}>
                  {alert.is_active ? 'Active' : 'Resolved'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}