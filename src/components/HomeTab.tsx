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
  HeartPulse,
  RefreshCw,
  Clock,
  SlidersHorizontal,
  Pencil,
  Video,
} from 'lucide-react';
import {
  CardioExerciseId,
  CoreExerciseId,
  CustomExerciseTarget,
  CustomStageTargets,
  DailyLog,
  FastingState,
  HealthSyncData,
  NutritionTargets,
  RoutineStage,
  UserProfile,
  WorkoutEntry,
} from '../types';
import { CARDIO_EXERCISES, CORE_EXERCISES, getEffectiveStageTarget, STAGE_LABELS } from '../data/exercises';
import { estimateWorkoutBurn, sumDailyMeals } from '../utils/calculations';
import { getModeTheme } from '../utils/theme';
import { playTimerCompleteSignal } from '../utils/helpers';
import { openHealthConnectSettings, syncSamsungHealthToday } from '../utils/healthSync';

interface Props {
  profile: UserProfile;
  todayLog: DailyLog;
  targets: NutritionTargets;
  soundEnabled: boolean;
  fasting: FastingState;
  customStageTargets?: CustomStageTargets;
  onChangeStage: (stage: RoutineStage) => void;
  onUpdateCustomTarget: (stage: RoutineStage, exerciseId: CoreExerciseId, target: CustomExerciseTarget) => void;
  onResetCustomTarget: (stage: RoutineStage, exerciseId: CoreExerciseId) => void;
  onUpdateWater: (deltaMl: number) => void;
  onToggleSupplement: (suppId: string) => void;
  onAddWorkout: (entry: Omit<WorkoutEntry, 'id' | 'timestamp'>) => void;
  onCompleteStageAll: () => void;
  onOpenGuide: (exerciseId: CoreExerciseId) => void;
  onUpdateHealth: (data: HealthSyncData) => void;
  onUpdateFasting: (fasting: FastingState) => void;
  onOpenSupplementManager: () => void;
  onOpenAiCoach: () => void;
}

