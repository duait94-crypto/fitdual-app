import React, { useMemo, useState } from 'react';
import { X, Pill, Search, Plus, Trash2, ExternalLink, Sparkles, Loader2, Info } from 'lucide-react';
import { FitnessMode, SupplementTemplate } from '../types';
import { lookupSupplementWithGemini } from '../utils/gemini';

interface Props {
  mode: FitnessMode;
  templates: SupplementTemplate[];
  geminiApiKey: string;
  onSaveTemplates: (next: SupplementTemplate[]) => void;
  onClose: () => void;
}

const TIMINGS: SupplementTemplate['timing'][] = ['아침', '점심', '저녁', '운동전후', '취침전'];

const CATALOG: Array<Omit<SupplementTemplate, 'id'>> = [
  { name: '종합비타민 (멀티비타민)', dosage: '1정', timing: '아침', category: '영양제' },
  { name: '오메가3 (rTG)', dosage: '1000mg', timing: '저녁', category: '영양제' },
  { name: '크레아틴 모노하이드레이트', dosage: '5g', timing: '운동전후', category: '영양제' },
  { name: '유청 단백질 (WPC/WPI)', dosage: '1스쿱', timing: '운동전후', category: '영양제' },
  { name: '비타민D3', dosage: '2000IU', timing: '아침', category: '영양제' },
  { name: '비타민C', dosage: '1000mg', timing: '아침', category: '영양제' },
  { name: '마그네슘', dosage: '400mg', timing: '취침전', category: '영양제' },
  { name: '유산균 (프로바이오틱스)', dosage: '1포', timing: '아침', category: '영양제' },
  { name: '밀크씨슬 (실리마린)', dosage: '1정', timing: '저녁', category: '영양제' },
  { name: '루테인 지아잔틴', dosage: '1캡슐', timing: '아침', category: '영양제' },
  { name: '아연 (Zinc)', dosage: '30mg', timing: '저녁', category: '영양제' },
  { name: 'L-아르기닌', dosage: '3000mg', timing: '운동전후', category: '영양제' },
  { name: 'BCAA / EAA', dosage: '1스쿱', timing: '운동전후', category: '영양제' },
  { name: '코엔자임Q10', dosage: '100mg', timing: '아침', category: '영양제' },
  { name: '철분제', dosage: '1정', timing: '아침', category: '영양제' },
  { name: '칼슘 + 비타민D', dosage: '1정', timing: '저녁', category: '영양제' },
  { name: '가르시니아 / 카테킨', dosage: '1정', timing: '점심', category: '영양제' },
  { name: '멜라토닌', dosage: '2mg', timing: '취침전', category: '영양제' },
  { name: '혈압약', dosage: '1정', timing: '아침', category: '복용약' },
  { name: '고지혈증약', dosage: '1정', timing: '저녁', category: '복용약' },
  { name: '갑상선약', dosage: '1정', timing: '아침', category: '복용약' },
  { name: '탈모약 (피나스테리드/두타스테리드)', dosage: '1정', timing: '아침', category: '복용약' },
  { name: '알레르기약 (항히스타민)', dosage: '1정', timing: '취침전', category: '복용약' },
  { name: '위장약 / 소화제', dosage: '1정', timing: '점심', category: '복용약' },
];

