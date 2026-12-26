import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Home,
  Calendar,
  Utensils,
  BarChart3,
  BookOpen,
  Settings,
  Dumbbell,
  Flame,
  Smartphone,
  UserCircle2,
  Cloud,
} from 'lucide-react';
import { App as CapApp } from '@capacitor/app';
import type { User } from '@supabase/supabase-js';
import {
  AiLearningEntry,
  AppSettings,
  AppState,
  CoachRoutineItem,
  CoreExerciseId,
  CustomExerciseTarget,
  DailyLog,
  FastingState,
  FavoriteMeal,
  FitnessMode,
  HealthSyncData,
  MealEntry,
  ReleaseInfo,
  RoutineStage,
  SupplementTemplate,
  TabId,
  UserProfile,
  WorkoutEntry,
} from './types';
import { CORE_EXERCISES, getEffectiveStageTarget } from './data/exercises';
import {
  calculateNutritionTargets,
  createEmptyDailyLog,
  estimateWorkoutBurn,
  formatDateKey,
  getDefaultSupplements,
  getDefaultSupplementTemplates,
} from './utils/calculations';
import { createInitialState, generateSampleState } from './utils/sampleData';
import { getModeTheme } from './utils/theme';
import { checkLatestRelease, createPreviewRelease } from './utils/updater';
import { APP_VERSION } from './version';
import { Onboarding } from './components/Onboarding';
import { HomeTab } from './components/HomeTab';
import { CalendarTab } from './components/CalendarTab';
import { DietTab } from './components/DietTab';
import { StatsTab } from './components/StatsTab';
import { GuideTab } from './components/GuideTab';
import { SettingsModal } from './components/SettingsModal';
import { AccountModal } from './components/AccountModal';
import { SupplementModal } from './components/SupplementModal';
import { AiCoachModal } from './components/AiCoachModal';
import { UpdateModal } from './components/UpdateModal';
import { AuthModal } from './components/AuthModal';
import {
  getSupabaseClient,
  handleOAuthDeepLink,
  hasGuestData,
  loadCloudState,
  mergeGuestAndCloudState,
  saveCloudState,
  signOutAccount,
} from './utils/supabase';

const STORAGE_KEY = 'fitdual_app_state_v1';

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed?.profile || !parsed?.settings) return createInitialState();
    return parsed;
  } catch {
    return createInitialState();
  }
}

