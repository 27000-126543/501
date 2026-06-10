import { useState } from 'react';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  ScanLine,
  Archive,
  Truck,
  ClipboardCheck,
  Search,
  BarChart3,
  Users,
  LogOut,
  Menu,
  Bell,
  ChevronRight,
  Activity,
} from 'lucide-react';
import useAuthStore from '@/store';

const NAV_ITEMS = [
  { path: '/dashboard', label: '监控面板', icon: LayoutDashboard, roles: ['admin', 'manager', 'department', 'collector', 'disposal'] },
  { path: '/register', label: '废弃物登记', icon: ScanLine, roles: ['admin', 'manager', 'department'] },
  { path: '/storage', label: '暂存管理', icon: Archive, roles: ['admin', 'manager', 'department'] },
  { path: '/transport', label: '转运调度', icon: Truck, roles: ['admin', 'manager', 'collector'] },
  { path: '/disposal', label: '处置中心', icon: ClipboardCheck, roles: ['admin', 'manager', 'disposal'] },
  { path: '/trace', label: '追溯查询', icon: Search, roles: ['admin', 'manager', 'department', 'collector', 'disposal'] },
  { path: '/reports', label: '统计报表', icon: BarChart3, roles: ['admin', 'manager', 'department', 'collector', 'disposal'] },
  { path: '/users', label: '用户管理', icon: Users, roles: ['admin', 'manager'] },
];

const ROLE_LABELS: Record<string, string> = {
  admin: '管理员',
  manager: '主管',
  department: '科室人员',
  collector: '收集员',
  disposal: '处置员',
};

const ROLE_COLORS: Record<string, string> = {
  admin: 'bg-red-500/20 text-red-400',
  manager: 'bg-orange-500/20 text-orange-400',
  department: 'bg-blue-500/20 text-blue-400',
  collector: 'bg-green-500/20 text-green-400',
  disposal: 'bg-purple-500/20 text-purple-400',
};

function Sidebar({ collapsed, setCollapsed }: { collapsed: boolean; setCollapsed: (v: boolean) => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();

  const filteredNav = NAV_ITEMS.filter(
    (item) => user?.role === 'admin' || item.roles.includes(user?.role || '')
  );

  return (
    <aside
      className={`fixed left-0 top-0 h-screen bg-slate-900 text-white flex flex-col transition-all duration-300 z-40 ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      <div className="flex items-center gap-3 px-4 h-16 border-b border-slate-700/50">
        <div className="w-10 h-10 rounded-lg bg-primary-700 flex items-center justify-center flex-shrink-0">
          <Activity className="w-6 h-6 text-white" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <h1 className="text-sm font-bold leading-tight whitespace-nowrap">医疗废弃物追溯</h1>
            <p className="text-[10px] text-slate-400 whitespace-nowrap">Smart Waste Tracking</p>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="ml-auto p-1.5 rounded-md hover:bg-slate-700/50 transition-colors"
        >
          <Menu className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
        {filteredNav.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group ${
                isActive
                  ? 'bg-primary-700/20 text-primary-400'
                  : 'text-slate-400 hover:bg-slate-700/50 hover:text-slate-200'
              }`}
            >
              <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-primary-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
              {!collapsed && (
                <span className="text-sm whitespace-nowrap">{item.label}</span>
              )}
              {isActive && !collapsed && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary-400" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-700/50 p-3">
        {!collapsed && user && (
          <div className="mb-2 px-2">
            <p className="text-sm text-slate-200 truncate">{user.name}</p>
            <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${ROLE_COLORS[user.role]}`}>
              {ROLE_LABELS[user.role]}
            </span>
          </div>
        )}
        <button
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-colors"
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span className="text-sm">退出登录</span>}
        </button>
      </div>
    </aside>
  );
}

function TopBar({ collapsed }: { collapsed: boolean }) {
  const location = useLocation();
  const [notifications] = useState(3);

  const currentPage = NAV_ITEMS.find((item) => item.path === location.pathname);
  const breadcrumb = currentPage?.label || '监控面板';

  return (
    <header
      className={`fixed top-0 right-0 h-16 bg-white/80 backdrop-blur border-b border-slate-200 flex items-center px-6 z-30 transition-all duration-300 ${
        collapsed ? 'left-20' : 'left-64'
      }`}
    >
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <span>首页</span>
        <ChevronRight className="w-4 h-4" />
        <span className="text-slate-800 font-medium">{breadcrumb}</span>
      </div>

      <div className="ml-auto flex items-center gap-4">
        <div className="flex items-center gap-2 text-xs text-primary-600 bg-primary-50 px-3 py-1.5 rounded-full">
          <span className="w-2 h-2 rounded-full bg-primary-500 animate-live-pulse" />
          <span>实时监控</span>
        </div>

        <button className="relative p-2 rounded-lg hover:bg-slate-100 transition-colors">
          <Bell className="w-5 h-5 text-slate-500" />
          {notifications > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
              {notifications}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 bg-pattern">
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <TopBar collapsed={collapsed} />
      <main
        className={`pt-16 min-h-screen transition-all duration-300 ${
          collapsed ? 'pl-20' : 'pl-64'
        }`}
      >
        <div className="p-6 animate-fade-in">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
