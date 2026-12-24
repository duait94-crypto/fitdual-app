import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Minus, Trash2, Check, Flame, Scale, Utensils } from 'lucide-react';
import { DailyLog, ExerciseId, UserProfile, WorkoutEntry } from '../types';
import { CARDIO_EXERCISES, CORE_EXERCISES, getExerciseName, isCardioExercise, STAGE_LABELS } from '../data/exercises';
import { estimateWorkoutBurn, formatDateKey, sumDailyBurn, sumDailyMeals } from '../utils/calculations';
import { getModeTheme } from '../utils/theme';

interface Props {
  profile: UserProfile;
  logs: Record<string, DailyLog>;
  onAddWorkout: (date: string, entry: Omit<WorkoutEntry, 'id' | 'timestamp'>) => void;
  onDeleteWorkout: (date: string, workoutId: string) => void;
  onUpdateWeight: (date: string, weightKg: number) => void;
  onCompleteStageForDate: (date: string) => void;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export const CalendarTab: React.FC<Props> = ({
  profile,
  logs,
  onAddWorkout,
  onDeleteWorkout,
  onUpdateWeight,
  onCompleteStageForDate,
}) => {
  const theme = getModeTheme(profile.mode);
  const todayKey = formatDateKey(new Date());
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  // Quick workout logger state
  const [selectedEx, setSelectedEx] = useState<ExerciseId>('pushup');
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(16);
  const [fmReps, setFmReps] = useState(10);
  const [assistReps, setAssistReps] = useState(6);

  const selectedLog = logs[selectedDate];
  const [weightInput, setWeightInput] = useState(String(selectedLog?.weightKg ?? profile.currentWeightKg));

  const selectDateAndSync = (dateKey: string) => {
    setSelectedDate(dateKey);
    const w = logs[dateKey]?.weightKg ?? profile.currentWeightKg;
    setWeightInput(String(w));
  };

  const handleSelectExercise = (id: ExerciseId) => {
    setSelectedEx(id);
    const core = CORE_EXERCISES.find((e) => e.id === id);
    if (core) {
      const st = core.stages[profile.stage];
      setSets(st.sets);
      setReps(st.reps);
      if (id === 'pushup') {
        setFmReps(st.fmReps ?? 10);
        setAssistReps(st.assistReps ?? 4);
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

  const dayMealSum = sumDailyMeals(selectedLog);
  const dayBurnSum = sumDailyBurn(selectedLog);
  const isCardio = isCardioExercise(selectedEx);
  const unitLabel = selectedEx === 'plank' ? '초' : isCardio ? '분' : '회';

  return (
    <div className="p-4 space-y-4 pb-6">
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
            if (!cell.day || !cell.dateKey) return <div key={`empty-${idx}`} className="h-10" />;
            const log = logs[cell.dateKey];
            const hasWorkout = (log?.workouts.length ?? 0) > 0;
            const hasMeal = (log?.meals.length ?? 0) > 0;
            const isSelected = cell.dateKey === selectedDate;
            const isToday = cell.dateKey === todayKey;

            return (
              <button
                key={cell.dateKey}
                onClick={() => selectDateAndSync(cell.dateKey!)}
                className={`h-10 rounded-xl flex flex-col items-center justify-center relative transition ${
                  isSelected
                    ? profile.mode === 'bulk'
                      ? 'bg-emerald-500 text-zinc-950 font-bold'
                      : 'bg-rose-500 text-white font-bold'
                    : isToday
                    ? 'bg-zinc-800 text-zinc-100 font-semibold border border-zinc-600'
                    : 'text-zinc-300 hover:bg-zinc-800/60'
                }`}
              >
                <span className="text-xs leading-none">{cell.day}</span>
                <div className="flex items-center gap-0.5 mt-1">
                  {hasWorkout && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-zinc-950' : 'bg-emerald-400'}`} />
                  )}
                  {hasMeal && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-sky-400'}`} />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-center gap-4 mt-3 pt-2 border-t border-zinc-800 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" /> 운동 완료
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-sky-400" /> 식단 기록
          </span>
        </div>
      </div>

      {/* Selected Day Summary & Weight */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-bold text-zinc-100">{selectedDate} 기록</span>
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

        <div className="grid grid-cols-2 gap-2.5 mb-3">
          <div className="rounded-xl bg-zinc-950 p-2.5 flex items-center gap-2.5">
            <Flame className="w-4 h-4 text-orange-400 shrink-0" />
            <div>
              <div className="text-[10px] text-zinc-400">추정 소모</div>
              <div className="text-sm font-bold text-zinc-100">{dayBurnSum} kcal</div>
            </div>
          </div>
          <div className="rounded-xl bg-zinc-950 p-2.5 flex items-center gap-2.5">
            <Utensils className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <div className="text-[10px] text-zinc-400">식단 섭취</div>
              <div className="text-sm font-bold text-zinc-100">{dayMealSum.calories} kcal</div>
            </div>
          </div>
        </div>

        {/* Recorded workouts */}
        {selectedLog && selectedLog.workouts.length > 0 ? (
          <div className="space-y-1.5">
            {selectedLog.workouts.map((w) => (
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
            ))}
          </div>
        ) : (
          <div className="text-xs text-zinc-500 text-center py-3">이 날짜에 기록된 운동이 없습니다.</div>
        )}
      </div>

      {/* Easy Workout Logger */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-zinc-100">간편 운동 기록</h3>
          <button
            onClick={() => onCompleteStageForDate(selectedDate)}
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg ${theme.badgeClass}`}
          >
            {STAGE_LABELS[profile.stage].title} 목표치 그대로 완료
          </button>
        </div>

        {/* Exercise Selector Pills */}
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

        {/* Push-up Split Input (FM vs Assisted) */}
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

        {/* Sets Selector (for core exercises) */}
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
          <Check className="w-4 h-4" /> {selectedDate}에 기록 추가
        </button>
      </div>
    </div>
  );
};
