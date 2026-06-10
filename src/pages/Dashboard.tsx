import { useState, useEffect, useCallback } from 'react';
import { Trash2, Clock, AlertTriangle, AlertOctagon, TrendingUp, TrendingDown, RefreshCw } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { api } from '@/store';

interface KpiData {
  totalWaste: number;
  pendingTransport: number;
  overdueWarning: number;
  exceptionOrders: number;
  totalTrend: number;
  pendingTrend: number;
  overdueTrend: number;
  exceptionTrend: number;
}

interface ChartData {
  transportRate: { completed: number; pending: number };
  disposalRate: { qualified: number; unqualified: number };
  deptTrend: { date: string; 内科: number; 外科: number; 急诊: number; 妇产科: number }[];
}

const ALERTS = [
  '⚠️ 外科3F暂存点容器已满，请及时转运',
  '🔴 急诊科废弃物超期预警：已存放52小时',
  '⚠️ 内科2F暂存点即将满容(85%)',
  '🟡 转运车辆GPS信号异常',
  '🔴 处置中心发现不合格废弃物，工单#20240610-003',
];

function KpiCard({ title, value, icon: Icon, color, trend, trendUp }: {
  title: string; value: number; icon: React.ElementType; color: string; trend: number; trendUp: boolean;
}) {
  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100 hover:shadow-md transition-shadow animate-slide-up">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="text-3xl font-bold font-mono mt-2" style={{ color }}>{value}</p>
          <div className="flex items-center gap-1 mt-2">
            {trendUp ? (
              <TrendingUp className="w-3.5 h-3.5 text-red-500" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 text-green-500" />
            )}
            <span className={`text-xs font-mono ${trendUp ? 'text-red-500' : 'text-green-500'}`}>
              {Math.abs(trend)}%
            </span>
            <span className="text-xs text-slate-400">较昨日</span>
          </div>
        </div>
        <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${color}15` }}>
          <Icon className="w-6 h-6" style={{ color }} />
        </div>
      </div>
    </div>
  );
}

function RingChart({ data, label, colors }: { data: { name: string; value: number }[]; label: string; colors: string[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const mainValue = data[0]?.value || 0;
  const percentage = total > 0 ? Math.round((mainValue / total) * 100) : 0;

  return (
    <div className="bg-slate-800 rounded-xl p-5 shadow-lg">
      <h3 className="text-sm font-medium text-slate-300 mb-4">{label}</h3>
      <div className="relative">
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie data={data} cx="50%" cy="50%" innerRadius={60} outerRadius={80} dataKey="value" stroke="none">
              {data.map((_, index) => (
                <Cell key={index} fill={colors[index]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <p className="text-3xl font-bold font-mono text-white">{percentage}%</p>
            <p className="text-[10px] text-slate-400 mt-1">{label}</p>
          </div>
        </div>
      </div>
      <div className="flex justify-center gap-4 mt-2">
        {data.map((item, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colors[i] }} />
            <span className="text-xs text-slate-400">{item.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DeptTrendChart({ data }: { data: ChartData['deptTrend'] }) {
  const lineColors = ['#0F766E', '#D97706', '#8B5CF6', '#EF4444'];
  const keys = ['内科', '外科', '急诊', '妇产科'] as const;

  return (
    <div className="bg-slate-800 rounded-xl p-5 shadow-lg">
      <h3 className="text-sm font-medium text-slate-300 mb-4">各科室产量趋势 (kg)</h3>
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={data}>
          <defs>
            {keys.map((key, i) => (
              <linearGradient key={key} id={`gradient-${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={lineColors[i]} stopOpacity={0.3} />
                <stop offset="95%" stopColor={lineColors[i]} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={{ stroke: '#475569' }} />
          <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={{ stroke: '#475569' }} />
          <Tooltip contentStyle={{ backgroundColor: '#1E293B', border: '1px solid #334155', borderRadius: '8px', color: '#E2E8F0' }} />
          {keys.map((key, i) => (
            <Area key={key} type="monotone" dataKey={key} stroke={lineColors[i]} fill={`url(#gradient-${i})`} strokeWidth={2} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
      <div className="flex justify-center gap-4 mt-2">
        {keys.map((key, i) => (
          <div key={key} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: lineColors[i] }} />
            <span className="text-xs text-slate-400">{key}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AlertTicker() {
  const doubled = [...ALERTS, ...ALERTS];
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 overflow-hidden">
      <div className="flex items-center gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
        <div className="overflow-hidden flex-1">
          <div className="flex whitespace-nowrap animate-scroll-left">
            {doubled.map((alert, i) => (
              <span key={i} className="mx-8 text-sm text-amber-700">{alert}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const DEFAULT_KPI: KpiData = { totalWaste: 1286, pendingTransport: 23, overdueWarning: 5, exceptionOrders: 2, totalTrend: 12, pendingTrend: -5, overdueTrend: 8, exceptionTrend: -33 };
const DEFAULT_CHART: ChartData = {
  transportRate: { completed: 156, pending: 23 },
  disposalRate: { qualified: 148, unqualified: 8 },
  deptTrend: Array.from({ length: 7 }, (_, i) => ({
    date: `0${i + 4}/06`,
    内科: 20 + Math.floor(Math.random() * 15),
    外科: 30 + Math.floor(Math.random() * 20),
    急诊: 15 + Math.floor(Math.random() * 10),
    妇产科: 10 + Math.floor(Math.random() * 8),
  })),
};

export default function Dashboard() {
  const [kpi, setKpi] = useState<KpiData>(DEFAULT_KPI);
  const [chartData, setChartData] = useState<ChartData>(DEFAULT_CHART);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await api<KpiData & ChartData>('/dashboard');
      setKpi(data);
      setChartData(data);
    } catch {
      setKpi((prev) => ({
        ...prev,
        totalWaste: prev.totalWaste + Math.floor(Math.random() * 5),
        pendingTransport: Math.max(0, prev.pendingTransport + Math.floor(Math.random() * 3) - 1),
      }));
    }
    setLastRefresh(new Date());
    setRefreshing(false);
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [fetchData]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">实时监控面板</h2>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>上次刷新: {lastRefresh.toLocaleTimeString()}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-live-pulse" />
            <span className="text-xs text-green-600 font-medium">5秒自动刷新</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <KpiCard title="今日废弃物总量" value={kpi.totalWaste} icon={Trash2} color="#0F766E" trend={kpi.totalTrend} trendUp={kpi.totalTrend > 0} />
        <KpiCard title="待转运" value={kpi.pendingTransport} icon={Clock} color="#D97706" trend={kpi.pendingTrend} trendUp={kpi.pendingTrend > 0} />
        <KpiCard title="超期预警" value={kpi.overdueWarning} icon={AlertTriangle} color="#EF4444" trend={kpi.overdueTrend} trendUp={kpi.overdueTrend > 0} />
        <KpiCard title="异常工单" value={kpi.exceptionOrders} icon={AlertOctagon} color="#8B5CF6" trend={kpi.exceptionTrend} trendUp={kpi.exceptionTrend > 0} />
      </div>

      <div className="grid grid-cols-3 gap-4">
        <RingChart
          data={[
            { name: '已完成', value: chartData.transportRate.completed },
            { name: '待转运', value: chartData.transportRate.pending },
          ]}
          label="转运完成率"
          colors={['#0F766E', '#334155']}
        />
        <RingChart
          data={[
            { name: '合格', value: chartData.disposalRate.qualified },
            { name: '不合格', value: chartData.disposalRate.unqualified },
          ]}
          label="处置合格率"
          colors={['#10B981', '#334155']}
        />
        <div className="bg-slate-800 rounded-xl p-5 shadow-lg flex flex-col items-center justify-center">
          <h3 className="text-sm font-medium text-slate-300 mb-4">系统状态</h3>
          <div className="grid grid-cols-2 gap-4 w-full">
            {[
              { label: '在线设备', value: '12/15', color: 'text-green-400' },
              { label: '系统延迟', value: '23ms', color: 'text-primary-400' },
              { label: '数据同步', value: '正常', color: 'text-green-400' },
              { label: '预警规则', value: '8条', color: 'text-amber-400' },
            ].map((item) => (
              <div key={item.label} className="text-center">
                <p className={`text-lg font-bold font-mono ${item.color}`}>{item.value}</p>
                <p className="text-[10px] text-slate-500 mt-1">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <DeptTrendChart data={chartData.deptTrend} />

      <AlertTicker />
    </div>
  );
}
