import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  Trash2,
  Check,
  Flame,
  Scale,
  Utensils,
  Dumbbell,
  Camera,
  StickyNote,
} from 'lucide-react';
import { CoreExerciseId, CustomStageTargets, DailyLog, ExerciseId, FavoriteMeal, MealEntry, MealType, UserProfile, WorkoutEntry } from '../types';
import { CARDIO_EXERCISES, CORE_EXERCISES, getEffectiveStageTarget, getExerciseName, isCardioExercise, STAGE_LABELS } from '../data/exercises';
import { estimateWorkoutBurn, formatDateKey, sumDailyBurn, sumDailyMeals } from '../utils/calculations';
import { getModeTheme } from '../utils/theme';

interface Props {
  profile: UserProfile;
  logs: Record<string, DailyLog>;
  favorites: FavoriteMeal[];
  customStageTargets?: CustomStageTargets;
  onAddWorkout: (date: string, entry: Omit<WorkoutEntry, 'id' | 'timestamp'>) => void;
  onDeleteWorkout: (date: string, workoutId: string) => void;
  onAddMeal: (date: string, meal: Omit<MealEntry, 'id' | 'timestamp'>) => void;
  onDeleteMeal: (date: string, mealId: string) => void;
  onUpdateWeight: (date: string, weightKg: number) => void;
  onUpdateMoodMemo: (date: string, mood?: 1 | 2 | 3 | 4 | 5, memo?: string) => void;
  onCompleteStageForDate: (date: string) => void;
  onOpenDietForDate: (date: string) => void;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const MOODS: Array<{ val: 1 | 2 | 3 | 4 | 5; emoji: string; label: string }> = [
  { val: 1, emoji: '😫', label: '피곤' },
  { val: 2, emoji: '😕', label: '부족' },
  { val: 3, emoji: '😐', label: '보통' },
  { val: 4, emoji: '🙂', label: '좋음' },
  { val: 5, emoji: '🔥', label: '최상' },
];

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: '아침',
  lunch: '점심',
  dinner: '저녁',
  snack: '간식',
};

