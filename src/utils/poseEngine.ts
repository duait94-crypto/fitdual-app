import { FilesetResolver, NormalizedLandmark, PoseLandmarker } from '@mediapipe/tasks-vision';
import { CoreExerciseId } from '../types';

export type RepPhase = 'READY' | 'DOWN' | 'UP';

export interface PoseRepState {
  phase: RepPhase;
  lastRepTime: number;
  lastClimberSide?: 'left' | 'right' | null;
  angle: number;
  postureOk: boolean;
  feedback?: string;
}

// MediaPipe Pose Landmark indices
const LM = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
} as const;

const POSE_CONNECTIONS: Array<[number, number]> = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

let cachedLandmarker: PoseLandmarker | null = null;

export async function getPoseLandmarker(onStatus?: (msg: string) => void): Promise<PoseLandmarker> {
  if (cachedLandmarker) return cachedLandmarker;

  onStatus?.('AI 자세 인식 엔진(MediaPipe) 로드 중...');
  const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm'
  );

  const modelUrl =
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

  try {
    cachedLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: modelUrl,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  } catch {
    // Fallback to CPU delegate if WebGL/GPU fails on older Android WebView
    cachedLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: modelUrl,
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }

  return cachedLandmarker;
}

export function calculateAngle(a: NormalizedLandmark, b: NormalizedLandmark, c: NormalizedLandmark): number {
  const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let deg = Math.abs((radians * 180.0) / Math.PI);
  if (deg > 180.0) deg = 360.0 - deg;
  return Math.round(deg);
}

function pickBetterSide(
  lm: NormalizedLandmark[],
  leftIdx: [number, number, number],
  rightIdx: [number, number, number]
): [NormalizedLandmark, NormalizedLandmark, NormalizedLandmark] {
  const lVis =
    (lm[leftIdx[0]]?.visibility ?? 0) + (lm[leftIdx[1]]?.visibility ?? 0) + (lm[leftIdx[2]]?.visibility ?? 0);
  const rVis =
    (lm[rightIdx[0]]?.visibility ?? 0) + (lm[rightIdx[1]]?.visibility ?? 0) + (lm[rightIdx[2]]?.visibility ?? 0);
  return lVis >= rVis
    ? [lm[leftIdx[0]], lm[leftIdx[1]], lm[leftIdx[2]]]
    : [lm[rightIdx[0]], lm[rightIdx[1]], lm[rightIdx[2]]];
}

/**
 * Checks if major full-body joints (shoulder, hip, knee, ankle) are reliably visible
 * on at least one side of the body (supports both front-view & side-view exercises).
 */
export function checkFullBodyVisible(lm: NormalizedLandmark[]): { visible: boolean; score: number } {
  const threshold = 0.45;
  const leftJoints = [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE];
  const rightJoints = [LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE];

  const leftOk = leftJoints.filter((i) => (lm[i]?.visibility ?? 0) >= threshold).length;
  const rightOk = rightJoints.filter((i) => (lm[i]?.visibility ?? 0) >= threshold).length;
  const bestCount = Math.max(leftOk, rightOk);

  return {
    visible: bestCount >= 4,
    score: bestCount / 4,
  };
}

export function createInitialRepState(): PoseRepState {
  return {
    phase: 'READY',
    lastRepTime: 0,
    lastClimberSide: null,
    angle: 180,
    postureOk: true,
  };
}

/**
 * Evaluates a single frame of pose landmarks for the active exercise.
 * Returns { repCompleted, nextState }.
 */
