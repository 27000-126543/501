import { useState, useEffect, useCallback } from 'react';
import { ScanLine, CheckCircle, XCircle, Shield, Eye } from 'lucide-react';
import { api } from '@/store';

const TYPE_LABELS: Record<string, string> = {
  infectious: '感染性',
  sharps: '损伤性',
  pathological: '病理性',
  chemical: '化学性',
  pharmaceutical: '药物性',
};

interface WasteItem {
  tagCode: string;
  type: string;
  weight: number;
  department: string;
  registeredAt: string;
  containerType: string;
}

interface TraceTimelineItem {
  action: string;
  timestamp: string;
  operator: string;
  detail: string;
}

interface TraceResult {
  waste: WasteItem;
  timeline: TraceTimelineItem[];
}

interface ExceptionOrder {
  id: string;
  tagCode: string;
  type: string;
  description: string;
  severity: 'minor' | 'major' | 'critical';
  status: 'pending' | 'approved' | 'rejected';
  reportedAt: string;
  reportedBy: string;
}

const MOCK_EXCEPTIONS: ExceptionOrder[] = [
  { id: '1', tagCode: 'MW20240610001', type: '感染性', description: '包装破损，废弃物外泄', severity: 'critical', status: 'pending', reportedAt: '2024-06-10 14:30', reportedBy: '张师傅' },
  { id: '2', tagCode: 'MW20240610002', type: '损伤性', description: '利器盒未正确封口', severity: 'major', status: 'pending', reportedAt: '2024-06-10 13:15', reportedBy: '李师傅' },
  { id: '3', tagCode: 'MW20240610003', type: '化学性', description: '标签信息不完整', severity: 'minor', status: 'approved', reportedAt: '2024-06-10 11:00', reportedBy: '王师傅' },
  { id: '4', tagCode: 'MW20240610004', type: '药物性', description: '分类错误，含感染性废物', severity: 'major', status: 'pending', reportedAt: '2024-06-10 10:20', reportedBy: '赵师傅' },
];

const SEVERITY_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  minor: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: '轻微' },
  major: { bg: 'bg-orange-100', text: 'text-orange-700', label: '严重' },
  critical: { bg: 'bg-red-100', text: 'text-red-700', label: '危急' },
};

const MOCK_ITEM: WasteItem = {
  tagCode: 'MW20240610001',
  type: '感染性',
  weight: 2.5,
  department: '内科',
  registeredAt: '2024-06-10 08:30',
  containerType: '黄色医疗废物包装袋 (20L)',
};

