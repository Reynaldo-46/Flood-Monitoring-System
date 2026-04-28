import { useQuery } from '@tanstack/react-query';
import { getUserStats } from '../api/users';
import { getSummary, getHourlyData } from '../api/analytics';
import { WaterLevelChart } from '../components/dashboard/WaterLevelChart';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
  LineChart, Line,
} from 'recharts';

const CAMERA_ID = 'd86adafa-e5af-4f83-bf5f-4c7181bc1e83';

const RISK_COLORS = {
  VERY_HIGH: '#ef4444',
  HIGH:      '#f97316',
  MODERATE:  '#f59e0b',
  LOW:       '#22c55e',
};

const ROLE_COLORS = {
  SUPER_ADMIN: '#7c3aed',
  ADMIN:       '#3b82f6',
  RESCUE:      '#22c55e',
  CITIZEN:     '#64748b',
};

const TOOLTIP_STYLE = {
  contentStyle: { backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: 8 },
  labelStyle:   { color: '#94a3b8', fontSize: 12 },
  itemStyle:    { color: '#f1f5f9', fontSize: 12 },
};

function StatCard({ label, value, sub, color = 'text-white' }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
      <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">{label}</div>
      <div className={`text-4xl font-bold ${color}`}>{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-2">{sub}</div>}
    </div>
  );
}

function ChartCard({ title, sub, children }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5">
      <div className="mb-4">
        <div className="text-sm font-semibold text-slate-300">{title}</div>
        {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
      </div>
      {children}
    </div>
  );
}