export const HomeTab: React.FC<Props> = ({
  profile,
  todayLog,
  targets,
  soundEnabled,
  fasting,
  customStageTargets,
  onChangeStage,
  onUpdateCustomTarget,
  onResetCustomTarget,
  onUpdateWater,
  onToggleSupplement,
  onAddWorkout,
  onCompleteStageAll,
  onOpenGuide,
  onUpdateHealth,
  onUpdateFasting,
  onOpenSupplementManager,
  onOpenAiCoach,
}) => {
  const theme = getModeTheme(profile.mode);
  const mealsSum = sumDailyMeals(todayLog);
  const calPercent = Math.min(100, Math.round((mealsSum.calories / targets.calories) * 100));
  const proteinPercent = Math.min(100, Math.round((mealsSum.protein / targets.protein) * 100));
  const carbsPercent = Math.min(100, Math.round((mealsSum.carbs / targets.carbs) * 100));
  const isOverCalories = profile.mode === 'diet' && mealsSum.calories > targets.calories;

  // Custom target inline editor state
  const [editingExId, setEditingExId] = useState<CoreExerciseId | null>(null);

  // Built-in Timer state (synced with user's custom plank seconds!)
  const plankEff = getEffectiveStageTarget('plank', profile.stage, customStageTargets);
  const plankDefaultSec = plankEff.reps;
  const [timerLabel, setTimerLabel] = useState('휴식 타이머');
  const [timerTotal, setTimerTotal] = useState(60);
  const [timerLeft, setTimerLeft] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerDoneBanner, setTimerDoneBanner] = useState(false);
  const intervalRef = useRef<number | null>(null);

  // Samsung Health Sync state
  const [syncingHealth, setSyncingHealth] = useState(false);
  const [healthMsg, setHealthMsg] = useState('');
  const [showManualHealth, setShowManualHealth] = useState(false);
  const [manualSteps, setManualSteps] = useState(String(todayLog.health?.steps ?? 6500));
  const [manualActiveKcal, setManualActiveKcal] = useState(String(todayLog.health?.activeCaloriesKcal ?? 280));
  const [manualExMins, setManualExMins] = useState(String(todayLog.health?.exerciseMinutes ?? 35));

  // Fasting ticker
  const [nowTs, setNowTs] = useState(() => Date.now());
  useEffect(() => {
    if (!fasting.active) return;
    const id = window.setInterval(() => setNowTs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, [fasting.active]);

  // Quick cardio state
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
    const eff = getEffectiveStageTarget(exerciseId, profile.stage, customStageTargets);
    onAddWorkout({
      exerciseId,
      sets: eff.sets,
      reps: eff.reps,
      fmReps: eff.fmReps,
      assistReps: eff.assistReps,
      estimatedBurnKcal: estimateWorkoutBurn(exerciseId, eff.sets, eff.reps),
    });
  };

  const handleAdjustCustom = (
    exId: CoreExerciseId,
    patch: Partial<CustomExerciseTarget>
  ) => {
    const current = getEffectiveStageTarget(exId, profile.stage, customStageTargets);
    const nextSets = Math.max(1, Math.min(10, patch.sets ?? current.sets));
    if (exId === 'pushup') {
      const nextFm = Math.max(0, patch.fmReps ?? current.fmReps ?? 8);
      const nextAssist = Math.max(0, patch.assistReps ?? current.assistReps ?? 4);
      onUpdateCustomTarget(profile.stage, exId, {
        sets: nextSets,
        reps: Math.max(1, nextFm + nextAssist),
        fmReps: nextFm,
        assistReps: nextAssist,
      });
    } else {
      const nextReps = Math.max(1, patch.reps ?? current.reps);
      onUpdateCustomTarget(profile.stage, exId, {
        sets: nextSets,
        reps: nextReps,
      });
    }
  };

  const handleQuickCardio = () => {
    onAddWorkout({
      exerciseId: selectedCardio,
      sets: 1,
      reps: cardioMins,
      estimatedBurnKcal: estimateWorkoutBurn(selectedCardio, 1, cardioMins),
    });
  };

  const handleSamsungSync = async () => {
    setSyncingHealth(true);
    setHealthMsg('');
    const res = await syncSamsungHealthToday();
    setSyncingHealth(false);
    setHealthMsg(res.message);
    if (res.ok && res.data) {
      onUpdateHealth(res.data);
    }
  };

  const handleManualHealthSave = () => {
    const steps = Math.max(0, Number(manualSteps) || 0);
    const active = Math.max(0, Number(manualActiveKcal) || 0);
    const mins = Math.max(0, Number(manualExMins) || 0);
    onUpdateHealth({
      steps,
      activeCaloriesKcal: active,
      totalCaloriesKcal: targets.bmr + active,
      exerciseMinutes: mins,
      syncedAt: new Date().toISOString(),
      source: 'manual',
    });
    setShowManualHealth(false);
    setHealthMsg('활동 데이터를 저장했습니다.');
  };

  const fastingElapsedMs =
    fasting.active && fasting.startedAt ? Math.max(0, nowTs - new Date(fasting.startedAt).getTime()) : 0;
  const fastingElapsedHrs = Math.floor(fastingElapsedMs / 3600000);
  const fastingElapsedMins = Math.floor((fastingElapsedMs % 3600000) / 60000);
  const fastingPct = Math.min(100, Math.round((fastingElapsedMs / (fasting.targetHours * 3600000)) * 100));

  return (
    <div className="p-4 space-y-4 pb-6">
      {/* 1. Samsung Health (TOP PRIORITY) */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-100">
            <HeartPulse className="w-4 h-4 text-emerald-400" /> 삼성 헬스 · 오늘 활동량
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowManualHealth((v) => !v)}
              className="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[10px] text-zinc-400"
            >
              직접입력
            </button>
            <button
              type="button"
              onClick={() => openHealthConnectSettings()}
              className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400"
              title="Health Connect 설정"
            >
              <SlidersHorizontal className="w-3 h-3" />
            </button>
            <button
              type="button"
              disabled={syncingHealth}
              onClick={handleSamsungSync}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${theme.accentSoftBg} ${theme.accentText}`}
            >
              <RefreshCw className={`w-3 h-3 ${syncingHealth ? 'animate-spin' : ''}`} /> 동기화
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 text-center">
          <div className="rounded-xl bg-zinc-950 p-2">
            <div className="text-[10px] text-zinc-400">걸음수</div>
            <div className="text-xs font-bold text-zinc-100 mt-0.5">
              {(todayLog.health?.steps ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl bg-zinc-950 p-2">
            <div className="text-[10px] text-zinc-400">활동 소모</div>
            <div className="text-xs font-bold text-orange-400 mt-0.5">
              {todayLog.health?.activeCaloriesKcal ?? 0}kcal
            </div>
          </div>
          <div className="rounded-xl bg-zinc-950 p-2">
            <div className="text-[10px] text-zinc-400">총 소모</div>
            <div className="text-xs font-bold text-sky-400 mt-0.5">
              {todayLog.health?.totalCaloriesKcal ?? 0}kcal
            </div>
          </div>
          <div className="rounded-xl bg-zinc-950 p-2">
            <div className="text-[10px] text-zinc-400">운동시간</div>
            <div className="text-xs font-bold text-emerald-400 mt-0.5">
              {todayLog.health?.exerciseMinutes ?? 0}분
            </div>
          </div>
        </div>

        {healthMsg && <div className="text-[11px] text-zinc-400 px-1">{healthMsg}</div>}

        {showManualHealth && (
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-2.5 space-y-2">
            <div className="text-[10px] text-zinc-400">
              삼성 헬스 앱 → 설정 → Health Connect를 켜두면 자동 연동됩니다. (수동 입력도 가능)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="number"
                value={manualSteps}
                onChange={(e) => setManualSteps(e.target.value)}
                placeholder="걸음수"
                className="rounded-lg bg-zinc-900 border border-zinc-800 px-2 py-1 text-xs"
              />
              <input
                type="number"
                value={manualActiveKcal}
                onChange={(e) => setManualActiveKcal(e.target.value)}
                placeholder="활동 kcal"
                className="rounded-lg bg-zinc-900 border border-zinc-800 px-2 py-1 text-xs"
              />
              <input
                type="number"
                value={manualExMins}
                onChange={(e) => setManualExMins(e.target.value)}
                placeholder="운동(분)"
                className="rounded-lg bg-zinc-900 border border-zinc-800 px-2 py-1 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={handleManualHealthSave}
              className="w-full py-1.5 rounded-lg bg-zinc-800 text-zinc-100 text-xs font-bold"
            >
              활동 데이터 적용
            </button>
          </div>
        )}
      </div>

      {/* 2. Bodyweight Routine with Custom Reps/Seconds/Sets (TOP PRIORITY) */}
      <div className={`rounded-3xl bg-zinc-900 border p-4 ${theme.accentBorder}`}>
        {/* AI Camera 1:1 Fitness Manager Banner CTA */}
        <button
          type="button"
          onClick={onOpenAiCoach}
          className={`w-full mb-3.5 py-3 px-3.5 rounded-2xl flex items-center justify-between shadow-lg transition active:scale-[0.99] ${
            profile.mode === 'bulk'
              ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-zinc-950'
              : 'bg-gradient-to-r from-rose-500 to-purple-500 text-white'
          }`}
        >
          <div className="flex items-center gap-2.5 text-left">
            <div className="w-9 h-9 rounded-xl bg-black/20 flex items-center justify-center shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold leading-tight">AI 카메라 1:1 운동 파트너</div>
              <div className="text-[10px] opacity-90 mt-0.5">실시간 자세 인식 · 자동 카운트 · 한국어 음성 코칭</div>
            </div>
          </div>
          <span className="text-xs font-extrabold px-2.5 py-1 rounded-xl bg-black/20 shrink-0">시작 →</span>
        </button>

        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-sm font-bold text-zinc-100">오늘의 맨몸운동 루틴 (월·수·금)</h2>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              종목별 ✏️ 수정 시 내 커스텀 목표가 다음 운동일에도 자동 유지됩니다
            </p>
          </div>
          <span className={`text-xs font-bold px-2.5 py-1 rounded-xl shrink-0 ${theme.badgeClass}`}>
            {completedCoreCount}/6 완료
          </span>
        </div>

        {/* Stage Switcher (1~3단계 점진 기준) */}
        <div className="grid grid-cols-3 gap-1.5 my-3">
          {([1, 2, 3] as RoutineStage[]).map((s) => (
            <button
              key={s}
              onClick={() => {
                onChangeStage(s);
                setEditingExId(null);
              }}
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

        {/* 6 Exercises List with Inline Customizer */}
        <div className="space-y-2">
          {CORE_EXERCISES.map((ex) => {
            const baseSt = ex.stages[profile.stage];
            const eff = getEffectiveStageTarget(ex.id, profile.stage, customStageTargets);
            const done = completedCoreIds.has(ex.id);
            const isEditing = editingExId === ex.id;
            const stepAmt = ex.id === 'plank' ? 5 : 1;

            return (
              <div
                key={ex.id}
                className={`rounded-xl border transition ${
                  done ? 'bg-zinc-950/60 border-zinc-800/60' : 'bg-zinc-950 border-zinc-800'
                }`}
              >
                <div className="flex items-center justify-between p-2.5">
                  <div className="min-w-0 flex-1 pr-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-xs font-bold ${done ? 'line-through text-zinc-500' : 'text-zinc-100'}`}>
                        {ex.name}
                      </span>
                      {eff.isCustom && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold">
                          커스텀
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenGuide(ex.id)}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 hover:text-white"
                      >
                        자세·영상
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingExId(isEditing ? null : ex.id)}
                        className={`p-1 rounded ${
                          isEditing ? 'bg-sky-500 text-zinc-950' : 'bg-zinc-800/80 text-zinc-400 hover:text-white'
                        }`}
                        title="개수/시간·세트 커스텀"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="text-[11px] text-zinc-300 font-medium mt-0.5">
                      {eff.label}
                      {eff.isCustom && (
                        <span className="text-[10px] text-zinc-500 ml-1.5">(기준: {baseSt.reps}{baseSt.unit})</span>
                      )}
                    </div>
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

                {/* Inline Custom Target Editor */}
                {isEditing && (
                  <div className="px-2.5 pb-2.5 pt-1 border-t border-zinc-800/80 space-y-2 text-[11px]">
                    {ex.id === 'pushup' ? (
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="rounded-lg bg-zinc-900 p-1.5 text-center">
                          <div className="text-[10px] text-emerald-400 mb-1">FM 정자세</div>
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => handleAdjustCustom(ex.id, { fmReps: Math.max(0, (eff.fmReps ?? 8) - 1) })}
                              className="p-1 rounded bg-zinc-800"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-bold">{eff.fmReps ?? 8}</span>
                            <button
                              type="button"
                              onClick={() => handleAdjustCustom(ex.id, { fmReps: (eff.fmReps ?? 8) + 1 })}
                              className="p-1 rounded bg-zinc-800"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="rounded-lg bg-zinc-900 p-1.5 text-center">
                          <div className="text-[10px] text-amber-400 mb-1">보조</div>
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => handleAdjustCustom(ex.id, { assistReps: Math.max(0, (eff.assistReps ?? 4) - 1) })}
                              className="p-1 rounded bg-zinc-800"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-bold">{eff.assistReps ?? 4}</span>
                            <button
                              type="button"
                              onClick={() => handleAdjustCustom(ex.id, { assistReps: (eff.assistReps ?? 4) + 1 })}
                              className="p-1 rounded bg-zinc-800"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="rounded-lg bg-zinc-900 p-1.5 text-center">
                          <div className="text-[10px] text-sky-400 mb-1">세트</div>
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => handleAdjustCustom(ex.id, { sets: Math.max(1, eff.sets - 1) })}
                              className="p-1 rounded bg-zinc-800"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-bold">{eff.sets}</span>
                            <button
                              type="button"
                              onClick={() => handleAdjustCustom(ex.id, { sets: eff.sets + 1 })}
                              className="p-1 rounded bg-zinc-800"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-lg bg-zinc-900 p-1.5 flex items-center justify-between">
                          <span className="text-zinc-400 pl-1">{ex.unit === '초' ? '지속시간' : '목표 개수'}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAdjustCustom(ex.id, { reps: Math.max(stepAmt, eff.reps - stepAmt) })}
                              className="p-1 rounded bg-zinc-800"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-bold min-w-[34px] text-center">
                              {eff.reps}
                              {ex.unit}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustCustom(ex.id, { reps: eff.reps + stepAmt })}
                              className="p-1 rounded bg-zinc-800"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="rounded-lg bg-zinc-900 p-1.5 flex items-center justify-between">
                          <span className="text-zinc-400 pl-1">세트 수</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAdjustCustom(ex.id, { sets: Math.max(1, eff.sets - 1) })}
                              className="p-1 rounded bg-zinc-800"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-bold min-w-[26px] text-center">{eff.sets}세트</span>
                            <button
                              type="button"
                              onClick={() => handleAdjustCustom(ex.id, { sets: eff.sets + 1 })}
                              className="p-1 rounded bg-zinc-800"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-0.5">
                      <button
                        type="button"
                        onClick={() => onResetCustomTarget(profile.stage, ex.id)}
                        className="text-[10px] text-zinc-400 hover:text-zinc-200 underline"
                      >
                        {STAGE_LABELS[profile.stage].title} 기본값({baseSt.reps}{baseSt.unit}×{baseSt.sets})으로 복원
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingExId(null)}
                        className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-100 font-bold text-[10px]"
                      >
                        닫기 (자동 저장됨)
                      </button>
                    </div>
                  </div>
                )}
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
          <Zap className="w-4 h-4" /> {STAGE_LABELS[profile.stage].title} 6종목 내 목표치 원터치 완료
        </button>
      </div>

      {/* 3. Built-in Timer (Plank & Rest — right below Routine!) */}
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

      {/* 4. Mode & Calorie Summary Card */}
      <div className={`rounded-3xl p-4 border bg-zinc-900/90 ${isOverCalories ? 'border-red-500/60' : 'border-zinc-800'}`}>
        <div className="flex items-center justify-between mb-2">
          <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${theme.badgeClass}`}>
            {theme.label} · {profile.name}
          </span>
          <span className="text-xs text-zinc-400">
            현재 <strong className="text-zinc-100">{profile.currentWeightKg}kg</strong> → 목표{' '}
            <strong className={theme.accentText}>{profile.targetWeightKg}kg</strong>
          </span>
        </div>

        <div className={`text-sm font-semibold mb-3 ${isOverCalories ? 'text-red-400' : theme.accentText}`}>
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-zinc-400">단백질</span>
                <span className="text-zinc-200 font-medium">
                  {mealsSum.protein} / {targets.protein}g
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${proteinPercent}%` }} />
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
                <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${carbsPercent}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Diet Mode Extra Quick Cardio & Stretching */}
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

      {/* 6. Water & Supplements */}
      <div className="grid grid-cols-2 gap-3">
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

        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <div className={`flex items-center gap-1 text-xs font-semibold ${theme.accentText}`}>
              <Pill className="w-3.5 h-3.5" /> 영양제·약
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-zinc-500">
                {todayLog.supplements.filter((s) => s.taken).length}/{todayLog.supplements.length}
              </span>
              <button
                type="button"
                onClick={onOpenSupplementManager}
                className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 hover:text-white font-semibold"
              >
                관리
              </button>
            </div>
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

      {/* 7. Intermittent Fasting Timer */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-200">
            <Clock className="w-4 h-4 text-purple-400" /> 공복 · 간헐적 단식 타이머
          </div>
          <div className="flex gap-1">
            {([12, 14, 16, 18] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => onUpdateFasting({ ...fasting, targetHours: h })}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                  fasting.targetHours === h ? 'bg-purple-500 text-white' : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
                }`}
              >
                {h}h
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-zinc-100">
              {fasting.active
                ? `${fastingElapsedHrs}시간 ${fastingElapsedMins}분 공복 중 (${fastingPct}%)`
                : `목표 ${fasting.targetHours}시간 단식 대기 중`}
            </div>
            <div className="text-[11px] text-zinc-400">
              {fasting.active ? '물·블랙커피·차는 자유롭게 섭취 가능' : '마지막 식사 후 시작 버튼을 눌러주세요'}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateFasting(
                fasting.active
                  ? { ...fasting, active: false, startedAt: undefined }
                  : { ...fasting, active: true, startedAt: new Date().toISOString() }
              )
            }
            className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
              fasting.active ? 'bg-zinc-800 text-zinc-200' : 'bg-purple-500 text-white'
            }`}
          >
            {fasting.active ? '공복 종료' : '단식 시작'}
          </button>
        </div>

        {fasting.active && (
          <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-purple-500 to-rose-400" style={{ width: `${fastingPct}%` }} />
          </div>
        )}
      </div>
    </div>
  );
};
