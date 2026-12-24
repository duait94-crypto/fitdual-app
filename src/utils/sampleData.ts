import { AppState, DailyLog, FitnessMode } from '../types';
import { DEFAULT_FAVORITES } from '../data/exercises';
import { addDays, estimateWorkoutBurn, formatDateKey, getDefaultSupplements } from './calculations';

export function createInitialState(): AppState {
  return {
    profile: {
      name: '사용자',
      mode: 'bulk',
      heightCm: 175,
      currentWeightKg: 68,
      targetWeightKg: 74,
      age: 28,
      gender: 'male',
      stage: 1,
      onboarded: false,
    },
    logs: {},
    favorites: DEFAULT_FAVORITES,
    settings: {
      geminiApiKey: '',
      githubRepo: 'duait94-crypto/fitdual-app',
      reminderDays: [1, 3, 5],
      reminderTime: '19:30',
      soundEnabled: true,
    },
  };
}

export function generateSampleState(mode: FitnessMode, existingSettings?: AppState['settings']): AppState {
  const todayStr = formatDateKey(new Date());
  const logs: Record<string, DailyLog> = {};

  const isBulk = mode === 'bulk';
  const startWeight = isBulk ? 66.2 : 76.8;
  const endWeight = isBulk ? 68.4 : 73.5;
  const totalDays = 21;

  for (let i = totalDays - 1; i >= 0; i--) {
    const dateKey = addDays(todayStr, -i);
    const [y, m, d] = dateKey.split('-').map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    const progress = (totalDays - 1 - i) / (totalDays - 1);
    const jitter = Math.sin(i * 1.3) * 0.25;
    const weightKg = Number((startWeight + (endWeight - startWeight) * progress + jitter).toFixed(1));

    const isWorkoutDay = dow === 1 || dow === 3 || dow === 5;
    const workouts: DailyLog['workouts'] = [];

    if (isWorkoutDay && (i > 0 || i === 0)) {
      const fmPushup = Math.min(20, Math.round(6 + progress * 9));
      const assistPushup = Math.max(0, 16 - fmPushup);

      if (i > 0) {
        workouts.push(
          {
            id: `w-${dateKey}-sq`,
            exerciseId: 'squat',
            sets: 3,
            reps: isBulk ? 25 : 20,
            estimatedBurnKcal: estimateWorkoutBurn('squat', 3, isBulk ? 25 : 20),
            timestamp: `${dateKey}T19:10:00`,
          },
          {
            id: `w-${dateKey}-pu`,
            exerciseId: 'pushup',
            sets: 3,
            reps: fmPushup + assistPushup,
            fmReps: fmPushup,
            assistReps: assistPushup,
            estimatedBurnKcal: estimateWorkoutBurn('pushup', 3, fmPushup + assistPushup),
            timestamp: `${dateKey}T19:18:00`,
          },
          {
            id: `w-${dateKey}-sp`,
            exerciseId: 'superman_pull',
            sets: 3,
            reps: 15,
            estimatedBurnKcal: estimateWorkoutBurn('superman_pull', 3, 15),
            timestamp: `${dateKey}T19:25:00`,
          },
          {
            id: `w-${dateKey}-lr`,
            exerciseId: 'leg_raise',
            sets: 3,
            reps: 18,
            estimatedBurnKcal: estimateWorkoutBurn('leg_raise', 3, 18),
            timestamp: `${dateKey}T19:32:00`,
          },
          {
            id: `w-${dateKey}-mc`,
            exerciseId: 'mountain_climber',
            sets: 3,
            reps: 25,
            estimatedBurnKcal: estimateWorkoutBurn('mountain_climber', 3, 25),
            timestamp: `${dateKey}T19:40:00`,
          },
          {
            id: `w-${dateKey}-pl`,
            exerciseId: 'plank',
            sets: 3,
            reps: 45,
            estimatedBurnKcal: estimateWorkoutBurn('plank', 3, 45),
            timestamp: `${dateKey}T19:48:00`,
          }
        );
      } else {
        // Today: partially done so user can test completing the rest
        workouts.push(
          {
            id: `w-${dateKey}-sq`,
            exerciseId: 'squat',
            sets: 3,
            reps: isBulk ? 25 : 20,
            estimatedBurnKcal: estimateWorkoutBurn('squat', 3, isBulk ? 25 : 20),
            timestamp: `${dateKey}T18:30:00`,
          },
          {
            id: `w-${dateKey}-pu`,
            exerciseId: 'pushup',
            sets: 3,
            reps: 16,
            fmReps: 12,
            assistReps: 4,
            estimatedBurnKcal: estimateWorkoutBurn('pushup', 3, 16),
            timestamp: `${dateKey}T18:40:00`,
          }
        );
      }
    }

    if (!isBulk && (dow === 2 || dow === 4 || dow === 6)) {
      workouts.push({
        id: `w-${dateKey}-cardio`,
        exerciseId: dow === 4 ? 'running' : 'walking',
        sets: 1,
        reps: dow === 4 ? 25 : 40,
        estimatedBurnKcal: estimateWorkoutBurn(dow === 4 ? 'running' : 'walking', 1, dow === 4 ? 25 : 40),
        timestamp: `${dateKey}T20:00:00`,
      });
    }

    const meals: DailyLog['meals'] = isBulk
      ? [
          {
            id: `m-${dateKey}-1`,
            mealType: 'breakfast',
            name: '오트밀 + 계란 3개 + 바나나',
            calories: 620,
            carbs: 78,
            protein: 32,
            fat: 18,
            aiComment: '탄수화물과 양질의 단백질이 균형 잡혀 벌크업 아침으로 훌륭해요!',
            timestamp: `${dateKey}T08:15:00`,
          },
          {
            id: `m-${dateKey}-2`,
            mealType: 'lunch',
            name: '소고기 덮밥 + 미소국',
            calories: 840,
            carbs: 105,
            protein: 45,
            fat: 24,
            aiComment: '근성장에 필요한 에너지와 단백질이 풍부합니다.',
            timestamp: `${dateKey}T12:30:00`,
          },
          ...(i > 0
            ? [
                {
                  id: `m-${dateKey}-3`,
                  mealType: 'dinner' as const,
                  name: '닭가슴살 200g + 현미밥 250g + 김치',
                  calories: 710,
                  carbs: 86,
                  protein: 56,
                  fat: 10,
                  aiComment: '운동 후 근회복에 최적화된 고단백 식단입니다.',
                  timestamp: `${dateKey}T19:50:00`,
                },
                {
                  id: `m-${dateKey}-4`,
                  mealType: 'snack' as const,
                  name: '유청 프로틴 쉐이크 + 땅콩버터 식빵',
                  calories: 460 + (i % 3) * 60,
                  carbs: 48,
                  protein: 34,
                  fat: 15,
                  timestamp: `${dateKey}T21:30:00`,
                },
              ]
            : [
                {
                  id: `m-${dateKey}-4`,
                  mealType: 'snack' as const,
                  name: '유청 프로틴 쉐이크 + 바나나',
                  calories: 260,
                  carbs: 34,
                  protein: 26,
                  fat: 2,
                  timestamp: `${dateKey}T16:00:00`,
                },
              ]),
        ]
      : [
          {
            id: `m-${dateKey}-1`,
            mealType: 'breakfast',
            name: '그릭요거트 150g + 블루베리 + 아몬드',
            calories: 255,
            carbs: 20,
            protein: 17,
            fat: 11,
            aiComment: '포만감이 오래가고 당류가 낮아 다이어트 아침으로 완벽해요.',
            timestamp: `${dateKey}T08:20:00`,
          },
          {
            id: `m-${dateKey}-2`,
            mealType: 'lunch',
            name: '닭가슴살 현미 도시락 + 샐러드',
            calories: 510,
            carbs: 54,
            protein: 44,
            fat: 11,
            aiComment: '단백질 비중이 높아 근손실 방지에 좋습니다.',
            timestamp: `${dateKey}T12:40:00`,
          },
          ...(i > 0
            ? [
                {
                  id: `m-${dateKey}-3`,
                  mealType: 'dinner' as const,
                  name: '연어 포케 볼 (현미 소량)',
                  calories: 490 + (i % 4 === 0 ? 380 : 0),
                  carbs: 42,
                  protein: 34,
                  fat: 18,
                  aiComment:
                    i % 4 === 0
                      ? '오늘은 목표 칼로리를 다소 초과했어요. 내일 유산소 20분 추가를 추천합니다.'
                      : '오메가3와 단백질이 풍부한 깔끔한 저녁입니다.',
                  timestamp: `${dateKey}T18:50:00`,
                },
              ]
            : [
                {
                  id: `m-${dateKey}-3`,
                  mealType: 'dinner' as const,
                  name: '두부 샐러드 + 삶은 계란 2개',
                  calories: 380,
                  carbs: 18,
                  protein: 31,
                  fat: 18,
                  aiComment: '저탄수 고단백으로 저녁 감량에 아주 좋습니다.',
                  timestamp: `${dateKey}T18:30:00`,
                },
              ]),
        ];

    const supplements = getDefaultSupplements(mode).map((s, idx) => ({
      ...s,
      taken: i > 0 ? true : idx < 2,
    }));

    logs[dateKey] = {
      date: dateKey,
      weightKg,
      waterMl: i > 0 ? (isBulk ? 2500 : 2250) : 1250,
      supplements,
      workouts,
      meals,
    };
  }

  return {
    profile: {
      name: isBulk ? '민수 (벌크업)' : '지은 (다이어트)',
      mode,
      heightCm: isBulk ? 176 : 165,
      currentWeightKg: endWeight,
      targetWeightKg: isBulk ? 73.0 : 66.0,
      age: isBulk ? 27 : 26,
      gender: isBulk ? 'male' : 'female',
      stage: 2,
      onboarded: true,
    },
    logs,
    favorites: DEFAULT_FAVORITES,
    settings: existingSettings ?? createInitialState().settings,
  };
}
