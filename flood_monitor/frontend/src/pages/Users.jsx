import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getUsers, createUser, updateUser, deactivateUser } from '../api/users';
import { Modal } from '../components/ui/Modal';
import toast from 'react-hot-toast';
import { Plus, Edit2, UserX, Search, Filter } from 'lucide-react';
import { formatDateTime } from '../utils/floodUtils';

const BARANGAYS = [
  'Bagong Silang','Balimbingan','Balubad','Caliraya','Concepcion',
  'Lewin','Maracta','Maytalang I','Maytalang II','Poblacion',
  'Primera Parang','Primera Pulo','Salac','Segunda Parang',
  'Segunda Pulo','Santo Niño','Wawa',
];

const ROLE_CONFIG = {
  SUPER_ADMIN: { label: 'Super Admin', bg: 'bg-purple-900', text: 'text-purple-300' },
  ADMIN:       { label: 'MSWDO Admin', bg: 'bg-blue-900',   text: 'text-blue-300'   },
  RESCUE:      { label: 'Responder',   bg: 'bg-green-900',  text: 'text-green-300'  },
  CITIZEN:     { label: 'Resident',    bg: 'bg-slate-700',  text: 'text-slate-300'  },
};

const EMPTY = {
  full_name: '', email: '', password: '',
  role: 'RESCUE', barangay: '', phone_number: '',
};

const inputCls = 'w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500';

