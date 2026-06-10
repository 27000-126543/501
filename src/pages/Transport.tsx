import { useState, useEffect, useCallback } from 'react';
import { Truck, MapPin, Clock, Route, CheckCircle, Navigation, Play } from 'lucide-react';
import { api } from '@/store';
import useAuthStore from '@/store';

type ApiTaskStatus = 'pending' | 'accepted' | 'in_progress' | 'completed';
type TaskStatus = 'pending' | 'active' | 'completed' | 'timeout';

interface ApiTask {
  id: number;
  collectorId: number | null;
  status: ApiTaskStatus;
  route: { storagePointId: number; arrived: boolean; arrivedAt: string | null; storagePointName?: string }[];
  routeDetails?: { storagePointId: number; arrived: boolean; arrivedAt: string | null; storagePointName: string }[];
  wasteItemIds: number[];
  plannedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  currentLocation: { lat: number; lng: number } | null;
  currentPointIndex: number;
}

interface Task {
  id: string;
  tagCode: string;
  from: string;
  to: string;
  status: TaskStatus;
  collector?: string;
  progress?: number;
  eta?: string;
  weight: number;
}

const MOCK_TASKS: Task[] = [
  { id: '1', tagCode: 'MW20240610001', from: '内科3F暂存点', to: '处置中心A', status: 'active', collector: '张师傅', progress: 65, eta: '10分钟', weight: 12.5 },
  { id: '2', tagCode: 'MW20240610002', from: '外科2F暂存点', to: '处置中心A', status: 'pending', weight: 3.2 },
  { id: '3', tagCode: 'MW20240610003', from: '急诊1F暂存点', to: '处置中心A', status: 'completed', collector: '李师傅', weight: 8.8 },
  { id: '4', tagCode: 'MW20240610004', from: '检验科1F暂存点', to: '处置中心B', status: 'timeout', collector: '王师傅', weight: 5.5 },
  { id: '5', tagCode: 'MW20240610005', from: '药房1F暂存点', to: '处置中心B', status: 'pending', weight: 4.5 },
];

const STOPS = [
  { id: '1', name: '内科3F暂存点', x: 120, y: 80, inventory: 12 },
  { id: '2', name: '外科2F暂存点', x: 250, y: 150, inventory: 3 },
  { id: '3', name: '急诊1F暂存点', x: 380, y: 80, inventory: 8 },
  { id: '4', name: '检验科1F暂存点', x: 180, y: 250, inventory: 5 },
  { id: '5', name: '处置中心A', x: 450, y: 250, inventory: 0 },
  { id: '6', name: '处置中心B', x: 500, y: 120, inventory: 0 },
];

const STATUS_STYLES: Record<TaskStatus, { bg: string; text: string; label: string }> = {
  pending: { bg: 'bg-amber-50', text: 'text-amber-600', label: '待接单' },
  active: { bg: 'bg-blue-50', text: 'text-blue-600', label: '进行中' },
  completed: { bg: 'bg-green-50', text: 'text-green-600', label: '已完成' },
  timeout: { bg: 'bg-red-50', text: 'text-red-600', label: '超时' },
};

function mapStatus(apiStatus: ApiTaskStatus, plannedAt: string): TaskStatus {
  if (apiStatus === 'completed') return 'completed';
  if (apiStatus === 'in_progress' || apiStatus === 'accepted') return 'active';
  if (apiStatus === 'pending') {
    const planned = new Date(plannedAt).getTime();
    if (Date.now() - planned > 2 * 60 * 60 * 1000) return 'timeout';
    return 'pending';
  }
  return 'pending';
}