export function evaluateExerciseFrame(
  exerciseId: CoreExerciseId,
  lm: NormalizedLandmark[],
  prev: PoseRepState,
  nowMs: number
): { repCompleted: boolean; nextState: PoseRepState } {
  const MIN_REP_MS = 550; // Debounce against jitter

  if (exerciseId === 'squat') {
    const [hip, knee, ankle] = pickBetterSide(
      lm,
      [LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE],
      [LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE]
    );
    const angle = calculateAngle(hip, knee, ankle);
    let phase = prev.phase;
    let repCompleted = false;
    let lastRepTime = prev.lastRepTime;

    if (angle < 112 && (phase === 'READY' || phase === 'UP')) {
      phase = 'DOWN';
    } else if (angle > 152 && phase === 'DOWN') {
      if (nowMs - prev.lastRepTime >= MIN_REP_MS) {
        repCompleted = true;
        lastRepTime = nowMs;
      }
      phase = 'UP';
    }

    return {
      repCompleted,
      nextState: {
        ...prev,
        phase,
        lastRepTime,
        angle,
        postureOk: true,
        feedback: phase === 'DOWN' ? '좋아요! 밀어 올라오세요' : '엉덩이를 뒤로 빼며 앉으세요',
      },
    };
  }

  if (exerciseId === 'pushup') {
    const [shoulder, elbow, wrist] = pickBetterSide(
      lm,
      [LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST],
      [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST]
    );
    const angle = calculateAngle(shoulder, elbow, wrist);
    let phase = prev.phase;
    let repCompleted = false;
    let lastRepTime = prev.lastRepTime;

    if (angle < 105 && (phase === 'READY' || phase === 'UP')) {
      phase = 'DOWN';
    } else if (angle > 148 && phase === 'DOWN') {
      if (nowMs - prev.lastRepTime >= MIN_REP_MS) {
        repCompleted = true;
        lastRepTime = nowMs;
      }
      phase = 'UP';
    }

    return {
      repCompleted,
      nextState: {
        ...prev,
        phase,
        lastRepTime,
        angle,
        postureOk: true,
        feedback: phase === 'DOWN' ? '바닥을 강하게 밀어 올리세요!' : '팔꿈치 45° 유지하며 내려가세요',
      },
    };
  }

  if (exerciseId === 'leg_raise') {
    const [shoulder, hip, ankle] = pickBetterSide(
      lm,
      [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_ANKLE],
      [LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_ANKLE]
    );
    const angle = calculateAngle(shoulder, hip, ankle);
    let phase = prev.phase;
    let repCompleted = false;
    let lastRepTime = prev.lastRepTime;

    if (angle < 120 && (phase === 'READY' || phase === 'UP')) {
      phase = 'DOWN'; // Legs raised (flexed)
    } else if (angle > 152 && phase === 'DOWN') {
      if (nowMs - prev.lastRepTime >= MIN_REP_MS) {
        repCompleted = true;
        lastRepTime = nowMs;
      }
      phase = 'UP';
    }

    return {
      repCompleted,
      nextState: {
        ...prev,
        phase,
        lastRepTime,
        angle,
        postureOk: true,
        feedback: phase === 'DOWN' ? '허리 밀착 유지하며 천천히 내리세요' : '복부 힘으로 다리를 들어 올리세요',
      },
    };
  }

  if (exerciseId === 'superman_pull') {
    const [shoulder, elbow, wrist] = pickBetterSide(
      lm,
      [LM.LEFT_SHOULDER, LM.LEFT_ELBOW, LM.LEFT_WRIST],
      [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW, LM.RIGHT_WRIST]
    );
    const angle = calculateAngle(shoulder, elbow, wrist);
    let phase = prev.phase;
    let repCompleted = false;
    let lastRepTime = prev.lastRepTime;

    if (angle < 105 && (phase === 'READY' || phase === 'UP')) {
      phase = 'DOWN'; // Pulled into W-shape
    } else if (angle > 142 && phase === 'DOWN') {
      if (nowMs - prev.lastRepTime >= MIN_REP_MS) {
        repCompleted = true;
        lastRepTime = nowMs;
      }
      phase = 'UP';
    }

    return {
      repCompleted,
      nextState: {
        ...prev,
        phase,
        lastRepTime,
        angle,
        postureOk: true,
        feedback: phase === 'DOWN' ? '등 중앙을 조이고 팔을 다시 뻗으세요' : '팔꿈치를 옆구리로 당겨 W자!',
      },
    };
  }

  if (exerciseId === 'mountain_climber') {
    const leftAngle = calculateAngle(lm[LM.LEFT_SHOULDER], lm[LM.LEFT_HIP], lm[LM.LEFT_KNEE]);
    const rightAngle = calculateAngle(lm[LM.RIGHT_SHOULDER], lm[LM.RIGHT_HIP], lm[LM.RIGHT_KNEE]);
    const minAngle = Math.min(leftAngle, rightAngle);

    let repCompleted = false;
    let lastRepTime = prev.lastRepTime;
    let lastSide = prev.lastClimberSide ?? null;
    let phase = prev.phase;

    if (leftAngle < 108 && lastSide !== 'left' && nowMs - prev.lastRepTime >= 420) {
      repCompleted = true;
      lastRepTime = nowMs;
      lastSide = 'left';
      phase = 'DOWN';
    } else if (rightAngle < 108 && lastSide !== 'right' && nowMs - prev.lastRepTime >= 420) {
      repCompleted = true;
      lastRepTime = nowMs;
      lastSide = 'right';
      phase = 'DOWN';
    } else if (leftAngle > 135 && rightAngle > 135) {
      phase = 'UP';
    }

    return {
      repCompleted,
      nextState: {
        ...prev,
        phase,
        lastRepTime,
        lastClimberSide: lastSide,
        angle: minAngle,
        postureOk: true,
        feedback: '무릎을 가슴 쪽으로 번갈아 당기세요',
      },
    };
  }

  // Plank (time-based posture validation: Shoulder - Hip - Ankle straight line ~155-180 deg)
  const [shoulder, hip, ankle] = pickBetterSide(
    lm,
    [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_ANKLE],
    [LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_ANKLE]
  );
  const angle = calculateAngle(shoulder, hip, ankle);
  const postureOk = angle >= 152;

  return {
    repCompleted: false,
    nextState: {
      ...prev,
      angle,
      postureOk,
      feedback: postureOk
        ? '완벽한 일직선! 복부 긴장을 유지하세요'
        : '엉덩이가 너무 높거나 낮습니다. 자세를 유지하세요',
    },
  };
}

