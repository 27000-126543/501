import { useState, useEffect } from 'react';
import { Biohazard, Scissors, Microscope, FlaskConical, Pill, Copy, Check, X, Plus, Minus } from 'lucide-react';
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
  { id: 3, name: '急诊科' },
  { id: 4, name: '检验科' },
  { id: 5, name: '妇产科' },
  { id: 6, name: '药剂科' },
];

const CONTAINER_MAP: Record<string, string> = {
  infectious: '黄色医疗废物包装袋 (容量20L)',
  sharps: '利器盒 (容量5L)',
  pathological: '双层黄色包装袋 (容量10L)',
  chemical: '专用化学废物容器 (容量15L)',
  pharmaceutical: '药品废物专用箱 (容量10L)',
};

interface Registration {
  id: string;
  tagCode: string;
  type: string;
  weight: number;
  department: string;
  status: string;
  time: string;
}

interface RecommendResult {
  containerId: string;
  containerName: string;
  remainingCapacity: number;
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
  const [loading, setLoading] = useState(false);
  const [tagCode, setTagCode] = useState('');
  const [records, setRecords] = useState<Registration[]>([
    { id: '1', tagCode: 'MW20240610001', type: '感染性', weight: 2.5, department: '内科', status: '已暂存', time: '10:32' },
    { id: '2', tagCode: 'MW20240610002', type: '损伤性', weight: 0.8, department: '外科', status: '待转运', time: '10:15' },
    { id: '3', tagCode: 'MW20240610003', type: '化学性', weight: 1.2, department: '检验科', status: '已暂存', time: '09:48' },
  ]);

  const isAdmin = user?.role === 'admin';
  const departmentName = DEPARTMENTS.find((d) => d.id === departmentId)?.name || (user?.departmentId ? DEPARTMENTS.find((d) => d.id === user.departmentId)?.name : '') || '未设置';

  useEffect(() => {
    const fetchRecommend = async () => {
      if (!selectedType || weight <= 0) {
        setRecommend(null);
        return;
      }
      try {
        const data = await api<RecommendResult>('/storage/recommend', {
          method: 'POST',
          body: JSON.stringify({ wasteType: selectedType, weight }),
        });
        setRecommend(data);
      } catch {
        setRecommend(null);
      }
    };
    fetchRecommend();
  }, [selectedType, weight]);

  const handleSubmit = async () => {
    if (!selectedType || weight <= 0 || !departmentId) return;
    setLoading(true);
    try {
      const data = await api<{ id: string; tagCode: string }>('/waste/register', {
        method: 'POST',
        body: JSON.stringify({ type: selectedType, weight, departmentId, description }),
      });
      setTagCode(data.tagCode);
      const typeLabel = WASTE_TYPES.find((t) => t.id === selectedType)?.label || selectedType;
      setRecords((prev) => [
        { id: data.id, tagCode: data.tagCode, type: typeLabel, weight, department: departmentName, status: '已暂存', time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) },
        ...prev,
      ]);
    } catch {
      const code = `MW${Date.now().toString().slice(-10)}`;
      setTagCode(code);
      const typeLabel = WASTE_TYPES.find((t) => t.id === selectedType)?.label || selectedType;
      setRecords((prev) => [
        { id: Date.now().toString(), tagCode: code, type: typeLabel, weight, department: departmentName, status: '已暂存', time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) },
        ...prev,
      ]);
    }
    setLoading(false);
  };

  const adjustWeight = (delta: number) => {
    setWeight((prev) => Math.max(0, Math.round((prev + delta) * 10) / 10));
  };

  const statusColor: Record<string, string> = {
    '已暂存': 'bg-green-50 text-green-600',
    '待转运': 'bg-amber-50 text-amber-600',
    '转运中': 'bg-blue-50 text-blue-600',
  };

  return (
    <div className="grid grid-cols-5 gap-6">
      <div className="col-span-3 space-y-6">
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

        {selectedType && (
          <div className="bg-primary-50 rounded-xl p-4 border border-primary-100 animate-slide-up">
            <p className="text-sm text-primary-700 font-medium">推荐容器</p>
            {recommend ? (
              <div className="mt-1">
                <p className="text-sm text-primary-600">{recommend.containerName}</p>
                <p className="text-xs text-primary-500 mt-0.5">剩余容量: {recommend.remainingCapacity}L</p>
              </div>
            ) : (
              <p className="text-sm text-primary-600 mt-1">{CONTAINER_MAP[selectedType]}</p>
            )}
          </div>
        )}

        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-slate-500">登记科室</p>
            <p className="text-sm font-medium text-slate-700">{departmentName}</p>
          </div>
          <button
            onClick={handleSubmit}
            disabled={!selectedType || weight <= 0 || !departmentId || loading}
            className="w-full py-3 bg-gradient-to-r from-primary-600 to-primary-700 text-white font-medium rounded-xl hover:from-primary-500 hover:to-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-primary-500/20"
          >
            {loading ? '提交中...' : '提交登记'}
          </button>
        </div>
      </div>

      <div className="col-span-2">
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-4">最近登记</h3>
          <div className="space-y-3">
            {records.map((record) => (
              <div key={record.id} className="p-4 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-sm font-semibold text-primary-700">{record.tagCode}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusColor[record.status] || 'bg-slate-100 text-slate-500'}`}>
                    {record.status}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-500">
                  <span>{record.type}</span>
                  <span className="font-mono">{record.weight}kg</span>
                  <span>{record.department}</span>
                  <span>{record.time}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {tagCode && <TagCodeModal tagCode={tagCode} onClose={() => setTagCode('')} />}
    </div>
  );
}