function HospitalMap() {
  const [truckPos, setTruckPos] = useState({ x: 180, y: 165 });

  const handleAnimate = () => {
    let step = 0;
    const path = STOPS.slice(0, 4).flatMap((s, i) => {
      if (i === 0) return [{ x: s.x, y: s.y }];
      const prev = STOPS[i - 1];
      const midX = (prev.x + s.x) / 2;
      return [
        { x: midX, y: prev.y },
        { x: midX, y: s.y },
        { x: s.x, y: s.y },
      ];
    });
    const interval = setInterval(() => {
      if (step >= path.length) {
        clearInterval(interval);
        return;
      }
      setTruckPos(path[step]);
      step++;
    }, 400);
  };

  return (
    <div className="bg-slate-800 rounded-xl p-5 shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-slate-300">医院楼层平面图</h3>
        <button onClick={handleAnimate} className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 text-white text-xs rounded-lg hover:bg-primary-500 transition-colors">
          <Play className="w-3 h-3" />
          模拟转运
        </button>
      </div>
      <svg viewBox="0 0 580 320" className="w-full h-64">
        <rect x="0" y="0" width="580" height="320" fill="#1a2332" rx="8" />

        {STOPS.slice(0, -2).map((stop, i) => {
          const next = STOPS[i + 1] && i + 1 < STOPS.length - 2 ? STOPS[i + 1] : null;
          return next ? (
            <line key={`line-${i}`} x1={stop.x} y1={stop.y} x2={next.x} y2={next.y} stroke="#334155" strokeWidth="2" strokeDasharray="6 4" />
          ) : null;
        })}
        {STOPS.slice(0, -2).map((stop, i) => (
          <line key={`route-${i}`} x1={stop.x} y1={stop.y} x2={STOPS[4].x} y2={STOPS[4].y} stroke="#0F766E" strokeWidth="1" strokeDasharray="4 4" opacity="0.3" />
        ))}

        {STOPS.map((stop) => {
          const r = stop.inventory > 0 ? 8 + stop.inventory * 0.8 : 10;
          const isCenter = stop.inventory === 0;
          return (
            <g key={stop.id}>
              <circle cx={stop.x} cy={stop.y} r={r} fill={isCenter ? '#0F766E' : '#D97706'} opacity={0.2} />
              <circle cx={stop.x} cy={stop.y} r={6} fill={isCenter ? '#0F766E' : '#D97706'} />
              <text x={stop.x} y={stop.y + r + 14} textAnchor="middle" fill="#94A3B8" fontSize="10">{stop.name}</text>
              {stop.inventory > 0 && (
                <text x={stop.x} y={stop.y + 4} textAnchor="middle" fill="white" fontSize="8" fontWeight="bold">{stop.inventory}</text>
              )}
            </g>
          );
        })}

        <g style={{ transition: 'transform 0.3s ease' }} transform={`translate(${truckPos.x - 10}, ${truckPos.y - 10})`}>
          <rect x="0" y="0" width="20" height="14" rx="3" fill="#0F766E" />
          <rect x="3" y="2" width="6" height="6" rx="1" fill="#5EEAD4" opacity="0.6" />
          <rect x="11" y="2" width="6" height="6" rx="1" fill="#5EEAD4" opacity="0.6" />
        </g>
      </svg>
    </div>
  );
}

