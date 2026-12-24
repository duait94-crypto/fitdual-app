import React, { useEffect, useRef, useState } from 'react';
import {
  Droplets,
  Pill,
  Timer,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Circle,
  Zap,
  Flame,
  Footprints,
  Plus,
  Minus,
} from 'lucide-react';
import { CardioExerciseId, CoreExerciseId, DailyLog, NutritionTargets, RoutineStage, UserProfile, WorkoutEntry } from '../types';
import { CARDIO_EXERCISES, CORE_EXERCISES, STAGE_LABELS } from '../data/exercises';
import { estimateWorkoutBurn, sumDailyMeals } from '../utils/calculations';
import { getModeTheme } from '../utils/theme';
import { playTimerCompleteSignal } from '../utils/helpers';

interface Props {
  profile: UserProfile;
  todayLog: DailyLog;
  targets: NutritionTargets;
  soundEnabled: boolean;
  onChangeStage: (stage: RoutineStage) => void;
  onUpdateWater: (deltaMl: number) => void;
  onToggleSupplement: (suppId: string) => void;
  onAddWorkout: (entry: Omit<WorkoutEntry, 'id' | 'timestamp'>) => void;
  onCompleteStageAll: () => void;
  onOpenGuide: (exerciseId: CoreExerciseId) => void;
}