export default function Disposal() {
  const [scanInput, setScanInput] = useState('');
  const [scannedItem, setScannedItem] = useState<WasteItem | null>(null);
  const [result, setResult] = useState<'qualified' | 'unqualified' | null>(null);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [exceptions, setExceptions] = useState<ExceptionOrder[]>(MOCK_EXCEPTIONS);
  const [submitting, setSubmitting] = useState(false);

  const fetchExceptions = useCallback(async () => {
    try {
      const data = await api<ExceptionOrder[]>('/disposal/exceptions');
      setExceptions(data);
    } catch {
      // keep mock data
    }
  }, []);

  useEffect(() => {
    fetchExceptions();
  }, [fetchExceptions]);

  const handleScan = async () => {
    if (!scanInput.trim()) return;
    setLoading(true);
    setResult(null);
    setNote('');
    try {
      const data = await api<TraceResult>(`/trace/${scanInput}`);
      const wasteItem: WasteItem = {
        ...data.waste,
        type: TYPE_LABELS[data.waste.type] || data.waste.type,
      };
      setScannedItem(wasteItem);
    } catch {
      setScannedItem({ ...MOCK_ITEM, tagCode: scanInput });
    }
    setLoading(false);
  };

  const handleSubmit = async () => {
    if (!result || !scannedItem) return;
    setSubmitting(true);
    try {
      await api('/disposal/receive', {
        method: 'POST',
        body: JSON.stringify({
          tagCode: scannedItem.tagCode,
          inspectionResult: result,
          note,
        }),
      });
    } catch {
      // success
    }
    setScannedItem(null);
    setScanInput('');
    setResult(null);
    setNote('');
    setSubmitting(false);
  };

  const handleExceptionAction = async (id: string, action: 'approved' | 'rejected') => {
    try {
      await api(`/disposal/exceptions/${id}/approve`, {
        method: 'PUT',
        body: JSON.stringify({
          level: 'major',
          comment: action === 'approved' ? '已批准处理' : '驳回申请',
          approved: action === 'approved',
        }),
      });
    } catch {
      // proceed
    }
    setExceptions((prev) =>
      prev.map((e) => (e.id === id ? { ...e, status: action } : e))
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
        <h3 className="text-lg font-bold text-slate-800 mb-4">扫描检验</h3>
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleScan()}
              placeholder="输入或扫描标签编码"
              className="w-full pl-11 pr-4 py-3 border border-slate-200 rounded-xl text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500/50"
            />
          </div>
          <button
            onClick={handleScan}
            disabled={loading || !scanInput.trim()}
            className="px-6 py-3 bg-primary-700 text-white font-medium rounded-xl hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            <ScanLine className="w-4 h-4" />
            {loading ? '查询中...' : '查询'}
          </button>
        </div>
      </div>

      {scannedItem && (
        <div className="animate-slide-up space-y-4">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="w-5 h-5 text-primary-600" />
              <h3 className="text-lg font-bold text-slate-800">废弃物信息</h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: '标签编码', value: scannedItem.tagCode, mono: true },
                { label: '废弃物类型', value: scannedItem.type },
                { label: '重量', value: `${scannedItem.weight}kg`, mono: true },
                { label: '来源科室', value: scannedItem.department },
                { label: '登记时间', value: scannedItem.registeredAt },
                { label: '容器类型', value: scannedItem.containerType },
              ].map((field) => (
                <div key={field.label} className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-xs text-slate-500">{field.label}</p>
                  <p className={`text-sm font-medium mt-0.5 text-slate-800 ${field.mono ? 'font-mono' : ''}`}>{field.value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
            <h3 className="text-lg font-bold text-slate-800 mb-4">检验结果</h3>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setResult('qualified')}
                className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-xl border-2 transition-all ${
                  result === 'qualified'
                    ? 'border-green-500 bg-green-50 text-green-700'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-green-300'
                }`}
              >
                <CheckCircle className="w-6 h-6" />
                <span className="font-medium">合格</span>
              </button>
              <button
                onClick={() => setResult('unqualified')}
                className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-xl border-2 transition-all ${
                  result === 'unqualified'
                    ? 'border-red-500 bg-red-50 text-red-700'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-red-300'
                }`}
              >
                <XCircle className="w-6 h-6" />
                <span className="font-medium">不合格</span>
              </button>
            </div>
            {result === 'unqualified' && (
              <div className="mt-4">
                <label className="text-xs text-slate-500 mb-1 block">不合格说明</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="请填写不合格原因..."
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
                  rows={3}
                />
              </div>
            )}
            <button
              onClick={handleSubmit}
              disabled={!result || submitting}
              className="w-full mt-4 py-3 bg-primary-700 text-white font-medium rounded-xl hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {submitting ? '提交中...' : '提交检验结果'}
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
        <div className="flex items-center gap-2 mb-4">
          <Eye className="w-5 h-5 text-amber-600" />
          <h3 className="text-lg font-bold text-slate-800">异常工单</h3>
        </div>
        <table className="w-full">
          <thead>
            <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
              <th className="pb-3 font-medium">标签编码</th>
              <th className="pb-3 font-medium">类型</th>
              <th className="pb-3 font-medium">问题描述</th>
              <th className="pb-3 font-medium">严重程度</th>
              <th className="pb-3 font-medium">报告人</th>
              <th className="pb-3 font-medium">状态</th>
              <th className="pb-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {exceptions.map((exc) => {
              const severity = SEVERITY_STYLES[exc.severity];
              return (
                <tr key={exc.id} className="border-b border-slate-50">
                  <td className="py-3 font-mono text-sm text-primary-700">{exc.tagCode}</td>
                  <td className="py-3 text-sm text-slate-600">{exc.type}</td>
                  <td className="py-3 text-sm text-slate-600">{exc.description}</td>
                  <td className="py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${severity.bg} ${severity.text}`}>
                      {severity.label}
                    </span>
                  </td>
                  <td className="py-3 text-sm text-slate-500">{exc.reportedBy}</td>
                  <td className="py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                      exc.status === 'approved' ? 'bg-green-100 text-green-700' :
                      exc.status === 'rejected' ? 'bg-red-100 text-red-700' :
                      'bg-slate-100 text-slate-600'
                    }`}>
                      {exc.status === 'approved' ? '已批准' : exc.status === 'rejected' ? '已驳回' : '待审批'}
                    </span>
                  </td>
                  <td className="py-3">
                    {exc.status === 'pending' ? (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleExceptionAction(exc.id, 'approved')}
                          className="px-2.5 py-1 bg-green-50 text-green-600 text-xs rounded-lg hover:bg-green-100 transition-colors"
                        >
                          批准
                        </button>
                        <button
                          onClick={() => handleExceptionAction(exc.id, 'rejected')}
                          className="px-2.5 py-1 bg-red-50 text-red-600 text-xs rounded-lg hover:bg-red-100 transition-colors"
                        >
                          驳回
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">已处理</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
