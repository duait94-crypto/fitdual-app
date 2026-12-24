import React, { useState } from 'react';
import { Flame, Dumbbell, ArrowRight, Sparkles, LogIn } from 'lucide-react';
import { FitnessMode, Gender, RoutineStage, UserProfile } from '../types';
import { calculateNutritionTargets } from '../utils/calculations';
import { STAGE_LABELS } from '../data/exercises';

interface Props {
  initialProfile: UserProfile;
  onComplete: (profile: UserProfile) => void;
  onLoadSample: (mode: FitnessMode) => void;
  onOpenAuth: () => void;
}

export const Onboarding: React.FC<Props> = ({ initialProfile, onComplete, onLoadSample, onOpenAuth }) => {
  const [mode, setMode] = useState<FitnessMode>(initialProfile.mode);
  const [name, setName] = useState(initialProfile.name === '사용자' ? '' : initialProfile.name);
  const [gender, setGender] = useState<Gender>(initialProfile.gender);
  const [age, setAge] = useState(String(initialProfile.age));
  const [heightCm, setHeightCm] = useState(String(initialProfile.heightCm));
  const [currentWeightKg, setCurrentWeightKg] = useState(String(initialProfile.currentWeightKg));
  const [targetWeightKg, setTargetWeightKg] = useState(String(initialProfile.targetWeightKg));
  const [stage, setStage] = useState<RoutineStage>(initialProfile.stage);

  const previewProfile: UserProfile = {
    name: name.trim() || (mode === 'bulk' ? '벌크업 유저' : '다이어트 유저'),
    mode,
    gender,
    age: Math.max(10, Number(age) || 28),
    heightCm: Math.max(120, Number(heightCm) || 175),
    currentWeightKg: Math.max(30, Number(currentWeightKg) || 68),
    targetWeightKg: Math.max(30, Number(targetWeightKg) || (mode === 'bulk' ? 74 : 62)),
    stage,
    onboarded: true,
  };

  const targets = calculateNutritionTargets(previewProfile);

  const handleModePick = (next: FitnessMode) => {
    setMode(next);
    const curr = Number(currentWeightKg) || 68;
    setTargetWeightKg(String(next === 'bulk' ? Math.round(curr + 5) : Math.max(45, Math.round(curr - 5))));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete(previewProfile);
  };

  return (
    <div className="min-h-full bg-zinc-950 text-zinc-100 p-5 pb-10 flex flex-col">
      <div className="mt-2 mb-5">
        <div className="flex items-center justify-between mb-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-300">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            올인원 듀얼 피트니스 앱
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/35 text-xs font-bold text-sky-300"
          >
            <LogIn className="w-3.5 h-3.5" /> 로그인 / 가입
          </button>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">FitDual 시작하기</h1>
        <p className="text-sm text-zinc-400 mt-1">
          목표 모드를 선택하면 맞춤 칼로리·탄단지·UI 테마가 자동 설정됩니다. (설정에서 언제든 변경 가능)
        </p>
      </div>

      {/* Mode Selection */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <button
          type="button"
          onClick={() => handleModePick('bulk')}
          className={`p-3.5 rounded-2xl border text-left transition-all ${
            mode === 'bulk'
              ? 'bg-emerald-500/15 border-emerald-500 ring-2 ring-emerald-500/30'
              : 'bg-zinc-900/80 border-zinc-800 hover:border-zinc-700'
          }`}
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 flex items-center justify-center mb-2.5">
            <Dumbbell className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="font-bold text-sm text-zinc-100">벌크업 모드</div>
          <div className="text-[11px] text-zinc-400 mt-0.5">증량 · 근성장</div>
          <div className="text-[11px] text-emerald-400 font-medium mt-2">TDEE +350 kcal</div>
        </button>

        <button
          type="button"
          onClick={() => handleModePick('diet')}
          className={`p-3.5 rounded-2xl border text-left transition-all ${
            mode === 'diet'
              ? 'bg-rose-500/15 border-rose-500 ring-2 ring-rose-500/30'
              : 'bg-zinc-900/80 border-zinc-800 hover:border-zinc-700'
          }`}
        >
          <div className="w-9 h-9 rounded-xl bg-rose-500/20 flex items-center justify-center mb-2.5">
            <Flame className="w-5 h-5 text-rose-400" />
          </div>
          <div className="font-bold text-sm text-zinc-100">다이어트 모드</div>
          <div className="text-[11px] text-zinc-400 mt-0.5">체중 감량 · 체지방 컷</div>
          <div className="text-[11px] text-rose-400 font-medium mt-2">TDEE -400 kcal</div>
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-3.5 flex-1">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-zinc-400 block mb-1">닉네임</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={mode === 'bulk' ? '예: 민수' : '예: 지은'}
              className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm focus:outline-none focus:border-zinc-500"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">성별</label>
            <div className="grid grid-cols-2 gap-1.5 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
              {(['male', 'female'] as Gender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={`py-1.5 rounded-lg text-xs font-medium transition ${
                    gender === g
                      ? mode === 'bulk'
                        ? 'bg-emerald-500 text-zinc-950 font-bold'
                        : 'bg-rose-500 text-white font-bold'
                      : 'text-zinc-400'
                  }`}
                >
                  {g === 'male' ? '남성' : '여성'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-zinc-400 block mb-1">나이 (세)</label>
            <input
              type="number"
              inputMode="numeric"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">키 (cm)</label>
            <input
              type="number"
              inputMode="decimal"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-zinc-400 block mb-1">현재 체중 (kg)</label>
            <input
              type="number"
              step="0.1"
              inputMode="decimal"
              value={currentWeightKg}
              onChange={(e) => setCurrentWeightKg(e.target.value)}
              className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">목표 체중 (kg)</label>
            <input
              type="number"
              step="0.1"
              inputMode="decimal"
              value={targetWeightKg}
              onChange={(e) => setTargetWeightKg(e.target.value)}
              className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-zinc-400 block mb-1.5">맨몸운동 시작 단계</label>
          <div className="grid grid-cols-3 gap-2">
            {([1, 2, 3] as RoutineStage[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStage(s)}
                className={`p-2 rounded-xl border text-center transition ${
                  stage === s
                    ? mode === 'bulk'
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                      : 'bg-rose-500/15 border-rose-500 text-rose-300'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                }`}
              >
                <div className="text-xs font-bold">{STAGE_LABELS[s].title}</div>
                <div className="text-[10px] opacity-80 mt-0.5">{s === 1 ? '1~2주차' : s === 2 ? '3~4주차' : '5~6주차'}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Auto-calculated target preview */}
        <div className="rounded-2xl bg-zinc-900/90 border border-zinc-800 p-3.5">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span>자동 계산 목표 (유지 TDEE {targets.tdee.toLocaleString()} kcal)</span>
            <span className={mode === 'bulk' ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
              {mode === 'bulk' ? '+350 kcal' : '-400 kcal'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="bg-zinc-950 rounded-xl p-2">
              <div className="text-[10px] text-zinc-400">목표 칼로리</div>
              <div className="text-sm font-bold text-zinc-100 mt-0.5">{targets.calories}</div>
            </div>
            <div className="bg-zinc-950 rounded-xl p-2">
              <div className="text-[10px] text-zinc-400">탄수화물</div>
              <div className="text-sm font-bold text-sky-400 mt-0.5">{targets.carbs}g</div>
            </div>
            <div className="bg-zinc-950 rounded-xl p-2">
              <div className="text-[10px] text-zinc-400">단백질</div>
              <div className="text-sm font-bold text-emerald-400 mt-0.5">{targets.protein}g</div>
            </div>
            <div className="bg-zinc-950 rounded-xl p-2">
              <div className="text-[10px] text-zinc-400">지방</div>
              <div className="text-sm font-bold text-amber-400 mt-0.5">{targets.fat}g</div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className={`w-full py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition ${
            mode === 'bulk'
              ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-zinc-950'
              : 'bg-gradient-to-r from-rose-500 to-purple-500 text-white'
          }`}
        >
          시작하기 <ArrowRight className="w-4 h-4" />
        </button>

        <div className="pt-2 border-t border-zinc-800/80">
          <div className="text-[11px] text-zinc-500 text-center mb-2">빠른 테스트 (샘플 데이터로 바로 체험)</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onLoadSample('bulk')}
              className="py-2 rounded-xl bg-zinc-900 border border-emerald-500/30 text-emerald-400 text-xs font-medium hover:bg-emerald-500/10"
            >
              벌크업 샘플 체험
            </button>
            <button
              type="button"
              onClick={() => onLoadSample('diet')}
              className="py-2 rounded-xl bg-zinc-900 border border-rose-500/30 text-rose-400 text-xs font-medium hover:bg-rose-500/10"
            >
              다이어트 샘플 체험
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
