import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Play,
  Pause,
  Volume2,
  VolumeX,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  Minus,
  Eye,
  EyeOff,
  SkipForward,
  CheckCircle2,
  Sparkles,
  Download,
  Save,
  Camera,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import {
  CoachRoutineItem,
  CoreExerciseId,
  CustomStageTargets,
  FitnessMode,
  RoutineStage,
  WorkoutEntry,
} from '../types';
import { CORE_EXERCISES, getEffectiveStageTarget, getExerciseName, STAGE_LABELS } from '../data/exercises';
import { estimateWorkoutBurn } from '../utils/calculations';
import { getModeTheme } from '../utils/theme';
import { formatRestKorean, koreanTts, toKoreanCountWord } from '../utils/tts';
import {
  checkFullBodyVisible,
  createInitialRepState,
  drawSkeletonOverlay,
  evaluateExerciseFrame,
  getPoseLandmarker,
  PoseRepState,
} from '../utils/poseEngine';
import { playTimerCompleteSignal } from '../utils/helpers';

type CoachPhase = 'setup' | 'positioning' | 'countdown' | 'exercising' | 'resting' | 'finished';

interface CompletedRecord {
  exerciseId: CoreExerciseId;
  setsCompleted: number;
  totalRepsOrSec: number;
  targetPerSet: number;
}

interface Props {
  mode: FitnessMode;
  stage: RoutineStage;
  customStageTargets?: CustomStageTargets;
  savedRoutine?: CoachRoutineItem[];
  soundEnabled: boolean;
  onSaveRoutine: (items: CoachRoutineItem[]) => void;
  onCompleteSession: (entries: Array<Omit<WorkoutEntry, 'id' | 'timestamp'>>) => void;
  onClose: () => void;
}

