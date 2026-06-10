import { useState, useEffect, useCallback } from 'react';
import { ScanLine, CheckCircle, XCircle, Shield, Eye, AlertTriangle, ChevronDown, ChevronUp, User, Calendar, RefreshCw } from 'lucide-react';
import { api } from '@/store';
import useAuthStore from '@/store';

interface WasteInfo {
  id: number;
  tagCode: string;
  type: string;
  typeName: string;
  weight: number;
  departmentId: number;
  departmentName: string;
  status: string;
  statusName: string;
  description: string;
  registeredAt: string;
  storedAt: string | null;
  transportedAt: string | null;
  containerId: number | null;
  containerName: string;
  storagePointName: string;
  registeredByName: string;
}

interface ExceptionApproval {
  level: number;
  userId: number | null;
  userName: string | null;
  result: 'approved' | 'rejected' | null;
  resultLabel: string;
  comment: string | null;
  approvedAt: string | null;
}

interface ExceptionOrder {
  id: number;
  wasteItemId: number;
  tagCode: string;
  wasteType: string;
  wasteTypeName: string;
  weight: number;
  reason: string;
  level: 'minor' | 'major' | 'critical';
  levelLabel: string;
  status: 'pending' | 'approved' | 'rejected';
  statusLabel: string;
  department: string;
  storagePoint: string;
  containerName: string;
  createdAt: string;
  reportedBy: string;
  currentLevel: number;
  totalLevels: number;
  approvedLevels: number;
  canApprove: boolean;
  approvals: ExceptionApproval[];
}

const SEVERITY_STYLES: Record<string, { bg: string; text: string; label: string; dot: string }> = {
  minor: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: '轻微', dot: 'bg-yellow-500' },
  major: { bg: 'bg-orange-100', text: 'text-orange-700', label: '严重', dot: 'bg-orange-500' },
  critical: { bg: 'bg-red-100', text: 'text-red-700', label: '危急', dot: 'bg-red-500' },
};

const STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  pending: { bg: 'bg-amber-100', text: 'text-amber-700' },
  approved: { bg: 'bg-green-100', text: 'text-green-700' },
  rejected: { bg: 'bg-red-100', text: 'text-red-700' },
};

