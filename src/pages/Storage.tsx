import { useState, useEffect, useCallback } from 'react';
import { Biohazard, Scissors, Microscope, FlaskConical, Pill, AlertTriangle, X, Archive } from 'lucide-react';
import { api } from '@/store';

const TYPE_LABELS: Record<string, string> = {
  infectious: '感染性',
  sharps: '损伤性',
  pathological: '病理性',
  chemical: '化学性',
  pharmaceutical: '药物性',
  yellow_bag: '黄色包装袋',
  red_bag: '红色包装袋',
  sharps_box: '利器盒',
  yellow_box: '黄色周转箱',
  small_yellow_box: '小型黄色箱',
};

const WASTE_TYPE_LABELS: Record<string, string> = {
  infectious: '感染性',
  sharps: '损伤性',
  pathological: '病理性',
  chemical: '化学性',
  pharmaceutical: '药物性',
};

const TYPE_ICONS: Record<string, React.ElementType> = {
  infectious: Biohazard,
  sharps: Scissors,
  pathological: Microscope,
  chemical: FlaskConical,
  pharmaceutical: Pill,
  yellow_bag: Biohazard,
  red_bag: Microscope,
  sharps_box: Scissors,
  yellow_box: Biohazard,
  small_yellow_box: Biohazard,
};

const TYPE_COLORS: Record<string, string> = {
  infectious: 'text-red-500',
  sharps: 'text-amber-600',
  pathological: 'text-purple-500',
  chemical: 'text-blue-500',
  pharmaceutical: 'text-green-500',
  yellow_bag: 'text-red-500',
  red_bag: 'text-purple-500',
  sharps_box: 'text-amber-600',
  yellow_box: 'text-red-500',
  small_yellow_box: 'text-red-500',
};

interface Container {
  id: number | string;
  type: string;
  currentWeight: number;
  capacity: number;
  location?: string;
  storedAt?: string;
  storagePointId?: number;
  lastCollectionTime?: string;
  storagePointName?: string;
  storagePointLocation?: string;
  typeName?: string;
  percentage?: number;
  hoursSinceCollection?: number;
}

const MOCK_CONTAINERS: Container[] = [
  { id: 1, type: 'infectious', currentWeight: 12.5, capacity: 20, location: '内科3F暂存点', storedAt: '2024-06-10 08:30' },
  { id: 2, type: 'sharps', currentWeight: 3.2, capacity: 5, location: '外科2F暂存点', storedAt: '2024-06-10 09:15' },
  { id: 3, type: 'pathological', currentWeight: 7.8, capacity: 10, location: '检验科1F暂存点', storedAt: '2024-06-10 07:45' },
  { id: 4, type: 'chemical', currentWeight: 9.5, capacity: 15, location: '药剂科2F暂存点', storedAt: '2024-06-10 10:00' },
  { id: 5, type: 'infectious', currentWeight: 17.2, capacity: 20, location: '急诊1F暂存点', storedAt: '2024-06-09 22:30' },
  { id: 6, type: 'pharmaceutical', currentWeight: 4.5, capacity: 10, location: '药房1F暂存点', storedAt: '2024-06-10 11:20' },
];

interface OverdueItem {
  id: number | string;
  tagCode: string;
  type: string;
  weight: number;
  departmentId?: number;
  storedHours?: number;
  hoursStored?: number;
  container?: string;
  containerId?: number;
  departmentName?: string;
  storedAt?: string;
}

const OVERDUE_ITEMS: OverdueItem[] = [
  { id: '1', tagCode: 'MW20240608015', type: '感染性', weight: 8.5, departmentName: '急诊科', hoursStored: 52, container: '急诊1F暂存点' },
  { id: '2', tagCode: 'MW20240608022', type: '损伤性', weight: 2.1, departmentName: '外科', hoursStored: 49, container: '外科2F暂存点' },
];

interface Alert {
  id: string;
  message: string;
  level: 'warning' | 'danger';
  time: string;
}

const INITIAL_ALERTS: Alert[] = [
  { id: '1', message: '急诊1F暂存点感染性废物超期', level: 'danger', time: '2分钟前' },
  { id: '2', message: '外科2F暂存点损伤性废物即将超期', level: 'warning', time: '15分钟前' },
  { id: '3', message: '内科3F暂存点容量超过85%', level: 'warning', time: '30分钟前' },
];

