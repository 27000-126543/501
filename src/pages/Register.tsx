import { useState, useEffect, useCallback } from 'react';
import { Biohazard, Scissors, Microscope, FlaskConical, Pill, Copy, Check, X, Plus, Minus, Package, MapPin, Gauge, Sparkles, Clock, User } from 'lucide-react';
import { api } from '@/store';
import useAuthStore from '@/store';

const WASTE_TYPES = [
  { id: 'infectious', label: '感染性', icon: Biohazard, color: 'text-red-500', bg: 'bg-red-50', border: 'border-red-200' },
  { id: 'sharps', label: '损伤性', icon: Scissors, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' },
  { id: 'pathological', label: '病理性', icon: Microscope, color: 'text-purple-500', bg: 'bg-purple-50', border: 'border-purple-200' },
  { id: 'chemical', label: '化学性', icon: FlaskConical, color: 'text-blue-500', bg: 'bg-blue-50', border: 'border-blue-200' },
  { id: 'pharmaceutical', label: '药物性', icon: Pill, color: 'text-green-500', bg: 'bg-green-50', border: 'border-green-200' },
];

const DEPARTMENTS = [
  { id: 1, name: '内科' },
  { id: 2, name: '外科' },
  { id: 3, name: '妇产科' },
  { id: 4, name: '儿科' },
  { id: 5, name: '急诊科' },
  { id: 6, name: '检验科' },
];

interface RecommendResult {
  containerId: number;
  containerType: string;
  containerName: string;
  storagePointId: number;
  storagePointName: string;
  storagePointLocation: string;
  capacity: number;
  currentWeight: number;
  remainingCapacity: number;
  percentage: number;
  afterFillPercentage: number;
  wasteType: string;
  wasteTypeName: string;
  recommendationReason: string;
}

interface WasteRecord {
  id: number;
  tagCode: string;
  type: string;
  typeName: string;
  weight: number;
  status: string;
  statusName: string;
  departmentName: string;
  registeredAt: string;
  containerName?: string;
  storagePointName?: string;
}

function TagCodeModal({ tagCode, onClose }: { tagCode: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(tagCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const qrCells = Array.from({ length: 25 }, (_, i) =>
    Math.random() > 0.4
  );

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl p-8 max-w-sm w-full mx-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-slate-800">登记成功</h3>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-lg"><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="text-center">
          <div className="inline-grid grid-cols-5 gap-0.5 mb-4 p-3 bg-slate-100 rounded-lg">
            {qrCells.map((filled, i) => (
              <div key={i} className={`w-5 h-5 rounded-sm ${filled ? 'bg-slate-800' : 'bg-white'}`} />
            ))}
          </div>
          <p className="text-sm text-slate-500 mb-2">标签编码</p>
          <div className="flex items-center justify-center gap-2">
            <span className="font-mono text-xl font-bold text-primary-700">{tagCode}</span>
            <button onClick={handleCopy} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
              {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4 text-slate-400" />}
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-3">请将标签贴于容器表面</p>
        </div>
        <button onClick={onClose} className="w-full mt-6 py-2.5 bg-primary-700 text-white rounded-xl hover:bg-primary-600 transition-colors font-medium">
          确定
        </button>
      </div>
    </div>
  );
}

export default function Register() {
  const { user } = useAuthStore();
  const [selectedType, setSelectedType] = useState('');
  const [weight, setWeight] = useState(0);
  const [description, setDescription] = useState('');
  const [departmentId, setDepartmentId] = useState<number | null>(user?.departmentId ?? null);
  const [recommend, setRecommend] = useState<RecommendResult | null>(null);
  const [recommendLoading, setRecommendLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [tagCode, setTagCode] = useState('');
  const [records, setRecords] = useState<WasteRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isDeptRole = user?.role === 'department';
  const isAdmin = user?.role === 'admin' || user?.role === 'manager';
  const departmentName = DEPARTMENTS.find((d) => d.id === departmentId)?.name || (user?.departmentId ? DEPARTMENTS.find((d) => d.id === user.departmentId)?.name : '') || '未设置';

  const fetchRecords = useCallback(async () => {
    setRecordsLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('pageSize', '10');
      params.append('page', '1');
      const data = await api<{ items: WasteRecord[]; total: number }>(`/waste/list?${params.toString()}`);
      setRecords(data.items);
    } catch (err: any) {
      console.error('获取登记记录失败:', err.message);
    }
    setRecordsLoading(false);
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  useEffect(() => {
    const fetchRecommend = async () => {
      if (!selectedType || weight <= 0) {
        setRecommend(null);
        return;
      }
      setRecommendLoading(true);
      try {
        const data = await api<RecommendResult>('/storage/recommend', {
          method: 'POST',
          body: JSON.stringify({ wasteType: selectedType, weight, departmentId }),
        });
        setRecommend(data);
      } catch {
        setRecommend(null);
      }
      setRecommendLoading(false);
    };
    const timer = setTimeout(fetchRecommend, 300);
    return () => clearTimeout(timer);
  }, [selectedType, weight, departmentId]);

  const handleSubmit = async () => {
    if (!selectedType || weight <= 0 || !departmentId) return;
    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const data = await api<{ id: number; tagCode: string }>('/waste/register', {
        method: 'POST',
        body: JSON.stringify({
          type: selectedType,
          weight,
          departmentId,
          description,
          containerId: recommend?.containerId,
        }),
      });
      setTagCode(data.tagCode);
      setSuccessMsg('登记成功！');
      setTimeout(() => {
        setSuccessMsg('');
      }, 3000);
      fetchRecords();
      setSelectedType('');
      setWeight(0);
      setDescription('');
      setRecommend(null);
    } catch (err: any) {
      setErrorMsg(err.message || '登记失败');
    }
    setSubmitting(false);
  };

  const adjustWeight = (delta: number) => {
    setWeight((prev) => Math.max(0, Math.round((prev + delta) * 10) / 10));
  };

  const statusColor: Record<string, string> = {
    registered: 'bg-blue-50 text-blue-600',
    stored: 'bg-amber-50 text-amber-600',
    transported: 'bg-purple-50 text-purple-600',
    received: 'bg-cyan-50 text-cyan-600',
    disposed: 'bg-green-50 text-green-600',
    exception: 'bg-red-50 text-red-600',
  };

  const fillPercentage = recommend ? recommend.afterFillPercentage : 0;
  const fillColor = fillPercentage >= 90 ? 'bg-red-500' : fillPercentage >= 70 ? 'bg-amber-500' : 'bg-green-500';

  return (
    <div className="grid grid-cols-5 gap-6">
      <div className="col-span-3 space-y-6">
        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl flex items-center gap-3 animate-slide-up">
            <X className="w-5 h-5 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-xl flex items-center gap-3 animate-slide-up">
            <Check className="w-5 h-5 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-4">废弃物类型</h3>
          <div className="grid grid-cols-5 gap-3">
            {WASTE_TYPES.map((type) => {
              const Icon = type.icon;
              const isSelected = selectedType === type.id;
              return (
                <button
                  key={type.id}
                  onClick={() => setSelectedType(type.id)}
                  className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                    isSelected
                      ? `${type.bg} ${type.border} shadow-sm`
                      : 'bg-white border-slate-100 hover:border-slate-200'
                  }`}
                >
                  <Icon className={`w-7 h-7 ${isSelected ? type.color : 'text-slate-400'}`} />
                  <span className={`text-xs font-medium ${isSelected ? type.color : 'text-slate-500'}`}>{type.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-4">重量 (kg)</h3>
          <div className="flex items-center gap-3">
            <button onClick={() => adjustWeight(-0.1)} className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 transition-colors">
              <Minus className="w-4 h-4 text-slate-500" />
            </button>
            <input
              type="number"
              value={weight}
              onChange={(e) => setWeight(Math.max(0, parseFloat(e.target.value) || 0))}
              className="w-32 text-center text-2xl font-bold font-mono text-slate-800 border border-slate-200 rounded-xl py-2 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
              step="0.1"
              min="0"
            />
            <button onClick={() => adjustWeight(0.1)} className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 transition-colors">
              <Plus className="w-4 h-4 text-slate-500" />
            </button>
            <div className="flex gap-2 ml-2">
              {[0.1, 0.5, 1.0].map((v) => (
                <button key={v} onClick={() => adjustWeight(v)} className="px-3 py-1.5 text-xs font-mono bg-primary-50 text-primary-700 rounded-lg hover:bg-primary-100 transition-colors">
                  +{v}
                </button>
              ))}
            </div>
          </div>
        </div>

        {isAdmin && (
          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
            <h3 className="text-lg font-bold text-slate-800 mb-4">选择科室</h3>
            <select
              value={departmentId ?? ''}
              onChange={(e) => setDepartmentId(e.target.value ? Number(e.target.value) : null)}
              className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            >
              <option value="">请选择科室</option>
              {DEPARTMENTS.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
        )}

        {isDeptRole && (
          <div className="bg-primary-50 rounded-xl p-4 border border-primary-100">
            <p className="text-sm text-primary-700 flex items-center gap-2">
              <User className="w-4 h-4" />
              登记科室：<span className="font-medium">{departmentName}</span>
            </p>
          </div>
        )}

        {selectedType && weight > 0 && (
          <div className="bg-gradient-to-br from-primary-50 to-amber-50 rounded-xl p-5 border border-primary-100 animate-slide-up">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-5 h-5 text-primary-600" />
              <h3 className="text-base font-bold text-slate-800">智能推荐容器</h3>
            </div>
            {recommendLoading ? (
              <div className="text-sm text-slate-500 py-4 text-center">推荐中...</div>
            ) : recommend ? (
              <div className="space-y-3">
                <div className="bg-white rounded-lg p-4 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium text-slate-800 flex items-center gap-2">
                        <Package className="w-4 h-4 text-primary-600" />
                        {recommend.containerName}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">编号：容器-{String(recommend.containerId).padStart(3, '0')}</p>
                    </div>
                    <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded-full">
                      推荐
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white rounded-lg p-3 shadow-sm">
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      暂存点
                    </p>
                    <p className="text-sm font-medium text-slate-700 mt-0.5">{recommend.storagePointName}</p>
                    <p className="text-xs text-slate-400">{recommend.storagePointLocation}</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 shadow-sm">
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <Gauge className="w-3 h-3" />
                      容量信息
                    </p>
                    <p className="text-sm font-medium text-slate-700 mt-0.5">
                      剩余 {recommend.remainingCapacity}kg / 总 {recommend.capacity}kg
                    </p>
                    <p className="text-xs text-slate-400">当前已装 {recommend.currentWeight}kg</p>
                  </div>
                </div>

                <div className="bg-white rounded-lg p-3 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-500">放入后预计容量</span>
                    <span className="text-xs font-medium text-slate-700">{recommend.afterFillPercentage}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${fillColor} transition-all duration-300 rounded-full`}
                      style={{ width: `${Math.min(100, recommend.afterFillPercentage)}%` }}
                    />
                  </div>
                </div>

                <p className="text-xs text-primary-600 bg-primary-50/50 px-3 py-2 rounded-lg">
                  💡 {recommend.recommendationReason}
                </p>
              </div>
            ) : (
              <div className="text-sm text-slate-500 py-4 text-center">
                暂无合适的容器推荐，请调整重量或类型
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-4">备注说明</h3>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="可选：填写废弃物的特殊说明..."
            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50 resize-none"
            rows={3}
          />
        </div>

        <button
          onClick={handleSubmit}
          disabled={!selectedType || weight <= 0 || !departmentId || submitting}
          className="w-full py-3.5 bg-gradient-to-r from-primary-600 to-primary-700 text-white font-medium rounded-xl hover:from-primary-500 hover:to-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-primary-500/20"
        >
          {submitting ? '提交中...' : '提交登记'}
        </button>
      </div>

      <div className="col-span-2">
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100 sticky top-20">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-800">最近登记</h3>
            <span className="text-xs text-slate-400">
              {isDeptRole ? '本科室' : '全部'}
            </span>
          </div>
          {recordsLoading ? (
            <div className="py-8 text-center text-slate-400 text-sm">加载中...</div>
          ) : records.length === 0 ? (
            <div className="py-8 text-center">
              <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-400">暂无登记记录</p>
            </div>
          ) : (
            <div className="space-y-3">
              {records.map((record) => (
                <div key={record.id} className="p-4 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-sm font-semibold text-primary-700">{record.tagCode}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusColor[record.status] || 'bg-slate-100 text-slate-500'}`}>
                      {record.statusName}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap">
                    <span>{record.typeName}</span>
                    <span className="font-mono">{record.weight}kg</span>
                    <span>{record.departmentName}</span>
                  </div>
                  {record.containerName && (
                    <div className="mt-2 pt-2 border-t border-slate-200/50 text-xs text-slate-400 flex items-center gap-1">
                      <Package className="w-3 h-3" />
                      {record.containerName}
                      {record.storagePointName && ` · ${record.storagePointName}`}
                    </div>
                  )}
                  <div className="mt-2 text-xs text-slate-400">
                    {record.registeredAt}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {tagCode && <TagCodeModal tagCode={tagCode} onClose={() => setTagCode('')} />}
    </div>
  );
}