export const HomeTab: React.FC<Props> = ({
  profile,
  todayLog,
  targets,
  soundEnabled,
  onChangeStage,
  onUpdateWater,
  onToggleSupplement,
  onAddWorkout,
  onCompleteStageAll,
  onOpenGuide,
}) => {
  const theme = getModeTheme(profile.mode);
  const mealsSum = sumDailyMeals(todayLog);
  const calPercent = Math.min(100, Math.round((mealsSum.calories / targets.calories) * 100));
  const proteinPercent = Math.min(100, Math.round((mealsSum.protein / targets.protein) * 100));
  const carbsPercent = Math.min(100, Math.round((mealsSum.carbs / targets.carbs) * 100));
  const isOverCalories = profile.mode === 'diet' && mealsSum.calories > targets.calories;

  // Built-in Timer state
  const plankDefaultSec = CORE_EXERCISES.find((e) => e.id === 'plank')!.stages[profile.stage].reps;
  const [timerLabel, setTimerLabel] = useState('휴식 타이머');
  const [timerTotal, setTimerTotal] = useState(60);
  const [timerLeft, setTimerLeft] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerDoneBanner, setTimerDoneBanner] = useState(false);
  const intervalRef = useRef<number | null>(null);

  // Quick cardio modal/inline state
  const [selectedCardio, setSelectedCardio] = useState<CardioExerciseId>('walking');
  const [cardioMins, setCardioMins] = useState(30);

  useEffect(() => {
    if (!timerRunning) {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = window.setInterval(() => {
      setTimerLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalRef.current!);
          setTimerRunning(false);
          setTimerDoneBanner(true);
          playTimerCompleteSignal(soundEnabled);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [timerRunning, soundEnabled]);

  const startPresetTimer = (seconds: number, label: string) => {
    setTimerDoneBanner(false);
    setTimerLabel(label);
    setTimerTotal(seconds);
    setTimerLeft(seconds);
    setTimerRunning(true);
  };

  const formatSec = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const completedCoreIds = new Set(todayLog.workouts.map((w) => w.exerciseId));
  const completedCoreCount = CORE_EXERCISES.filter((e) => completedCoreIds.has(e.id)).length;

  const weightDiff = Number((profile.currentWeightKg - profile.targetWeightKg).toFixed(1));
  const remainingKcal = targets.calories - mealsSum.calories;

  const handleQuickCompleteExercise = (exerciseId: CoreExerciseId) => {
    const def = CORE_EXERCISES.find((e) => e.id === exerciseId)!;
    const st = def.stages[profile.stage];
    onAddWorkout({
      exerciseId,
      sets: st.sets,
      reps: st.reps,
      fmReps: st.fmReps,
      assistReps: st.assistReps,
      estimatedBurnKcal: estimateWorkoutBurn(exerciseId, st.sets, st.reps),
    });
  };

  const handleQuickCardio = () => {
    onAddWorkout({
      exerciseId: selectedCardio,
      sets: 1,
      reps: cardioMins,
      estimatedBurnKcal: estimateWorkoutBurn(selectedCardio, 1, cardioMins),
    });
  };

  return (
    <div className="p-4 space-y-4 pb-6">
      {/* Mode Summary Card */}
      <div className={`rounded-3xl p-4 border bg-zinc-900/90 ${isOverCalories ? 'border-red-500/60' : theme.accentBorder}`}>
        <div className="flex items-center justify-between mb-2">
          <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${theme.badgeClass}`}>
            {theme.label} · {profile.name}
          </span>
          <span className="text-xs text-zinc-400">
            현재 <strong className="text-zinc-100">{profile.currentWeightKg}kg</strong> → 목표{' '}
            <strong className={theme.accentText}>{profile.targetWeightKg}kg</strong>
          </span>
        </div>

        {/* Dynamic Feedback Banner */}
        <div
          className={`text-sm font-semibold mb-3 ${
            isOverCalories ? 'text-red-400' : theme.accentText
          }`}
        >
          {profile.mode === 'bulk' ? (
            remainingKcal > 0 ? (
              <>오늘 목표 칼로리까지 {remainingKcal.toLocaleString()} kcal 더 채워야 해요!</>
            ) : (
              <>오늘 벌크업 목표 칼로리 달성 완료! 근성장 진행 중 💪</>
            )
          ) : isOverCalories ? (
            <>목표 칼로리를 {Math.abs(remainingKcal).toLocaleString()} kcal 초과했어요! 유산소로 조절해 보세요.</>
          ) : (
            <>
              목표 체중까지 {weightDiff > 0 ? `-${weightDiff.toFixed(1)}` : '0.0'} kg 남았어요! (잔여{' '}
              {remainingKcal.toLocaleString()} kcal)
            </>
          )}
        </div>

        {/* Calorie Bar */}
        <div className="space-y-2.5">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-zinc-300 font-medium">칼로리</span>
              <span className={isOverCalories ? 'text-red-400 font-bold' : 'text-zinc-200 font-semibold'}>
                {mealsSum.calories.toLocaleString()} / {targets.calories.toLocaleString()} kcal
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isOverCalories ? 'bg-gradient-to-r from-orange-500 to-red-500' : theme.barColor
                }`}
                style={{ width: `${calPercent}%` }}
              />
            </div>
          </div>

          {/* Protein & Carbs mini bars */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-zinc-400">단백질</span>
                <span className="text-zinc-200 font-medium">
                  {mealsSum.protein} / {targets.protein}g
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all"
                  style={{ width: `${proteinPercent}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-zinc-400">{profile.mode === 'bulk' ? '탄수화물 (강조)' : '탄수화물'}</span>
                <span className="text-zinc-200 font-medium">
                  {mealsSum.carbs} / {targets.carbs}g
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-400 transition-all"
                  style={{ width: `${carbsPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Water & Supplements */}
      <div className="grid grid-cols-2 gap-3">
        {/* Water */}
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-sky-400 text-xs font-semibold">
              <Droplets className="w-4 h-4" /> 수분 섭취
            </div>
            <span className="text-[11px] text-zinc-500">목표 2.5L</span>
          </div>
          <div className="my-2">
            <span className="text-xl font-bold text-zinc-100">{(todayLog.waterMl / 1000).toFixed(2)}</span>
            <span className="text-xs text-zinc-400 ml-1">L ({todayLog.waterMl}ml)</span>
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => onUpdateWater(-250)}
              className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs"
              aria-label="물 250ml 빼기"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onUpdateWater(250)}
              className="flex-1 py-1.5 rounded-xl bg-sky-500/20 border border-sky-500/40 text-sky-300 text-xs font-semibold hover:bg-sky-500/30 flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> 250ml
            </button>
          </div>
        </div>

        {/* Supplements */}
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <div className={`flex items-center gap-1.5 text-xs font-semibold ${theme.accentText}`}>
              <Pill className="w-4 h-4" /> 영양제
            </div>
            <span className="text-[11px] text-zinc-500">
              {todayLog.supplements.filter((s) => s.taken).length}/{todayLog.supplements.length}
            </span>
          </div>
          <div className="space-y-1.5">
            {todayLog.supplements.map((s) => (
              <button
                key={s.id}
                onClick={() => onToggleSupplement(s.id)}
                className={`w-full flex items-center justify-between px-2 py-1 rounded-lg text-[11px] transition ${
                  s.taken
                    ? 'bg-zinc-800/90 text-zinc-400 line-through'
                    : 'bg-zinc-950/70 text-zinc-200 hover:bg-zinc-800/50'
                }`}
              >
                <span className="truncate">{s.name}</span>
                {s.taken ? (
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${theme.accentText}`} />
                ) : (
                  <Circle className="w-3.5 h-3.5 shrink-0 text-zinc-600" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Diet Mode Extra Quick Cardio & Stretching */}
      {profile.mode === 'diet' && (
        <div className="rounded-2xl bg-gradient-to-br from-rose-500/12 to-purple-500/12 border border-rose-500/30 p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300">
              <Footprints className="w-4 h-4" /> 유산소 · 스트레칭 빠른 기록
            </div>
            <span className="text-[11px] text-zinc-400">
              예상 -{estimateWorkoutBurn(selectedCardio, 1, cardioMins)} kcal
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5 mb-2.5">
            {CARDIO_EXERCISES.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setSelectedCardio(c.id);
                  setCardioMins(c.presets[1]);
                }}
                className={`py-1.5 rounded-xl text-xs font-medium transition ${
                  selectedCardio === c.id
                    ? 'bg-rose-500 text-white font-bold'
                    : 'bg-zinc-900/90 text-zinc-300 border border-zinc-800'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-zinc-900 rounded-xl border border-zinc-800 p-1">
              <button
                onClick={() => setCardioMins((m) => Math.max(5, m - 5))}
                className="p-1.5 text-zinc-300 hover:text-white"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-2.5 text-xs font-bold text-zinc-100">{cardioMins}분</span>
              <button
                onClick={() => setCardioMins((m) => Math.min(180, m + 5))}
                className="p-1.5 text-zinc-300 hover:text-white"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              onClick={handleQuickCardio}
              className="flex-1 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center justify-center gap-1"
            >
              <Flame className="w-3.5 h-3.5" /> 기록 추가
            </button>
          </div>
        </div>
      )}

      {/* Built-in Timer (Plank & Rest) */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
            <Timer className={`w-4 h-4 ${theme.accentText}`} /> 내장 타이머 · {timerLabel}
          </div>
          {timerDoneBanner && (
            <span className="text-[11px] font-bold text-amber-400 animate-pulse">완료! 진동/알림</span>
          )}
        </div>

        <div className="flex items-center justify-between my-2">
          <div className="text-3xl font-mono font-bold tracking-wider text-zinc-100">{formatSec(timerLeft)}</div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setTimerDoneBanner(false);
                if (timerLeft === 0) setTimerLeft(timerTotal);
                setTimerRunning((r) => !r);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                timerRunning
                  ? 'bg-amber-500 text-zinc-950'
                  : profile.mode === 'bulk'
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-rose-500 text-white'
              }`}
            >
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {timerRunning ? '일시정지' : '시작'}
            </button>
            <button
              onClick={() => {
                setTimerRunning(false);
                setTimerDoneBanner(false);
                setTimerLeft(timerTotal);
              }}
              className="p-2 rounded-xl bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
              aria-label="타이머 초기화"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 mt-3">
          <button
            onClick={() => startPresetTimer(plankDefaultSec, `플랭크 (${plankDefaultSec}초)`)}
            className={`py-1.5 rounded-xl text-[11px] font-semibold border ${theme.accentSoftBg} ${theme.accentBorder} ${theme.accentText}`}
          >
            플랭크 {plankDefaultSec}s
          </button>
          <button
            onClick={() => startPresetTimer(30, '종목 휴식 30초')}
            className="py-1.5 rounded-xl text-[11px] font-medium bg-zinc-950 border border-zinc-800 text-zinc-300 hover:border-zinc-700"
          >
            휴식 30초
          </button>
          <button
            onClick={() => startPresetTimer(60, '종목 휴식 60초')}
            className="py-1.5 rounded-xl text-[11px] font-medium bg-zinc-950 border border-zinc-800 text-zinc-300 hover:border-zinc-700"
          >
            휴식 60초
          </button>
          <button
            onClick={() => startPresetTimer(120, '세트 휴식 2분')}
            className="py-1.5 rounded-xl text-[11px] font-medium bg-zinc-950 border border-zinc-800 text-zinc-300 hover:border-zinc-700"
          >
            세트 2분
          </button>
        </div>
      </div>

      {/* Bodyweight Routine (Mon/Wed/Fri, 3 Stages) */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-sm font-bold text-zinc-100">맨몸운동 루틴 (월·수·금)</h2>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              전부 3세트 · 종목 간 30~60초 · 세트 후 2분 휴식
            </p>
          </div>
          <span className={`text-xs font-bold px-2.5 py-1 rounded-xl ${theme.badgeClass}`}>
            {completedCoreCount}/6 완료
          </span>
        </div>

        {/* Stage Switcher */}
        <div className="grid grid-cols-3 gap-1.5 my-3">
          {([1, 2, 3] as RoutineStage[]).map((s) => (
            <button
              key={s}
              onClick={() => onChangeStage(s)}
              className={`py-1.5 px-2 rounded-xl text-center border transition ${
                profile.stage === s
                  ? `${theme.accentSoftBg} ${theme.accentBorder} ${theme.accentText} font-bold`
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              }`}
            >
              <div className="text-xs">{STAGE_LABELS[s].title}</div>
              <div className="text-[10px] opacity-75">{s === 1 ? '1~2주차' : s === 2 ? '3~4주차' : '5~6주차'}</div>
            </button>
          ))}
        </div>

        {/* 6 Exercises List */}
        <div className="space-y-2">
          {CORE_EXERCISES.map((ex) => {
            const st = ex.stages[profile.stage];
            const done = completedCoreIds.has(ex.id);
            return (
              <div
                key={ex.id}
                className={`flex items-center justify-between p-2.5 rounded-xl border transition ${
                  done
                    ? 'bg-zinc-950/60 border-zinc-800/60 opacity-80'
                    : 'bg-zinc-950 border-zinc-800'
                }`}
              >
                <div className="min-w-0 flex-1 pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-xs font-bold ${done ? 'line-through text-zinc-500' : 'text-zinc-100'}`}>
                      {ex.name}
                    </span>
                    <button
                      onClick={() => onOpenGuide(ex.id)}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 hover:text-zinc-200"
                    >
                      자세
                    </button>
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">{st.label}</div>
                </div>
                <button
                  onClick={() => handleQuickCompleteExercise(ex.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold shrink-0 flex items-center gap-1 transition ${
                    done
                      ? 'bg-zinc-800 text-zinc-300'
                      : profile.mode === 'bulk'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {done ? '추가' : '완료'}
                </button>
              </div>
            );
          })}
        </div>

        <button
          onClick={onCompleteStageAll}
          className={`w-full mt-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            profile.mode === 'bulk'
              ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-zinc-950'
              : 'bg-gradient-to-r from-rose-500 to-purple-500 text-white'
          }`}
        >
          <Zap className="w-4 h-4" /> {STAGE_LABELS[profile.stage].title} 6종목 목표치 원터치 완료
        </button>
      </div>
    </div>
  );
};
