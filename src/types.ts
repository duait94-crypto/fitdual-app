export type FitnessMode = 'bulk' | 'diet';
export type Gender = 'male' | 'female';
export type RoutineStage = 1 | 2 | 3;
export type TabId = 'home' | 'calendar' | 'diet' | 'stats' | 'guide';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type CoreExerciseId =
  | 'squat'
  | 'pushup'
  | 'superman_pull'
  | 'leg_raise'
  | 'mountain_climber'
  | 'plank';

export type CardioExerciseId = 'walking' | 'running' | 'cycling' | 'stretching';
export type ExerciseId = CoreExerciseId | CardioExerciseId;

export interface UserProfile {
  name: string;
  mode: FitnessMode;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  age: number;
  gender: Gender;
  stage: RoutineStage;
  onboarded: boolean;
}

export interface SupplementItem {
  id: string;
  name: string;
  dosage?: string;
  timing?: '아침' | '점심' | '저녁' | '운동전후' | '취침전';
  category?: '영양제' | '복용약';
  taken: boolean;
}

export interface SupplementTemplate {
  id: string;
  name: string;
  dosage?: string;
  timing: '아침' | '점심' | '저녁' | '운동전후' | '취침전';
  category: '영양제' | '복용약';
}

export interface AnalyzedFoodItem {
  name: string;
  portion: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
}

export interface AiLearningEntry {
  id: string;
  aiName: string;
  aiCalories: number;
  userName: string;
  userCalories: number;
  userCarbs: number;
  userProtein: number;
  userFat: number;
  deltaKcal: number;
  createdAt: string;
}

export interface WorkoutEntry {
  id: string;
  exerciseId: ExerciseId;
  sets: number;
  reps: number; // reps, seconds (plank), or minutes (cardio/stretching)
  fmReps?: number; // pushup FM reps per set
  assistReps?: number; // pushup assisted reps per set
  estimatedBurnKcal: number;
  timestamp: string;
}

export interface MealEntry {
  id: string;
  mealType: MealType;
  name: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  aiComment?: string;
  imageThumb?: string;
  timestamp: string;
}

export interface HealthSyncData {
  steps: number;
  activeCaloriesKcal: number;
  totalCaloriesKcal: number;
  exerciseMinutes: number;
  syncedAt: string;
  source: 'samsung_health' | 'manual';
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  weightKg?: number;
  waterMl: number;
  supplements: SupplementItem[];
  workouts: WorkoutEntry[];
  meals: MealEntry[];
  health?: HealthSyncData;
  mood?: 1 | 2 | 3 | 4 | 5;
  memo?: string;
}

export interface FavoriteMeal {
  id: string;
  name: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  tag: 'bulk' | 'diet' | 'both';
}

export interface FastingState {
  active: boolean;
  startedAt?: string; // ISO
  targetHours: 12 | 14 | 16 | 18;
}

export interface AppSettings {
  geminiApiKey: string;
  githubRepo: string;
  reminderDays: number[]; // 0=Sun..6=Sat
  reminderTime: string; // HH:mm
  soundEnabled: boolean;
}

export interface CustomExerciseTarget {
  sets: number;
  reps: number;
  fmReps?: number;
  assistReps?: number;
}

export type CustomStageTargets = Partial<Record<RoutineStage, Partial<Record<CoreExerciseId, CustomExerciseTarget>>>>;

export interface CoachRoutineItem {
  id: string;
  exerciseId: CoreExerciseId;
  target: number; // reps or seconds (for plank)
  sets: number;
  restSeconds: number;
}

export interface AppState {
  profile: UserProfile;
  logs: Record<string, DailyLog>;
  favorites: FavoriteMeal[];
  settings: AppSettings;
  fasting?: FastingState;
  supplementTemplates?: SupplementTemplate[];
  aiLearning?: AiLearningEntry[];
  customStageTargets?: CustomStageTargets;
  coachRoutine?: CoachRoutineItem[];
}

export interface NutritionTargets {
  bmr: number;
  tdee: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface ReleaseInfo {
  version: string;
  tagName: string;
  releaseNotes: string;
  apkUrl: string;
  htmlUrl: string;
  publishedAt: string;
  isPreview?: boolean;
}
