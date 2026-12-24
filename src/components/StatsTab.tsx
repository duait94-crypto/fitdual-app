import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import { Award, Flame, TrendingUp, Scale } from 'lucide-react';
import { DailyLog, NutritionTargets, UserProfile } from '../types';
import {
  addDays,
  formatDateKey,
  getConsecutiveWorkoutWeeks,
  getWeeklyWorkoutCount,
  sumDailyMeals,
} from '../utils/calculations';
import { getModeTheme } from '../utils/theme';

interface Props {
  profile: UserProfile;
  logs: Record<string, DailyLog>;
  targets: NutritionTargets;
  onUpdateTodayWeight: (weightKg: number) => void;
}

export const StatsTab: React.FC<Props> = ({ profile, logs, targets, onUpdateTodayWeight }) => {
  const theme = getModeTheme(profile.mode);
  const [range, setRange] = useState<'week' | 'month'>('week');
  const [quickWeight, setQuickWeight] = useState(String(profile.currentWeightKg));

  const todayKey = formatDateKey(new Date());
  const weeklyCount = getWeeklyWorkoutCount(logs);
  const streakWeeks = getConsecutiveWorkoutWeeks(logs);

  const daysCount = range === 'week' ? 7 : 21;

  const seriesData = useMemo(() => {
    const arr = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      const dateKey = addDays(todayKey, -i);
      const log = logs[dateKey];
      const mealSum = sumDailyMeals(log);
      const volume = (log?.workouts ?? []).reduce((acc, w) => acc + w.sets * w.reps, 0);

      // Push-up FM ratio
      const pushups = (log?.workouts ?? []).filter((w) => w.exerciseId === 'pushup');
      let fmRatio: number | null = null;
      if (pushups.length > 0) {
        const fmSum = pushups.reduce((a, w) => a + (w.fmReps ?? w.reps) * w.sets, 0);
        const totalSum = pushups.reduce((a, w) => a + w.reps * w.sets, 0);
        if (totalSum > 0) fmRatio = Math.round((fmSum / totalSum) * 100);
      }

      arr.push({
        label: dateKey.slice(5), // MM-DD
        weight: log?.weightKg ?? null,
        volume,
        fmRatio,
        calories: mealSum.calories,
        targetCal: targets.calories,
      });
    }
    return arr;
  }, [daysCount, logs, todayKey, targets.calories]);

  const weightPoints = seriesData.filter((d) => d.weight !== null);
  const fmPoints = seriesData.filter((d) => d.fmRatio !== null);

  // BMI & Estimated Goal Achievement
  const heightM = profile.heightCm / 100;
  const bmi = Number((profile.currentWeightKg / (heightM * heightM)).toFixed(1));
  const bmiLabel = bmi < 18.5 ? '저체중' : bmi < 23 ? '정상' : bmi < 25 ? '과체중' : '비만';
  const remainingKg = Math.abs(profile.targetWeightKg - profile.currentWeightKg);
  const weeklyKgPace = profile.mode === 'bulk' ? 0.32 : 0.36; // ~350-400kcal/day theoretical pace
  const estWeeks = remainingKg > 0.1 ? Math.ceil(remainingKg / weeklyKgPace) : 0;

  return (
    <div className="p-4 space-y-4 pb-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3 text-center">
          <Award className={`w-4 h-4 mx-auto mb-1 ${theme.accentText}`} />
          <div className="text-[10px] text-zinc-400">이번 주 운동</div>
          <div className="text-base font-bold text-zinc-100 mt-0.5">{Math.min(weeklyCount, 3)} / 3회</div>
        </div>
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3 text-center">
          <Flame className="w-4 h-4 mx-auto mb-1 text-orange-400" />
          <div className="text-[10px] text-zinc-400">연속 운동</div>
          <div className="text-base font-bold text-zinc-100 mt-0.5">{streakWeeks}주 연속</div>
        </div>
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3 text-center">
          <TrendingUp className="w-4 h-4 mx-auto mb-1 text-sky-400" />
          <div className="text-[10px] text-zinc-400">목표 체중</div>
          <div className="text-base font-bold text-zinc-100 mt-0.5">{profile.targetWeightKg}kg</div>
        </div>
      </div>

      {/* BMI & Goal ETA Card */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3">
          <div className="text-[10px] text-zinc-400">현재 BMI 지수</div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-lg font-bold text-zinc-100">{bmi}</span>
            <span className={`text-[11px] font-semibold ${theme.accentText}`}>{bmiLabel}</span>
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">표준 범위 18.5 ~ 22.9</div>
        </div>
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3">
          <div className="text-[10px] text-zinc-400">목표 체중 예상 도달</div>
          <div className="text-lg font-bold text-zinc-100 mt-1">
            {estWeeks > 0 ? `약 ${estWeeks}주` : '목표 달성! 🎉'}
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5">
            잔여 {remainingKg.toFixed(1)}kg ({profile.mode === 'bulk' ? '+350' : '-400'}kcal 기준)
          </div>
        </div>
      </div>

      {/* Quick Weight Update + Range Toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-1.5">
          <Scale className="w-3.5 h-3.5 text-zinc-400" />
          <input
            type="number"
            step="0.1"
            value={quickWeight}
            onChange={(e) => setQuickWeight(e.target.value)}
            className="w-14 bg-transparent text-xs font-semibold text-zinc-100 focus:outline-none text-right"
          />
          <span className="text-[11px] text-zinc-400">kg</span>
          <button
            onClick={() => {
              const v = Number(quickWeight);
              if (v > 20 && v < 250) onUpdateTodayWeight(v);
            }}
            className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${theme.accentSoftBg} ${theme.accentText}`}
          >
            기록
          </button>
        </div>

        <div className="flex bg-zinc-900 border border-zinc-800 rounded-xl p-0.5">
          {(['week', 'month'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                range === r
                  ? profile.mode === 'bulk'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'bg-rose-500 text-white'
                  : 'text-zinc-400'
              }`}
            >
              {r === 'week' ? '주간' : '월간'}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Weight Trend Chart */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-bold text-zinc-200">체중 추이 (kg)</h3>
          <span className="text-[11px] text-zinc-400">점선: 목표 {profile.targetWeightKg}kg</span>
        </div>
        <div className="h-44 w-full">
          {weightPoints.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={seriesData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="label" tick={{ fill: '#71717a', fontSize: 10 }} />
                <YAxis domain={['auto', 'auto']} tick={{ fill: '#71717a', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#18181b', borderColor: '#3f3f46', borderRadius: 12, fontSize: 11 }}
                />
                <ReferenceLine
                  y={profile.targetWeightKg}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  label={{ value: '목표', fill: '#f59e0b', fontSize: 10, position: 'insideTopRight' }}
                />
                <Line
                  type="monotone"
                  dataKey="weight"
                  name="체중(kg)"
                  stroke={theme.chartPrimary}
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: theme.chartPrimary }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-zinc-500">
              체중을 기록하면 추이 그래프가 표시됩니다.
            </div>
          )}
        </div>
      </div>

      {/* 2. Workout Volume Bar Chart */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-bold text-zinc-200">운동 볼륨 (총 횟수·초·분 합계)</h3>
          <span className="text-[11px] text-zinc-400">{range === 'week' ? '최근 7일' : '최근 21일'}</span>
        </div>
        <div className="h-40 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={seriesData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="label" tick={{ fill: '#71717a', fontSize: 10 }} />
              <YAxis tick={{ fill: '#71717a', fontSize: 10 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#18181b', borderColor: '#3f3f46', borderRadius: 12, fontSize: 11 }}
              />
              <Bar dataKey="volume" name="운동 볼륨" fill={theme.chartSecondary} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 3. Push-up FM Ratio Growth */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-bold text-zinc-200">푸쉬업 FM 정자세 비율 성장 (%)</h3>
          <span className="text-[11px] text-zinc-400">목표 100%</span>
        </div>
        <div className="h-40 w-full">
          {fmPoints.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={fmPoints} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="label" tick={{ fill: '#71717a', fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#71717a', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#18181b', borderColor: '#3f3f46', borderRadius: 12, fontSize: 11 }}
                />
                <Line
                  type="monotone"
                  dataKey="fmRatio"
                  name="FM 비율(%)"
                  stroke="#34d399"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#34d399' }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-zinc-500">
              푸쉬업 기록이 쌓이면 FM 비율 성장 추이가 표시됩니다.
            </div>
          )}
        </div>
      </div>

      {/* 4. Daily Intake vs Target Calories */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-bold text-zinc-200">일별 섭취 vs 목표 칼로리</h3>
          <span className="text-[11px] text-zinc-400">기준선 {targets.calories.toLocaleString()}kcal</span>
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={seriesData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="label" tick={{ fill: '#71717a', fontSize: 10 }} />
              <YAxis tick={{ fill: '#71717a', fontSize: 10 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#18181b', borderColor: '#3f3f46', borderRadius: 12, fontSize: 11 }}
              />
              <ReferenceLine y={targets.calories} stroke="#f59e0b" strokeDasharray="4 4" />
              <Bar dataKey="calories" name="섭취(kcal)" fill={theme.chartPrimary} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