function buildRoutineFromAppStage(stage: RoutineStage, customStageTargets?: CustomStageTargets): CoachRoutineItem[] {
  return CORE_EXERCISES.map((ex) => {
    const eff = getEffectiveStageTarget(ex.id, stage, customStageTargets);
    return {
      id: `cr-${ex.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      exerciseId: ex.id,
      target: eff.reps,
      sets: eff.sets,
      restSeconds: 60,
    };
  });
}

export const AiCoachModal: React.FC<Props> = ({
  mode,
  stage,
  customStageTargets,
  savedRoutine,
  soundEnabled,
  onSaveRoutine,
  onCompleteSession,
  onClose,
}) => {
  const theme = getModeTheme(mode);

  // Setup state
  const [routine, setRoutine] = useState<CoachRoutineItem[]>(() =>
    savedRoutine && savedRoutine.length > 0 ? savedRoutine : buildRoutineFromAppStage(stage, customStageTargets)
  );
  const [setupMsg, setSetupMsg] = useState('');

  // Session state
  const [phase, setPhase] = useState<CoachPhase>('setup');
  const [exIdx, setExIdx] = useState(0);
  const [setNum, setSetNum] = useState(1);
  const [currentCount, setCurrentCount] = useState(0); // reps done OR seconds remaining for plank
  const [restLeft, setRestLeft] = useState(60);
  const [countdownNum, setCountdownNum] = useState(3);
  const [paused, setPaused] = useState(false);

  // Camera & AI HUD state
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [muted, setMuted] = useState(false);
  const [engineLoading, setEngineLoading] = useState(false);
  const [engineStatus, setEngineStatus] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [positioningPct, setPositioningPct] = useState(0);
  const [liveAngle, setLiveAngle] = useState<number>(180);
  const [liveFeedback, setLiveFeedback] = useState<string>('카메라에 전신이 보이도록 서주세요');
  const [postureOk, setPostureOk] = useState(true);

  // Completed summary
  const completedMapRef = useRef<Map<CoreExerciseId, CompletedRecord>>(new Map());
  const [completedSummary, setCompletedSummary] = useState<CompletedRecord[]>([]);
  const savedToLogRef = useRef(false);

  // Refs for RAF loop & timers
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const repStateRef = useRef<PoseRepState>(createInitialRepState());
  const stableSinceRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const plankBadSinceRef = useRef<number | null>(null);
  const lastPlankWarnRef = useRef<number>(0);
  const restTenSecWarnedRef = useRef(false);
  const halfwaySpokenRef = useRef(false);
  const lastThreeSpokenRef = useRef(false);

  // Keep latest state accessible inside RAF without stale closures
  const phaseRef = useRef<CoachPhase>(phase);
  phaseRef.current = phase;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const showSkeletonRef = useRef(showSkeleton);
  showSkeletonRef.current = showSkeleton;
  const facingRef = useRef(facingMode);
  facingRef.current = facingMode;
  const routineRef = useRef(routine);
  routineRef.current = routine;
  const exIdxRef = useRef(exIdx);
  exIdxRef.current = exIdx;
  const setNumRef = useRef(setNum);
  setNumRef.current = setNum;
  const countRef = useRef(currentCount);
  countRef.current = currentCount;

  const currentItem = routine[exIdx] ?? routine[0];
  const isPlank = currentItem?.exerciseId === 'plank';

  useEffect(() => {
    koreanTts.setMuted(muted);
  }, [muted]);

  // Cleanup camera & TTS on unmount
  useEffect(() => {
    return () => {
      stopCamera();
      koreanTts.stopAll();
    };
  }, []);

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const startCamera = async (facing: 'user' | 'environment') => {
    stopCamera();
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      startDetectionLoop();
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `카메라를 열 수 없습니다: ${err.message}. 앱 권한에서 카메라를 허용해 주세요.`
          : '카메라 권한이 필요합니다.'
      );
    }
  };

  const recordCompletedSet = (item: CoachRoutineItem, repsOrSec: number) => {
    const existing = completedMapRef.current.get(item.exerciseId);
    if (existing) {
      existing.setsCompleted += 1;
      existing.totalRepsOrSec += repsOrSec;
    } else {
      completedMapRef.current.set(item.exerciseId, {
        exerciseId: item.exerciseId,
        setsCompleted: 1,
        totalRepsOrSec: repsOrSec,
        targetPerSet: item.target,
      });
    }
  };

  const finishAllWorkout = () => {
    stopCamera();
    setPhase('finished');
    playTimerCompleteSignal(soundEnabled);
    koreanTts.speak('오늘의 모든 운동을 완료했습니다! 정말 고생하셨습니다.', true);

    const summaryList = Array.from(completedMapRef.current.values());
    setCompletedSummary(summaryList);

    if (!savedToLogRef.current && summaryList.length > 0) {
      savedToLogRef.current = true;
      const entries: Array<Omit<WorkoutEntry, 'id' | 'timestamp'>> = summaryList.map((rec) => {
        const avgPerSet = Math.max(1, Math.round(rec.totalRepsOrSec / Math.max(1, rec.setsCompleted)));
        return {
          exerciseId: rec.exerciseId,
          sets: rec.setsCompleted,
          reps: avgPerSet,
          fmReps: rec.exerciseId === 'pushup' ? avgPerSet : undefined,
          assistReps: rec.exerciseId === 'pushup' ? 0 : undefined,
          estimatedBurnKcal: estimateWorkoutBurn(rec.exerciseId, rec.setsCompleted, avgPerSet),
        };
      });
      onCompleteSession(entries);
    }
  };

  const completeCurrentSet = () => {
    const item = routineRef.current[exIdxRef.current];
    if (!item) return;

    recordCompletedSet(item, item.target);
    playTimerCompleteSignal(soundEnabled);

    const isLastSetOfEx = setNumRef.current >= item.sets;
    const isLastEx = exIdxRef.current >= routineRef.current.length - 1;

    if (isLastSetOfEx && isLastEx) {
      finishAllWorkout();
      return;
    }

    const restSec = Math.max(10, item.restSeconds);
    restTenSecWarnedRef.current = false;
    setRestLeft(restSec);
    setPhase('resting');
    koreanTts.speak(
      `${setNumRef.current}세트 완료! 수고하셨습니다. ${formatRestKorean(restSec)} 동안 휴식하겠습니다.`,
      true
    );
  };

  const beginExercisingSet = (nextExIdx: number, nextSetNum: number) => {
    const item = routineRef.current[nextExIdx];
    if (!item) {
      finishAllWorkout();
      return;
    }
    setExIdx(nextExIdx);
    setSetNum(nextSetNum);
    repStateRef.current = createInitialRepState();
    halfwaySpokenRef.current = false;
    lastThreeSpokenRef.current = false;
    plankBadSinceRef.current = null;
    setPostureOk(true);

    if (item.exerciseId === 'plank') {
      setCurrentCount(item.target); // Countdown seconds
      setLiveFeedback('일직선 플랭크 자세를 유지하세요');
    } else {
      setCurrentCount(0); // Count up reps
      setLiveFeedback(`${getExerciseName(item.exerciseId)} 동작을 시작하세요`);
    }
    setPhase('exercising');
  };

  const triggerRepIncrement = () => {
    const item = routineRef.current[exIdxRef.current];
    if (!item || item.exerciseId === 'plank') return;

    const nextCount = countRef.current + 1;
    countRef.current = nextCount;
    setCurrentCount(nextCount);

    // Korean TTS count + halfway + last 3
    if (nextCount >= item.target) {
      koreanTts.speak(toKoreanCountWord(nextCount), true);
      window.setTimeout(() => completeCurrentSet(), 350);
      return;
    }

    const remaining = item.target - nextCount;
    const halfway = Math.floor(item.target / 2);

    if (remaining === 3 && item.target >= 6 && !lastThreeSpokenRef.current) {
      lastThreeSpokenRef.current = true;
      koreanTts.speak(`${toKoreanCountWord(nextCount)}! 마지막 세 개 남았습니다!`, true);
    } else if (nextCount === halfway && item.target >= 8 && !halfwaySpokenRef.current) {
      halfwaySpokenRef.current = true;
      koreanTts.speak(`${toKoreanCountWord(nextCount)}! 절반 왔습니다! 조금만 더 힘내세요!`, true);
    } else {
      koreanTts.speak(toKoreanCountWord(nextCount), true);
    }
  };

  const startCountdownToFirstExercise = () => {
    const first = routineRef.current[0];
    if (!first) return;
    setPhase('countdown');
    setCountdownNum(3);
    const unitWord = first.exerciseId === 'plank' ? '초' : '회';
    koreanTts.speak(
      `위치 확인 완료! 첫 번째 운동, ${getExerciseName(first.exerciseId)} ${first.target}${unitWord} 시작하겠습니다. 3, 2, 1, 시작!`,
      true
    );
  };

  // Countdown 3 -> 2 -> 1 -> Exercising
  useEffect(() => {
    if (phase !== 'countdown') return;
    const t = window.setInterval(() => {
      setCountdownNum((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          beginExercisingSet(0, 1);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  // Plank 1-second timer (only ticks while postureOk && !paused)
  useEffect(() => {
    if (phase !== 'exercising' || !isPlank) return;
    const t = window.setInterval(() => {
      if (pausedRef.current) return;
      if (!repStateRef.current.postureOk) return;

      setCurrentCount((prev) => {
        const next = prev - 1;
        countRef.current = next;
        if (next <= 0) {
          window.clearInterval(t);
          completeCurrentSet();
          return 0;
        }
        const half = Math.floor((currentItem?.target ?? 30) / 2);
        if (next === half && half >= 15 && !halfwaySpokenRef.current) {
          halfwaySpokenRef.current = true;
          koreanTts.speak('절반 왔습니다! 조금만 더 버티세요!', true);
        } else if (next === 10) {
          koreanTts.speak('10초 남았습니다!', true);
        } else if (next <= 3) {
          koreanTts.speak(toKoreanCountWord(next), true);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase, isPlank, currentItem?.target]);

  // Resting timer
  useEffect(() => {
    if (phase !== 'resting') return;
    const t = window.setInterval(() => {
      if (pausedRef.current) return;
      setRestLeft((prev) => {
        const next = prev - 1;
        if (next === 10 && !restTenSecWarnedRef.current) {
          restTenSecWarnedRef.current = true;
          const item = routineRef.current[exIdxRef.current];
          const isNextNewEx = setNumRef.current >= (item?.sets ?? 1);
          const nextLabel = isNextNewEx
            ? `다음 운동 ${getExerciseName(routineRef.current[exIdxRef.current + 1]?.exerciseId ?? 'squat')}`
            : `${setNumRef.current + 1}세트`;
          koreanTts.speak(`10초 후 ${nextLabel}를 시작합니다. 준비해 주세요.`, true);
        }
        if (next <= 0) {
          window.clearInterval(t);
          advanceFromRest();
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  const advanceFromRest = () => {
    const item = routineRef.current[exIdxRef.current];
    if (!item) {
      finishAllWorkout();
      return;
    }
    if (setNumRef.current < item.sets) {
      const nextSet = setNumRef.current + 1;
      koreanTts.speak(`${getExerciseName(item.exerciseId)} ${nextSet}세트 시작!`, true);
      beginExercisingSet(exIdxRef.current, nextSet);
    } else if (exIdxRef.current < routineRef.current.length - 1) {
      const nextIdx = exIdxRef.current + 1;
      const nextEx = routineRef.current[nextIdx];
      const unitWord = nextEx.exerciseId === 'plank' ? '초' : '회';
      koreanTts.speak(`다음 운동, ${getExerciseName(nextEx.exerciseId)} ${nextEx.target}${unitWord} 시작!`, true);
      beginExercisingSet(nextIdx, 1);
    } else {
      finishAllWorkout();
    }
  };

  // Real-time MediaPipe PoseLandmarker loop
  const startDetectionLoop = () => {
    const loop = () => {
      rafRef.current = requestAnimationFrame(loop);

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const landmarker = landmarkerRef.current;

      if (!video || !canvas || !landmarker || video.readyState < 2) return;
      if (video.currentTime === lastVideoTimeRef.current) return;
      lastVideoTimeRef.current = video.currentTime;

      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const nowMs = performance.now();
      let result;
      try {
        result = landmarker.detectForVideo(video, nowMs);
      } catch {
        return;
      }

      const landmarks = result?.landmarks?.[0];
      if (!landmarks || landmarks.length === 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (phaseRef.current === 'positioning') {
          stableSinceRef.current = null;
          setPositioningPct(0);
          setLiveFeedback('전신이 화면에 들어오도록 뒤로 물러나 주세요');
        }
        return;
      }

      const activePhase = phaseRef.current;

      // 1. Positioning phase: check full body stability for 2 seconds
      if (activePhase === 'positioning') {
        const vis = checkFullBodyVisible(landmarks);
        if (vis.visible) {
          if (stableSinceRef.current === null) {
            stableSinceRef.current = nowMs;
          }
          const elapsed = nowMs - stableSinceRef.current;
          const pct = Math.min(100, Math.round((elapsed / 2000) * 100));
          setPositioningPct(pct);
          setLiveFeedback('좋습니다! 그대로 2초간 유지해 주세요');
          if (elapsed >= 2000) {
            stableSinceRef.current = null;
            startCountdownToFirstExercise();
          }
        } else {
          stableSinceRef.current = null;
          setPositioningPct(Math.round(vis.score * 25));
          setLiveFeedback('어깨 · 골반 · 무릎 · 발목이 모두 보이게 서주세요');
        }
      }

      // 2. Exercising phase: angle-based rep counter & plank form check
      if (activePhase === 'exercising' && !pausedRef.current) {
        const item = routineRef.current[exIdxRef.current];
        if (item) {
          const { repCompleted, nextState } = evaluateExerciseFrame(
            item.exerciseId,
            landmarks,
            repStateRef.current,
            nowMs
          );
          repStateRef.current = nextState;
          setLiveAngle(nextState.angle);
          setPostureOk(nextState.postureOk);
          if (nextState.feedback) setLiveFeedback(nextState.feedback);

          if (item.exerciseId === 'plank') {
            if (!nextState.postureOk) {
              if (plankBadSinceRef.current === null) plankBadSinceRef.current = nowMs;
              if (nowMs - plankBadSinceRef.current > 1200 && nowMs - lastPlankWarnRef.current > 6000) {
                lastPlankWarnRef.current = nowMs;
                koreanTts.speak('엉덩이가 너무 높거나 낮습니다. 자세를 유지하세요.', true);
              }
            } else {
              plankBadSinceRef.current = null;
            }
          } else if (repCompleted) {
            triggerRepIncrement();
          }
        }
      }

      // Draw clean fitness focus HUD overlay (corner brackets + active joint angle ring)
      if (showSkeletonRef.current) {
        const activeExId = routineRef.current[exIdxRef.current]?.exerciseId;
        drawSkeletonOverlay(
          ctx,
          landmarks,
          canvas.width,
          canvas.height,
          theme.chartPrimary,
          repStateRef.current.postureOk,
          facingRef.current === 'user',
          activePhase === 'exercising' ? activeExId : undefined,
          activePhase === 'exercising' ? repStateRef.current.angle : undefined
        );
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(loop);
  };

  const handleStartCoach = async () => {
    if (routine.length === 0) return;
    koreanTts.unlock();
    onSaveRoutine(routine);
    completedMapRef.current.clear();
    savedToLogRef.current = false;
    stableSinceRef.current = null;
    setPositioningPct(0);
    setExIdx(0);
    setSetNum(1);
    setPaused(false);
    setPhase('positioning');
    setEngineLoading(true);

    try {
      landmarkerRef.current = await getPoseLandmarker((s) => setEngineStatus(s));
      setEngineLoading(false);
      await startCamera(facingMode);
      koreanTts.speak('카메라를 적정 위치에 놓고, 전신이 화면에 들어오도록 서주세요.', true);
    } catch (err) {
      setEngineLoading(false);
      setCameraError(
        err instanceof Error ? `AI 자세 엔진 로드 실패: ${err.message}` : 'AI 자세 인식 엔진을 불러오지 못했습니다.'
      );
    }
  };

  const handleSwitchCamera = async () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    await startCamera(next);
  };

  // Setup routine editing helpers
  const moveItem = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= routine.length) return;
    const copy = [...routine];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setRoutine(copy);
  };

  const updateItem = (idx: number, patch: Partial<CoachRoutineItem>) => {
    setRoutine((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addExerciseToRoutine = (exerciseId: CoreExerciseId) => {
    const eff = getEffectiveStageTarget(exerciseId, stage, customStageTargets);
    setRoutine((prev) => [
      ...prev,
      {
        id: `cr-${exerciseId}-${Date.now()}`,
        exerciseId,
        target: eff.reps,
        sets: eff.sets,
        restSeconds: 60,
      },
    ]);
  };

  // ======================== SETUP UI ========================
  if (phase === 'setup') {
    return (
      <div className="fixed inset-0 z-50 bg-zinc-950/95 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
        <div className="w-full max-w-[400px] max-h-[90dvh] rounded-3xl bg-zinc-900 border border-zinc-800 flex flex-col overflow-hidden shadow-2xl">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800 shrink-0">
            <div className="flex items-center gap-2">
              <Camera className={`w-4 h-4 ${theme.accentText}`} />
              <h2 className="text-sm font-bold text-zinc-100">AI 카메라 1:1 운동 파트너</h2>
            </div>
            <button onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-200">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-y-auto p-4 space-y-3.5 text-xs">
            <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-3 text-[11px] text-zinc-300 leading-relaxed">
              <div className={`font-bold mb-1 flex items-center gap-1 ${theme.accentText}`}>
                <Sparkles className="w-3.5 h-3.5" /> 실시간 자세 인식 + 한국어 음성 코칭
              </div>
              전면 카메라로 관절 각도를 실시간 분석해 횟수를 세어주고, 한국어 음성(TTS)으로 카운트·자세 교정·휴식 시간까지 자동 관리합니다.
            </div>

            {setupMsg && (
              <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-3 py-2 text-emerald-300">
                {setupMsg}
              </div>
            )}

            {/* Quick Load & Save Routine */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setRoutine(buildRoutineFromAppStage(stage, customStageTargets));
                  setSetupMsg(`${STAGE_LABELS[stage].title} 커스텀 루틴을 불러왔습니다.`);
                }}
                className="py-2 px-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-zinc-200 font-semibold flex items-center justify-center gap-1 text-[11px]"
              >
                <Download className="w-3.5 h-3.5 text-sky-400" /> 앱 루틴 불러오기
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveRoutine(routine);
                  setSetupMsg('현재 운동 파트너 루틴을 저장했습니다.');
                }}
                className="py-2 px-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-zinc-200 font-semibold flex items-center justify-center gap-1 text-[11px]"
              >
                <Save className="w-3.5 h-3.5 text-emerald-400" /> 현재 루틴 저장
              </button>
            </div>

            {/* Add Exercise Pills */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-zinc-400">종목 추가하기</div>
              <div className="flex flex-wrap gap-1.5">
                {CORE_EXERCISES.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => addExerciseToRoutine(ex.id)}
                    className="px-2.5 py-1 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-600 text-[11px] text-zinc-200"
                  >
                    + {ex.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Configured Routine List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-zinc-300">
                <span>진행 순서 ({routine.length}종목)</span>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="flex items-center gap-1 text-zinc-400"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                  {muted ? '음성 꺼짐' : '음성 코칭 ON'}
                </button>
              </div>

              {routine.map((item, idx) => {
                const unit = item.exerciseId === 'plank' ? '초' : '회';
                const step = item.exerciseId === 'plank' ? 5 : 1;
                return (
                  <div key={item.id} className="rounded-2xl bg-zinc-950 border border-zinc-800 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${theme.badgeClass}`}>
                          {idx + 1}
                        </span>
                        <span className="font-bold text-zinc-100">{getExerciseName(item.exerciseId)}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded bg-zinc-800 text-zinc-300 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === routine.length - 1}
                          className="p-1 rounded bg-zinc-800 text-zinc-300 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRoutine((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 rounded bg-zinc-800 text-zinc-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                      <div className="rounded-lg bg-zinc-900 p-1.5 text-center">
                        <div className="text-zinc-400 mb-1">목표({unit})</div>
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => updateItem(idx, { target: Math.max(step, item.target - step) })}
                            className="p-0.5 rounded bg-zinc-800"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-bold text-zinc-100 text-xs">{item.target}</span>
                          <button
                            type="button"
                            onClick={() => updateItem(idx, { target: item.target + step })}
                            className="p-0.5 rounded bg-zinc-800"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="rounded-lg bg-zinc-900 p-1.5 text-center">
                        <div className="text-zinc-400 mb-1">세트</div>
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => updateItem(idx, { sets: Math.max(1, item.sets - 1) })}
                            className="p-0.5 rounded bg-zinc-800"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-bold text-zinc-100 text-xs">{item.sets}</span>
                          <button
                            type="button"
                            onClick={() => updateItem(idx, { sets: Math.min(10, item.sets + 1) })}
                            className="p-0.5 rounded bg-zinc-800"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="rounded-lg bg-zinc-900 p-1.5 text-center">
                        <div className="text-zinc-400 mb-1">휴식(초)</div>
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => updateItem(idx, { restSeconds: Math.max(15, item.restSeconds - 15) })}
                            className="p-0.5 rounded bg-zinc-800"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-bold text-zinc-100 text-xs">{item.restSeconds}s</span>
                          <button
                            type="button"
                            onClick={() => updateItem(idx, { restSeconds: Math.min(300, item.restSeconds + 15) })}
                            className="p-0.5 rounded bg-zinc-800"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-zinc-800 shrink-0">
            <button
              type="button"
              disabled={routine.length === 0}
              onClick={handleStartCoach}
              className={`w-full py-3.5 rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg disabled:opacity-40 ${
                mode === 'bulk'
                  ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-zinc-950'
                  : 'bg-gradient-to-r from-rose-500 to-purple-500 text-white'
              }`}
            >
              <Play className="w-4 h-4 fill-current" /> AI 코칭 운동 시작
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ======================== FINISHED SUMMARY ========================
  if (phase === 'finished') {
    return (
      <div className="fixed inset-0 z-50 bg-zinc-950 flex flex-col items-center justify-center p-5 text-center">
        <div className="w-full max-w-sm rounded-3xl bg-zinc-900 border border-zinc-800 p-6 space-y-4 shadow-2xl">
          <div className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center ${theme.accentSoftBg}`}>
            <CheckCircle2 className={`w-9 h-9 ${theme.accentText}`} />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-zinc-100">오늘의 운동 완료! 🎉</h2>
            <p className="text-xs text-zinc-400 mt-1">
              완료한 모든 운동 기록이 오늘의 캘린더와 통계에 자동 저장되었습니다.
            </p>
          </div>

          <div className="space-y-1.5 text-left">
            {completedSummary.map((rec) => (
              <div
                key={rec.exerciseId}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs"
              >
                <span className="font-bold text-zinc-100">{getExerciseName(rec.exerciseId)}</span>
                <span className={`font-semibold ${theme.accentText}`}>
                  {rec.setsCompleted}세트 · 총 {rec.totalRepsOrSec}
                  {rec.exerciseId === 'plank' ? '초' : '회'}
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              koreanTts.stopAll();
              onClose();
            }}
            className={`w-full py-3.5 rounded-2xl text-sm font-bold ${
              mode === 'bulk' ? 'bg-emerald-500 text-zinc-950' : 'bg-rose-500 text-white'
            }`}
          >
            홈으로 돌아가기
          </button>
        </div>
      </div>
    );
  }

  // ======================== FULLSCREEN CAMERA HUD ========================
  const progressPct = currentItem
    ? isPlank
      ? Math.min(100, Math.round(((currentItem.target - currentCount) / Math.max(1, currentItem.target)) * 100))
      : Math.min(100, Math.round((currentCount / Math.max(1, currentItem.target)) * 100))
    : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col overflow-hidden select-none">
      {/* Live Video + Skeleton Canvas */}
      <div className="relative flex-1 w-full h-full overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
        />
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover pointer-events-none" />

        {/* Positioning Guide Viewfinder */}
        {phase === 'positioning' && (
          <div className="absolute inset-8 sm:inset-12 pointer-events-none flex flex-col items-center justify-between p-4">
            {/* Subtle 4-corner camera focus markers */}
            <div className="absolute top-0 left-0 w-9 h-9 border-t-4 border-l-4 border-emerald-400/80 rounded-tl-2xl" />
            <div className="absolute top-0 right-0 w-9 h-9 border-t-4 border-r-4 border-emerald-400/80 rounded-tr-2xl" />
            <div className="absolute bottom-0 left-0 w-9 h-9 border-b-4 border-l-4 border-emerald-400/80 rounded-bl-2xl" />
            <div className="absolute bottom-0 right-0 w-9 h-9 border-b-4 border-r-4 border-emerald-400/80 rounded-br-2xl" />

            <span className="px-3.5 py-1.5 rounded-full bg-black/70 backdrop-blur text-emerald-300 text-xs font-bold shadow">
              카메라 프레임 안에 전신이 들어오게 서주세요
            </span>
            <div className="w-full max-w-xs space-y-1.5 bg-black/75 backdrop-blur rounded-2xl p-3 border border-zinc-800">
              <div className="flex justify-between text-xs text-zinc-200 font-semibold">
                <span>인식 안정화</span>
                <span className="text-emerald-400">{positioningPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-all duration-150" style={{ width: `${positioningPct}%` }} />
              </div>
            </div>
          </div>
        )}

        {/* Loading / Camera Error Overlay */}
        {(engineLoading || cameraError) && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center p-6 text-center space-y-3">
            {engineLoading ? (
              <>
                <Loader2 className={`w-10 h-10 animate-spin ${theme.accentText}`} />
                <div className="text-sm font-bold text-white">{engineStatus || 'AI 자세 엔진 초기화 중...'}</div>
              </>
            ) : (
              <>
                <AlertCircle className="w-10 h-10 text-red-400" />
                <div className="text-sm font-bold text-red-300">{cameraError}</div>
                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 text-white text-xs font-bold"
                >
                  다시 시도
                </button>
              </>
            )}
          </div>
        )}

        {/* TOP HUD */}
        <div className="absolute top-0 left-0 right-0 p-4 pt-[max(1rem,env(safe-area-inset-top))] bg-gradient-to-b from-black/85 via-black/45 to-transparent flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold text-white drop-shadow">
                {getExerciseName(currentItem.exerciseId)}
              </span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${theme.badgeClass}`}>
                {setNum} / {currentItem.sets} 세트
              </span>
            </div>
            <div className="text-xs text-zinc-200 mt-1 flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-md font-semibold ${
                  postureOk ? 'bg-black/60 text-emerald-300' : 'bg-orange-500/80 text-white animate-pulse'
                }`}
              >
                {liveFeedback}
              </span>
              {phase === 'exercising' && (
                <span className="text-[11px] text-zinc-300 bg-black/50 px-1.5 py-0.5 rounded">
                  {liveAngle}°
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              koreanTts.stopAll();
              if (completedMapRef.current.size > 0) {
                finishAllWorkout();
              } else {
                onClose();
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-red-500/85 text-white text-xs font-bold shrink-0"
          >
            종료
          </button>
        </div>

        {/* CENTER COUNTDOWN (3, 2, 1) */}
        {phase === 'countdown' && (
          <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center">
            <div className="text-sm font-bold text-zinc-200 mb-2">준비하세요!</div>
            <div className="text-9xl font-black text-emerald-400 drop-shadow-[0_6px_25px_rgba(16,185,129,0.7)] animate-pulse">
              {countdownNum}
            </div>
          </div>
        )}

        {/* RESTING OVERLAY */}
        {phase === 'resting' && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center space-y-5">
            <div className="text-xs font-bold px-3 py-1 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-300">
              휴식 시간
            </div>
            <div className="text-8xl font-mono font-black text-white tracking-wider">
              {String(Math.floor(restLeft / 60)).padStart(2, '0')}:{String(restLeft % 60).padStart(2, '0')}
            </div>
            <div className="text-sm text-zinc-300">
              {setNum < currentItem.sets
                ? `다음: ${getExerciseName(currentItem.exerciseId)} ${setNum + 1}세트`
                : `다음 운동: ${getExerciseName(routine[exIdx + 1]?.exerciseId ?? 'squat')}`}
            </div>
            <div className="flex items-center gap-3 w-full max-w-xs">
              <button
                type="button"
                onClick={() => setRestLeft((r) => r + 10)}
                className="flex-1 py-3 rounded-2xl bg-zinc-800 text-white text-xs font-bold"
              >
                +10초 추가
              </button>
              <button
                type="button"
                onClick={advanceFromRest}
                className={`flex-1 py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 ${
                  mode === 'bulk' ? 'bg-emerald-500 text-zinc-950' : 'bg-rose-500 text-white'
                }`}
              >
                <SkipForward className="w-4 h-4" /> 휴식 스킵
              </button>
            </div>
          </div>
        )}

        {/* BOTTOM HUD: GIANT COUNT + CONTROLS */}
        <div className="absolute bottom-0 left-0 right-0 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-black/95 via-black/70 to-transparent space-y-3">
          {phase === 'positioning' && (
            <button
              type="button"
              onClick={startCountdownToFirstExercise}
              className="w-full py-3 rounded-2xl bg-emerald-500 text-zinc-950 font-extrabold text-sm shadow-lg"
            >
              인식 건너뛰고 바로 시작하기
            </button>
          )}

          {phase === 'exercising' && (
            <>
              <div className="flex items-end justify-between px-1">
                <div>
                  <div className="text-xs text-zinc-300 font-semibold">
                    {isPlank ? '남은 시간' : '현재 카운트'}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-7xl sm:text-8xl font-black text-white leading-none drop-shadow-lg tabular-nums">
                      {currentCount}
                    </span>
                    <span className="text-xl font-bold text-zinc-400">
                      / {currentItem.target}
                      {isPlank ? '초' : '회'}
                    </span>
                  </div>
                </div>

                {/* Manual +1 Rep Button (or Complete Set) */}
                {!isPlank ? (
                  <button
                    type="button"
                    onClick={triggerRepIncrement}
                    className="px-4 py-3.5 rounded-2xl bg-emerald-500/90 active:scale-95 text-zinc-950 font-extrabold text-sm shadow-lg flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" /> 1회 수동
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={completeCurrentSet}
                    className="px-4 py-3.5 rounded-2xl bg-emerald-500/90 text-zinc-950 font-extrabold text-xs shadow-lg"
                  >
                    세트 완료
                  </button>
                )}
              </div>

              {/* Progress Bar */}
              <div className="h-3 rounded-full bg-zinc-800/90 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${theme.barColor}`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </>
          )}

          {/* Control Bar */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="py-2.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-100 text-[11px] font-bold flex flex-col items-center gap-0.5"
            >
              {paused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4" />}
              <span>{paused ? '재개' : '일시정지'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSkeleton((s) => !s)}
              className="py-2.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-100 text-[11px] font-bold flex flex-col items-center gap-0.5"
            >
              {showSkeleton ? <Eye className="w-4 h-4 text-sky-400" /> : <EyeOff className="w-4 h-4 text-zinc-500" />}
              <span>포커스 HUD</span>
            </button>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="py-2.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-100 text-[11px] font-bold flex flex-col items-center gap-0.5"
            >
              {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
              <span>{muted ? '음소거' : '음성 ON'}</span>
            </button>

            <button
              type="button"
              onClick={handleSwitchCamera}
              className="py-2.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-100 text-[11px] font-bold flex flex-col items-center gap-0.5"
            >
              <RefreshCw className="w-4 h-4 text-amber-400" />
              <span>카메라 전환</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
