import { useState, useEffect, useCallback } from 'react';
import { Plus, Edit2, Trash2, X, UserPlus } from 'lucide-react';
import useAuthStore, { UserRole, api } from '@/store';

interface ApiUserItem {
  id: number;
  username: string;
  name: string;
  role: UserRole | 'manager';
  departmentId: number | null;
  department?: string;
  phone?: string;
  active?: boolean;
}

interface UserItem {
  id: string | number;
  username: string;
  name: string;
  role: UserRole;
  department: string;
  departmentId?: number | null;
}

const ROLE_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  admin: { bg: 'bg-red-100', text: 'text-red-700', label: '管理员' },
  manager: { bg: 'bg-orange-100', text: 'text-orange-700', label: '主管' },
  department: { bg: 'bg-blue-100', text: 'text-blue-700', label: '科室人员' },
  collector: { bg: 'bg-green-100', text: 'text-green-700', label: '收集员' },
  disposal: { bg: 'bg-purple-100', text: 'text-purple-700', label: '处置员' },
};

const MOCK_USERS: UserItem[] = [
  { id: '1', username: 'admin', name: '系统管理员', role: 'admin', department: '信息科' },
  { id: '2', username: 'dept1', name: '王护士', role: 'department', department: '内科' },
  { id: '3', username: 'dept2', name: '李护士', role: 'department', department: '外科' },
  { id: '4', username: 'collector1', name: '张师傅', role: 'collector', department: '后勤部' },
  { id: '5', username: 'collector2', name: '刘师傅', role: 'collector', department: '后勤部' },
  { id: '6', username: 'disposal1', name: '赵技师', role: 'disposal', department: '处置中心A' },
  { id: '7', username: 'disposal2', name: '孙技师', role: 'disposal', department: '处置中心B' },
];

const DEPARTMENTS = ['信息科', '内科', '外科', '急诊科', '检验科', '妇产科', '药剂科', '后勤部', '处置中心A', '处置中心B'];
const ROLES: { value: UserRole; label: string }[] = [
  { value: 'department', label: '科室人员' },
  { value: 'collector', label: '收集员' },
  { value: 'disposal', label: '处置员' },
  { value: 'manager', label: '主管' },
  { value: 'admin', label: '管理员' },
];