export default function Disposal() {
  const { user } = useAuthStore();
  const [scanInput, setScanInput] = useState('');
  const [scannedItem, setScannedItem] = useState<WasteInfo | null>(null);
  const [result, setResult] = useState<'qualified' | 'unqualified' | null>(null);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [exceptions, setExceptions] = useState<ExceptionOrder[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [exceptionFilter, setExceptionFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [approvalComment, setApprovalComment] = useState('');
  const [approvingId, setApprovingId] = useState<number | null>(null);

  const canApproveAny = user?.role === 'admin' || user?.role === 'manager';

  const fetchExceptions = useCallback(async () => {
    try {
      const data = await api<{ items: ExceptionOrder[]; total: number }>('/disposal/exceptions?pageSize=50');
      setExceptions(data.items);
    } catch (err: any) {
      console.error('获取异常工单失败:', err.message);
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
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const data = await api<WasteInfo>(`/disposal/waste/${scanInput.trim()}`);
      setScannedItem(data);
    } catch (err: any) {
      setErrorMsg(err.message || '查询失败，请检查标签编码是否正确');
      setScannedItem(null);
    }
    setLoading(false);
  };

  const handleSubmit = async () => {
    if (!result || !scannedItem) return;
    if (result === 'unqualified' && !note.trim()) {
      setErrorMsg('请填写不合格原因说明');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await api('/disposal/inspect', {
        method: 'POST',
        body: JSON.stringify({
          tagCode: scannedItem.tagCode,
          qualified: result === 'qualified',
          reason: result === 'unqualified' ? note : undefined,
          method: '高温焚烧',
        }),
      });
      setSuccessMsg(result === 'qualified' ? '检验合格，已完成处置登记' : '检验不合格，已创建异常工单');
      setTimeout(() => {
        setScannedItem(null);
        setScanInput('');
        setResult(null);
        setNote('');
        setSuccessMsg('');
        fetchExceptions();
      }, 2000);
    } catch (err: any) {
      setErrorMsg(err.message || '提交失败');
    }
    setSubmitting(false);
  };

  const handleApprove = async (id: number, approve: boolean) => {
    setApprovingId(id);
    setErrorMsg('');
    try {
      await api(`/disposal/exceptions/${id}/approve`, {
        method: 'PUT',
        body: JSON.stringify({
          result: approve ? 'approved' : 'rejected',
          comment: approvalComment || (approve ? '同意处理方案' : '驳回，请重新提交'),
        }),
      });
      setApprovalComment('');
      setExpandedId(null);
      fetchExceptions();
    } catch (err: any) {
      setErrorMsg(err.message || '审批失败');
    }
    setApprovingId(null);
  };

  const filteredExceptions = exceptions.filter(e => {
    if (exceptionFilter === 'all') return true;
    return e.status === exceptionFilter;
  });

  const toggleExpand = (id: number) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl flex items-center gap-3 animate-slide-up">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-xl flex items-center gap-3 animate-slide-up">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary-600" />
            扫描检验
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <ScanLine className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleScan()}
              placeholder="输入或扫描标签编码，如：MW-20260610-0001"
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
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-800">废弃物信息</h3>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${STATUS_STYLES[scannedItem.status]?.bg || 'bg-slate-100'} ${STATUS_STYLES[scannedItem.status]?.text || 'text-slate-600'}`}>
                {scannedItem.statusName}
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { label: '标签编码', value: scannedItem.tagCode, mono: true },
                { label: '废弃物类型', value: scannedItem.typeName },
                { label: '重量', value: `${scannedItem.weight}kg`, mono: true },
                { label: '来源科室', value: scannedItem.departmentName },
                { label: '登记人', value: scannedItem.registeredByName },
                { label: '登记时间', value: scannedItem.registeredAt },
                { label: '容器', value: scannedItem.containerName || '未指定' },
                { label: '暂存点', value: scannedItem.storagePointName || '未入库' },
                { label: '运输时间', value: scannedItem.transportedAt || '未运输' },
              ].map((field) => (
                <div key={field.label} className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-xs text-slate-500">{field.label}</p>
                  <p className={`text-sm font-medium mt-0.5 text-slate-800 ${field.mono ? 'font-mono' : ''}`}>{field.value}</p>
                </div>
              ))}
            </div>
            {scannedItem.description && (
              <div className="mt-4 p-3 bg-slate-50 rounded-lg">
                <p className="text-xs text-slate-500">描述</p>
                <p className="text-sm text-slate-700 mt-1">{scannedItem.description}</p>
              </div>
            )}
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
                <span className="font-medium text-base">合格</span>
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
                <span className="font-medium text-base">不合格</span>
              </button>
            </div>
            {result === 'unqualified' && (
              <div className="mt-4">
                <label className="text-xs text-slate-500 mb-1 block">不合格原因说明 <span className="text-red-500">*</span></label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="请详细填写不合格原因，如：包装破损、分类错误、标签信息不完整等..."
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
                  rows={3}
                />
                <p className="text-xs text-slate-400 mt-1">系统将根据原因自动判定异常等级：破损/泄漏→危急；标签/分类→严重；其他→轻微</p>
              </div>
            )}
            <button
              onClick={handleSubmit}
              disabled={!result || submitting || (result === 'unqualified' && !note.trim())}
              className="w-full mt-4 py-3 bg-primary-700 text-white font-medium rounded-xl hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {submitting ? '提交中...' : '提交检验结果'}
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-amber-600" />
            <h3 className="text-lg font-bold text-slate-800">异常工单</h3>
            <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full text-xs font-medium">
              {exceptions.filter(e => e.status === 'pending').length} 待审批
            </span>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={exceptionFilter}
              onChange={(e) => setExceptionFilter(e.target.value as any)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            >
              <option value="all">全部状态</option>
              <option value="pending">待审批</option>
              <option value="approved">已批准</option>
              <option value="rejected">已驳回</option>
            </select>
            <button
              onClick={fetchExceptions}
              className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors"
              title="刷新"
            >
              <RefreshCw className="w-4 h-4 text-slate-500" />
            </button>
          </div>
        </div>

        {filteredExceptions.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <AlertTriangle className="w-10 h-10 mx-auto mb-3 opacity-50" />
            <p>暂无异常工单</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredExceptions.map((exc) => {
              const severity = SEVERITY_STYLES[exc.level];
              const statusStyle = STATUS_STYLES[exc.status];
              const isExpanded = expandedId === exc.id;

              return (
                <div key={exc.id} className="border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors">
                  <div
                    className="px-4 py-3 bg-slate-50 cursor-pointer flex items-center justify-between"
                    onClick={() => toggleExpand(exc.id)}
                  >
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-mono text-sm text-primary-700 font-medium">{exc.tagCode}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${severity.bg} ${severity.text} flex items-center gap-1`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${severity.dot}`}></span>
                        {severity.label}
                      </span>
                      <span className="text-sm text-slate-600">{exc.wasteTypeName} · {exc.weight}kg</span>
                      <span className="text-sm text-slate-500">{exc.department}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${statusStyle.bg} ${statusStyle.text}`}>
                        {exc.statusLabel}
                      </span>
                      <span className="text-xs text-slate-400">
                        审批进度: {exc.approvedLevels}/{exc.totalLevels}
                      </span>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </div>
                  </div>

                  <div className="px-4 py-3">
                    <p className="text-sm text-slate-700 mb-2"><span className="text-slate-500">问题说明：</span>{exc.reason}</p>
                    <div className="flex items-center gap-4 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><User className="w-3 h-3" />{exc.reportedBy}</span>
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{exc.createdAt}</span>
                      <span>容器：{exc.containerName || '未指定'}</span>
                      <span>暂存点：{exc.storagePoint || '未指定'}</span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-4 pb-4 border-t border-slate-100 pt-4 bg-slate-50/50">
                      <h4 className="text-sm font-medium text-slate-700 mb-3">审批流程</h4>
                      <div className="space-y-2">
                        {exc.approvals.map((approval, idx) => {
                          const isCurrent = approval.result === null && exc.status === 'pending' && idx === exc.approvedLevels;
                          return (
                            <div
                              key={approval.level}
                              className={`flex items-center gap-3 p-2.5 rounded-lg ${
                                approval.result === 'approved' ? 'bg-green-50' :
                                approval.result === 'rejected' ? 'bg-red-50' :
                                isCurrent ? 'bg-amber-50 border border-amber-200 border-dashed' :
                                'bg-slate-50'
                              }`}
                            >
                              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                                approval.result === 'approved' ? 'bg-green-500 text-white' :
                                approval.result === 'rejected' ? 'bg-red-500 text-white' :
                                isCurrent ? 'bg-amber-500 text-white animate-pulse' :
                                'bg-slate-300 text-white'
                              }`}>
                                {approval.level}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-medium text-slate-700">
                                    第{approval.level}级审批
                                  </span>
                                  {approval.result && (
                                    <span className={`text-xs font-medium ${
                                      approval.result === 'approved' ? 'text-green-600' : 'text-red-600'
                                    }`}>
                                      {approval.resultLabel}
                                    </span>
                                  )}
                                  {isCurrent && (
                                    <span className="text-xs text-amber-600 font-medium">待审批</span>
                                  )}
                                </div>
                                {approval.userName && (
                                  <p className="text-xs text-slate-500 mt-0.5">
                                    审批人：{approval.userName}
                                    {approval.approvedAt && ` · ${approval.approvedAt}`}
                                  </p>
                                )}
                                {approval.comment && (
                                  <p className="text-xs text-slate-600 mt-1">
                                    意见：{approval.comment}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {exc.canApprove && canApproveAny && isCurrentLevelPending(exc) && (
                        <div className="mt-4 space-y-3">
                          <textarea
                            value={approvalComment}
                            onChange={(e) => setApprovalComment(e.target.value)}
                            placeholder="填写审批意见（可选）..."
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
                            rows={2}
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleApprove(exc.id, true)}
                              disabled={approvingId === exc.id}
                              className="flex-1 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-1"
                            >
                              <CheckCircle className="w-4 h-4" />
                              {approvingId === exc.id ? '处理中...' : '批准'}
                            </button>
                            <button
                              onClick={() => handleApprove(exc.id, false)}
                              disabled={approvingId === exc.id}
                              className="flex-1 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-1"
                            >
                              <XCircle className="w-4 h-4" />
                              驳回
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function isCurrentLevelPending(exc: ExceptionOrder): boolean {
  return exc.status === 'pending' && exc.approvedLevels < exc.totalLevels;
}