export const CalendarTab: React.FC<Props> = ({
  profile,
  logs,
  favorites,
  customStageTargets,
  onAddWorkout,
  onDeleteWorkout,
  onAddMeal,
  onDeleteMeal,
  onUpdateWeight,
  onUpdateMoodMemo,
  onCompleteStageForDate,
  onOpenDietForDate,
}) => {
  const theme = getModeTheme(profile.mode);
  const todayKey = formatDateKey(new Date());
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  // Switch between Workout Add and Meal Add right inside the selected date
  const [addPanel, setAddPanel] = useState<'workout' | 'meal'>('workout');

  // Quick workout logger state
  const [selectedEx, setSelectedEx] = useState<ExerciseId>('pushup');
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(16);
  const [fmReps, setFmReps] = useState(10);
  const [assistReps, setAssistReps] = useState(6);

  // Quick meal logger state right inside Calendar
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [mealName, setMealName] = useState('');
  const [mealCal, setMealCal] = useState('');
  const [mealCarbs, setMealCarbs] = useState('');
  const [mealProtein, setMealProtein] = useState('');
  const [mealFat, setMealFat] = useState('');

  const selectedLog = logs[selectedDate];
  const [weightInput, setWeightInput] = useState(String(selectedLog?.weightKg ?? profile.currentWeightKg));
  const [memoInput, setMemoInput] = useState(selectedLog?.memo ?? '');

  const selectDateAndSync = (dateKey: string) => {
    setSelectedDate(dateKey);
    const w = logs[dateKey]?.weightKg ?? profile.currentWeightKg;
    setWeightInput(String(w));
    setMemoInput(logs[dateKey]?.memo ?? '');
  };

  const handleSelectExercise = (id: ExerciseId) => {
    setSelectedEx(id);
    const core = CORE_EXERCISES.find((e) => e.id === id);
    if (core) {
      const eff = getEffectiveStageTarget(core.id as CoreExerciseId, profile.stage, customStageTargets);
      setSets(eff.sets);
      setReps(eff.reps);
      if (id === 'pushup') {
        setFmReps(eff.fmReps ?? 10);
        setAssistReps(eff.assistReps ?? 4);
      }
    } else {
      const cardio = CARDIO_EXERCISES.find((e) => e.id === id)!;
      setSets(1);
      setReps(cardio.presets[1]);
    }
  };

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewMonth.year, viewMonth.month, 1).getDay();
    const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateKey?: string }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${viewMonth.year}-${String(viewMonth.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateKey });
    }
    return cells;
  }, [viewMonth]);

  const moveMonth = (delta: number) => {
    setViewMonth((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  const handleSaveWorkout = () => {
    const totalReps = selectedEx === 'pushup' ? fmReps + assistReps : reps;
    if (totalReps <= 0) return;
    onAddWorkout(selectedDate, {
      exerciseId: selectedEx,
      sets,
      reps: totalReps,
      fmReps: selectedEx === 'pushup' ? fmReps : undefined,
      assistReps: selectedEx === 'pushup' ? assistReps : undefined,
      estimatedBurnKcal: estimateWorkoutBurn(selectedEx, sets, totalReps),
    });
  };

  const handleSaveCalendarMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealName.trim()) return;
    onAddMeal(selectedDate, {
      mealType,
      name: mealName.trim(),
      calories: Math.max(0, Number(mealCal) || 0),
      carbs: Math.max(0, Number(mealCarbs) || 0),
      protein: Math.max(0, Number(mealProtein) || 0),
      fat: Math.max(0, Number(mealFat) || 0),
    });
    setMealName('');
    setMealCal('');
    setMealCarbs('');
    setMealProtein('');
    setMealFat('');
  };

  const dayMealSum = sumDailyMeals(selectedLog);
  const dayWorkoutSets = (selectedLog?.workouts ?? []).reduce((a, w) => a + w.sets, 0);
  const dayWorkoutVolume = (selectedLog?.workouts ?? []).reduce((a, w) => a + w.sets * w.reps, 0);
  const dayBurnSum = sumDailyBurn(selectedLog) + (selectedLog?.health?.activeCaloriesKcal ?? 0);
  const isCardio = isCardioExercise(selectedEx);
  const unitLabel = selectedEx === 'plank' ? '초' : isCardio ? '분' : '회';

  // Monthly workout summary
  const monthPrefix = `${viewMonth.year}-${String(viewMonth.month + 1).padStart(2, '0')}-`;
  const monthSummary = useMemo(() => {
    let workoutDays = 0;
    let totalSets = 0;
    let totalBurn = 0;
    Object.entries(logs).forEach(([k, log]) => {
      if (!k.startsWith(monthPrefix)) return;
      if (log.workouts.length > 0) {
        workoutDays++;
        totalSets += log.workouts.reduce((a, w) => a + w.sets, 0);
        totalBurn += sumDailyBurn(log);
      }
    });
    return { workoutDays, totalSets, totalBurn };
  }, [logs, monthPrefix]);

  return (
    <div className="p-4 space-y-4 pb-6">
      {/* Monthly Workout KPI Header */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-2.5">
          <div className="text-[10px] text-zinc-400">{viewMonth.month + 1}월 운동일</div>
          <div className={`text-base font-extrabold mt-0.5 ${theme.accentText}`}>{monthSummary.workoutDays}일</div>
        </div>
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-2.5">
          <div className="text-[10px] text-zinc-400">월 누적 세트</div>
          <div className="text-base font-extrabold text-zinc-100 mt-0.5">{monthSummary.totalSets}세트</div>
        </div>
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-2.5">
          <div className="text-[10px] text-zinc-400">운동 소모</div>
          <div className="text-base font-extrabold text-orange-400 mt-0.5">{monthSummary.totalBurn.toLocaleString()}kcal</div>
        </div>
      </div>

      {/* Month Calendar */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5">
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => moveMonth(-1)} className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="text-sm font-bold text-zinc-100">
            {viewMonth.year}년 {viewMonth.month + 1}월
          </div>
          <button onClick={() => moveMonth(1)} className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-zinc-500 mb-1.5">
          {WEEKDAYS.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.dateKey) return <div key={`empty-${idx}`} className="h-12" />;
            const log = logs[cell.dateKey];
            const workoutCount = log?.workouts.length ?? 0;
            const totalDaySets = (log?.workouts ?? []).reduce((a, w) => a + w.sets, 0);
            const hasMeal = (log?.meals.length ?? 0) > 0;
            const isSelected = cell.dateKey === selectedDate;
            const isToday = cell.dateKey === todayKey;

            return (
              <button
                key={cell.dateKey}
                onClick={() => selectDateAndSync(cell.dateKey!)}
                className={`h-12 rounded-xl flex flex-col items-center justify-center relative transition ${
                  isSelected
                    ? profile.mode === 'bulk'
                      ? 'bg-emerald-500 text-zinc-950 font-bold'
                      : 'bg-rose-500 text-white font-bold'
                    : workoutCount > 0
                    ? 'bg-emerald-500/12 border border-emerald-500/30 text-zinc-100 font-semibold'
                    : isToday
                    ? 'bg-zinc-800 text-zinc-100 font-semibold border border-zinc-600'
                    : 'text-zinc-300 hover:bg-zinc-800/60'
                }`}
              >
                <span className="text-xs leading-none">{cell.day}</span>
                {workoutCount > 0 ? (
                  <span
                    className={`text-[9px] font-bold mt-1 leading-none ${
                      isSelected ? 'text-zinc-950' : 'text-emerald-400'
                    }`}
                  >
                    {totalDaySets}세트
                  </span>
                ) : hasMeal ? (
                  <span className={`w-1.5 h-1.5 rounded-full mt-1.5 ${isSelected ? 'bg-white' : 'bg-sky-400'}`} />
                ) : (
                  <span className="h-2.5" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-center gap-4 mt-3 pt-2 border-t border-zinc-800 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[9px] font-bold">N세트</span> 운동 완료량
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-sky-400" /> 식단만 기록
          </span>
        </div>
      </div>

      {/* Selected Day Summary — WORKOUT FIRST */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-zinc-100">{selectedDate} 운동 · 기록</span>
          <div className="flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-zinc-400" />
            <input
              type="number"
              step="0.1"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              className="w-16 rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1 text-xs text-right"
            />
            <span className="text-xs text-zinc-400">kg</span>
            <button
              onClick={() => {
                const v = Number(weightInput);
                if (v > 20 && v < 250) onUpdateWeight(selectedDate, v);
              }}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold ${theme.accentSoftBg} ${theme.accentText}`}
            >
              저장
            </button>
          </div>
        </div>

        {/* Workout Volume & Burn KPI */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-zinc-950 p-2">
            <div className="text-[10px] text-zinc-400">완료 세트</div>
            <div className={`text-sm font-bold mt-0.5 ${theme.accentText}`}>{dayWorkoutSets}세트</div>
          </div>
          <div className="rounded-xl bg-zinc-950 p-2">
            <div className="text-[10px] text-zinc-400">총 볼륨</div>
            <div className="text-sm font-bold text-zinc-100 mt-0.5">{dayWorkoutVolume}</div>
          </div>
          <div className="rounded-xl bg-zinc-950 p-2">
            <div className="text-[10px] text-zinc-400">추정 소모</div>
            <div className="text-sm font-bold text-orange-400 mt-0.5">-{dayBurnSum}kcal</div>
          </div>
        </div>

        {/* Recorded Workouts FIRST */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
            <Dumbbell className={`w-3.5 h-3.5 ${theme.accentText}`} /> 완료한 운동 내역 ({selectedLog?.workouts.length ?? 0}종목)
          </div>
          {selectedLog && selectedLog.workouts.length > 0 ? (
            selectedLog.workouts.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800/80 text-xs"
              >
                <div>
                  <span className="font-semibold text-zinc-100">{getExerciseName(w.exerciseId)}</span>
                  <span className="text-zinc-400 ml-2">
                    {w.exerciseId === 'pushup' && w.fmReps !== undefined
                      ? `FM ${w.fmReps} + 보조 ${w.assistReps ?? 0}회 × ${w.sets}세트`
                      : `${w.reps}${w.exerciseId === 'plank' ? '초' : isCardioExercise(w.exerciseId) ? '분' : '회'}${
                          isCardioExercise(w.exerciseId) ? '' : ` × ${w.sets}세트`
                        }`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-orange-400">-{w.estimatedBurnKcal}kcal</span>
                  <button
                    onClick={() => onDeleteWorkout(selectedDate, w.id)}
                    className="text-zinc-500 hover:text-red-400"
                    aria-label="운동 삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="text-xs text-zinc-500 text-center py-2.5">기록된 운동이 없습니다.</div>
          )}
        </div>

        {/* Mood & Daily Memo */}
        <div className="rounded-xl bg-zinc-950 border border-zinc-800/80 p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-zinc-400 flex items-center gap-1">
              <StickyNote className="w-3 h-3" /> 컨디션 & 한 줄 메모
            </span>
            <div className="flex items-center gap-1">
              {MOODS.map((m) => (
                <button
                  key={m.val}
                  type="button"
                  onClick={() => onUpdateMoodMemo(selectedDate, m.val, memoInput)}
                  className={`w-6 h-6 rounded-lg text-xs flex items-center justify-center transition ${
                    selectedLog?.mood === m.val ? 'bg-zinc-700 scale-110' : 'opacity-45 hover:opacity-80'
                  }`}
                  title={m.label}
                >
                  {m.emoji}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={memoInput}
              onChange={(e) => setMemoInput(e.target.value)}
              placeholder="오늘 운동 컨디션이나 메모를 남겨보세요"
              className="flex-1 rounded-lg bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 text-[11px] text-zinc-200"
            />
            <button
              type="button"
              onClick={() => onUpdateMoodMemo(selectedDate, selectedLog?.mood, memoInput)}
              className="px-2.5 py-1 rounded-lg bg-zinc-800 text-[11px] text-zinc-200 font-semibold"
            >
              저장
            </button>
          </div>
        </div>

        {/* Recorded Meals (Compact below workout) */}
        <div className="space-y-1.5 pt-1 border-t border-zinc-800/80">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-zinc-400">
              식단 섭취 ({dayMealSum.calories.toLocaleString()}kcal · {selectedLog?.meals.length ?? 0}건)
            </span>
            <button
              type="button"
              onClick={() => onOpenDietForDate(selectedDate)}
              className={`text-[11px] font-semibold flex items-center gap-1 ${theme.accentText}`}
            >
              <Camera className="w-3 h-3" /> AI 사진 추가
            </button>
          </div>
          {selectedLog && selectedLog.meals.length > 0 ? (
            selectedLog.meals.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800/80 text-xs"
              >
                <div className="min-w-0 pr-2">
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 mr-1.5">
                    {MEAL_LABELS[m.mealType]}
                  </span>
                  <span className="font-semibold text-zinc-100">{m.name}</span>
                  <div className="text-[10px] text-zinc-400 mt-0.5">
                    {m.calories}kcal · 탄{m.carbs} · 단{m.protein} · 지{m.fat}
                  </div>
                </div>
                <button
                  onClick={() => onDeleteMeal(selectedDate, m.id)}
                  className="text-zinc-500 hover:text-red-400 shrink-0"
                  aria-label="식단 삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          ) : (
            <div className="text-xs text-zinc-500 text-center py-2">기록된 식단이 없습니다.</div>
          )}
        </div>
      </div>

      {/* Quick Add Panel Right Inside Calendar (Workout OR Meal/Snack) */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
        <div className="flex bg-zinc-950 border border-zinc-800 rounded-xl p-0.5">
          <button
            type="button"
            onClick={() => setAddPanel('workout')}
            className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              addPanel === 'workout'
                ? profile.mode === 'bulk'
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-rose-500 text-white'
                : 'text-zinc-400'
            }`}
          >
            <Dumbbell className="w-3.5 h-3.5" /> 운동 추가
          </button>
          <button
            type="button"
            onClick={() => setAddPanel('meal')}
            className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              addPanel === 'meal'
                ? profile.mode === 'bulk'
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-rose-500 text-white'
                : 'text-zinc-400'
            }`}
          >
            <Utensils className="w-3.5 h-3.5" /> 식단·간식 추가
          </button>
        </div>

        {addPanel === 'workout' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-300">{selectedDate} 운동 기록</span>
              <button
                onClick={() => onCompleteStageForDate(selectedDate)}
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg ${theme.badgeClass}`}
              >
                {STAGE_LABELS[profile.stage].title} 목표치 완료
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CORE_EXERCISES.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => handleSelectExercise(ex.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition ${
                    selectedEx === ex.id
                      ? profile.mode === 'bulk'
                        ? 'bg-emerald-500 text-zinc-950 font-bold'
                        : 'bg-rose-500 text-white font-bold'
                      : 'bg-zinc-950 text-zinc-300 border border-zinc-800'
                  }`}
                >
                  {ex.name}
                </button>
              ))}
              {CARDIO_EXERCISES.map((c) => (
                <button
                  key={c.id}
                  onClick={() => handleSelectExercise(c.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition ${
                    selectedEx === c.id
                      ? 'bg-sky-500 text-zinc-950 font-bold'
                      : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            {selectedEx === 'pushup' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-2.5">
                  <div className="text-[11px] text-emerald-400 font-semibold mb-1.5">FM 정자세 (회)</div>
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => setFmReps((v) => Math.max(0, v - 1))}
                      className="p-1.5 rounded-lg bg-zinc-800 text-zinc-200"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-base font-bold">{fmReps}</span>
                    <button
                      onClick={() => setFmReps((v) => v + 1)}
                      className="p-1.5 rounded-lg bg-zinc-800 text-zinc-200"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-2.5">
                  <div className="text-[11px] text-amber-400 font-semibold mb-1.5">보조 인클라인/무릎 (회)</div>
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => setAssistReps((v) => Math.max(0, v - 1))}
                      className="p-1.5 rounded-lg bg-zinc-800 text-zinc-200"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-base font-bold">{assistReps}</span>
                    <button
                      onClick={() => setAssistReps((v) => v + 1)}
                      className="p-1.5 rounded-lg bg-zinc-800 text-zinc-200"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-zinc-400">
                    {getExerciseName(selectedEx)} ({unitLabel})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setReps((v) => Math.max(1, v - (selectedEx === 'plank' || isCardio ? 5 : 1)))}
                      className="p-1.5 rounded-lg bg-zinc-800 text-zinc-200"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-base font-bold w-12 text-center">
                      {reps}
                      {unitLabel}
                    </span>
                    <button
                      onClick={() => setReps((v) => v + (selectedEx === 'plank' || isCardio ? 5 : 1))}
                      className="p-1.5 rounded-lg bg-zinc-800 text-zinc-200"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {(isCardio ? [15, 20, 30, 45, 60] : selectedEx === 'plank' ? [30, 40, 50, 60] : [12, 15, 20, 25, 30]).map(
                    (preset) => (
                      <button
                        key={preset}
                        onClick={() => setReps(preset)}
                        className={`flex-1 py-1 rounded-lg text-[11px] ${
                          reps === preset ? 'bg-zinc-700 text-white font-bold' : 'bg-zinc-900 text-zinc-400'
                        }`}
                      >
                        {preset}
                        {unitLabel}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            {!isCardio && (
              <div className="flex items-center justify-between rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2">
                <span className="text-xs text-zinc-400">세트 수</span>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      onClick={() => setSets(s)}
                      className={`w-8 h-7 rounded-lg text-xs font-bold ${
                        sets === s
                          ? profile.mode === 'bulk'
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'bg-rose-500 text-white'
                          : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={handleSaveWorkout}
              className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                profile.mode === 'bulk'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                  : 'bg-rose-500 hover:bg-rose-400 text-white'
              }`}
            >
              <Check className="w-4 h-4" /> {selectedDate}에 운동 추가
            </button>
          </div>
        ) : (
          <form onSubmit={handleSaveCalendarMeal} className="space-y-2.5">
            <div className="grid grid-cols-4 gap-1.5">
              {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((mt) => (
                <button
                  key={mt}
                  type="button"
                  onClick={() => setMealType(mt)}
                  className={`py-1.5 rounded-xl text-xs font-semibold ${
                    mealType === mt
                      ? profile.mode === 'bulk'
                        ? 'bg-emerald-500 text-zinc-950 font-bold'
                        : 'bg-rose-500 text-white font-bold'
                      : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
                  }`}
                >
                  {MEAL_LABELS[mt]}
                </button>
              ))}
            </div>

            {/* Quick favorites chips */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {favorites.slice(0, 5).map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  onClick={() => {
                    setMealName(fav.name);
                    setMealCal(String(fav.calories));
                    setMealCarbs(String(fav.carbs));
                    setMealProtein(String(fav.protein));
                    setMealFat(String(fav.fat));
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300 whitespace-nowrap shrink-0"
                >
                  ★ {fav.name}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              placeholder="음식 또는 간식명 입력"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-4 gap-1.5">
              <input
                type="number"
                inputMode="numeric"
                value={mealCal}
                onChange={(e) => setMealCal(e.target.value)}
                placeholder="kcal"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-xs"
              />
              <input
                type="number"
                inputMode="numeric"
                value={mealCarbs}
                onChange={(e) => setMealCarbs(e.target.value)}
                placeholder="탄(g)"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-xs"
              />
              <input
                type="number"
                inputMode="numeric"
                value={mealProtein}
                onChange={(e) => setMealProtein(e.target.value)}
                placeholder="단(g)"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-xs"
              />
              <input
                type="number"
                inputMode="numeric"
                value={mealFat}
                onChange={(e) => setMealFat(e.target.value)}
                placeholder="지(g)"
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-xs"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onOpenDietForDate(selectedDate)}
                className="px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1 shrink-0"
              >
                <Camera className="w-3.5 h-3.5" /> AI 사진
              </button>
              <button
                type="submit"
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                  profile.mode === 'bulk'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                    : 'bg-rose-500 hover:bg-rose-400 text-white'
                }`}
              >
                <Check className="w-4 h-4" /> {selectedDate}에 {MEAL_LABELS[mealType]} 저장
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