export default function Analytics() {
  const { data: stats } = useQuery({
    queryKey:       ['user-stats'],
    queryFn:        getUserStats,
    refetchInterval: 60000,
  });

  const { data: summary } = useQuery({
    queryKey: ['summary'],
    queryFn:  getSummary,
    refetchInterval: 60000,
  });

  const { data: hourly = [] } = useQuery({
    queryKey:       ['hourly', CAMERA_ID],
    queryFn:        () => getHourlyData(CAMERA_ID, 24),
    refetchInterval: 60000,
  });

  const byBarangay  = stats?.by_barangay  || [];
  const byRole      = stats?.by_role      || [];
  const sosStat     = stats?.sos_stats    || {};
  const sosBarangay = stats?.sos_barangay || [];
  const sosTimeline = stats?.sos_timeline || [];

  const totalUsers    = byRole.reduce((s, r) => s + parseInt(r.count), 0);
  const totalRescuers = byRole.find(r => r.role === 'RESCUE')?.count || 0;
  const totalResidents= byRole.find(r => r.role === 'CITIZEN')?.count || 0;

  const roleChartData = byRole.map(r => ({
    name:  r.role === 'SUPER_ADMIN' ? 'Super Admin'
         : r.role === 'ADMIN'       ? 'MSWDO'
         : r.role === 'RESCUE'      ? 'Responder'
         : 'Resident',
    value: parseInt(r.count),
    color: ROLE_COLORS[r.role] || '#64748b',
  }));

  const barangayChartData = byBarangay
    .filter(b => parseInt(b.total_users) > 0)
    .slice(0, 12)
    .map(b => ({
      name:      b.barangay.replace(' (Poblacion)', '').replace('(Residential)', ''),
      residents: parseInt(b.residents || 0),
      rescuers:  parseInt(b.rescuers  || 0),
      total:     parseInt(b.total_users),
      risk:      b.risk_level,
    }));

  const sosBarangayChart = sosBarangay
    .filter(b => parseInt(b.total_sos) > 0)
    .map(b => ({
      name:     b.barangay.replace(' (Poblacion)', ''),
      total:    parseInt(b.total_sos),
      resolved: parseInt(b.resolved || 0),
      pending:  parseInt(b.total_sos) - parseInt(b.resolved || 0),
      risk:     b.risk_level,
    }));

  const timelineData = sosTimeline.map(r => ({
    date:     new Date(r.date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }),
    total:    parseInt(r.total),
    resolved: parseInt(r.resolved),
  }));

  const responseRate = sosStat.total > 0
    ? Math.round((sosStat.resolved / sosStat.total) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Analytics</h1>
        <p className="text-slate-400 text-sm mt-0.5">
          System-wide data overview — users, SOS requests, and water level trends
        </p>
      </div>

      <div>
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
          User Overview
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Users"   value={totalUsers}    sub="All registered accounts" />
          <StatCard label="Responders"    value={totalRescuers}  sub="Barangay rescue teams"  color="text-green-400" />
          <StatCard label="Residents"     value={totalResidents} sub="Registered via mobile"  color="text-blue-400"  />
          <StatCard label="Barangays"     value={byBarangay.filter(b => b.total_users > 0).length} sub="With registered users" color="text-amber-400" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Users per Barangay" sub="Residents and responders breakdown">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={barangayChartData} margin={{ top: 5, right: 10, left: -20, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="name"
                tick={{ fill: '#64748b', fontSize: 10 }}
                angle={-45}
                textAnchor="end"
                interval={0}
              />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} allowDecimals={false} />
              <Tooltip {...TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ color: '#94a3b8', fontSize: 12, paddingTop: 8 }} />
              <Bar dataKey="residents" name="Residents"  fill="#3b82f6" radius={[3,3,0,0]} />
              <Bar dataKey="rescuers"  name="Responders" fill="#22c55e" radius={[3,3,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Users by Role" sub="Distribution across all roles">
          <div className="flex items-center justify-center">
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={roleChartData}
                  cx="50%"
                  cy="45%"
                  innerRadius={70}
                  outerRadius={110}
                  paddingAngle={3}
                  dataKey="value">
                  {roleChartData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                  formatter={(val, name) => [val, name]}
                />
                <Legend
                  formatter={(value) => <span style={{ color: '#94a3b8', fontSize: 12 }}>{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div>
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
          SOS Rescue Requests
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-5">
          <StatCard label="Total SOS"   value={sosStat.total    || 0} />
          <StatCard label="Resolved"    value={sosStat.resolved || 0} color="text-green-400"
            sub={`${responseRate}% response rate`} />
          <StatCard label="Pending"     value={sosStat.pending  || 0}
            color={(sosStat.pending || 0) > 0 ? 'text-red-400' : 'text-white'} />
          <StatCard label="Responding"  value={sosStat.responding || 0} color="text-blue-400" />
          <StatCard label="Avg Response" value={sosStat.avg_response_min ? `${sosStat.avg_response_min}m` : '—'}
            sub="Average response time" color="text-amber-400" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="SOS Requests per Barangay" sub="Total vs resolved by area">
          {sosBarangayChart.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-slate-500 text-sm">
              No SOS data yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={sosBarangayChart} margin={{ top: 5, right: 10, left: -20, bottom: 60 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#64748b', fontSize: 10 }}
                  angle={-45}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis tick={{ fill: '#64748b', fontSize: 11 }} allowDecimals={false} />
                <Tooltip {...TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ color: '#94a3b8', fontSize: 12, paddingTop: 8 }} />
                <Bar dataKey="total"    name="Total SOS"  fill="#ef4444" radius={[3,3,0,0]} />
                <Bar dataKey="resolved" name="Resolved"   fill="#22c55e" radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="SOS Timeline (30 days)" sub="Daily requests and resolutions">
          {timelineData.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-slate-500 text-sm">
              No SOS data in the last 30 days
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={timelineData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 10 }} />
                <YAxis tick={{ fill: '#64748b', fontSize: 11 }} allowDecimals={false} />
                <Tooltip {...TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ color: '#94a3b8', fontSize: 12 }} />
                <Line type="monotone" dataKey="total"    name="Total SOS"
                  stroke="#ef4444" strokeWidth={2} dot={{ r: 3, fill: '#ef4444' }} />
                <Line type="monotone" dataKey="resolved" name="Resolved"
                  stroke="#22c55e" strokeWidth={2} dot={{ r: 3, fill: '#22c55e' }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      <div>
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
          Water Level
        </h2>
        <WaterLevelChart data={hourly} />
      </div>

      {byBarangay.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Barangay Registration Details
          </h2>
          <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700">
                  {['Barangay','Risk Level','Total Users','Responders','Residents'].map(h => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-slate-400 uppercase">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {byBarangay.map(b => (
                  <tr key={b.barangay} className="hover:bg-slate-700/30">
                    <td className="px-5 py-3 font-medium text-white">{b.barangay}</td>
                    <td className="px-5 py-3">
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: RISK_COLORS[b.risk_level] + '22',
                          color:           RISK_COLORS[b.risk_level] || '#94a3b8',
                        }}>
                        {b.risk_level?.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-white font-semibold">{b.total_users}</td>
                    <td className="px-5 py-3 text-green-400">{b.rescuers || 0}</td>
                    <td className="px-5 py-3 text-blue-400">{b.residents || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}