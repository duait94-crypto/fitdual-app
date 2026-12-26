import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Wind, ArrowLeft, Play, ExternalLink, Image as ImageIcon } from 'lucide-react';
import { CoreExerciseId, CustomStageTargets, RoutineStage, UserProfile } from '../types';
import { CORE_EXERCISES, getEffectiveStageTarget, STAGE_LABELS } from '../data/exercises';
import { ExerciseSvg } from './ExerciseSvg';
import { getModeTheme } from '../utils/theme';

interface Props {
  profile: UserProfile;
  selectedId: CoreExerciseId;
  customStageTargets?: CustomStageTargets;
  canGoBack: boolean;
  onBack: () => void;
  onSelect: (id: CoreExerciseId) => void;
}

export const GuideTab: React.FC<Props> = ({
  profile,
  selectedId,
  customStageTargets,
  canGoBack,
  onBack,
  onSelect,
}) => {
  const theme = getModeTheme(profile.mode);
  const current = CORE_EXERCISES.find((e) => e.id === selectedId) ?? CORE_EXERCISES[0];
  const [playVideo, setPlayVideo] = useState(false);
  const [showDiagram, setShowDiagram] = useState(false);
  const [photoError, setPhotoError] = useState(false);

  // Reset player when switching exercise
  useEffect(() => {
    setPlayVideo(false);
    setPhotoError(false);
  }, [selectedId]);

  const ytWatchUrl = `https://www.youtube.com/watch?v=${current.youtubeId}`;
  const ytEmbedUrl = `https://www.youtube.com/embed/${current.youtubeId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
  const ytThumbUrl = `https://img.youtube.com/vi/${current.youtubeId}/hqdefault.jpg`;

  return (
    <div className="p-4 space-y-4 pb-6">
      {/* Back to Routine Button when navigated from Home */}
      {canGoBack && (
        <button
          type="button"
          onClick={onBack}
          className={`w-full py-2.5 px-3.5 rounded-2xl border flex items-center justify-center gap-1.5 text-xs font-bold transition ${theme.accentSoftBg} ${theme.accentBorder} ${theme.accentText}`}
        >
          <ArrowLeft className="w-4 h-4" /> 운동 루틴으로 돌아가기
        </button>
      )}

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

      {/* Header + Real Human Photos + In-App Video Player */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-100">{current.name}</h2>
            <span className="text-[11px] text-zinc-400">{current.englishName}</span>
          </div>
          <div className={`text-xs font-medium mt-0.5 ${theme.accentText}`}>{current.targetMuscles}</div>
        </div>

        {/* Real Human Start & Action Posture Photos */}
        {!photoError ? (
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800 relative">
              <img
                src={current.photos[0]}
                alt={`${current.name} 시작 자세`}
                loading="lazy"
                onError={() => setPhotoError(true)}
                className="w-full h-32 object-cover"
              />
              <span className="absolute bottom-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/75 text-zinc-100">
                1. 시작 자세
              </span>
            </div>
            <div className="rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800 relative">
              <img
                src={current.photos[1]}
                alt={`${current.name} 동작 자세`}
                loading="lazy"
                onError={() => setPhotoError(true)}
                className="w-full h-32 object-cover"
              />
              <span className="absolute bottom-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/75 text-zinc-100">
                2. 동작 자세
              </span>
            </div>
          </div>
        ) : (
          <ExerciseSvg exerciseId={current.id} mode={profile.mode} />
        )}

        {/* In-App Short Video Player */}
        <div className="rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800">
          {playVideo ? (
            <div className="aspect-video w-full bg-black">
              <iframe
                src={ytEmbedUrl}
                title={current.videoTitle}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setPlayVideo(true)}
              className="w-full relative group block text-left"
            >
              <img
                src={ytThumbUrl}
                alt={current.videoTitle}
                className="w-full h-40 object-cover opacity-85 group-hover:opacity-100 transition"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex flex-col items-center justify-center p-3">
                <div className="w-12 h-12 rounded-full bg-red-600/95 text-white flex items-center justify-center shadow-lg mb-2">
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                </div>
                <div className="text-xs font-bold text-white text-center line-clamp-1">{current.videoTitle}</div>
                <div className="text-[10px] text-zinc-300 mt-0.5">터치하면 앱 안에서 바로 영상 재생</div>
              </div>
            </button>
          )}
          <div className="flex items-center justify-between px-3 py-2 bg-zinc-950 border-t border-zinc-800/80 text-[11px]">
            <button
              type="button"
              onClick={() => setShowDiagram((v) => !v)}
              className="text-zinc-400 hover:text-zinc-200 flex items-center gap-1"
            >
              <ImageIcon className="w-3.5 h-3.5" /> {showDiagram ? '관절 도해 접기' : '관절 정렬 도해(오프라인)'}
            </button>
            <a
              href={ytWatchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-400 font-semibold flex items-center gap-1"
            >
              유튜브에서 열기 <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {showDiagram && <ExerciseSvg exerciseId={current.id} mode={profile.mode} />}

        {/* Stage Targets (including user's custom targets!) */}
        <div className="grid grid-cols-3 gap-1.5">
          {([1, 2, 3] as RoutineStage[]).map((s) => {
            const eff = getEffectiveStageTarget(current.id, s, customStageTargets);
            return (
              <div
                key={s}
                className={`rounded-xl p-2 text-center border ${
                  profile.stage === s
                    ? `${theme.accentSoftBg} ${theme.accentBorder}`
                    : 'bg-zinc-950 border-zinc-800/80'
                }`}
              >
                <div className="text-[10px] text-zinc-400">
                  {STAGE_LABELS[s].title} {eff.isCustom && '★'}
                </div>
                <div className="text-[11px] font-bold text-zinc-100 mt-0.5">
                  {eff.reps}
                  {eff.unit} × {eff.sets}
                </div>
              </div>
            );
          })}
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