export const App: React.FC = () => {
  const [state, setState] = useState<AppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [dietDate, setDietDate] = useState<string>(() => formatDateKey(new Date()));
  const [guideExerciseId, setGuideExerciseId] = useState<CoreExerciseId>('squat');
  const [guideReturnTab, setGuideReturnTab] = useState<TabId | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [showSupplements, setShowSupplements] = useState(false);
  const [showAiCoach, setShowAiCoach] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [lastCloudSync, setLastCloudSync] = useState<string | undefined>(undefined);
  const [updateRelease, setUpdateRelease] = useState<ReleaseInfo | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<ReleaseInfo | null>(null);
  const cloudSyncTimer = useRef<number | null>(null);
  const skipNextCloudSave = useRef(false);
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const todayKey = formatDateKey(new Date());

  // Reconcile local guest data & cloud data on login
  const syncAfterLogin = async (user: User, importGuestData: boolean) => {
    const localSnapshot = stateRef.current;
    const cloud = await loadCloudState(user.id);

    if (cloud?.appState?.profile) {
      if (importGuestData && hasGuestData(localSnapshot)) {
        const merged = mergeGuestAndCloudState(localSnapshot, cloud.appState);
        skipNextCloudSave.current = true;
        setState(merged);
        const res = await saveCloudState(user, merged);
        if (res.ok) {
          setLastCloudSync(new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }));
        }
      } else {
        skipNextCloudSave.current = true;
        setState(cloud.appState);
        setLastCloudSync(new Date(cloud.updatedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }));
      }
    } else if (importGuestData && hasGuestData(localSnapshot)) {
      // First login on a brand-new account: upload existing guest data immediately
      const res = await saveCloudState(user, localSnapshot);
      if (res.ok) {
        setLastCloudSync(new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }));
      }
    }
  };

  // Initialize Supabase session, Auth listener, and Android OAuth Deep Link handler
  const refreshAuthSession = async (importGuestData = true) => {
    const client = getSupabaseClient();
    if (!client) {
      setAuthUser(null);
      return;
    }
    const { data } = await client.auth.getUser();
    const user = data.user ?? null;
    setAuthUser(user);
    if (user) {
      await syncAfterLogin(user, importGuestData);
    }
  };

  useEffect(() => {
    refreshAuthSession(true);

    const client = getSupabaseClient();
    const authSub = client?.auth.onAuthStateChange(async (event, session) => {
      const user = session?.user ?? null;
      setAuthUser(user);
      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && user) {
        setShowAuth(false);
        await syncAfterLogin(user, true);
      }
    });

    const urlListenerPromise = CapApp.addListener('appUrlOpen', async ({ url }) => {
      if (url && url.startsWith('com.fitdual.app://auth-callback')) {
        const user = await handleOAuthDeepLink(url);
        if (user) {
          setAuthUser(user);
          setShowAuth(false);
          await syncAfterLogin(user, true);
        }
      }
    });

    return () => {
      authSub?.data.subscription.unsubscribe();
      urlListenerPromise.then((h) => h.remove()).catch(() => {});
    };
  }, []);

  // Debounced auto-sync to Supabase cloud when logged in
  useEffect(() => {
    if (!authUser) return;
    if (skipNextCloudSave.current) {
      skipNextCloudSave.current = false;
      return;
    }
    if (cloudSyncTimer.current) window.clearTimeout(cloudSyncTimer.current);
    cloudSyncTimer.current = window.setTimeout(async () => {
      const res = await saveCloudState(authUser, state);
      if (res.ok) {
        setLastCloudSync(new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }));
      }
    }, 1500);
    return () => {
      if (cloudSyncTimer.current) window.clearTimeout(cloudSyncTimer.current);
    };
  }, [state, authUser]);

  // Persist to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }, [state]);

  // Silent update check on startup if configured
  useEffect(() => {
    const repo = state.settings.githubRepo?.trim();
    if (!repo || repo === 'your-username/fitdual-app') return;
    let cancelled = false;
    checkLatestRelease(repo).then((res) => {
      if (!cancelled && res.hasUpdate && res.release) {
        setAvailableUpdate(res.release);
        setUpdateRelease(res.release);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const theme = getModeTheme(state.profile.mode);
  const targets = useMemo(() => calculateNutritionTargets(state.profile), [state.profile]);

  const supplementTemplates = useMemo(
    () => state.supplementTemplates ?? getDefaultSupplementTemplates(state.profile.mode),
    [state.supplementTemplates, state.profile.mode]
  );

  const todayLog: DailyLog = useMemo(() => {
    return state.logs[todayKey] ?? createEmptyDailyLog(todayKey, state.profile.mode, supplementTemplates);
  }, [state.logs, todayKey, state.profile.mode, supplementTemplates]);

  const dietDayLog: DailyLog = useMemo(() => {
    return state.logs[dietDate] ?? createEmptyDailyLog(dietDate, state.profile.mode, supplementTemplates);
  }, [state.logs, dietDate, state.profile.mode, supplementTemplates]);

  const fastingState: FastingState = state.fasting ?? { active: false, targetHours: 16 };
  const aiLearningList: AiLearningEntry[] = state.aiLearning ?? [];

  const mutateLog = (dateKey: string, updater: (log: DailyLog) => DailyLog) => {
    setState((prev) => {
      const tmpl = prev.supplementTemplates ?? getDefaultSupplementTemplates(prev.profile.mode);
      const existing = prev.logs[dateKey] ?? createEmptyDailyLog(dateKey, prev.profile.mode, tmpl);
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [dateKey]: updater(existing),
        },
      };
    });
  };

  const handleSaveSupplementTemplates = (nextTemplates: SupplementTemplate[]) => {
    setState((prev) => {
      const existingToday = prev.logs[todayKey] ?? createEmptyDailyLog(todayKey, prev.profile.mode, nextTemplates);
      const takenMap = new Map(existingToday.supplements.map((s) => [s.id, s.taken]));
      const syncedTodaySupps = nextTemplates.map((t) => ({
        id: t.id,
        name: t.dosage ? `${t.name} (${t.dosage})` : t.name,
        dosage: t.dosage,
        timing: t.timing,
        category: t.category,
        taken: takenMap.get(t.id) ?? false,
      }));
      return {
        ...prev,
        supplementTemplates: nextTemplates,
        logs: {
          ...prev.logs,
          [todayKey]: {
            ...existingToday,
            supplements: syncedTodaySupps,
          },
        },
      };
    });
  };

  const handleRecordAiLearning = (entry: Omit<AiLearningEntry, 'id' | 'createdAt'>) => {
    setState((prev) => {
      const next: AiLearningEntry = {
        ...entry,
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        aiLearning: [next, ...(prev.aiLearning ?? [])].slice(0, 50),
      };
    });
  };

  const handleCompleteOnboarding = (profile: UserProfile) => {
    setState((prev) => {
      const existingToday = prev.logs[todayKey] ?? createEmptyDailyLog(todayKey, profile.mode);
      return {
        ...prev,
        profile,
        logs: {
          ...prev.logs,
          [todayKey]: {
            ...existingToday,
            weightKg: profile.currentWeightKg,
            supplements: getDefaultSupplements(profile.mode),
          },
        },
      };
    });
  };

  const handleLoadSample = (mode: FitnessMode) => {
    setState((prev) => generateSampleState(mode, prev.settings));
    setActiveTab('home');
  };

  const handleResetAll = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(createInitialState());
    setActiveTab('home');
  };

  const handleAddWorkout = (dateKey: string, entry: Omit<WorkoutEntry, 'id' | 'timestamp'>) => {
    mutateLog(dateKey, (log) => ({
      ...log,
      workouts: [
        ...log.workouts,
        {
          ...entry,
          id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
        },
      ],
    }));
  };

  const handleDeleteWorkout = (dateKey: string, workoutId: string) => {
    mutateLog(dateKey, (log) => ({
      ...log,
      workouts: log.workouts.filter((w) => w.id !== workoutId),
    }));
  };

  // Android Hardware Back Button handler (close modals or return from Guide to Home)
  useEffect(() => {
    const backListener = CapApp.addListener('backButton', () => {
      if (updateRelease) {
        setUpdateRelease(null);
      } else if (showAiCoach) {
        setShowAiCoach(false);
      } else if (showSupplements) {
        setShowSupplements(false);
      } else if (showAuth) {
        setShowAuth(false);
      } else if (showAccount) {
        setShowAccount(false);
      } else if (showSettings) {
        setShowSettings(false);
      } else if (activeTab === 'guide' && guideReturnTab) {
        setActiveTab(guideReturnTab);
        setGuideReturnTab(null);
      } else if (activeTab !== 'home') {
        setActiveTab('home');
      } else {
        CapApp.exitApp();
      }
    });
    return () => {
      backListener.then((h) => h.remove()).catch(() => {});
    };
  }, [activeTab, guideReturnTab, showSettings, showAccount, showAuth, showSupplements, showAiCoach, updateRelease]);

  const handleUpdateCustomTarget = (
    stage: RoutineStage,
    exerciseId: CoreExerciseId,
    target: CustomExerciseTarget
  ) => {
    setState((prev) => ({
      ...prev,
      customStageTargets: {
        ...(prev.customStageTargets ?? {}),
        [stage]: {
          ...(prev.customStageTargets?.[stage] ?? {}),
          [exerciseId]: target,
        },
      },
    }));
  };

  const handleResetCustomTarget = (stage: RoutineStage, exerciseId: CoreExerciseId) => {
    setState((prev) => {
      const stageObj = { ...(prev.customStageTargets?.[stage] ?? {}) };
      delete stageObj[exerciseId];
      return {
        ...prev,
        customStageTargets: {
          ...(prev.customStageTargets ?? {}),
          [stage]: stageObj,
        },
      };
    });
  };

  const handleCompleteStageAll = (dateKey: string) => {
    const stage = state.profile.stage;
    mutateLog(dateKey, (log) => {
      const existingIds = new Set(log.workouts.map((w) => w.exerciseId));
      const additions: WorkoutEntry[] = [];
      for (const ex of CORE_EXERCISES) {
        if (existingIds.has(ex.id)) continue;
        const eff = getEffectiveStageTarget(ex.id, stage, state.customStageTargets);
        additions.push({
          id: `w-${Date.now()}-${ex.id}`,
          exerciseId: ex.id,
          sets: eff.sets,
          reps: eff.reps,
          fmReps: eff.fmReps,
          assistReps: eff.assistReps,
          estimatedBurnKcal: estimateWorkoutBurn(ex.id, eff.sets, eff.reps),
          timestamp: new Date().toISOString(),
        });
      }
      return { ...log, workouts: [...log.workouts, ...additions] };
    });
  };

  const handleUpdateWeight = (dateKey: string, weightKg: number) => {
    setState((prev) => {
      const existing = prev.logs[dateKey] ?? createEmptyDailyLog(dateKey, prev.profile.mode);
      return {
        ...prev,
        profile:
          dateKey === todayKey
            ? { ...prev.profile, currentWeightKg: weightKg }
            : prev.profile,
        logs: {
          ...prev.logs,
          [dateKey]: { ...existing, weightKg },
        },
      };
    });
  };

  const handleAddMeal = (dateKey: string, meal: Omit<MealEntry, 'id' | 'timestamp'>) => {
    mutateLog(dateKey, (log) => ({
      ...log,
      meals: [
        ...log.meals,
        {
          ...meal,
          id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
        },
      ],
    }));
  };

  const handleDeleteMeal = (dateKey: string, mealId: string) => {
    mutateLog(dateKey, (log) => ({
      ...log,
      meals: log.meals.filter((m) => m.id !== mealId),
    }));
  };

  const handleUpdateHealth = (data: HealthSyncData) => {
    mutateLog(todayKey, (log) => ({ ...log, health: data }));
  };

  const handleUpdateMoodMemo = (dateKey: string, mood?: 1 | 2 | 3 | 4 | 5, memo?: string) => {
    mutateLog(dateKey, (log) => ({ ...log, mood, memo }));
  };

  const handleUpdateFasting = (fasting: FastingState) => {
    setState((prev) => ({ ...prev, fasting }));
  };

  const handleAddFavorite = (fav: Omit<FavoriteMeal, 'id'>) => {
    setState((prev) => ({
      ...prev,
      favorites: [
        { ...fav, id: `fav-${Date.now()}` },
        ...prev.favorites,
      ],
    }));
  };

  const handleUpdateProfile = (nextProfile: UserProfile) => {
    setState((prev) => {
      const modeChanged = prev.profile.mode !== nextProfile.mode;
      const existingToday = prev.logs[todayKey];
      return {
        ...prev,
        profile: nextProfile,
        logs:
          modeChanged && existingToday
            ? {
                ...prev.logs,
                [todayKey]: {
                  ...existingToday,
                  supplements: getDefaultSupplements(nextProfile.mode),
                },
              }
            : prev.logs,
      };
    });
  };

  const handleUpdateSettings = (settings: AppSettings) => {
    setState((prev) => ({ ...prev, settings }));
  };

  const handleImportJson = (raw: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(raw) as AppState;
      if (!parsed?.profile || !parsed?.logs) {
        return { ok: false, message: '올바른 FitDual 백업 JSON 형식이 아닙니다.' };
      }
      setState(parsed);
      return { ok: true, message: '백업 데이터를 성공적으로 복원했습니다.' };
    } catch {
      return { ok: false, message: 'JSON 파싱에 실패했습니다.' };
    }
  };

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: '홈', icon: <Home className="w-5 h-5" /> },
    { id: 'calendar', label: '캘린더', icon: <Calendar className="w-5 h-5" /> },
    { id: 'diet', label: '식단', icon: <Utensils className="w-5 h-5" /> },
    { id: 'stats', label: '통계', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'guide', label: '가이드', icon: <BookOpen className="w-5 h-5" /> },
  ];

  const appContent = !state.profile.onboarded ? (
    <div className="h-full overflow-y-auto bg-zinc-950">
      <Onboarding
        initialProfile={state.profile}
        onComplete={handleCompleteOnboarding}
        onLoadSample={handleLoadSample}
        onOpenAuth={() => setShowAuth(true)}
      />
    </div>
  ) : (
    <div className="h-full flex flex-col bg-zinc-950 text-zinc-100 relative">
      {/* Top App Bar */}
      <header className="safe-top shrink-0 px-4 py-3 border-b border-zinc-800/80 bg-zinc-950/95 backdrop-blur flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className={`w-8 h-8 rounded-xl bg-gradient-to-br ${theme.gradient} flex items-center justify-center shadow`}
          >
            {state.profile.mode === 'bulk' ? (
              <Dumbbell className="w-4 h-4 text-zinc-950" />
            ) : (
              <Flame className="w-4 h-4 text-white" />
            )}
          </div>
          <div>
            <div className="text-sm font-extrabold tracking-tight leading-none flex items-center gap-1.5">
              FitDual
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${theme.badgeClass}`}>
                {theme.shortLabel}
              </span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">{todayKey} · v{APP_VERSION}</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {availableUpdate && (
            <button
              onClick={() => setUpdateRelease(availableUpdate)}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[11px] font-bold animate-pulse"
            >
              v{availableUpdate.version} 업데이트
            </button>
          )}
          <button
            onClick={() => (authUser ? setShowAccount(true) : setShowAuth(true))}
            className={`p-2 rounded-xl border ${
              authUser
                ? 'bg-sky-500/15 border-sky-500/35 text-sky-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
            }`}
            aria-label={authUser ? '로그인 · 계정 관리' : '계정 로그인'}
            title={authUser ? '로그인 · 계정 관리' : '로그인 / 회원가입'}
          >
            {authUser ? <Cloud className="w-4 h-4" /> : <UserCircle2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
            aria-label="설정 열기"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 overflow-y-auto">
        {activeTab === 'home' && (
          <HomeTab
            profile={state.profile}
            todayLog={todayLog}
            targets={targets}
            soundEnabled={state.settings.soundEnabled}
            fasting={fastingState}
            customStageTargets={state.customStageTargets}
            onChangeStage={(stage: RoutineStage) =>
              setState((prev) => ({ ...prev, profile: { ...prev.profile, stage } }))
            }
            onUpdateCustomTarget={handleUpdateCustomTarget}
            onResetCustomTarget={handleResetCustomTarget}
            onUpdateWater={(delta) =>
              mutateLog(todayKey, (log) => ({ ...log, waterMl: Math.max(0, log.waterMl + delta) }))
            }
            onToggleSupplement={(suppId) =>
              mutateLog(todayKey, (log) => ({
                ...log,
                supplements: log.supplements.map((s) => (s.id === suppId ? { ...s, taken: !s.taken } : s)),
              }))
            }
            onAddWorkout={(entry) => handleAddWorkout(todayKey, entry)}
            onCompleteStageAll={() => handleCompleteStageAll(todayKey)}
            onOpenGuide={(exId) => {
              setGuideExerciseId(exId);
              setGuideReturnTab('home');
              setActiveTab('guide');
            }}
            onUpdateHealth={handleUpdateHealth}
            onUpdateFasting={handleUpdateFasting}
            onOpenSupplementManager={() => setShowSupplements(true)}
            onOpenAiCoach={() => setShowAiCoach(true)}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarTab
            profile={state.profile}
            logs={state.logs}
            favorites={state.favorites}
            customStageTargets={state.customStageTargets}
            onAddWorkout={handleAddWorkout}
            onDeleteWorkout={handleDeleteWorkout}
            onAddMeal={handleAddMeal}
            onDeleteMeal={handleDeleteMeal}
            onUpdateWeight={handleUpdateWeight}
            onUpdateMoodMemo={handleUpdateMoodMemo}
            onCompleteStageForDate={handleCompleteStageAll}
            onOpenDietForDate={(dateKey) => {
              setDietDate(dateKey);
              setActiveTab('diet');
            }}
          />
        )}

        {activeTab === 'diet' && (
          <DietTab
            profile={state.profile}
            selectedDate={dietDate}
            onChangeDate={setDietDate}
            dayLog={dietDayLog}
            targets={targets}
            favorites={state.favorites}
            geminiApiKey={state.settings.geminiApiKey}
            aiLearning={aiLearningList}
            onAddMeal={handleAddMeal}
            onDeleteMeal={handleDeleteMeal}
            onAddFavorite={handleAddFavorite}
            onRecordAiLearning={handleRecordAiLearning}
            onOpenSettings={() => setShowSettings(true)}
          />
        )}

        {activeTab === 'stats' && (
          <StatsTab
            profile={state.profile}
            logs={state.logs}
            targets={targets}
            onUpdateTodayWeight={(w) => handleUpdateWeight(todayKey, w)}
          />
        )}

        {activeTab === 'guide' && (
          <GuideTab
            profile={state.profile}
            selectedId={guideExerciseId}
            customStageTargets={state.customStageTargets}
            canGoBack={guideReturnTab !== null}
            onBack={() => {
              setActiveTab(guideReturnTab ?? 'home');
              setGuideReturnTab(null);
            }}
            onSelect={setGuideExerciseId}
          />
        )}
      </main>

      {/* Bottom 5-Tab Navigation */}
      <nav className="safe-bottom shrink-0 border-t border-zinc-800/90 bg-zinc-950/95 backdrop-blur px-2 pt-1.5 pb-2">
        <div className="grid grid-cols-5 gap-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'guide') setGuideReturnTab(null);
                  setActiveTab(item.id);
                }}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  active ? `${theme.accentText} ${theme.accentSoftBg}` : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {item.icon}
                <span className="text-[10px] font-semibold mt-0.5">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-zinc-950 md:bg-gradient-to-br md:from-zinc-950 md:via-zinc-900 md:to-zinc-950 md:flex md:flex-col md:items-center md:justify-center md:py-6">
      {/* Desktop PC Preview Quick Toolbar (Hidden on Mobile / Android APK) */}
      <div className="hidden md:flex items-center gap-2 mb-3 px-4 py-2 rounded-2xl bg-zinc-900/90 border border-zinc-800 text-xs text-zinc-300 shadow-lg">
        <Smartphone className="w-4 h-4 text-zinc-400" />
        <span className="font-semibold text-zinc-200 mr-2">PC 미리보기 (390×844)</span>
        <button
          onClick={() => handleLoadSample('bulk')}
          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold hover:bg-emerald-500/25"
        >
          벌크업 샘플
        </button>
        <button
          onClick={() => handleLoadSample('diet')}
          className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 font-semibold hover:bg-rose-500/25"
        >
          다이어트 샘플
        </button>
        <button
          onClick={() => setUpdateRelease(createPreviewRelease(state.settings.githubRepo))}
          className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium"
        >
          업데이트 팝업 미리보기
        </button>
      </div>

      {/* Smartphone Frame on Desktop / Full Screen on Mobile */}
      <div className="w-full h-[100dvh] md:w-[390px] md:h-[844px] md:rounded-[42px] md:border-[8px] md:border-zinc-800 md:shadow-[0_25px_70px_-15px_rgba(0,0,0,0.85)] overflow-hidden bg-zinc-950 relative">
        {appContent}
      </div>

      {/* Modals */}
      {showSettings && (
        <SettingsModal
          state={state}
          onClose={() => setShowSettings(false)}
          onUpdateProfile={handleUpdateProfile}
          onUpdateSettings={handleUpdateSettings}
          onLoadSample={handleLoadSample}
          onResetAll={handleResetAll}
          onPreviewUpdateModal={() => {
            setShowSettings(false);
            setUpdateRelease(createPreviewRelease(state.settings.githubRepo));
          }}
          onFoundRelease={(rel) => {
            setShowSettings(false);
            setAvailableUpdate(rel);
            setUpdateRelease(rel);
          }}
        />
      )}

      {showAccount && authUser && (
        <AccountModal
          state={state}
          authUser={authUser}
          lastCloudSync={lastCloudSync}
          onSyncCloudNow={async () => {
            const res = await saveCloudState(authUser, state);
            if (res.ok) {
              setLastCloudSync(new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }));
              return '클라우드에 최신 기록을 저장했습니다.';
            }
            return `동기화 실패: ${res.error}`;
          }}
          onSignOut={async () => {
            await signOutAccount();
            setAuthUser(null);
            setLastCloudSync(undefined);
          }}
          onImportJson={handleImportJson}
          onClose={() => setShowAccount(false)}
        />
      )}

      {showSupplements && (
        <SupplementModal
          mode={state.profile.mode}
          templates={supplementTemplates}
          geminiApiKey={state.settings.geminiApiKey}
          onSaveTemplates={handleSaveSupplementTemplates}
          onClose={() => setShowSupplements(false)}
        />
      )}

      {showAiCoach && (
        <AiCoachModal
          mode={state.profile.mode}
          stage={state.profile.stage}
          customStageTargets={state.customStageTargets}
          savedRoutine={state.coachRoutine}
          soundEnabled={state.settings.soundEnabled}
          onSaveRoutine={(items: CoachRoutineItem[]) =>
            setState((prev) => ({ ...prev, coachRoutine: items }))
          }
          onCompleteSession={(entries) => {
            mutateLog(todayKey, (log) => ({
              ...log,
              workouts: [
                ...log.workouts,
                ...entries.map((e, idx) => ({
                  ...e,
                  id: `w-ai-${Date.now()}-${idx}`,
                  timestamp: new Date().toISOString(),
                })),
              ],
            }));
          }}
          onClose={() => setShowAiCoach(false)}
        />
      )}

      {showAuth && !authUser && (
        <AuthModal
          mode={state.profile.mode}
          hasLocalGuestData={hasGuestData(state)}
          onClose={() => setShowAuth(false)}
          onAuthSuccess={async (importGuestData) => {
            await refreshAuthSession(importGuestData);
            setShowAuth(false);
          }}
        />
      )}

      {updateRelease && (
        <UpdateModal
          release={updateRelease}
          mode={state.profile.mode}
          onClose={() => setUpdateRelease(null)}
        />
      )}
    </div>
  );
};

export default App;
