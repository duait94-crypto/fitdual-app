import React, { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Sparkles, Star, Plus, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { DailyLog, FavoriteMeal, MealEntry, MealType, NutritionTargets, UserProfile } from '../types';
import { sumDailyMeals } from '../utils/calculations';
import { analyzeFoodWithGemini, resizeImageToBase64 } from '../utils/gemini';
import { getModeTheme } from '../utils/theme';

interface Props {
  profile: UserProfile;
  todayLog: DailyLog;
  targets: NutritionTargets;
  favorites: FavoriteMeal[];
  geminiApiKey: string;
  onAddMeal: (meal: Omit<MealEntry, 'id' | 'timestamp'>) => void;
  onDeleteMeal: (mealId: string) => void;
  onAddFavorite: (fav: Omit<FavoriteMeal, 'id'>) => void;
  onOpenSettings: () => void;
}

const MEAL_TYPES: Array<{ id: MealType; label: string }> = [
  { id: 'breakfast', label: '아침' },
  { id: 'lunch', label: '점심' },
  { id: 'dinner', label: '저녁' },
  { id: 'snack', label: '간식' },
];

export const DietTab: React.FC<Props> = ({
  profile,
  todayLog,
  targets,
  favorites,
  geminiApiKey,
  onAddMeal,
  onDeleteMeal,
  onAddFavorite,
  onOpenSettings,
}) => {
  const theme = getModeTheme(profile.mode);
  const totals = sumDailyMeals(todayLog);
  const isOverCalories = profile.mode === 'diet' && totals.calories > targets.calories;

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  const [mealType, setMealType] = useState<MealType>('lunch');
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [carbs, setCarbs] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
  const [aiComment, setAiComment] = useState('');
  const [imageThumb, setImageThumb] = useState<string | undefined>(undefined);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeStatus, setAnalyzeStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showFavorites, setShowFavorites] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const handleCancelAnalyze = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setAnalyzing(false);
    setAnalyzeStatus('');
  };

  const handleImageFile = async (file?: File) => {
    if (!file) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setErrorMsg('');
    setAnalyzing(true);
    setAnalyzeStatus('사진 압축 중...');
    try {
      const resized = await resizeImageToBase64(file, 640, 0.72);
      setImageThumb(resized.dataUrl);
      const result = await analyzeFoodWithGemini(
        geminiApiKey,
        resized.base64,
        resized.mimeType,
        profile.mode,
        (status) => setAnalyzeStatus(status),
        controller.signal
      );
      setName(result.name);
      setCalories(String(result.calories));
      setCarbs(String(result.carbs));
      setProtein(String(result.protein));
      setFat(String(result.fat));
      setAiComment(result.aiComment);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '이미지 분석 중 오류가 발생했습니다.');
    } finally {
      setAnalyzing(false);
      setAnalyzeStatus('');
      abortRef.current = null;
    }
  };

  const handleSaveMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddMeal({
      mealType,
      name: name.trim(),
      calories: Math.max(0, Number(calories) || 0),
      carbs: Math.max(0, Number(carbs) || 0),
      protein: Math.max(0, Number(protein) || 0),
      fat: Math.max(0, Number(fat) || 0),
      aiComment: aiComment.trim() || undefined,
      imageThumb,
    });
    setName('');
    setCalories('');
    setCarbs('');
    setProtein('');
    setFat('');
    setAiComment('');
    setImageThumb(undefined);
  };

  const handleSaveAsFavorite = () => {
    if (!name.trim()) return;
    onAddFavorite({
      name: name.trim(),
      calories: Math.max(0, Number(calories) || 0),
      carbs: Math.max(0, Number(carbs) || 0),
      protein: Math.max(0, Number(protein) || 0),
      fat: Math.max(0, Number(fat) || 0),
      tag: profile.mode,
    });
  };

  const applyFavorite = (fav: FavoriteMeal) => {
    setName(fav.name);
    setCalories(String(fav.calories));
    setCarbs(String(fav.carbs));
    setProtein(String(fav.protein));
    setFat(String(fav.fat));
    setAiComment('');
    setImageThumb(undefined);
    setShowFavorites(false);
  };

  return (
    <div className="p-4 space-y-4 pb-6">
      {/* Daily Nutrition Summary */}
      <div className={`rounded-2xl bg-zinc-900 border p-4 ${isOverCalories ? 'border-red-500/60' : 'border-zinc-800'}`}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-zinc-200">오늘의 영양 요약</span>
          <span className={`text-xs font-bold ${isOverCalories ? 'text-red-400' : theme.accentText}`}>
            {totals.calories.toLocaleString()} / {targets.calories.toLocaleString()} kcal
          </span>
        </div>

        <div className="h-2.5 rounded-full bg-zinc-800 overflow-hidden mb-3">
          <div
            className={`h-full rounded-full transition-all ${
              isOverCalories ? 'bg-gradient-to-r from-orange-500 to-red-500' : theme.barColor
            }`}
            style={{ width: `${Math.min(100, Math.round((totals.calories / targets.calories) * 100))}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-zinc-950 p-2">
            <div className="text-[10px] text-zinc-400">탄수화물</div>
            <div className="text-xs font-bold text-sky-400 mt-0.5">
              {totals.carbs} / {targets.carbs}g
            </div>
          </div>
          <div className="rounded-xl bg-zinc-950 p-2">
            <div className="text-[10px] text-zinc-400">단백질</div>
            <div className="text-xs font-bold text-emerald-400 mt-0.5">
              {totals.protein} / {targets.protein}g
            </div>
          </div>
          <div className="rounded-xl bg-zinc-950 p-2">
            <div className="text-[10px] text-zinc-400">지방</div>
            <div className="text-xs font-bold text-amber-400 mt-0.5">
              {totals.fat} / {targets.fat}g
            </div>
          </div>
        </div>
      </div>

      {/* AI Food Analysis Section */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-sm font-bold text-zinc-100">
            <Sparkles className={`w-4 h-4 ${theme.accentText}`} /> AI 음식 사진 분석
          </div>
          <button
            type="button"
            onClick={() => setShowFavorites((v) => !v)}
            className="text-xs text-amber-400 flex items-center gap-1 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/25"
          >
            <Star className="w-3.5 h-3.5" /> 즐겨찾기
          </button>
        </div>

        {!geminiApiKey && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-zinc-950 border border-zinc-800 p-2.5 text-[11px] text-zinc-400">
            <span>Gemini API 키 미입력 (수동 입력 및 즐겨찾기는 바로 사용 가능)</span>
            <button onClick={onOpenSettings} className={`shrink-0 font-bold underline ${theme.accentText}`}>
              키 입력
            </button>
          </div>
        )}

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            handleImageFile(f);
          }}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            handleImageFile(f);
          }}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={analyzing}
            onClick={() => cameraRef.current?.click()}
            className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border ${theme.accentSoftBg} ${theme.accentBorder} ${theme.accentText}`}
          >
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            카메라 촬영
          </button>
          <button
            type="button"
            disabled={analyzing}
            onClick={() => galleryRef.current?.click()}
            className="py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 bg-zinc-950 border border-zinc-700 text-zinc-200"
          >
            <ImageIcon className="w-4 h-4" /> 갤러리 선택
          </button>
        </div>

        {analyzing && (
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 flex items-center justify-between gap-2 text-xs text-zinc-300">
            <span className="flex items-center gap-2 min-w-0 truncate">
              <Loader2 className={`w-3.5 h-3.5 animate-spin shrink-0 ${theme.accentText}`} />
              <span className="truncate">{analyzeStatus || 'AI 분석 중...'}</span>
            </span>
            <button
              type="button"
              onClick={handleCancelAnalyze}
              className="px-2 py-0.5 rounded-lg bg-zinc-800 text-zinc-300 text-[11px] shrink-0"
            >
              취소
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-2.5 text-xs text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Favorites picker */}
        {showFavorites && (
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-2.5 space-y-1.5 max-h-44 overflow-y-auto">
            <div className="text-[11px] text-zinc-400 font-semibold px-1">자주 먹는 식단 불러오기</div>
            {favorites.map((fav) => (
              <button
                key={fav.id}
                type="button"
                onClick={() => applyFavorite(fav)}
                className="w-full text-left px-2.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 flex items-center justify-between text-xs"
              >
                <span className="font-medium text-zinc-200 truncate pr-2">{fav.name}</span>
                <span className="text-[11px] text-zinc-400 shrink-0">
                  {fav.calories}kcal · 단{fav.protein}g
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Editable Form (for both AI result & Manual entry) */}
        <form onSubmit={handleSaveMeal} className="space-y-2.5 pt-1">
          {imageThumb && (
            <img src={imageThumb} alt="음식 미리보기" className="w-full h-32 object-cover rounded-xl border border-zinc-800" />
          )}

          {aiComment && (
            <div className={`rounded-xl p-2.5 text-xs border ${theme.accentSoftBg} ${theme.accentBorder} ${theme.accentText}`}>
              💡 AI 평가: {aiComment}
            </div>
          )}

          <div className="grid grid-cols-4 gap-1.5">
            {MEAL_TYPES.map((mt) => (
              <button
                key={mt.id}
                type="button"
                onClick={() => setMealType(mt.id)}
                className={`py-1.5 rounded-xl text-xs font-semibold ${
                  mealType === mt.id
                    ? profile.mode === 'bulk'
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-rose-500 text-white'
                    : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
                }`}
              >
                {mt.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="음식명 (예: 닭가슴살 현미 도시락)"
            className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs"
          />

          <div className="grid grid-cols-4 gap-1.5">
            <div>
              <label className="text-[10px] text-zinc-400 block mb-0.5">칼로리</label>
              <input
                type="number"
                inputMode="numeric"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                placeholder="kcal"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 block mb-0.5">탄수(g)</label>
              <input
                type="number"
                inputMode="numeric"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                placeholder="g"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 block mb-0.5">단백(g)</label>
              <input
                type="number"
                inputMode="numeric"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                placeholder="g"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 block mb-0.5">지방(g)</label>
              <input
                type="number"
                inputMode="numeric"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                placeholder="g"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSaveAsFavorite}
              className="px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-amber-400 text-xs font-medium"
              title="즐겨찾기에 저장"
            >
              <Star className="w-4 h-4" />
            </button>
            <button
              type="submit"
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                profile.mode === 'bulk'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                  : 'bg-rose-500 hover:bg-rose-400 text-white'
              }`}
            >
              <Plus className="w-4 h-4" /> 식단 저장
            </button>
          </div>
        </form>
      </div>

      {/* Today's Meals Grouped */}
      <div className="space-y-2.5">
        {MEAL_TYPES.map((mt) => {
          const items = todayLog.meals.filter((m) => m.mealType === mt.id);
          if (items.length === 0) return null;
          return (
            <div key={mt.id} className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 space-y-2">
              <div className="text-xs font-bold text-zinc-300">{mt.label}</div>
              {items.map((m) => (
                <div key={m.id} className="rounded-xl bg-zinc-950 border border-zinc-800/80 p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-100">{m.name}</div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {m.calories} kcal · 탄 {m.carbs}g · 단 {m.protein}g · 지 {m.fat}g
                      </div>
                      {m.aiComment && <div className={`text-[11px] mt-1 ${theme.accentText}`}>“{m.aiComment}”</div>}
                    </div>
                    <button
                      onClick={() => onDeleteMeal(m.id)}
                      className="text-zinc-500 hover:text-red-400 shrink-0 p-1"
                      aria-label="식단 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};