export function drawSkeletonOverlay(
  ctx: CanvasRenderingContext2D,
  lm: NormalizedLandmark[],
  width: number,
  height: number,
  accentColor: string,
  postureOk: boolean,
  mirrored: boolean,
  exerciseId?: CoreExerciseId,
  angle?: number
) {
  ctx.clearRect(0, 0, width, height);

  // Collect visible body points to compute a clean camera viewfinder focus box (no spooky stick-figure skeleton!)
  const bodyIndices = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;
  let visibleCount = 0;

  for (const idx of bodyIndices) {
    const pt = lm[idx];
    if (!pt || (pt.visibility ?? 0) < 0.35) continue;
    const x = mirrored ? 1 - pt.x : pt.x;
    const y = pt.y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    visibleCount++;
  }

  if (visibleCount < 3) return;

  const color = postureOk ? accentColor : '#f59e0b';
  const padX = width * 0.06;
  const padY = height * 0.06;
  const left = Math.max(12, minX * width - padX);
  const right = Math.min(width - 12, maxX * width + padX);
  const top = Math.max(12, minY * height - padY);
  const bottom = Math.min(height - 12, maxY * height + padY);
  const cornerLen = Math.min(34, (right - left) * 0.22, (bottom - top) * 0.22);

  // 1. Sleek 4-corner camera viewfinder focus brackets (sports HUD style)
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.85;

  const drawCorner = (cx: number, cy: number, dx: number, dy: number) => {
    ctx.beginPath();
    ctx.moveTo(cx + dx * cornerLen, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * cornerLen);
    ctx.stroke();
  };

  drawCorner(left, top, 1, 1);
  drawCorner(right, top, -1, 1);
  drawCorner(left, bottom, 1, -1);
  drawCorner(right, bottom, -1, -1);

  // 2. Subtle single-target circular angle ring on the active exercise joint
  let focusIdx: number | null = null;
  if (exerciseId === 'squat') {
    focusIdx = (lm[LM.LEFT_KNEE]?.visibility ?? 0) >= (lm[LM.RIGHT_KNEE]?.visibility ?? 0) ? LM.LEFT_KNEE : LM.RIGHT_KNEE;
  } else if (exerciseId === 'pushup' || exerciseId === 'superman_pull') {
    focusIdx = (lm[LM.LEFT_ELBOW]?.visibility ?? 0) >= (lm[LM.RIGHT_ELBOW]?.visibility ?? 0) ? LM.LEFT_ELBOW : LM.RIGHT_ELBOW;
  } else if (exerciseId === 'plank' || exerciseId === 'leg_raise' || exerciseId === 'mountain_climber') {
    focusIdx = (lm[LM.LEFT_HIP]?.visibility ?? 0) >= (lm[LM.RIGHT_HIP]?.visibility ?? 0) ? LM.LEFT_HIP : LM.RIGHT_HIP;
  }

  if (focusIdx !== null && lm[focusIdx] && (lm[focusIdx].visibility ?? 0) >= 0.4) {
    const pt = lm[focusIdx];
    const px = (mirrored ? 1 - pt.x : pt.x) * width;
    const py = pt.y * height;

    // Outer translucent pulse ring
    ctx.beginPath();
    ctx.arc(px, py, 20, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.18;
    ctx.fill();

    // Progress arc representing joint angle (0..180 deg)
    const ratio = Math.max(0.08, Math.min(1, (angle ?? 180) / 180));
    ctx.beginPath();
    ctx.arc(px, py, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.globalAlpha = 0.92;
    ctx.stroke();

    // Clean degree label inside ring
    if (typeof angle === 'number') {
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${angle}°`, px, py);
    }
  }

  ctx.restore();
}