function UserModal({ user, onClose, onSave }: { user: UserItem | null; onClose: () => void; onSave: (data: Partial<UserItem> & { password?: string }) => void }) {
  const [form, setForm] = useState({
    username: user?.username || '',
    name: user?.name || '',
    role: (user?.role || 'department') as UserRole,
    department: user?.department || DEPARTMENTS[0],
    password: '',
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 w-full max-w-md mx-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-slate-800">{user ? '编辑用户' : '添加用户'}</h3>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="text-xs text-slate-500 mb-1 block">用户名</label>
            <input
              value={form.username}
              onChange={(e) => setForm((prev) => ({ ...prev, username: e.target.value }))}
              disabled={!!user}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50 disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">姓名</label>
            <input
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            />
          </div>
          {!user && (
            <div>
              <label className="text-xs text-slate-500 mb-1 block">密码</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
              />
            </div>
          )}
          <div>
            <label className="text-xs text-slate-500 mb-1 block">角色</label>
            <select
              value={form.role}
              onChange={(e) => setForm((prev) => ({ ...prev, role: e.target.value as UserRole }))}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            >
              {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">部门</label>
            <select
              value={form.department}
              onChange={(e) => setForm((prev) => ({ ...prev, department: e.target.value }))}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            >
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-3 mt-6">
          <button onClick={onClose} className="flex-1 py-2.5 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 transition-colors font-medium text-sm">
            取消
          </button>
          <button
            onClick={() => onSave(form)}
            disabled={!form.username || !form.name || (!user && !form.password)}
            className="flex-1 py-2.5 bg-primary-700 text-white rounded-xl hover:bg-primary-600 disabled:opacity-50 transition-colors font-medium text-sm"
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Users() {
  const { user: currentUser } = useAuthStore();
  const [users, setUsers] = useState<UserItem[]>(MOCK_USERS);
  const [modalUser, setModalUser] = useState<UserItem | null | 'new'>(null);
  const [loading, setLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<ApiUserItem[]>('/users');
      if (data && Array.isArray(data)) {
        const mapped: UserItem[] = data.map((u) => ({
          id: u.id,
          username: u.username,
          name: u.name,
          role: (u.role === 'manager' ? 'manager' : u.role) as UserRole,
          department: u.department || '',
          departmentId: u.departmentId,
        }));
        setUsers(mapped);
      }
    } catch {
      // keep mock data
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSave = async (data: Partial<UserItem> & { password?: string }) => {
    if (modalUser === 'new') {
      try {
        const created = await api<ApiUserItem>('/users', { method: 'POST', body: JSON.stringify(data) });
        setUsers((prev) => [
          ...prev,
          {
            id: created.id,
            username: created.username,
            name: created.name,
            role: (created.role === 'manager' ? 'manager' : created.role) as UserRole,
            department: created.department || data.department || '',
          },
        ]);
      } catch {
        setUsers((prev) => [
          ...prev,
          { id: Date.now().toString(), username: data.username || '', name: data.name || '', role: data.role || 'department', department: data.department || '' },
        ]);
      }
    } else if (modalUser) {
      try {
        await api<ApiUserItem>(`/users/${modalUser.id}`, { method: 'PUT', body: JSON.stringify(data) });
        setUsers((prev) =>
          prev.map((u) => (String(u.id) === String(modalUser.id) ? { ...u, ...data } : u))
        );
      } catch {
        setUsers((prev) =>
          prev.map((u) => (String(u.id) === String(modalUser.id) ? { ...u, ...data } : u))
        );
      }
    }
    setModalUser(null);
  };

  const handleDelete = async (id: string | number) => {
    try {
      await api(`/users/${id}`, { method: 'DELETE' });
    } catch {
      // proceed with local update
    }
    setUsers((prev) => prev.filter((u) => String(u.id) !== String(id)));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">用户管理</h2>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchUsers}
            disabled={loading}
            className="text-sm text-primary-600 hover:text-primary-700 font-medium disabled:opacity-50"
          >
            {loading ? '加载中...' : '刷新'}
          </button>
          <button
            onClick={() => setModalUser('new')}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary-700 text-white text-sm rounded-xl hover:bg-primary-600 transition-colors font-medium"
          >
            <UserPlus className="w-4 h-4" />
            添加用户
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="text-left text-xs text-slate-500 bg-slate-50">
              <th className="px-6 py-3 font-medium">用户名</th>
              <th className="px-6 py-3 font-medium">姓名</th>
              <th className="px-6 py-3 font-medium">角色</th>
              <th className="px-6 py-3 font-medium">部门</th>
              <th className="px-6 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const style = ROLE_STYLES[u.role] || { bg: 'bg-slate-100', text: 'text-slate-700', label: '未知' };
              return (
                <tr key={String(u.id)} className="border-t border-slate-50 hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-mono text-sm text-slate-700">{u.username}</td>
                  <td className="px-6 py-4 text-sm text-slate-700">{u.name}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
                      {style.label}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600">{u.department}</td>
                  <td className="px-6 py-4">
                    {String(u.id) !== String(currentUser?.id) && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setModalUser(u)}
                          className="p-1.5 hover:bg-primary-50 rounded-lg transition-colors"
                        >
                          <Edit2 className="w-4 h-4 text-primary-600" />
                        </button>
                        <button
                          onClick={() => handleDelete(u.id)}
                          className="p-1.5 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modalUser !== null && (
        <UserModal
          user={modalUser === 'new' ? null : modalUser}
          onClose={() => setModalUser(null)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
