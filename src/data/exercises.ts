import { CardioExerciseId, CoreExerciseId, CustomExerciseTarget, CustomStageTargets, FavoriteMeal, RoutineStage } from '../types';

export interface StageTarget {
  label: string;
  sets: number;
  reps: number;
  fmReps?: number;
  assistReps?: number;
  unit: '회' | '초';
}

export interface CoreExerciseDef {
  id: CoreExerciseId;
  name: string;
  englishName: string;
  targetMuscles: string;
  unit: '회' | '초';
  kcalPerUnitPerSet: number;
  photos: [string, string]; // [start posture, action posture]
  youtubeId: string;
  videoTitle: string;
  stages: Record<RoutineStage, StageTarget>;
  formCues: string[];
  commonMistakes: string[];
  breathingTip: string;
}

export interface CardioExerciseDef {
  id: CardioExerciseId;
  name: string;
  kcalPerMin: number;
  presets: number[]; // minutes
}

export const STAGE_LABELS: Record<RoutineStage, { title: string; subtitle: string }> = {
  1: { title: '1단계', subtitle: '1~2주차 기초 적응' },
  2: { title: '2단계', subtitle: '3~4주차 근지구력 강화' },
  3: { title: '3단계', subtitle: '5~6주차 고강도 완성' },
};

