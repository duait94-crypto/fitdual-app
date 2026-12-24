import { DailyLog, ExerciseId, FitnessMode, NutritionTargets, SupplementItem, UserProfile } from '../types';
import { CARDIO_EXERCISES, CORE_EXERCISES } from '../data/exercises';

export function formatDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return formatDateKey(dt);
}

export function calculateNutritionTargets(profile: UserProfile): NutritionTargets {
  const { currentWeightKg, heightCm, age, gender, mode } = profile;
  const base = 10 * currentWeightKg + 6.25 * heightCm - 5 * age;
  const bmr = Math.round(gender === 'male' ? base + 5 : base - 161);
  const tdee = Math.round(bmr * 1.55);

  if (mode === 'bulk') {
    const calories = tdee + 350;
    const protein = Math.round(currentWeightKg * 1.8);
    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(100, Math.round((calories - protein * 4 - fat * 9) / 4));
    return { bmr, tdee, calories, protein, carbs, fat };
  } else {
    const calories = Math.max(1200, tdee - 400);
    const protein = Math.round(currentWeightKg * 1.6);
    const fat = Math.round((calories * 0.25) / 9);
    const carbs = Math.max(60, Math.round((calories - protein * 4 - fat * 9) / 4));
    return { bmr, tdee, calories, protein, carbs, fat };
  }
}

export function getDefaultSupplements(mode: FitnessMode): SupplementItem[] {
  if (mode === 'bulk') {
    return [
      { id: 'creatine', name: '크레아틴 5g', taken: false },
      { id: 'whey', name: '유청 단백질', taken: false },
      { id: 'multivitamin', name: '종합비타민', taken: false },
      { id: 'omega3', name: '오메가3', taken: false },
    ];
  }
  return [
    { id: 'multivitamin', name: '종합비타민', taken: false },
    { id: 'omega3', name: '오메가3', taken: false },
    { id: 'probiotics', name: '유산균', taken: false },
    { id: 'magnesium', name: '마그네슘', taken: false },
  ];
}

export function createEmptyDailyLog(date: string, mode: FitnessMode): DailyLog {
  return {
    date,
    waterMl: 0,
    supplements: getDefaultSupplements(mode),
    workouts: [],
    meals: [],
  };
}

export function estimateWorkoutBurn(exerciseId: ExerciseId, sets: number, reps: number): number {
  const core = CORE_EXERCISES.find((e) => e.id === exerciseId);
  if (core) {
    return Math.round(core.kcalPerUnitPerSet * sets * reps);
  }
  const cardio = CARDIO_EXERCISES.find((e) => e.id === exerciseId);
  if (cardio) {
    return Math.round(cardio.kcalPerMin * reps * Math.max(1, sets));
  }
  return 0;
}

export function sumDailyMeals(log?: DailyLog) {
  if (!log) return { calories: 0, carbs: 0, protein: 0, fat: 0 };
  return log.meals.reduce(
    (acc, m) => ({
      calories: acc.calories + m.calories,
      carbs: acc.carbs + m.carbs,
      protein: acc.protein + m.protein,
      fat: acc.fat + m.fat,
    }),
    { calories: 0, carbs: 0, protein: 0, fat: 0 }
  );
}

export function sumDailyBurn(log?: DailyLog): number {
  if (!log) return 0;
  return log.workouts.reduce((acc, w) => acc + w.estimatedBurnKcal, 0);
}

export function getStartOfWeek(date: Date = new Date()): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0 Sun .. 6 Sat
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  d.setDate(d.getDate() + diff);
  return d;
}

export function getWeeklyWorkoutCount(logs: Record<string, DailyLog>, refDate: Date = new Date()): number {
  const monday = getStartOfWeek(refDate);
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + i);
    const key = formatDateKey(dt);
    if (logs[key] && logs[key].workouts.length > 0) {
      count++;
    }
  }
  return count;
}

export function getConsecutiveWorkoutWeeks(logs: Record<string, DailyLog>): number {
  let weeks = 0;
  const cursor = getStartOfWeek(new Date());
  for (let w = 0; w < 52; w++) {
    const count = getWeeklyWorkoutCount(logs, cursor);
    if (count >= 1) {
      weeks++;
      cursor.setDate(cursor.getDate() - 7);
    } else {
      break;
    }
  }
  return weeks;
}
