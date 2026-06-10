import { useState, useEffect } from 'react';
import { Search, ScanLine, CheckCircle, Archive, Truck, ClipboardCheck, User, Calendar, AlertTriangle, Package, MapPin, Lock, X } from 'lucide-react';
import { api } from '@/store';
import useAuthStore from '@/store';

const TYPE_LABELS: Record<string, string> = {
  infectious: '感染性',
  sharps: '损伤性',
  pathological: '病理性',
  chemical: '化学性',
  pharmaceutical: '药物性',
};

const STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  registered: { bg: 'bg-blue-100', text: 'text-blue-700' },
  stored: { bg: 'bg-amber-100', text: 'text-amber-700' },
  transported: { bg: 'bg-purple-100', text: 'text-purple-700' },
  received: { bg: 'bg-cyan-100', text: 'text-cyan-700' },
  disposed: { bg: 'bg-green-100', text: 'text-green-700' },
  exception: { bg: 'bg-red-100', text: 'text-red-700' },
};

interface TimelineItem {
  id: number;
  action: string;
  timestamp: string;
  operatorName: string;
  detail: string;
  location: string | null;
}

interface WasteDetail {
  id: number;
  tagCode: string;
  type: string;
  typeName: string;
  weight: number;
  status: string;
  statusName: string;
  departmentId: number;
  departmentName: string;
  containerId: number | null;
  containerName: string;
  containerType: string;
  containerCapacity: number;
  storagePointId: number | null;
  storagePointName: string;
  registeredAt: string;
  storedAt: string | null;
  transportedAt: string | null;
  receivedAt: string | null;
  disposedAt: string | null;
  description: string;
  registeredBy: number;
  registeredByName: string;
}

interface SearchResultItem extends WasteDetail {}

const ACTION_ICONS: Record<string, any> = {
  '登记': CheckCircle,
  '入库': Archive,
  '运输': Truck,
  '接收': ClipboardCheck,
  '处置': CheckCircle,
  '异常': AlertTriangle,
  '审批': ClipboardCheck,
};

function getActionIcon(action: string) {
  for (const key of Object.keys(ACTION_ICONS)) {
    if (action.includes(key)) {
      return ACTION_ICONS[key];
    }
  }
  return CheckCircle;
}

function getActionColor(action: string): string {
  if (action.includes('异常') || action.includes('驳回')) return 'bg-red-500';
  if (action.includes('处置') || action.includes('通过')) return 'bg-green-500';
  if (action.includes('运输')) return 'bg-blue-500';
  if (action.includes('入库') || action.includes('暂存')) return 'bg-amber-500';
  if (action.includes('接收')) return 'bg-cyan-500';
  if (action.includes('审批')) return 'bg-purple-500';
  return 'bg-primary-500';
}

