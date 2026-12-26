import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { AppState, DailyLog } from '../types';

const CONFIG_STORAGE_KEY = 'fitdual_supabase_config_v1';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface EnabledProviders {
  google: boolean;
  kakao: boolean;
  email: boolean;
  mailerAutoconfirm: boolean;
}

export function getSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      if (parsed.url?.trim() && parsed.anonKey?.trim()) {
        return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim() };
      }
    }
  } catch {
    // ignore
  }

  return { url: envUrl, anonKey: envKey };
}

export function saveSupabaseConfig(cfg: SupabaseConfig) {
  cachedClient = null;
  cachedKey = '';
  try {
    if (!cfg.url.trim() || !cfg.anonKey.trim()) {
      localStorage.removeItem(CONFIG_STORAGE_KEY);
    } else {
      localStorage.setItem(
        CONFIG_STORAGE_KEY,
        JSON.stringify({ url: cfg.url.trim(), anonKey: cfg.anonKey.trim() })
      );
    }
  } catch {
    // ignore
  }
}

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedKey === sig) return cachedClient;

  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedKey = sig;
  return cachedClient;
}

export async function fetchEnabledProviders(): Promise<EnabledProviders | null> {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  try {
    const res = await fetch(`${cfg.url.replace(/\/+$/, '')}/auth/v1/settings`, {
      headers: { apikey: cfg.anonKey },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      google: Boolean(data?.external?.google),
      kakao: Boolean(data?.external?.kakao),
      email: Boolean(data?.external?.email),
      mailerAutoconfirm: Boolean(data?.mailer_autoconfirm),
    };
  } catch {
    return null;
  }
}

export function normalizePhone(raw: string): string {
  return raw.replace(/[^0-9]/g, '');
}

export function formatPhoneDisplay(raw: string): string {
  const d = normalizePhone(raw);
  if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return raw;
}

// Verified Supabase-compatible synthetic email for zero-SMS phone signup
function phoneToSyntheticEmail(phone: string): string {
  const digits = normalizePhone(phone);
  return `u${digits}@fitdual.com`;
}

export async function signUpWithPhone(phone: string, password: string, nickname: string) {
  const client = getSupabaseClient();
  if (!client) throw new Error('클라우드 서버(Supabase)가 아직 연결되지 않았습니다. 설정에서 연결해 주세요.');

  const digits = normalizePhone(phone);
  if (digits.length < 10 || digits.length > 11) {
    throw new Error('올바른 휴대폰 번호(10~11자리)를 입력해 주세요.');
  }
  if (password.length < 6) {
    throw new Error('비밀번호는 6자리 이상으로 입력해 주세요.');
  }

  const email = phoneToSyntheticEmail(digits);
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: {
        phone: formatPhoneDisplay(digits),
        full_name: nickname.trim() || `회원_${digits.slice(-4)}`,
        login_type: 'phone',
      },
    },
  });

  if (error) {
    const lower = error.message.toLowerCase();
    if (lower.includes('already registered') || lower.includes('already exists')) {
      throw new Error('이미 가입된 휴대폰 번호입니다. 로그인 탭에서 로그인해 주세요.');
    }
    throw new Error(`회원가입 오류: ${error.message}`);
  }

  if (!data.session) {
    throw new Error(
      '계정이 생성되었으나 Supabase 대시보드에서 [Authentication → Providers → Email → Confirm email]이 켜져 있어 즉시 로그인이 차단되었습니다. 해당 옵션을 OFF로 꺼주세요.'
    );
  }

  return data.user;
}

export async function signInWithPhone(phone: string, password: string) {
  const client = getSupabaseClient();
  if (!client) throw new Error('클라우드 서버(Supabase)가 아직 연결되지 않았습니다. 설정에서 연결해 주세요.');

  const digits = normalizePhone(phone);
  if (digits.length < 10) {
    throw new Error('휴대폰 번호를 정확히 입력해 주세요.');
  }

  const email = phoneToSyntheticEmail(digits);
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    const lower = error.message.toLowerCase();
    if (lower.includes('email not confirmed')) {
      throw new Error(
        'Supabase 대시보드에서 [Authentication → Providers → Email → Confirm email]이 켜져 있어 로그인이 보류되었습니다. 해당 옵션을 OFF로 끈 뒤 다시 시도해 주세요.'
      );
    }
    throw new Error('휴대폰 번호 또는 비밀번호가 올바르지 않습니다.');
  }
  return data.user;
}

