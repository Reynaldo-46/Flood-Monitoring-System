import { useQuery } from '@tanstack/react-query';
import { getAuditLogs } from '../api/analytics';
import { formatDateTime } from '../utils/floodUtils';

export default function AuditLogs() {
  const { data: logs = [] } = useQuery({
    queryKey: ['audit-logs'],
    queryFn:  () => getAuditLogs({ limit: 50 }),
    refetchInterval: 30000,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Audit Trail</h1>
      <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700">
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Time</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-400 uppercase">User</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Action</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Entity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700">
            {(Array.isArray(logs) ? logs : []).map(log => (
              <tr key={log.id} className="hover:bg-slate-750">
                <td className="px-5 py-3 text-xs text-slate-400 whitespace-nowrap">
                  {formatDateTime(log.created_at)}
                </td>
                <td className="px-5 py-3 text-xs text-slate-300">
                  {log.user_email || 'System'}
                </td>
                <td className="px-5 py-3">
                  <span className="text-xs bg-slate-700 text-slate-300 px-2 py-0.5 rounded font-mono">
                    {log.action}
                  </span>
                </td>
                <td className="px-5 py-3 text-xs text-slate-400">
                  {log.entity_type || '--'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {(!Array.isArray(logs) || logs.length === 0) && (
          <p className="text-slate-500 text-sm text-center py-8">No audit logs yet</p>
        )}
      </div>
    </div>
  );
}