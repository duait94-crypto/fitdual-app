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
  mirrored: boolean
) {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  if (mirrored) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  const lineColor = postureOk ? accentColor : '#f97316';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = lineColor;
  ctx.globalAlpha = 0.82;

  for (const [aIdx, bIdx] of POSE_CONNECTIONS) {
    const a = lm[aIdx];
    const b = lm[bIdx];
    if (!a || !b) continue;
    if ((a.visibility ?? 0) < 0.35 || (b.visibility ?? 0) < 0.35) continue;

    ctx.beginPath();
    ctx.moveTo(a.x * width, a.y * height);
    ctx.lineTo(b.x * width, b.y * height);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.95;
  for (let i = 11; i <= 28; i++) {
    const pt = lm[i];
    if (!pt || (pt.visibility ?? 0) < 0.35) continue;
    ctx.beginPath();
    ctx.arc(pt.x * width, pt.y * height, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = lineColor;
    ctx.stroke();
  }

  ctx.restore();
}