function FillBar({ current, capacity }: { current: number; capacity: number }) {
  const pct = Math.min((current / capacity) * 100, 100);
  const color = pct >= 85 ? 'bg-red-500' : pct >= 60 ? 'bg-amber-500' : 'bg-green-500';

  return (
    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
      <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function Storage() {
  const [containers, setContainers] = useState<Container[]>(MOCK_CONTAINERS);
  const [overdue, setOverdue] = useState<OverdueItem[]>(OVERDUE_ITEMS);
  const [alerts, setAlerts] = useState<Alert[]>(INITIAL_ALERTS);
  const [loading, setLoading] = useState(false);

  const total = containers.length;
  const inUse = containers.filter((c) => c.currentWeight > 0).length;
  const nearFull = containers.filter((c) => (c.currentWeight / c.capacity) >= 0.85).length;
  const overdueCount = overdue.length;

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [containerData, alertData] = await Promise.all([
        api<Container[]>('/storage/inventory'),
        api<{ overdueItems: OverdueItem[]; fullContainers: Container[] }>('/storage/alerts'),
      ]);
      setContainers(containerData);
      setOverdue(alertData.overdueItems || []);
      const newAlerts: Alert[] = [];
      (alertData.overdueItems || []).forEach((item, i) => {
        newAlerts.push({
          id: `overdue-${i}`,
          message: `${WASTE_TYPE_LABELS[item.type] || item.type}废物已存放${item.hoursStored || item.storedHours || 0}小时超期`,
          level: 'danger',
          time: '刚刚',
        });
      });
      (alertData.fullContainers || []).forEach((item, i) => {
        newAlerts.push({
          id: `full-${i}`,
          message: `${item.storagePointName || '暂存点'}容器容量已达${item.percentage || Math.round((item.currentWeight / item.capacity) * 100)}%`,
          level: 'warning',
          time: '刚刚',
        });
      });
      if (newAlerts.length > 0) setAlerts(newAlerts);
    } catch {
      // keep mock data
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const dismissAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const getContainerLocation = (c: Container): string => {
    return c.location || c.storagePointName || c.storagePointLocation || '';
  };

  const getContainerStoredAt = (c: Container): string => {
    if (c.storedAt) return c.storedAt;
    if (c.lastCollectionTime) {
      const d = new Date(c.lastCollectionTime);
      return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    }
    return '';
  };

  const getDepartmentName = (item: OverdueItem): string => {
    return item.departmentName || (item.container ? '' : '未知科室');
  };

  const getStoredHours = (item: OverdueItem): number => {
    return item.hoursStored || item.storedHours || 0;
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: '总容器数', value: total, color: 'text-slate-800', bg: 'bg-slate-50' },
          { label: '使用中', value: inUse, color: 'text-primary-700', bg: 'bg-primary-50' },
          { label: '即将满', value: nearFull, color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: '超期预警', value: overdueCount, color: 'text-red-600', bg: 'bg-red-50' },
        ].map((card) => (
          <div key={card.label} className={`${card.bg} rounded-xl p-5 border border-slate-100`}>
            <p className="text-sm text-slate-500">{card.label}</p>
            <p className={`text-3xl font-bold font-mono mt-1 ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-6">
        <div className="col-span-3 space-y-6">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-800">容器状态</h3>
              <button onClick={fetchData} className="text-sm text-primary-600 hover:text-primary-700 font-medium">
                {loading ? '刷新中...' : '刷新'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {containers.map((container) => {
                const Icon = TYPE_ICONS[container.type] || Archive;
                const label = TYPE_LABELS[container.type] || container.type;
                const pct = container.percentage ?? Math.round((container.currentWeight / container.capacity) * 100);
                return (
                  <div key={String(container.id)} className="p-4 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center shadow-sm">
                        <Icon className={`w-5 h-5 ${TYPE_COLORS[container.type] || 'text-slate-500'}`} />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-slate-700">{label}</p>
                        <p className="text-xs text-slate-400">{getContainerLocation(container)}</p>
                      </div>
                      <span className={`text-lg font-bold font-mono ${pct >= 85 ? 'text-red-500' : pct >= 60 ? 'text-amber-500' : 'text-green-500'}`}>
                        {pct}%
                      </span>
                    </div>
                    <FillBar current={container.currentWeight} capacity={container.capacity} />
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs font-mono text-slate-500">{container.currentWeight} / {container.capacity} kg</span>
                      <span className="text-xs text-slate-400">{getContainerStoredAt(container)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {overdue.length > 0 && (
            <div className="bg-white rounded-xl p-6 shadow-sm border border-red-100">
              <div className="flex items-center gap-2 mb-4">
                <AlertTriangle className="w-5 h-5 text-red-500" />
                <h3 className="text-lg font-bold text-red-700">超期废弃物 (存储超过48小时)</h3>
              </div>
              <table className="w-full">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                    <th className="pb-3 font-medium">标签编码</th>
                    <th className="pb-3 font-medium">类型</th>
                    <th className="pb-3 font-medium">重量</th>
                    <th className="pb-3 font-medium">科室</th>
                    <th className="pb-3 font-medium">已存时长</th>
                    <th className="pb-3 font-medium">暂存点</th>
                  </tr>
                </thead>
                <tbody>
                  {overdue.map((item) => (
                    <tr key={String(item.id)} className="border-b border-red-50 bg-red-50/30">
                      <td className="py-3 font-mono text-sm text-red-700">{item.tagCode}</td>
                      <td className="py-3 text-sm text-red-600">{WASTE_TYPE_LABELS[item.type] || item.type}</td>
                      <td className="py-3 text-sm font-mono text-red-600">{item.weight}kg</td>
                      <td className="py-3 text-sm text-red-600">{getDepartmentName(item)}</td>
                      <td className="py-3 text-sm font-mono text-red-700 font-bold">{getStoredHours(item)}h</td>
                      <td className="py-3 text-sm text-red-600">{item.container || ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="col-span-1">
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100 sticky top-20">
            <h3 className="text-sm font-bold text-slate-800 mb-3">实时预警</h3>
            <div className="space-y-3">
              {alerts.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-4">暂无预警</p>
              )}
              {alerts.map((alert) => (
                <div key={alert.id} className={`p-3 rounded-lg ${alert.level === 'danger' ? 'bg-red-50 border border-red-100' : 'bg-amber-50 border border-amber-100'}`}>
                  <div className="flex items-start gap-2">
                    <AlertTriangle className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${alert.level === 'danger' ? 'text-red-500' : 'text-amber-500'}`} />
                    <div className="flex-1">
                      <p className={`text-xs ${alert.level === 'danger' ? 'text-red-700' : 'text-amber-700'}`}>{alert.message}</p>
                      <p className="text-[10px] text-slate-400 mt-1">{alert.time}</p>
                    </div>
                    <button onClick={() => dismissAlert(alert.id)} className="p-0.5 hover:bg-black/5 rounded">
                      <X className="w-3 h-3 text-slate-400" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