export const SupplementModal: React.FC<Props> = ({
  mode,
  templates,
  geminiApiKey,
  onSaveTemplates,
  onClose,
}) => {
  const [list, setList] = useState<SupplementTemplate[]>(templates);
  const [query, setQuery] = useState('');
  const [customName, setCustomName] = useState('');
  const [customDosage, setCustomDosage] = useState('1정');
  const [customTiming, setCustomTiming] = useState<SupplementTemplate['timing']>('아침');
  const [customCategory, setCustomCategory] = useState<SupplementTemplate['category']>('영양제');
  const [aiLoading, setAiLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CATALOG.slice(0, 8);
    return CATALOG.filter((item) => item.name.toLowerCase().includes(q) || item.category.includes(q));
  }, [query]);

  const addItem = (item: Omit<SupplementTemplate, 'id'>) => {
    const next: SupplementTemplate = {
      ...item,
      id: `supp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    const updated = [...list, next];
    setList(updated);
    onSaveTemplates(updated);
    setMsg(`'${item.name}' 항목이 추가되었습니다.`);
  };

  const removeItem = (id: string) => {
    const updated = list.filter((x) => x.id !== id);
    setList(updated);
    onSaveTemplates(updated);
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    addItem({
      name: customName.trim(),
      dosage: customDosage.trim() || undefined,
      timing: customTiming,
      category: customCategory,
    });
    setCustomName('');
    setCustomDosage('1정');
  };

  const handleAiLookup = async () => {
    const target = (query || customName).trim();
    if (!target) {
      setMsg('검색창에 영양제나 약 제품명(예: 얼라이브, 센트룸, 타이레놀)을 입력해 주세요.');
      return;
    }
    setAiLoading(true);
    setMsg('');
    try {
      const found = await lookupSupplementWithGemini(geminiApiKey, target);
      setCustomName(found.name);
      setCustomDosage(found.dosage);
      setCustomTiming(found.timing);
      setCustomCategory(found.category);
      setMsg(`AI 조회 완료: ${found.note || '아래 내용을 확인하고 추가 버튼을 눌러주세요.'}`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'AI 약품 조회 중 오류가 발생했습니다.');
    } finally {
      setAiLoading(false);
    }
  };

  const healthKrUrl = `https://www.health.kr/searchDrug/search_total_result.asp?search_word=${encodeURIComponent(
    (query || customName || '비타민').trim()
  )}`;
  const nedrugUrl = `https://nedrug.mfds.go.kr/searchDrug?itemName=${encodeURIComponent(
    (query || customName || '비타민').trim()
  )}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 pb-6">
      <div className="w-full max-w-[390px] max-h-[84dvh] rounded-3xl bg-zinc-900 border border-zinc-800 flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800 shrink-0">
          <div className="flex items-center gap-2">
            <Pill className={`w-4 h-4 ${mode === 'bulk' ? 'text-emerald-400' : 'text-rose-400'}`} />
            <h2 className="text-sm font-bold text-zinc-100">내 영양제 · 복용약 관리</h2>
          </div>
          <button onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-200">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-4 text-xs">
          {msg && (
            <div className="rounded-xl bg-zinc-950 border border-emerald-500/40 px-3 py-2 text-emerald-300">
              {msg}
            </div>
          )}

          {/* Current List */}
          <section className="space-y-2">
            <div className="font-bold text-zinc-200">현재 체크리스트 ({list.length}개)</div>
            {list.length === 0 ? (
              <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3 text-center text-zinc-500">
                등록된 영양제·복용약이 없습니다. 아래에서 추가해 보세요.
              </div>
            ) : (
              <div className="space-y-1.5">
                {list.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                            item.category === '복용약'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {item.category}
                        </span>
                        <span className="font-semibold text-zinc-100 truncate">{item.name}</span>
                      </div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">
                        {item.timing} {item.dosage ? `· ${item.dosage}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-1 text-zinc-500 hover:text-red-400 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Search Built-in Catalog + AI Lookup + External Korean Drug DB */}
          <section className="space-y-2 pt-2 border-t border-zinc-800">
            <div className="font-bold text-zinc-200">영양제 · 의약품 검색해서 추가</div>
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="제품명·성분 검색 (예: 오메가3, 센트룸, 혈압약)"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-8 pr-2.5 py-2 text-xs"
                />
              </div>
              <button
                type="button"
                disabled={aiLoading}
                onClick={handleAiLookup}
                className="px-2.5 py-2 rounded-xl bg-purple-500/20 border border-purple-500/35 text-purple-300 font-bold flex items-center gap-1 shrink-0"
                title="AI로 제품명/권장복용법 자동 조회"
              >
                {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                AI 조회
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {filteredCatalog.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => addItem(item)}
                  className="px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-600 text-[11px] text-zinc-200"
                >
                  + {item.name}
                </button>
              ))}
            </div>

            {/* External Korean Official Drug Sites */}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <a
                href={healthKrUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-sky-300 flex items-center justify-center gap-1"
              >
                <ExternalLink className="w-3 h-3" /> 약학정보원 검색
              </a>
              <a
                href={nedrugUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-sky-300 flex items-center justify-center gap-1"
              >
                <ExternalLink className="w-3 h-3" /> 의약품안전나라 검색
              </a>
            </div>
          </section>

          {/* Manual Entry Form */}
          <form onSubmit={handleManualAdd} className="space-y-2.5 pt-2 border-t border-zinc-800">
            <div className="font-bold text-zinc-200">직접(수기) 입력 추가</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['영양제', '복용약'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCustomCategory(cat)}
                  className={`py-1.5 rounded-xl text-xs font-bold ${
                    customCategory === cat
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'bg-zinc-950 border border-zinc-800 text-zinc-400'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="이름 (예: 비타민D)"
                className="col-span-2 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={customDosage}
                onChange={(e) => setCustomDosage(e.target.value)}
                placeholder="용량 (1정)"
                className="rounded-xl bg-zinc-950 border border-zinc-800 px-2.5 py-2 text-xs"
              />
            </div>

            <div className="flex gap-1">
              {TIMINGS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCustomTiming(t)}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-semibold ${
                    customTiming === t
                      ? mode === 'bulk'
                        ? 'bg-emerald-500 text-zinc-950'
                        : 'bg-rose-500 text-white'
                      : 'bg-zinc-950 border border-zinc-800 text-zinc-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 ${
                mode === 'bulk' ? 'bg-emerald-500 text-zinc-950' : 'bg-rose-500 text-white'
              }`}
            >
              <Plus className="w-4 h-4" /> 체크리스트에 추가
            </button>
          </form>

          {/* Honest Samsung Health Medication Sync Note */}
          <div className="rounded-xl bg-zinc-950 border border-zinc-800/80 p-2.5 text-[11px] text-zinc-400 flex items-start gap-2 leading-relaxed">
            <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <span>
              <strong>삼성 헬스 복용약 안내:</strong> 안드로이드 Health Connect는 걸음수·칼로리·운동 데이터만 외부 앱에 개방하며 삼성 헬스의 ‘복용약’ 항목은 아직 API를 제공하지 않습니다. 대신 위 <strong>AI 조회 · 약학정보원 검색 · 수기 추가</strong>로 등록하시면 클라우드에 영구 동기화됩니다.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
