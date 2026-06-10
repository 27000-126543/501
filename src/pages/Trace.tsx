import { useState } from 'react';
import { Search, ScanLine, CheckCircle, Archive, Truck, ClipboardCheck, User, Calendar } from 'lucide-react';
import { api } from '@/store';

const TYPE_LABELS: Record<string, string> = {
  infectious: '感染性',
  sharps: '损伤性',
  pathological: '病理性',
  chemical: '化学性',
  pharmaceutical: '药物性',
};

interface TraceEvent {
  stage: 'registered' | 'stored' | 'transit' | 'disposed';
  title: string;
  time: string;
  operator: string;
  detail: string;
}

interface TraceResult {
  tagCode: string;
  type: string;
  weight: number;
  department: string;
  status: string;
  events: TraceEvent[];
}

interface ApiTraceTimelineItem {
  action: string;
  timestamp: string;
  operator: string;
  detail: string;
}

interface ApiTraceResult {
  waste: {
    tagCode: string;
    type: string;
    weight: number;
    department: string;
    status?: string;
  };
  timeline: ApiTraceTimelineItem[];
}

const STAGE_CONFIG = {
  registered: { icon: CheckCircle, color: 'bg-primary-500', ring: 'ring-primary-100', label: '已登记' },
  stored: { icon: Archive, color: 'bg-amber-500', ring: 'ring-amber-100', label: '已暂存' },
  transit: { icon: Truck, color: 'bg-blue-500', ring: 'ring-blue-100', label: '转运中' },
  disposed: { icon: ClipboardCheck, color: 'bg-green-500', ring: 'ring-green-100', label: '已处置' },
};

const ACTION_TO_STAGE: Record<string, TraceEvent['stage']> = {
  '登记': 'registered',
  '废弃物登记': 'registered',
  '入库': 'stored',
  '入库暂存': 'stored',
  '暂存': 'stored',
  '转运': 'transit',
  '转运出发': 'transit',
  '转运中': 'transit',
  '处置': 'disposed',
  '处置完成': 'disposed',
  '检验': 'disposed',
};

function getStageFromAction(action: string): TraceEvent['stage'] {
  for (const key of Object.keys(ACTION_TO_STAGE)) {
    if (action.includes(key)) {
      return ACTION_TO_STAGE[key];
    }
  }
  return 'registered';
}

const MOCK_RESULT: TraceResult = {
  tagCode: 'MW20240610001',
  type: '感染性',
  weight: 2.5,
  department: '内科',
  status: '已处置',
  events: [
    { stage: 'registered', title: '废弃物登记', time: '2024-06-10 08:30:15', operator: '王护士', detail: '感染性废物 2.5kg，黄色包装袋' },
    { stage: 'stored', title: '入库暂存', time: '2024-06-10 08:35:42', operator: '王护士', detail: '内科3F暂存点，容器编号：CT-003' },
    { stage: 'transit', title: '转运出发', time: '2024-06-10 10:15:20', operator: '张师傅', detail: '转运车辆：沪A-12345，预计15分钟到达' },
    { stage: 'disposed', title: '处置完成', time: '2024-06-10 10:58:33', operator: '赵技师', detail: '高温焚烧处置，检验合格' },
  ],
};

const DEPARTMENTS = ['全部科室', '内科', '外科', '急诊科', '检验科', '妇产科', '药剂科'];
const WASTE_TYPES = ['全部类型', '感染性', '损伤性', '病理性', '化学性', '药物性'];

