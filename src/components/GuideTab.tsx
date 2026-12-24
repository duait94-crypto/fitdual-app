import React from 'react';
import { CheckCircle2, AlertTriangle, Wind } from 'lucide-react';
import { CoreExerciseId, RoutineStage, UserProfile } from '../types';
import { CORE_EXERCISES, STAGE_LABELS } from '../data/exercises';
import { ExerciseSvg } from './ExerciseSvg';
import { getModeTheme } from '../utils/theme';

interface Props {
  profile: UserProfile;
  selectedId: CoreExerciseId;
  onSelect: (id: CoreExerciseId) => void;
}

export const GuideTab: React.FC<Props> = ({ profile, selectedId, onSelect }) => {
  const theme = getModeTheme(profile.mode);
  const current = CORE_EXERCISES.find((e) => e.id === selectedId) ?? CORE_EXERCISES[0];

  return (
    <div className="p-4 space-y-4 pb-6">
      {/* Exercise Selector */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {CORE_EXERCISES.map((ex) => (
          <button
            key={ex.id}
            onClick={() => onSelect(ex.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              ex.id === current.id
                ? profile.mode === 'bulk'
                  ? 'bg-emerald-500 text-zinc-950 font-bold'
                  : 'bg-rose-500 text-white font-bold'
                : 'bg-zinc-900 border border-zinc-800 text-zinc-400'
            }`}
          >
            {ex.name}
          </button>
        ))}
      </div>

      {/* Header + SVG */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-100">{current.name}</h2>
            <span className="text-[11px] text-zinc-400">{current.englishName}</span>
          </div>
          <div className={`text-xs font-medium mt-0.5 ${theme.accentText}`}>{current.targetMuscles}</div>
        </div>

        <ExerciseSvg exerciseId={current.id} mode={profile.mode} />

        {/* Stage Targets */}
        <div className="grid grid-cols-3 gap-1.5">
          {([1, 2, 3] as RoutineStage[]).map((s) => (
            <div
              key={s}
              className={`rounded-xl p-2 text-center border ${
                profile.stage === s
                  ? `${theme.accentSoftBg} ${theme.accentBorder}`
                  : 'bg-zinc-950 border-zinc-800/80'
              }`}
            >
              <div className="text-[10px] text-zinc-400">{STAGE_LABELS[s].title}</div>
              <div className="text-[11px] font-bold text-zinc-100 mt-0.5">
                {current.stages[s].reps}
                {current.stages[s].unit} × 3
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Form Cues */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
          <CheckCircle2 className="w-4 h-4" /> 정확한 자세 포인트
        </div>
        <ul className="space-y-2">
          {current.formCues.map((cue, i) => (
            <li key={i} className="text-xs text-zinc-200 leading-relaxed flex gap-2">
              <span className="text-emerald-400 font-bold shrink-0">{i + 1}.</span>
              <span>{cue}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Common Mistakes */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
          <AlertTriangle className="w-4 h-4" /> 흔한 실수 및 주의사항
        </div>
        <ul className="space-y-2">
          {current.commonMistakes.map((m, i) => (
            <li key={i} className="text-xs text-zinc-300 leading-relaxed flex gap-2">
              <span className="text-amber-400 shrink-0">•</span>
              <span>{m}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Breathing Tip */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 flex items-start gap-2.5">
        <Wind className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
        <div>
          <div className="text-xs font-bold text-sky-400">호흡 팁</div>
          <p className="text-xs text-zinc-300 mt-0.5 leading-relaxed">{current.breathingTip}</p>
        </div>
      </div>
    </div>
  );
};