export const CORE_EXERCISES: CoreExerciseDef[] = [
  {
    id: 'squat',
    name: '스쿼트',
    englishName: 'Bodyweight Squat',
    targetMuscles: '대퇴사두근 · 둔근 · 코어',
    unit: '회',
    kcalPerUnitPerSet: 0.45,
    photos: [
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Bodyweight_Squat/0.jpg',
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Bodyweight_Squat/1.jpg',
    ],
    youtubeId: 'Bs5kzRPvYxs',
    videoTitle: '무릎 안 아픈 스쿼트 핵심 자세',
    stages: {
      1: { label: '20회 × 3세트', sets: 3, reps: 20, unit: '회' },
      2: { label: '25회 × 3세트', sets: 3, reps: 25, unit: '회' },
      3: { label: '30회 × 3세트', sets: 3, reps: 30, unit: '회' },
    },
    formCues: [
      '발은 어깨너비보다 살짝 넓게, 발끝은 15° 바깥으로 향하게 둡니다.',
      '무릎이 발끝 방향과 일직선이 되도록 열어주며 엉덩이를 뒤로 뺍니다.',
      '허벅지가 바닥과 평행(90°)이 될 때까지 내려간 뒤 발뒤꿈치로 밀어 일어납니다.',
      '가슴을 펴고 척추 중립(일직선)을 유지합니다.',
    ],
    commonMistakes: [
      '무릎이 안쪽으로 모이는 현상(Knee Valgus)',
      '발뒤꿈치가 바닥에서 들리며 상체가 과도하게 앞으로 쏠림',
      '허리가 둥글게 말리는 버트윙크(Butt Wink)',
    ],
    breathingTip: '내려갈 때 코로 깊게 마시고, 올라오며 입으로 힘차게 내쉽니다.',
  },
  {
    id: 'pushup',
    name: '푸쉬업',
    englishName: 'Push-Up (FM & Assisted)',
    targetMuscles: '대흉근 · 전면 삼각근 · 삼두근',
    unit: '회',
    kcalPerUnitPerSet: 0.55,
    photos: [
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Pushups/0.jpg',
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Pushups/1.jpg',
    ],
    youtubeId: '3JBkblPD5uA',
    videoTitle: '딱 1분 가장 완벽한 푸쉬업 자세',
    stages: {
      1: { label: '12회 (FM 6~8 + 보조) × 3세트', sets: 3, reps: 12, fmReps: 7, assistReps: 5, unit: '회' },
      2: { label: '16회 (FM 10~12 + 보조) × 3세트', sets: 3, reps: 16, fmReps: 11, assistReps: 5, unit: '회' },
      3: { label: '20회 (FM 20) × 3세트', sets: 3, reps: 20, fmReps: 20, assistReps: 0, unit: '회' },
    },
    formCues: [
      '머리부터 발뒤꿈치까지 몸통을 일직선으로 단단히 고정합니다.',
      '팔꿈치는 몸통과 약 45° 각도(화살표 모양)를 유지하며 내려갑니다.',
      '가슴이 바닥에서 주먹 하나 높이까지 내려간 뒤 강하게 밀어 올립니다.',
      'FM 정자세가 무너지기 직전, 무릎 대고(니 푸쉬업) 또는 인클라인으로 남은 개수를 채웁니다.',
    ],
    commonMistakes: [
      '팔꿈치가 어깨선과 90°(T자)로 벌어져 어깨 관절에 부담이 감',
      '코어 힘이 풀려 허리가 아래로 처지거나 엉덩이가 높게 솟음',
      '목만 앞으로 쭉 빼며 가동범위를 줄이는 동작',
    ],
    breathingTip: '가슴을 내릴 때 들이마시고, 바닥을 밀어 올릴 때 내쉽니다.',
  },
  {
    id: 'superman_pull',
    name: '슈퍼맨 풀',
    englishName: 'Superman Pull',
    targetMuscles: '광배근 · 승모근 · 척추기립근',
    unit: '회',
    kcalPerUnitPerSet: 0.35,
    photos: [
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Superman/0.jpg',
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Superman/1.jpg',
    ],
    youtubeId: 'Lj6wCmKLIQA',
    videoTitle: '척추기립근·등 강화 슈퍼맨 자세',
    stages: {
      1: { label: '10~12회 × 3세트', sets: 3, reps: 12, unit: '회' },
      2: { label: '15회 × 3세트', sets: 3, reps: 15, unit: '회' },
      3: { label: '20회 × 3세트', sets: 3, reps: 20, unit: '회' },
    },
    formCues: [
      '바닥에 엎드려 양팔을 머리 위로 Y자 형태로 뻗고 시선은 바닥을 향합니다.',
      '가슴과 허벅지를 살짝 들어 올린 상태에서 팔꿈치를 옆구리 쪽으로 강하게 당겨 W자를 만듭니다.',
      '등 중앙(견갑골)을 1~2초 쥐어짠 뒤 천천히 팔을 다시 뻗습니다.',
    ],
    commonMistakes: [
      '고개를 과도하게 뒤로 젖혀 경추(목)에 긴장을 줌',
      '어깨가 귀 쪽으로 으쓱 올라가 상부 승모근만 개입됨',
      '반동으로 빠르게 흔들어 등 자극을 놓침',
    ],
    breathingTip: '팔꿈치를 당겨 등을 조일 때 내쉬고, 앞으로 뻗을 때 들이마십니다.',
  },
  {
    id: 'leg_raise',
    name: '레그레이즈',
    englishName: 'Lying Leg Raise',
    targetMuscles: '하복부 · 장요근 · 코어',
    unit: '회',
    kcalPerUnitPerSet: 0.4,
    photos: [
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Flat_Bench_Lying_Leg_Raise/0.jpg',
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Flat_Bench_Lying_Leg_Raise/1.jpg',
    ],
    youtubeId: 'tObWHCnLkKg',
    videoTitle: '허리 안 아픈 레그레이즈 정확한 자세',
    stages: {
      1: { label: '12~15회 × 3세트', sets: 3, reps: 15, unit: '회' },
      2: { label: '20회 × 3세트', sets: 3, reps: 20, unit: '회' },
      3: { label: '25회 × 3세트', sets: 3, reps: 25, unit: '회' },
    },
    formCues: [
      '바닥에 누워 양손을 엉덩이 옆이나 아래에 두고 허리(요추)를 바닥에 완전히 밀착합니다.',
      '복부에 힘을 준 채 다리를 천천히 90°까지 들어 올립니다.',
      '허리가 바닥에서 뜨지 않는 각도(약 15~20°)까지만 천천히 내리며 버팁니다.',
    ],
    commonMistakes: [
      '다리를 내릴 때 허리가 바닥에서 아치형으로 들려 요통 유발',
      '다리를 쿵 떨어뜨리며 반동으로 들어 올림',
      '목과 어깨에 과도한 힘을 주어 턱이 들림',
    ],
    breathingTip: '다리를 올릴 때 내쉬고, 복압을 유지한 채 내릴 때 천천히 들이마십니다.',
  },
  {
    id: 'mountain_climber',
    name: '슬로우 마운틴 클라이머',
    englishName: 'Slow Mountain Climber',
    targetMuscles: '복직근 · 복사근 · 어깨 안정근',
    unit: '회',
    kcalPerUnitPerSet: 0.42,
    photos: [
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Mountain_Climbers/0.jpg',
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Mountain_Climbers/1.jpg',
    ],
    youtubeId: 'qp4UQ9luOvs',
    videoTitle: '마운틴 클라이머 정확한 자세 및 주의사항',
    stages: {
      1: { label: '20회 × 3세트', sets: 3, reps: 20, unit: '회' },
      2: { label: '30회 × 3세트', sets: 3, reps: 30, unit: '회' },
      3: { label: '40회 × 3세트', sets: 3, reps: 40, unit: '회' },
    },
    formCues: [
      '어깨 바로 아래 손목이 오도록 하이 플랭크 자세를 잡습니다.',
      '반동 없이 천천히 한쪽 무릎을 가슴 중앙까지 깊게 끌어당깁니다.',
      '복부를 강하게 수축한 뒤 제자리로 돌아가며 좌우 번갈아 진행합니다.',
    ],
    commonMistakes: [
      '엉덩이가 위로 솟아 삼각형(다운독) 자세가 됨',
      '너무 빠르게 뛰어 코어 자극 대신 발목 반동만 사용함',
      '어깨가 손목보다 뒤로 밀려 체중 지지력이 떨어짐',
    ],
    breathingTip: '무릎을 가슴으로 당길 때마다 짧고 강하게 "후-" 내쉽니다.',
  },
  {
    id: 'plank',
    name: '플랭크',
    englishName: 'Forearm Plank',
    targetMuscles: '전신 코어 · 복횡근 · 둔근',
    unit: '초',
    kcalPerUnitPerSet: 0.14,
    photos: [
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Plank/0.jpg',
      'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Plank/1.jpg',
    ],
    youtubeId: 'mUDVAgXyqZg',
    videoTitle: '허리 통증 없는 플랭크 제대로 하는 법',
    stages: {
      1: { label: '30~40초 × 3세트', sets: 3, reps: 35, unit: '초' },
      2: { label: '50초 × 3세트', sets: 3, reps: 50, unit: '초' },
      3: { label: '60초 × 3세트', sets: 3, reps: 60, unit: '초' },
    },
    formCues: [
      '어깨 바로 아래 팔꿈치를 수직으로 두고 전완으로 바닥을 밀어냅니다.',
      '귀-어깨-골반-무릎-발목이 완벽한 일직선이 되도록 유지합니다.',
      '엉덩이와 복부에 힘을 주어 골반이 아래로 처지지 않게 살짝 말아줍니다(후방경사).',
    ],
    commonMistakes: [
      '허리가 아래로 꺾이며 요추에 통증이 집중됨',
      '날개뼈가 푹 꺼져 어깨 관절에 기대어 버팀',
      '숨을 참고 얼굴에 힘을 주어 혈압이 오름',
    ],
    breathingTip: '복부 긴장을 유지한 채 얕고 규칙적인 호흡을 끝까지 이어갑니다.',
  },
];

