import { useState, useCallback, useEffect } from 'react';
import { Download, Filter } from 'lucide-react';
import { BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { api } from '@/store';

const DEPARTMENTS = ['全部科室', '内科', '外科', '急诊科', '检验科', '妇产科', '药剂科'];
const WASTE_TYPES = ['全部类型', '感染性', '损伤性', '病理性', '化学性', '药物性'];

const DEPT_BAR_DATA = [
  { name: '内科', value: 186 },
  { name: '外科', value: 245 },
  { name: '急诊科', value: 132 },
  { name: '检验科', value: 98 },
  { name: '妇产科', value: 67 },
  { name: '药剂科', value: 45 },
];

const TYPE_PIE_DATA = [
  { name: '感染性', value: 42, color: '#EF4444' },
  { name: '损伤性', value: 23, color: '#F59E0B' },
  { name: '病理性', value: 15, color: '#8B5CF6' },
  { name: '化学性', value: 12, color: '#3B82F6' },
  { name: '药物性', value: 8, color: '#10B981' },
];

const MONTHLY_DATA = [
  { month: '1月', 总量: 3200, 感染性: 1340, 损伤性: 736, 其他: 1124 },
  { month: '2月', 总量: 2800, 感染性: 1176, 损伤性: 644, 其他: 980 },
  { month: '3月', 总量: 3500, 感染性: 1470, 损伤性: 805, 其他: 1225 },
  { month: '4月', 总量: 3100, 感染性: 1302, 损伤性: 713, 其他: 1085 },
  { month: '5月', 总量: 3800, 感染性: 1596, 损伤性: 874, 其他: 1330 },
  { month: '6月', 总量: 3600, 感染性: 1512, 损伤性: 828, 其他: 1260 },
];

const TABLE_DATA = [
  { id: '1', tagCode: 'MW20240610001', type: '感染性', weight: 2.5, department: '内科', date: '2024-06-10', status: '已处置' },
  { id: '2', tagCode: 'MW20240610002', type: '损伤性', weight: 0.8, department: '外科', date: '2024-06-10', status: '已转运' },
  { id: '3', tagCode: 'MW20240610003', type: '化学性', weight: 1.2, department: '检验科', date: '2024-06-10', status: '已暂存' },
  { id: '4', tagCode: 'MW20240609001', type: '病理性', weight: 3.1, department: '妇产科', date: '2024-06-09', status: '已处置' },
  { id: '5', tagCode: 'MW20240609002', type: '药物性', weight: 0.5, department: '药剂科', date: '2024-06-09', status: '已处置' },
];

const STATUS_COLORS: Record<string, string> = {
  '已处置': 'bg-green-50 text-green-600',
  '已转运': 'bg-blue-50 text-blue-600',
  '已暂存': 'bg-amber-50 text-amber-600',
};

interface DeptTrendItem {
  date: string;
  内科: number;
  外科: number;
  急诊: number;
  妇产科: number;
}

export default function Reports() {
  const [department, setDepartment] = useState('全部科室');
  const [wasteType, setWasteType] = useState('全部类型');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [loading, setLoading] = useState(false);
  const [deptTrendData, setDeptTrendData] = useState<DeptTrendItem[]>([]);
  const [exporting, setExporting] = useState(false);

  const fetchDeptTrend = useCallback(async () => {
    try {
      const data = await api<DeptTrendItem[]>('/stats/department-trend');
      setDeptTrendData(data);
    } catch {
      // keep empty
    }
  }, []);

  useEffect(() => {
    fetchDeptTrend();
  }, [fetchDeptTrend]);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      await fetchDeptTrend();
    } catch {
      // keep mock data
    }
    setLoading(false);
  }, [fetchDeptTrend]);

  const exportCSV = async () => {
    setExporting(true);
    try {
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`/api/stats/export?month=${month}`, { headers });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `废弃物报表_${month}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        throw new Error('导出失败');
      }
    } catch {
      const headers = ['标签编码', '类型', '重量(kg)', '科室', '日期', '状态'];
      const rows = TABLE_DATA.map((r) => [r.tagCode, r.type, r.weight, r.department, r.date, r.status]);
      const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `废弃物报表_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
    setExporting(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
        <div className="flex items-center gap-4">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
          >
            {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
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
            {WASTE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button
            onClick={fetchReport}
            disabled={loading}
            className="px-4 py-2 bg-primary-700 text-white text-sm rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50"
          >
            {loading ? '查询中...' : '查询'}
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

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 mb-4">各科室废弃物产量对比 (kg)</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={DEPT_BAR_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
              <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 12 }} />
              <YAxis tick={{ fill: '#64748B', fontSize: 12 }} />
              <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} />
              <Bar dataKey="value" fill="#0F766E" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 mb-4">废弃物类型分布</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={TYPE_PIE_DATA} cx="50%" cy="50%" outerRadius={90} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={{ stroke: '#CBD5E1' }}>
                {TYPE_PIE_DATA.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
        <h3 className="text-sm font-bold text-slate-800 mb-4">月度趋势 (kg)</h3>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={MONTHLY_DATA}>
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
            <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 12 }} />
            <YAxis tick={{ fill: '#64748B', fontSize: 12 }} />
            <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} />
            <Legend />
            <Line type="monotone" dataKey="总量" stroke="#0F766E" strokeWidth={2} dot={{ fill: '#0F766E', r: 4 }} />
            <Line type="monotone" dataKey="感染性" stroke="#EF4444" strokeWidth={2} dot={{ fill: '#EF4444', r: 3 }} />
            <Line type="monotone" dataKey="损伤性" stroke="#F59E0B" strokeWidth={2} dot={{ fill: '#F59E0B', r: 3 }} />
            <Line type="monotone" dataKey="其他" stroke="#8B5CF6" strokeWidth={2} dot={{ fill: '#8B5CF6', r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {deptTrendData.length > 0 && (
        <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
          <h3 className="text-sm font-bold text-slate-800 mb-4">各科室产量趋势 (来自API)</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={deptTrendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
              <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 12 }} />
              <YAxis tick={{ fill: '#64748B', fontSize: 12 }} />
              <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0' }} />
              <Legend />
              <Line type="monotone" dataKey="内科" stroke="#0F766E" strokeWidth={2} />
              <Line type="monotone" dataKey="外科" stroke="#D97706" strokeWidth={2} />
              <Line type="monotone" dataKey="急诊" stroke="#8B5CF6" strokeWidth={2} />
              <Line type="monotone" dataKey="妇产科" stroke="#EF4444" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100">
        <h3 className="text-sm font-bold text-slate-800 mb-4">详细记录</h3>
        <table className="w-full">
          <thead>
            <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
              <th className="pb-3 font-medium">标签编码</th>
              <th className="pb-3 font-medium">类型</th>
              <th className="pb-3 font-medium">重量</th>
              <th className="pb-3 font-medium">科室</th>
              <th className="pb-3 font-medium">日期</th>
              <th className="pb-3 font-medium">状态</th>
            </tr>
          </thead>
          <tbody>
            {TABLE_DATA.map((row) => (
              <tr key={row.id} className="border-b border-slate-50">
                <td className="py-3 font-mono text-sm text-primary-700">{row.tagCode}</td>
                <td className="py-3 text-sm text-slate-600">{row.type}</td>
                <td className="py-3 text-sm font-mono text-slate-600">{row.weight}kg</td>
                <td className="py-3 text-sm text-slate-600">{row.department}</td>
                <td className="py-3 text-sm text-slate-500">{row.date}</td>
                <td className="py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${STATUS_COLORS[row.status] || 'bg-slate-100 text-slate-500'}`}>
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
