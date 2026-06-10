import { useState, useCallback, useEffect } from 'react';
import { Download, Filter, BarChart3, PieChart as PieChartIcon, TrendingUp, Table, Lock } from 'lucide-react';
import { BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { api } from '@/store';
import useAuthStore from '@/store';

const DEPT_OPTIONS = [
  { value: '', label: '全部科室' },
  { value: '1', label: '内科' },
  { value: '2', label: '外科' },
  { value: '3', label: '妇产科' },
  { value: '4', label: '儿科' },
  { value: '5', label: '急诊科' },
  { value: '6', label: '检验科' },
];

const TYPE_OPTIONS = [
  { value: '', label: '全部类型' },
  { value: 'infectious', label: '感染性' },
  { value: 'pathological', label: '病理性' },
  { value: 'sharps', label: '损伤性' },
  { value: 'pharmaceutical', label: '药物性' },
  { value: 'chemical', label: '化学性' },
];

const TYPE_COLORS: Record<string, string> = {
  infectious: '#EF4444',
  pathological: '#8B5CF6',
  sharps: '#F59E0B',
  pharmaceutical: '#10B981',
  chemical: '#3B82F6',
};

const DEPT_COLORS = [
  '#0F766E', '#D97706', '#8B5CF6', '#EF4444', '#10B981', '#3B82F6',
];

interface DeptTrendItem {
  date: string;
  [key: string]: string | number;
}

interface TypeDistItem {
  type: string;
  typeName: string;
  count: number;
  weight: number;
}

interface StatusSummaryItem {
  status: string;
  statusName: string;
  count: number;
  weight: number;
}

interface WasteRecord {
  id: number;
  tagCode: string;
  type: string;
  typeName: string;
  weight: number;
  status: string;
  statusName: string;
  departmentId: number;
  departmentName: string;
  registeredAt: string;
  containerName: string;
  storagePointName: string;
}

const STATUS_COLORS: Record<string, string> = {
  registered: 'bg-blue-100 text-blue-700',
  stored: 'bg-amber-100 text-amber-700',
  transported: 'bg-purple-100 text-purple-700',
  received: 'bg-cyan-100 text-cyan-700',
  disposed: 'bg-green-100 text-green-700',
  exception: 'bg-red-100 text-red-700',
};

export default function Reports() {
  const { user } = useAuthStore();
  const [departmentId, setDepartmentId] = useState('');
  const [wasteType, setWasteType] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [deptTrendData, setDeptTrendData] = useState<DeptTrendItem[]>([]);
  const [typeDistData, setTypeDistData] = useState<TypeDistItem[]>([]);
  const [statusSummary, setStatusSummary] = useState<StatusSummaryItem[]>([]);
  const [records, setRecords] = useState<WasteRecord[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const isDeptRole = user?.role === 'department';

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (departmentId && !isDeptRole) params.append('departmentId', departmentId);
      if (wasteType) params.append('type', wasteType);
      if (dateRange.start) params.append('startDate', dateRange.start);
      if (dateRange.end) params.append('endDate', dateRange.end);

      const [trendRes, typeRes, statusRes, listRes] = await Promise.all([
        api<DeptTrendItem[]>(`/stats/department-trend?${params.toString()}`).catch(() => []),
        api<TypeDistItem[]>(`/stats/type-distribution?${params.toString()}`).catch(() => []),
        api<StatusSummaryItem[]>(`/stats/status-summary?${params.toString()}`).catch(() => []),
        api<{ items: WasteRecord[]; total: number; page: number; pageSize: number }>(
          `/trace/search/list?${params.toString()}&page=${page}&pageSize=${pageSize}`
        ).catch(() => ({ items: [], total: 0, page: 1, pageSize: 10 })),
      ]);

      setDeptTrendData(trendRes);
      setTypeDistData(typeRes);
      setStatusSummary(statusRes);
      if ('items' in listRes) {
        setRecords(listRes.items);
        setTotalRecords(listRes.total);
      }
    } catch (err) {
      console.error('加载报表数据失败:', err);
    }
    setLoading(false);
  }, [departmentId, wasteType, dateRange.start, dateRange.end, page, isDeptRole]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleSearch = () => {
    setPage(1);
  };

  const exportCSV = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (departmentId && !isDeptRole) params.append('departmentId', departmentId);
      if (wasteType) params.append('type', wasteType);
      if (dateRange.start) params.append('startDate', dateRange.start);
      if (dateRange.end) params.append('endDate', dateRange.end);

      const token = localStorage.getItem('token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`/api/stats/export?${params.toString()}`, { headers });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `废弃物统计报表_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        throw new Error('导出失败');
      }
    } catch {
      alert('导出失败，请稍后重试');
    }
    setExporting(false);
  };

  const pieData = typeDistData.map(item => ({
    name: item.typeName,
    value: item.weight,
    color: TYPE_COLORS[item.type] || '#94A3B8',
  }));

  const deptBarData = deptTrendData.length > 0
    ? Object.keys(deptTrendData[0])
      .filter(k => k !== 'date')
      .map(deptName => ({
        name: deptName,
        value: Math.round(
          deptTrendData.reduce((sum, row) => sum + (Number(row[deptName]) || 0), 0) * 10
        ) / 10,
      }))
    : [];

  const trendLines = deptTrendData.length > 0
    ? Object.keys(deptTrendData[0]).filter(k => k !== 'date')
    : [];

  const totalPages = Math.ceil(totalRecords / pageSize);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2 text-slate-600">
            <Filter className="w-4 h-4" />
            <span className="text-sm font-medium">筛选条件</span>
          </div>

          {!isDeptRole ? (
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            >
              {DEPT_OPTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          ) : (
            <div className="px-3 py-2 bg-primary-50 rounded-lg flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-primary-600" />
              <span className="text-xs text-primary-700 font-medium">仅本科室数据</span>
            </div>
          )}

          <input
            type="date"
            value={dateRange.start}
            onChange={(e) => setDateRange((prev) => ({ ...prev, start: e.target.value }))}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          />
          <span className="text-sm text-slate-400">至</span>
          <input
            type="date"
            value={dateRange.end}
            onChange={(e) => setDateRange((prev) => ({ ...prev, end: e.target.value }))}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          />

          <select
            value={wasteType}
            onChange={(e) => setWasteType(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          >
            {TYPE_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>

          <button
            onClick={handleSearch}
            disabled={loading}
            className="px-4 py-2 bg-primary-700 text-white text-sm rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50"
          >
            {loading ? '查询中...' : '应用筛选'}
          </button>

          <button
            onClick={exportCSV}
            disabled={exporting}
            className="ml-auto flex items-center gap-1.5 px-4 py-2 border border-slate-200 text-slate-600 text-sm rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {exporting ? '导出中...' : '导出CSV'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {statusSummary.slice(0, 4).map((item, idx) => {
          const iconMap = [BarChart3, PieChartIcon, TrendingUp, Table];
          const Icon = iconMap[idx] || BarChart3;
          return (
            <div key={item.status} className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-slate-500">{item.statusName}</span>
                <div className="w-8 h-8 rounded-lg bg-primary-50 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-primary-600" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-800">{item.count}</p>
              <p className="text-xs text-slate-400 mt-1">{item.weight} kg</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary-600" />
            各科室产量对比 (kg)
          </h3>
          {deptBarData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={deptBarData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 12 }} />
                <YAxis tick={{ fill: '#64748B', fontSize: 12 }} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} />
                <Bar dataKey="value" fill="#0F766E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-sm">
              暂无数据
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
            <PieChartIcon className="w-4 h-4 text-primary-600" />
            废弃物类型分布
          </h3>
          {pieData.length > 0 && pieData.some(d => d.value > 0) ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={pieData.filter(d => d.value > 0)}
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  innerRadius={50}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={{ stroke: '#CBD5E1' }}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => `${value} kg`} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-sm">
              暂无数据
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
        <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-primary-600" />
          产量趋势 (kg)
        </h3>
        {deptTrendData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={deptTrendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
              <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 12 }} />
              <YAxis tick={{ fill: '#64748B', fontSize: 12 }} />
              <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} />
              <Legend />
              {trendLines.map((line, idx) => (
                <Line
                  key={line}
                  type="monotone"
                  dataKey={line}
                  stroke={DEPT_COLORS[idx % DEPT_COLORS.length]}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-72 flex items-center justify-center text-slate-400 text-sm">
            暂无数据
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Table className="w-4 h-4 text-primary-600" />
            详细记录
          </h3>
          <span className="text-xs text-slate-500">共 {totalRecords} 条</span>
        </div>
        {records.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-100 bg-slate-50">
                    <th className="px-4 py-3 font-medium">标签编码</th>
                    <th className="px-4 py-3 font-medium">类型</th>
                    <th className="px-4 py-3 font-medium">重量</th>
                    <th className="px-4 py-3 font-medium">科室</th>
                    <th className="px-4 py-3 font-medium">状态</th>
                    <th className="px-4 py-3 font-medium">容器</th>
                    <th className="px-4 py-3 font-medium">登记时间</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((row) => (
                    <tr key={row.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                      <td className="px-4 py-3 font-mono text-sm text-primary-700">{row.tagCode}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{row.typeName}</td>
                      <td className="px-4 py-3 text-sm font-mono text-slate-600">{row.weight}kg</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{row.departmentName}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${STATUS_COLORS[row.status] || 'bg-slate-100 text-slate-500'}`}>
                          {row.statusName}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-500">{row.containerName || '-'}</td>
                      <td className="px-4 py-3 text-sm text-slate-500">{row.registeredAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 border-t border-slate-100 mt-2">
                <span className="text-xs text-slate-500">
                  第 {page} / {totalPages} 页
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-3 py-1 text-sm border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    上一页
                  </button>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="px-3 py-1 text-sm border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    下一页
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="py-12 text-center text-slate-400 text-sm">
            暂无记录
          </div>
        )}
      </div>
    </div>
  );
}