export async function signInWithSocial(provider: 'google' | 'kakao') {
  const client = getSupabaseClient();
  if (!client) throw new Error('클라우드 서버(Supabase)가 아직 연결되지 않았습니다. 설정에서 연결해 주세요.');

  const label = provider === 'kakao' ? '카카오톡' : 'Google';
  const enabled = await fetchEnabledProviders();
  if (enabled && !enabled[provider]) {
    throw new Error(
      `${label} 로그인이 Supabase 대시보드에서 아직 활성화되지 않았습니다. 지금 바로 '휴대폰 간편 회원가입'을 이용하시거나, Supabase [Auth → Providers → ${
        provider === 'kakao' ? 'Kakao' : 'Google'
      }]에서 키를 등록해 주세요.`
    );
  }

  const redirectTo = Capacitor.isNativePlatform()
    ? 'com.fitdual.app://auth-callback'
    : window.location.origin;

  const { error } = await client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined,
    },
  });

  if (error) {
    const lower = error.message.toLowerCase();
    if (lower.includes('not enabled') || lower.includes('unsupported provider')) {
      throw new Error(
        `${label} 로그인이 Supabase에서 아직 활성화되지 않았습니다. Supabase [Auth → Providers]에서 ${label}을 켜거나 아래 '휴대폰 간편 회원가입'을 이용해 주세요.`
      );
    }
    throw new Error(`${label} 로그인 오류: ${error.message}`);
  }
}

export async function handleOAuthDeepLink(urlStr: string): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const parsed = new URL(urlStr);
    const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    if (accessToken && refreshToken) {
      const { data, error } = await client.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (!error) return data.user;
    }

    const code = parsed.searchParams.get('code');
    if (code) {
      const { data, error } = await client.auth.exchangeCodeForSession(code);
      if (!error) return data.user;
    }
  } catch {
    // ignore malformed URL
  }
  return null;
}

export async function signOutAccount() {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

export function getUserDisplayLabel(user: User): string {
  const meta = user.user_metadata || {};
  const name = meta.full_name || meta.name || meta.nickname || meta.preferred_username;
  const phone = meta.phone;
  if (name && phone) return `${name} (${phone})`;
  if (name) return String(name);
  if (phone) return String(phone);
  if (user.email?.endsWith('@fitdual.com')) {
    return formatPhoneDisplay(user.email.replace(/^u/, '').replace('@fitdual.com', ''));
  }
  return user.email || '로그인 회원';
}

export function hasGuestData(state: AppState): boolean {
  const hasLogs = Object.values(state.logs).some(
    (l) => l.workouts.length > 0 || l.meals.length > 0 || l.weightKg !== undefined || l.waterMl > 0
  );
  return state.profile.onboarded || hasLogs || Boolean(state.settings.geminiApiKey);
}

export function mergeGuestAndCloudState(guest: AppState, cloud: AppState): AppState {
  const mergedLogs: Record<string, DailyLog> = { ...cloud.logs };

  for (const [dateKey, gLog] of Object.entries(guest.logs)) {
    const cLog = mergedLogs[dateKey];
    if (!cLog) {
      mergedLogs[dateKey] = gLog;
    } else {
      const workoutIds = new Set(cLog.workouts.map((w) => w.id));
      const mealIds = new Set(cLog.meals.map((m) => m.id));
      mergedLogs[dateKey] = {
        ...cLog,
        weightKg: cLog.weightKg ?? gLog.weightKg,
        waterMl: Math.max(cLog.waterMl, gLog.waterMl),
        health: cLog.health ?? gLog.health,
        mood: cLog.mood ?? gLog.mood,
        memo: cLog.memo || gLog.memo,
        workouts: [...cLog.workouts, ...gLog.workouts.filter((w) => !workoutIds.has(w.id))],
        meals: [...cLog.meals, ...gLog.meals.filter((m) => !mealIds.has(m.id))],
      };
    }
  }

  const favIds = new Set(cloud.favorites.map((f) => f.id));
  const cloudLearn = cloud.aiLearning ?? [];
  const guestLearn = guest.aiLearning ?? [];
  const learnIds = new Set(cloudLearn.map((l) => l.id));

  return {
    ...cloud,
    profile: cloud.profile.onboarded ? cloud.profile : guest.profile,
    logs: mergedLogs,
    favorites: [...cloud.favorites, ...guest.favorites.filter((f) => !favIds.has(f.id))],
    settings: {
      ...cloud.settings,
      geminiApiKey: cloud.settings.geminiApiKey || guest.settings.geminiApiKey,
    },
    fasting: cloud.fasting ?? guest.fasting,
    supplementTemplates:
      cloud.supplementTemplates && cloud.supplementTemplates.length > 0
        ? cloud.supplementTemplates
        : guest.supplementTemplates,
    aiLearning: [...cloudLearn, ...guestLearn.filter((l) => !learnIds.has(l.id))].slice(0, 50),
    customStageTargets: cloud.customStageTargets ?? guest.customStageTargets,
    coachRoutine: cloud.coachRoutine ?? guest.coachRoutine,
  };
}

export async function loadCloudState(userId: string): Promise<{ appState: AppState; updatedAt: string } | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('fitdual_user_data')
    .select('app_state, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data?.app_state) return null;
  return {
    appState: data.app_state as AppState,
    updatedAt: String(data.updated_at || new Date().toISOString()),
  };
}

export async function saveCloudState(user: User, state: AppState): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase 미연결' };

  const meta = user.user_metadata || {};
  const { error } = await client.from('fitdual_user_data').upsert(
    {
      user_id: user.id,
      display_name: state.profile.name || meta.full_name || meta.name || '회원',
      phone: meta.phone || (user.email?.endsWith('@fitdual.com') ? user.email.replace(/^u/, '').split('@')[0] : null),
      app_state: state,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
