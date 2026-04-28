import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, AlertTriangle, Users, MapPin,
  Megaphone, BarChart3, ClipboardList, LogOut,
  Droplets, ShieldAlert,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const NAV = [
  { to: '/',              icon: LayoutDashboard, label: 'Dashboard'      },
  { to: '/alerts',        icon: AlertTriangle,   label: 'Alerts'         },
  { to: '/rescue',        icon: Users,            label: 'Rescue Map'    },
  { to: '/evacuation',    icon: MapPin,           label: 'Evacuation'    },
  { to: '/risk-map',      icon: ShieldAlert,      label: 'Risk Map'      },
  { to: '/announcements', icon: Megaphone,        label: 'Announcements' },
  { to: '/analytics',     icon: BarChart3,        label: 'Analytics'     },
  { to: '/audit',         icon: ClipboardList,    label: 'Audit Logs'    },
  { to: '/users',         icon: Users,            label: 'Users'         },
];

export function Sidebar() {
  const { user, logout } = useAuthStore();

  return (
    <aside className="w-64 min-h-screen bg-slate-900 border-r border-slate-800 flex flex-col">
      <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-800">
        <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center">
          <Droplets size={18} className="text-white" />
        </div>
        <div>
          <div className="text-sm font-bold text-white">Lumban Flood</div>
          <div className="text-xs text-slate-500">Monitor System</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`
            }>
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-3 py-4 border-t border-slate-800">
        <div className="px-3 py-2 mb-2">
          <div className="text-xs font-medium text-white truncate">{user?.full_name}</div>
          <div className="text-xs text-slate-500 truncate">{user?.email}</div>
          <div className="text-xs text-blue-400 capitalize">{user?.role?.replace('_', ' ')}</div>
        </div>
        <button onClick={logout}
          className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors">
          <LogOut size={16} />
          Sign Out
        </button>
      </div>
    </aside>
  );
}