function FormFields({ form, setForm, isEdit }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-slate-400 block mb-1">Full Name *</label>
          <input className={inputCls} value={form.full_name}
            onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))}
            placeholder="Full name" />
        </div>
        <div>
          <label className="text-xs text-slate-400 block mb-1">Role *</label>
          <select className={inputCls} value={form.role}
            onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
            <option value="RESCUE">Responder (Barangay)</option>
            <option value="ADMIN">MSWDO Admin</option>
            <option value="SUPER_ADMIN">Super Admin</option>
          </select>
        </div>
      </div>

      <div>
        <label className="text-xs text-slate-400 block mb-1">Email Address *</label>
        <input className={inputCls} value={form.email} type="email"
          disabled={isEdit}
          onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
          placeholder="email@lumban.gov.ph"
          style={isEdit ? { opacity: 0.5, cursor: 'not-allowed' } : {}} />
      </div>

      {!isEdit && (
        <div>
          <label className="text-xs text-slate-400 block mb-1">Password *</label>
          <input className={inputCls} value={form.password} type="password"
            onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
            placeholder="Minimum 8 characters" />
        </div>
      )}

      {isEdit && (
        <div>
          <label className="text-xs text-slate-400 block mb-1">New Password (leave blank to keep)</label>
          <input className={inputCls} value={form.password} type="password"
            onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
            placeholder="Leave blank to keep current password" />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-slate-400 block mb-1">
            Barangay {form.role === 'RESCUE' ? '*' : '(optional)'}
          </label>
          <select className={inputCls} value={form.barangay}
            onChange={e => setForm(f => ({ ...f, barangay: e.target.value }))}>
            <option value="">— Select barangay —</option>
            {BARANGAYS.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-400 block mb-1">Phone Number</label>
          <input className={inputCls} value={form.phone_number}
            onChange={e => setForm(f => ({ ...f, phone_number: e.target.value }))}
            placeholder="+639XXXXXXXXX" />
        </div>
      </div>

      {form.role === 'RESCUE' && !form.barangay && (
        <div className="text-xs text-amber-400 bg-amber-900/20 rounded-lg px-3 py-2">
          ⚠ Responders should have a barangay assigned for proper SOS filtering.
        </div>
      )}
    </div>
  );
}

export default function Users() {
  const qc = useQueryClient();

  const [search,   setSearch]   = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page,     setPage]     = useState(1);
  const [showAdd,  setShowAdd]  = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form,     setForm]     = useState(EMPTY);

  const { data, isLoading } = useQuery({
    queryKey: ['users', search, roleFilter, page],
    queryFn:  () => getUsers({ search, role: roleFilter, page, limit: 20 }),
    keepPreviousData: true,
  });

  const users = data?.data || [];
  const meta  = data?.meta || {};

  const create = useMutation({
    mutationFn: createUser,
    onSuccess:  () => {
      toast.success('User created successfully');
      qc.invalidateQueries(['users']);
      setShowAdd(false);
      setForm(EMPTY);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to create user'),
  });

  const update = useMutation({
    mutationFn: ({ id, data }) => updateUser(id, data),
    onSuccess:  () => {
      toast.success('User updated');
      qc.invalidateQueries(['users']);
      setShowEdit(false);
    },
    onError: () => toast.error('Update failed'),
  });

  const deactivate = useMutation({
    mutationFn: deactivateUser,
    onSuccess:  () => { toast.success('User deactivated'); qc.invalidateQueries(['users']); },
    onError:    () => toast.error('Failed'),
  });

  const handleCreate = () => {
    if (!form.full_name || !form.email || !form.password) {
      toast.error('Full name, email, and password are required');
      return;
    }
    if (form.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    const payload = { ...form };
    if (!payload.password) delete payload.password;
    create.mutate(payload);
  };

  const handleUpdate = () => {
    const payload = {};
    if (form.full_name)    payload.full_name    = form.full_name;
    if (form.role)         payload.role         = form.role;
    if (form.phone_number) payload.phone_number = form.phone_number;
    if (form.barangay)     payload.barangay     = form.barangay;
    if (form.password)     payload.password     = form.password;
    update.mutate({ id: editItem.id, data: payload });
  };

  const openEdit = (user) => {
    setEditItem(user);
    setForm({
      full_name:    user.full_name || '',
      email:        user.email,
      password:     '',
      role:         user.role,
      barangay:     user.barangay_name || '',
      phone_number: user.phone_number || '',
    });
    setShowEdit(true);
  };

  const confirmDeactivate = (user) => {
    if (window.confirm(`Deactivate account for ${user.full_name || user.email}?`)) {
      deactivate.mutate(user.id);
    }
  };

  const roleKeys = ['', 'ADMIN', 'RESCUE', 'CITIZEN', 'SUPER_ADMIN'];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">User Management</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            {meta.total || 0} total registered users
          </p>
        </div>
        <button
          onClick={() => { setForm(EMPTY); setShowAdd(true); }}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors">
          <Plus size={16} />
          Add User
        </button>
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="flex-1 min-w-48 relative">
          <Search size={14} className="absolute left-3 top-3 text-slate-500" />
          <input
            className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by name or email..."
          />
        </div>
        <select
          className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
          value={roleFilter}
          onChange={e => { setRoleFilter(e.target.value); setPage(1); }}>
          <option value="">All Roles</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="ADMIN">MSWDO Admin</option>
          <option value="RESCUE">Responder</option>
          <option value="CITIZEN">Resident</option>
        </select>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700">
              <th className="px-5 py-3.5 text-left text-xs font-semibold text-slate-400 uppercase">User</th>
              <th className="px-5 py-3.5 text-left text-xs font-semibold text-slate-400 uppercase">Role</th>
              <th className="px-5 py-3.5 text-left text-xs font-semibold text-slate-400 uppercase">Barangay</th>
              <th className="px-5 py-3.5 text-left text-xs font-semibold text-slate-400 uppercase">Phone</th>
              <th className="px-5 py-3.5 text-left text-xs font-semibold text-slate-400 uppercase">Status</th>
              <th className="px-5 py-3.5 text-left text-xs font-semibold text-slate-400 uppercase">Joined</th>
              <th className="px-5 py-3.5 text-left text-xs font-semibold text-slate-400 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            {isLoading ? (
              <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-500">Loading...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-500">No users found</td></tr>
            ) : (
              users.map(user => {
                const rc = ROLE_CONFIG[user.role] || ROLE_CONFIG.CITIZEN;
                return (
                  <tr key={user.id} className="hover:bg-slate-700/30 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-white">{user.full_name || '—'}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{user.email}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${rc.bg} ${rc.text}`}>
                        {rc.label}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-300 text-xs">
                      {user.barangay_name || <span className="text-slate-600">—</span>}
                      {user.risk_level && (
                        <span className="ml-1.5 text-slate-600">({user.risk_level})</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-400 text-xs">
                      {user.phone_number || <span className="text-slate-600">—</span>}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        user.is_active
                          ? 'bg-green-900/50 text-green-400'
                          : 'bg-red-900/50 text-red-400'
                      }`}>
                        {user.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-500 text-xs">
                      {formatDateTime(user.created_at)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEdit(user)}
                          className="text-slate-400 hover:text-blue-400 transition-colors p-1.5 rounded-lg hover:bg-slate-700">
                          <Edit2 size={13} />
                        </button>
                        {user.is_active && (
                          <button
                            onClick={() => confirmDeactivate(user)}
                            className="text-slate-400 hover:text-red-400 transition-colors p-1.5 rounded-lg hover:bg-slate-700">
                            <UserX size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {meta.pages > 1 && (
          <div className="flex items-center justify-between px-5 py-4 border-t border-slate-700">
            <span className="text-xs text-slate-500">
              Page {meta.page} of {meta.pages} · {meta.total} total
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
                className="text-sm px-3 py-1.5 bg-slate-700 hover:bg-slate-600 disabled:opacity-40 rounded-lg text-white transition-colors">
                Previous
              </button>
              <button
                disabled={page >= meta.pages}
                onClick={() => setPage(p => p + 1)}
                className="text-sm px-3 py-1.5 bg-slate-700 hover:bg-slate-600 disabled:opacity-40 rounded-lg text-white transition-colors">
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <Modal isOpen={showAdd} onClose={() => setShowAdd(false)} title="Add New User">
        <FormFields form={form} setForm={setForm} isEdit={false} />
        <div className="flex gap-3 pt-4">
          <button onClick={() => setShowAdd(false)}
            className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-sm py-2.5 rounded-xl">
            Cancel
          </button>
          <button onClick={handleCreate} disabled={create.isPending}
            className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium py-2.5 rounded-xl">
            {create.isPending ? 'Creating...' : 'Create User'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={showEdit} onClose={() => setShowEdit(false)} title={`Edit — ${editItem?.full_name || editItem?.email}`}>
        <FormFields form={form} setForm={setForm} isEdit={true} />
        <div className="flex gap-3 pt-4">
          <button onClick={() => setShowEdit(false)}
            className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-sm py-2.5 rounded-xl">
            Cancel
          </button>
          <button onClick={handleUpdate} disabled={update.isPending}
            className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium py-2.5 rounded-xl">
            {update.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </Modal>
    </div>
  );
}