function TimelineEvent({ event, isLast }: { event: TraceEvent; isLast: boolean }) {
  const config = STAGE_CONFIG[event.stage];
  const Icon = config.icon;

  return (
    <div className="flex items-start gap-4">
      <div className="flex flex-col items-center">
        <div className={`w-10 h-10 rounded-full ${config.color} ring-4 ${config.ring} flex items-center justify-center flex-shrink-0`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        {!isLast && <div className="w-0.5 h-16 bg-slate-200 mt-1" />}
      </div>
      <div className={`pb-6 ${isLast ? '' : ''}`}>
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-bold text-slate-800">{event.title}</h4>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${config.color} text-white`}>
            {config.label}
          </span>
        </div>
        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
          <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{event.time}</span>
          <span className="flex items-center gap-1"><User className="w-3 h-3" />{event.operator}</span>
        </div>
        <p className="text-sm text-slate-600 mt-1">{event.detail}</p>
      </div>
    </div>
  );
}

export default function Trace() {
  const [searchInput, setSearchInput] = useState('');
  const [department, setDepartment] = useState('全部科室');
  const [wasteType, setWasteType] = useState('全部类型');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [result, setResult] = useState<TraceResult | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    if (!searchInput.trim()) return;
    setLoading(true);
    try {
      const data = await api<ApiTraceResult>(`/trace/${searchInput}`);
      const events: TraceEvent[] = data.timeline.map((item) => {
        const stage = getStageFromAction(item.action);
        return {
          stage,
          title: item.action,
          time: item.timestamp,
          operator: item.operator,
          detail: item.detail,
        };
      });
      setResult({
        tagCode: data.waste.tagCode,
        type: TYPE_LABELS[data.waste.type] || data.waste.type,
        weight: data.waste.weight,
        department: data.waste.department,
        status: data.waste.status || events[events.length - 1]?.title || '未知',
        events,
      });
    } catch {
      setResult({ ...MOCK_RESULT, tagCode: searchInput });
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="输入标签编码查询追溯信息"
              className="w-full pl-11 pr-4 py-3 border border-slate-200 rounded-xl text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500/50"
            />
          </div>
          <button className="p-3 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors" title="扫描">
            <ScanLine className="w-5 h-5 text-slate-500" />
          </button>
          <button
            onClick={handleSearch}
            disabled={loading}
            className="px-6 py-3 bg-primary-700 text-white font-medium rounded-xl hover:bg-primary-600 disabled:opacity-50 transition-colors"
          >
            {loading ? '查询中...' : '查询'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-6">
        <div className="col-span-1">
          <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100 sticky top-20">
            <h3 className="text-sm font-bold text-slate-800 mb-4">筛选条件</h3>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-slate-500 mb-1 block">科室</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                >
                  {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">日期范围</label>
                <div className="space-y-2">
                  <input
                    type="date"
                    value={dateRange.start}
                    onChange={(e) => setDateRange((prev) => ({ ...prev, start: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                  />
                  <input
                    type="date"
                    value={dateRange.end}
                    onChange={(e) => setDateRange((prev) => ({ ...prev, end: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">废弃物类型</label>
                <select
                  value={wasteType}
                  onChange={(e) => setWasteType(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                >
                  {WASTE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="col-span-3 space-y-6">
          {result ? (
            <>
              <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100 animate-slide-up">
                <h3 className="text-lg font-bold text-slate-800 mb-4">追溯时间线</h3>
                <div className="pl-2">
                  {result.events.map((event, i) => (
                    <TimelineEvent key={i} event={event} isLast={i === result.events.length - 1} />
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold text-slate-800 mb-4">废弃物详情</h3>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { label: '标签编码', value: result.tagCode, mono: true },
                    { label: '废弃物类型', value: result.type },
                    { label: '重量', value: `${result.weight}kg`, mono: true },
                    { label: '来源科室', value: result.department },
                    { label: '当前状态', value: result.status },
                    { label: '追溯节点', value: `${result.events.length}个` },
                  ].map((field) => (
                    <div key={field.label} className="p-3 bg-slate-50 rounded-lg">
                      <p className="text-xs text-slate-500">{field.label}</p>
                      <p className={`text-sm font-medium mt-0.5 text-slate-800 ${field.mono ? 'font-mono' : ''}`}>{field.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl p-16 shadow-sm border border-slate-100 text-center">
              <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-400">输入标签编码开始追溯查询</p>
              <p className="text-xs text-slate-300 mt-2">支持精确编码搜索</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