function TimelineEvent({ event, isLast }: { event: TimelineItem; isLast: boolean }) {
  const Icon = getActionIcon(event.action);
  const color = getActionColor(event.action);

  return (
    <div className="flex items-start gap-4">
      <div className="flex flex-col items-center">
        <div className={`w-10 h-10 rounded-full ${color} ring-4 ring-slate-100 flex items-center justify-center flex-shrink-0`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        {!isLast && <div className="w-0.5 h-16 bg-slate-200 mt-1" />}
      </div>
      <div className="pb-6 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h4 className="text-sm font-bold text-slate-800">{event.action}</h4>
        </div>
        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 flex-wrap">
          <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{event.timestamp}</span>
          <span className="flex items-center gap-1"><User className="w-3 h-3" />{event.operatorName}</span>
          {event.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{event.location}</span>}
        </div>
        <p className="text-sm text-slate-600 mt-1">{event.detail}</p>
      </div>
    </div>
  );
}

export default function Trace() {
  const { user } = useAuthStore();
  const [searchInput, setSearchInput] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [wasteType, setWasteType] = useState('');
  const [status, setStatus] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [detail, setDetail] = useState<WasteDetail | null>(null);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [loading, setLoading] = useState(false);
  const [searchMode, setSearchMode] = useState<'list' | 'detail'>('list');
  const [errorMsg, setErrorMsg] = useState('');
  const [showDetail, setShowDetail] = useState(false);

  const isDeptRole = user?.role === 'department';

  const handleSearchByTag = async () => {
    if (!searchInput.trim()) return;
    setLoading(true);
    setErrorMsg('');
    setShowDetail(false);
    try {
      const data = await api<{ waste: WasteDetail; timeline: TimelineItem[] }>(`/trace/${searchInput.trim()}`);
      setDetail(data.waste);
      setTimeline(data.timeline);
      setSearchMode('detail');
      setShowDetail(true);
    } catch (err: any) {
      setErrorMsg(err.message || '查询失败');
      setDetail(null);
      setTimeline([]);
    }
    setLoading(false);
  };

  const fetchSearchList = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const params = new URLSearchParams();
      if (departmentId && !isDeptRole) params.append('departmentId', departmentId);
      if (wasteType) params.append('type', wasteType);
      if (status) params.append('status', status);
      if (dateRange.start) params.append('startDate', dateRange.start);
      if (dateRange.end) params.append('endDate', dateRange.end);
      params.append('page', String(page));
      params.append('pageSize', String(pageSize));

      const data = await api<{ items: SearchResultItem[]; total: number; page: number; pageSize: number }>(
        `/trace/search/list?${params.toString()}`
      );
      setSearchResults(data.items);
      setTotal(data.total);
      setSearchMode('list');
    } catch (err: any) {
      setErrorMsg(err.message || '查询失败');
      setSearchResults([]);
      setTotal(0);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSearchList();
  }, [page, departmentId, wasteType, status, dateRange.start, dateRange.end]);

  const viewDetail = async (tagCode: string) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await api<{ waste: WasteDetail; timeline: TimelineItem[] }>(`/trace/${tagCode}`);
      setDetail(data.waste);
      setTimeline(data.timeline);
      setShowDetail(true);
    } catch (err: any) {
      setErrorMsg(err.message || '查询失败');
    }
    setLoading(false);
  };

  const closeDetail = () => {
    setShowDetail(false);
    setDetail(null);
    setTimeline([]);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearchByTag()}
              placeholder="输入标签编码精确查询，如：MW-20260610-0001"
              className="w-full pl-11 pr-4 py-3 border border-slate-200 rounded-xl text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500/50"
            />
          </div>
          <button className="p-3 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors" title="扫码查询">
            <ScanLine className="w-5 h-5 text-slate-500" />
          </button>
          <button
            onClick={handleSearchByTag}
            disabled={loading}
            className="px-6 py-3 bg-primary-700 text-white font-medium rounded-xl hover:bg-primary-600 disabled:opacity-50 transition-colors"
          >
            {loading ? '查询中...' : '精确查询'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl flex items-center gap-3">
          {errorMsg.includes('无权限') ? <Lock className="w-5 h-5 flex-shrink-0" /> : <AlertTriangle className="w-5 h-5 flex-shrink-0" />}
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-4 gap-6">
        <div className="col-span-1">
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100 sticky top-20">
            <h3 className="text-sm font-bold text-slate-800 mb-4">筛选条件</h3>
            <div className="space-y-4">
              {!isDeptRole && (
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">科室</label>
                  <select
                    value={departmentId}
                    onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                  >
                    <option value="">全部科室</option>
                    <option value="1">内科</option>
                    <option value="2">外科</option>
                    <option value="3">妇产科</option>
                    <option value="4">儿科</option>
                    <option value="5">急诊科</option>
                    <option value="6">检验科</option>
                  </select>
                </div>
              )}
              {isDeptRole && (
                <div className="p-3 bg-primary-50 rounded-lg">
                  <p className="text-xs text-primary-600 flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    仅查看本科室数据
                  </p>
                </div>
              )}
              <div>
                <label className="text-xs text-slate-500 mb-1 block">废弃物类型</label>
                <select
                  value={wasteType}
                  onChange={(e) => { setWasteType(e.target.value); setPage(1); }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                >
                  <option value="">全部类型</option>
                  <option value="infectious">感染性</option>
                  <option value="pathological">病理性</option>
                  <option value="sharps">损伤性</option>
                  <option value="pharmaceutical">药物性</option>
                  <option value="chemical">化学性</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">状态</label>
                <select
                  value={status}
                  onChange={(e) => { setStatus(e.target.value); setPage(1); }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                >
                  <option value="">全部状态</option>
                  <option value="registered">已登记</option>
                  <option value="stored">已暂存</option>
                  <option value="transported">转运中</option>
                  <option value="received">已接收</option>
                  <option value="disposed">已处置</option>
                  <option value="exception">异常</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">日期范围</label>
                <div className="space-y-2">
                  <input
                    type="date"
                    value={dateRange.start}
                    onChange={(e) => { setDateRange((prev) => ({ ...prev, start: e.target.value })); setPage(1); }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                  />
                  <input
                    type="date"
                    value={dateRange.end}
                    onChange={(e) => { setDateRange((prev) => ({ ...prev, end: e.target.value })); setPage(1); }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                  />
                </div>
              </div>
              <button
                onClick={fetchSearchList}
                className="w-full py-2 bg-primary-50 text-primary-700 font-medium rounded-lg hover:bg-primary-100 transition-colors text-sm"
              >
                应用筛选
              </button>
            </div>
          </div>
        </div>

        <div className="col-span-3 space-y-6">
          {searchMode === 'list' && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">追溯列表</h3>
                <span className="text-xs text-slate-500">共 {total} 条记录</span>
              </div>
              {loading ? (
                <div className="p-12 text-center text-slate-400">加载中...</div>
              ) : searchResults.length === 0 ? (
                <div className="p-12 text-center">
                  <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-400">暂无匹配的记录</p>
                </div>
              ) : (
                <>
                  <table className="w-full">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">标签编码</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">类型</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">重量</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">科室</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">状态</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">登记时间</th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {searchResults.map((item) => {
                        const style = STATUS_STYLES[item.status] || STATUS_STYLES.registered;
                        return (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="px-6 py-4 whitespace-nowrap font-mono text-sm text-slate-800">{item.tagCode}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">{item.typeName}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">{item.weight}kg</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">{item.departmentName}</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
                                {item.statusName}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{item.registeredAt}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-right">
                              <button
                                onClick={() => viewDetail(item.tagCode)}
                                className="text-primary-600 hover:text-primary-700 text-sm font-medium"
                              >
                                查看详情
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {totalPages > 1 && (
                    <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs text-slate-500">第 {page} / {totalPages} 页</span>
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
              )}
            </div>
          )}

          {showDetail && detail && (
            <div className="space-y-6 animate-slide-up">
              <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-slate-800">废弃物详情</h3>
                  <button
                    onClick={closeDetail}
                    className="p-1 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <X className="w-5 h-5 text-slate-400" />
                  </button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {[
                    { label: '标签编码', value: detail.tagCode, mono: true },
                    { label: '废弃物类型', value: detail.typeName },
                    { label: '重量', value: `${detail.weight}kg`, mono: true },
                    { label: '来源科室', value: detail.departmentName },
                    { label: '当前状态', value: detail.statusName, highlight: true },
                    { label: '登记人', value: detail.registeredByName },
                    { label: '容器', value: detail.containerName || '未指定' },
                    { label: '暂存点', value: detail.storagePointName || '未入库' },
                    { label: '登记时间', value: detail.registeredAt },
                  ].map((field) => (
                    <div key={field.label} className="p-3 bg-slate-50 rounded-lg">
                      <p className="text-xs text-slate-500">{field.label}</p>
                      <p className={`text-sm font-medium mt-0.5 text-slate-800 ${field.mono ? 'font-mono' : ''}`}>
                        {field.value}
                      </p>
                    </div>
                  ))}
                </div>
                {detail.description && (
                  <div className="mt-4 p-3 bg-slate-50 rounded-lg">
                    <p className="text-xs text-slate-500">描述</p>
                    <p className="text-sm text-slate-700 mt-1">{detail.description}</p>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <Package className="w-5 h-5 text-primary-600" />
                  流转时间线
                </h3>
                <div className="pl-2">
                  {timeline.map((event, i) => (
                    <TimelineEvent key={event.id} event={event} isLast={i === timeline.length - 1} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {!showDetail && searchMode === 'list' && searchResults.length === 0 && !loading && !errorMsg && (
            <div className="bg-white rounded-xl p-16 shadow-sm border border-slate-100 text-center">
              <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-400">使用筛选条件或输入标签编码进行查询</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
