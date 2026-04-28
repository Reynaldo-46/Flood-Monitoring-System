import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPendingSOS, respondSOS, completeSOS } from '../api/sos';
import { getEvacuationCenters } from '../api/evacuation';
import { RescueMap } from '../components/map/RescueMap';
import { formatDateTime } from '../utils/floodUtils';
import toast from 'react-hot-toast';
import { Phone } from 'lucide-react';

export default function Rescue() {
  const qc = useQueryClient();

  const { data: sosList = [] } = useQuery({
    queryKey: ['sos-pending'],
    queryFn:  getPendingSOS,
    refetchInterval: 10000,
  });

  const { data: centers = [] } = useQuery({
    queryKey: ['evacuation'],
    queryFn:  getEvacuationCenters,
  });

  const respond = useMutation({
    mutationFn: respondSOS,
    onSuccess:  () => { toast.success('Response sent'); qc.invalidateQueries(['sos-pending']); },
    onError:    () => toast.error('Failed'),
  });

  const complete = useMutation({
    mutationFn: completeSOS,
    onSuccess:  () => { toast.success('Rescue completed'); qc.invalidateQueries(['sos-pending']); },
    onError:    () => toast.error('Failed'),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Rescue Map</h1>
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            SOS Request
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-lg bg-green-500" />
            Evacuation Center
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-blue-500" />
            Camera
          </div>
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-4">
        <RescueMap
          sosList={sosList}
          evacuationCenters={centers}
          onRespond={id => respond.mutate(id)}
          onComplete={id => complete.mutate(id)}
        />
      </div>

      {sosList.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-8 text-center text-slate-500 text-sm">
          No active SOS requests
        </div>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
            Active SOS Requests ({sosList.length})
          </h3>
          <div className="space-y-3">
            {sosList.map(sos => (
              <div key={sos.id}
                className="flex items-center justify-between p-4 bg-slate-900 rounded-xl border border-red-900/50">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2 h-2 rounded-full bg-red-500 blink" />
                    <span className="text-sm font-medium text-white">
                      {sos.citizen_name || 'Unknown Citizen'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {sos.barangay_name} · {formatDateTime(sos.created_at)}
                  </div>
                  {sos.message && (
                    <div className="text-xs text-slate-400 mt-1 italic">"{sos.message}"</div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {sos.citizen_phone && (
                    <a href={`tel:${sos.citizen_phone}`}
                      className="flex items-center gap-1 text-xs bg-slate-700 hover:bg-slate-600 text-white px-3 py-1.5 rounded-lg">
                      <Phone size={12} /> Call
                    </a>
                  )}
                  {sos.status === 'PENDING' && (
                    <button onClick={() => respond.mutate(sos.id)}
                      className="text-xs bg-blue-700 hover:bg-blue-600 text-white px-3 py-1.5 rounded-lg">
                      Respond
                    </button>
                  )}
                  {sos.status === 'RESPONDING' && (
                    <button onClick={() => complete.mutate(sos.id)}
                      className="text-xs bg-green-700 hover:bg-green-600 text-white px-3 py-1.5 rounded-lg">
                      ✓ Completed
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}