export const CARDIO_EXERCISES: CardioExerciseDef[] = [
  { id: 'walking', name: '걷기', kcalPerMin: 4.5, presets: [20, 30, 45, 60] },
  { id: 'running', name: '러닝', kcalPerMin: 9.5, presets: [15, 20, 30, 40] },
  { id: 'cycling', name: '사이클', kcalPerMin: 7.5, presets: [20, 30, 45, 60] },
  { id: 'stretching', name: '스트레칭', kcalPerMin: 2.5, presets: [10, 15, 20, 30] },
];

export const DEFAULT_FAVORITES: FavoriteMeal[] = [
  {
    id: 'fav-1',
    name: '닭가슴살 150g + 현미밥 210g',
    calories: 495,
    carbs: 68,
    protein: 42,
    fat: 5,
    tag: 'both',
  },
  {
    id: 'fav-2',
    name: '유청 프로틴 쉐이크 + 바나나 1개',
    calories: 235,
    carbs: 31,
    protein: 25,
    fat: 2,
    tag: 'bulk',
  },
  {
    id: 'fav-3',
    name: '소고기 부채살 덮밥 (밥 250g)',
    calories: 690,
    carbs: 82,
    protein: 44,
    fat: 18,
    tag: 'bulk',
  },
  {
    id: 'fav-4',
    name: '그릭요거트 150g + 블루베리 + 아몬드',
    calories: 240,
    carbs: 18,
    protein: 16,
    fat: 11,
    tag: 'diet',
  },
  {
    id: 'fav-5',
    name: '닭가슴살 샐러드 + 삶은 계란 2개',
    calories: 360,
    carbs: 15,
    protein: 41,
    fat: 14,
    tag: 'diet',
  },
  {
    id: 'fav-6',
    name: '구운 고구마 150g + 닭가슴살 100g',
    calories: 330,
    carbs: 46,
    protein: 28,
    fat: 3,
    tag: 'both',
  },
];

export function getExerciseName(id: string): string {
  const core = CORE_EXERCISES.find((e) => e.id === id);
  if (core) return core.name;
  const cardio = CARDIO_EXERCISES.find((e) => e.id === id);
  return cardio ? cardio.name : id;
}

export function isCardioExercise(id: string): boolean {
  return CARDIO_EXERCISES.some((e) => e.id === id);
}

export function getEffectiveStageTarget(
  exerciseId: CoreExerciseId,
  stage: RoutineStage,
  customStageTargets?: CustomStageTargets
): StageTarget & { isCustom: boolean } {
  const def = CORE_EXERCISES.find((e) => e.id === exerciseId)!;
  const base = def.stages[stage];
  const custom: CustomExerciseTarget | undefined = customStageTargets?.[stage]?.[exerciseId];
  if (!custom) {
    return { ...base, isCustom: false };
  }

  const label =
    exerciseId === 'pushup' && custom.fmReps !== undefined
      ? `${custom.reps}회 (FM ${custom.fmReps} + 보조 ${custom.assistReps ?? 0}) × ${custom.sets}세트`
      : `${custom.reps}${base.unit} × ${custom.sets}세트`;

  return {
    ...base,
    sets: custom.sets,
    reps: custom.reps,
    fmReps: custom.fmReps,
    assistReps: custom.assistReps,
    label,
    isCustom: true,
  };
}
