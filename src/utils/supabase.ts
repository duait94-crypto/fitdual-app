import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { AppState } from '../types';

const CONFIG_STORAGE_KEY = 'fitdual_supabase_config_v1';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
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

export function normalizePhone(raw: string): string {
  return raw.replace(/[^0-9]/g, '');
}

export function formatPhoneDisplay(raw: string): string {
  const d = normalizePhone(raw);
  if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return raw;
}

function phoneToSyntheticEmail(phone: string): string {
  const digits = normalizePhone(phone);
  return `${digits}@phone.fitdual.app`;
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
    if (error.message.toLowerCase().includes('already registered')) {
      throw new Error('이미 가입된 휴대폰 번호입니다. 로그인 탭에서 로그인해 주세요.');
    }
    throw new Error(error.message);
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
    throw new Error('휴대폰 번호 또는 비밀번호가 올바르지 않습니다.');
  }
  return data.user;
}

export async function signInWithSocial(provider: 'google' | 'kakao') {
  const client = getSupabaseClient();
  if (!client) throw new Error('클라우드 서버(Supabase)가 아직 연결되지 않았습니다. 설정에서 연결해 주세요.');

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
    throw new Error(`${provider === 'kakao' ? '카카오' : '구글'} 로그인 오류: ${error.message}`);
  }
}

export async function handleOAuthDeepLink(urlStr: string): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const parsed = new URL(urlStr);
    // Implicit flow (#access_token=...&refresh_token=...)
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

    // PKCE flow (?code=...)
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
  if (user.email?.endsWith('@phone.fitdual.app')) {
    return formatPhoneDisplay(user.email.replace('@phone.fitdual.app', ''));
  }
  return user.email || '로그인 회원';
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
      phone: meta.phone || (user.email?.endsWith('@phone.fitdual.app') ? user.email.split('@')[0] : null),
      app_state: state,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