export default function Transport() {
  const { user } = useAuthStore();
  const [tasks, setTasks] = useState<Task[]>(MOCK_TASKS);
  const [routeStops, setRouteStops] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const isCollector = user?.role === 'collector' || user?.role === 'admin' || user?.role === 'manager';

  const pending = tasks.filter((t) => t.status === 'pending').length;
  const active = tasks.filter((t) => t.status === 'active').length;
  const completed = tasks.filter((t) => t.status === 'completed').length;
  const timeout = tasks.filter((t) => t.status === 'timeout').length;

  const fetchTasks = useCallback(async () => {
    try {
      const data = await api<ApiTask[]>('/transport/tasks');
      const mapped: Task[] = (data || []).map((t) => {
        const firstStopName = t.routeDetails?.[0]?.storagePointName || t.route[0]?.storagePointName || '暂存点';
        const totalItems = t.wasteItemIds?.length || 1;
        const totalWeight = totalItems * 2.5;
        const estMinutes = Math.max(5, (t.route.length - t.currentPointIndex) * 8);
        const arrivedCount = (t.routeDetails || t.route).filter(r => r.arrived).length;
        const progress = t.route.length > 0 ? Math.round((arrivedCount / t.route.length) * 100) : 0;
        return {
          id: String(t.id),
          tagCode: `TASK-${t.id}`,
          from: firstStopName,
          to: '处置中心A',
          status: mapStatus(t.status, t.plannedAt),
          collector: t.collectorId ? '当前司机' : undefined,
          progress: t.status === 'in_progress' || t.status === 'accepted' ? progress : undefined,
          eta: t.status === 'in_progress' || t.status === 'accepted' ? `${estMinutes}分钟` : undefined,
          weight: Math.round(totalWeight * 10) / 10,
        };
      });
      if (mapped.length > 0) setTasks(mapped);
    } catch {
      // keep mock data
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const generateRoute = async () => {
    setLoading(true);
    try {
      const data = await api<{ stops?: { name: string }[]; stopNames?: string[]; route?: { storagePointName: string }[] }>('/transport/route');
      const names = data?.stopNames || data?.stops?.map((s: any) => s.name) || data?.route?.map((r: any) => r.storagePointName);
      if (names && names.length > 0) {
        setRouteStops(names);
      } else {
        setRouteStops(['内科3F暂存点', '外科2F暂存点', '检验科1F暂存点', '处置中心A']);
      }
    } catch {
      setRouteStops(['内科3F暂存点', '外科2F暂存点', '检验科1F暂存点', '处置中心A']);
    }
    setLoading(false);
  };

  const acceptTask = async (id: string) => {
    setAcceptingId(id);
    try {
      await api(`/transport/tasks/${id}/accept`, {
        method: 'POST',
      });
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, status: 'active' as const, collector: user?.name || '当前用户', progress: 0, eta: '15分钟' } : t
        )
      );
    } catch {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, status: 'active' as const, collector: user?.name || '当前用户', progress: 0, eta: '15分钟' } : t
        )
      );
    }
    setAcceptingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: '待接单', value: pending, color: 'text-amber-600', bg: 'bg-amber-50', icon: Clock },
          { label: '进行中', value: active, color: 'text-blue-600', bg: 'bg-blue-50', icon: Navigation },
          { label: '已完成', value: completed, color: 'text-green-600', bg: 'bg-green-50', icon: CheckCircle },
          { label: '超时', value: timeout, color: 'text-red-600', bg: 'bg-red-50', icon: Truck },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`${card.bg} rounded-xl p-5 border border-slate-100`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">{card.label}</p>
                  <p className={`text-3xl font-bold font-mono mt-1 ${card.color}`}>{card.value}</p>
                </div>
                <Icon className={`w-8 h-8 ${card.color} opacity-50`} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-5 gap-6">
        <div className="col-span-3 space-y-6">
          <HospitalMap />

          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-800">转运任务</h3>
              <button onClick={fetchTasks} className="text-sm text-primary-600 hover:text-primary-700 font-medium">
                刷新
              </button>
            </div>
            <div className="space-y-3">
              {tasks.map((task) => {
                const style = STATUS_STYLES[task.status];
                return (
                  <div key={task.id} className="p-4 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-sm font-semibold text-primary-700">{task.tagCode}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
                        {style.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                      <MapPin className="w-3 h-3" />
                      <span>{task.from}</span>
                      <span className="text-slate-300">→</span>
                      <span>{task.to}</span>
                      <span className="ml-auto font-mono">{task.weight}kg</span>
                    </div>
                    {task.status === 'active' && task.progress !== undefined && (
                      <div className="mt-2">
                        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                          <span>{task.collector}</span>
                          <span>预计{task.eta}到达</span>
                        </div>
                        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div className="h-full bg-primary-500 rounded-full transition-all" style={{ width: `${task.progress}%` }} />
                        </div>
                      </div>
                    )}
                    {task.status === 'pending' && isCollector && (
                      <button
                        onClick={() => acceptTask(task.id)}
                        disabled={acceptingId === task.id}
                        className="mt-2 w-full py-2 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-500 transition-colors font-medium disabled:opacity-50"
                      >
                        {acceptingId === task.id ? '接单中...' : '接单'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="col-span-2 space-y-6">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-800">路线规划</h3>
              <button
                onClick={generateRoute}
                disabled={loading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 text-white text-xs rounded-lg hover:bg-primary-500 transition-colors disabled:opacity-50"
              >
                <Route className="w-3.5 h-3.5" />
                {loading ? '规划中...' : '生成最优路线'}
              </button>
            </div>
            {routeStops.length > 0 ? (
              <div className="space-y-0">
                {routeStops.map((stop, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="flex flex-col items-center">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        i === routeStops.length - 1 ? 'bg-primary-600 text-white' : 'bg-primary-100 text-primary-700'
                      }`}>
                        {i + 1}
                      </div>
                      {i < routeStops.length - 1 && <div className="w-0.5 h-8 bg-primary-200" />}
                    </div>
                    <div className="pb-4">
                      <p className="text-sm font-medium text-slate-700">{stop}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">预计{i === 0 ? '出发' : `+${i * 8}分钟`}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 text-center py-8">点击上方按钮生成最优转运路线</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
