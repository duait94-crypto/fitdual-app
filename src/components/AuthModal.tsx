import React, { useEffect, useState } from 'react';
import {
  X,
  Phone,
  Lock,
  User as UserIcon,
  Cloud,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Settings2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { FitnessMode } from '../types';
import {
  EnabledProviders,
  fetchEnabledProviders,
  formatPhoneDisplay,
  getSupabaseClient,
  getSupabaseConfig,
  saveSupabaseConfig,
  signInWithPhone,
  signInWithSocial,
  signUpWithPhone,
} from '../utils/supabase';

interface Props {
  mode: FitnessMode;
  hasLocalGuestData: boolean;
  onClose: () => void;
  onAuthSuccess: (importGuestData: boolean) => void;
}

export const AuthModal: React.FC<Props> = ({ mode, hasLocalGuestData, onClose, onAuthSuccess }) => {
  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [nickname, setNickname] = useState('');
  const [importGuest, setImportGuest] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [providers, setProviders] = useState<EnabledProviders | null>(null);

  const initialCfg = getSupabaseConfig();
  const [showServerCfg, setShowServerCfg] = useState(!getSupabaseClient());
  const [sbUrl, setSbUrl] = useState(initialCfg.url);
  const [sbKey, setSbKey] = useState(initialCfg.anonKey);

  useEffect(() => {
    fetchEnabledProviders().then((p) => setProviders(p));
  }, [showServerCfg]);

  const handleSaveServerCfg = () => {
    saveSupabaseConfig({ url: sbUrl, anonKey: sbKey });
    if (getSupabaseClient()) {
      setShowServerCfg(false);
      setErrorMsg('');
      setInfoMsg('클라우드 서버(Supabase)가 연결되었습니다! 이제 로그인/가입할 수 있습니다.');
    } else {
      setErrorMsg('Supabase URL과 Anon/Publishable Key를 모두 입력해 주세요.');
    }
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      if (tab === 'signup') {
        await signUpWithPhone(phone, password, nickname);
        setInfoMsg('회원가입 완료! 게스트 데이터를 계정에 저장합니다.');
      } else {
        await signInWithPhone(phone, password);
        setInfoMsg('로그인 성공! 데이터를 동기화합니다.');
      }
      onAuthSuccess(importGuest);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '로그인 처리 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleSocial = async (provider: 'google' | 'kakao') => {
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      await signInWithSocial(provider);
      setInfoMsg(`${provider === 'kakao' ? '카카오' : '구글'} 로그인 창으로 이동합니다...`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '소셜 로그인 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-[380px] max-h-[86dvh] rounded-3xl bg-zinc-900 border border-zinc-800 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800 shrink-0">
          <div className="flex items-center gap-2">
            <Cloud className={`w-4 h-4 ${mode === 'bulk' ? 'text-emerald-400' : 'text-rose-400'}`} />
            <h2 className="text-sm font-bold text-zinc-100">FitDual 계정 로그인 · 클라우드 저장</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowServerCfg((v) => !v)}
              className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-zinc-200"
              title="Supabase 서버 설정"
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
            <button onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-200">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 space-y-4 text-xs">
          {showServerCfg && (
            <div className="rounded-2xl bg-zinc-950 border border-amber-500/40 p-3 space-y-2">
              <div className="font-bold text-amber-300 text-[11px]">Supabase 클라우드 연결 설정</div>
              <input
                type="text"
                value={sbUrl}
                onChange={(e) => setSbUrl(e.target.value)}
                placeholder="https://xxxxx.supabase.co"
                className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-2.5 py-2 text-xs"
              />
              <input
                type="password"
                value={sbKey}
                onChange={(e) => setSbKey(e.target.value)}
                placeholder="Supabase Publishable / Anon Key"
                className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-2.5 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleSaveServerCfg}
                className="w-full py-2 rounded-xl bg-amber-500 text-zinc-950 font-bold text-xs"
              >
                클라우드 서버 연결 저장
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/40 p-2.5 text-red-300 flex items-start gap-2 leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 p-2.5 text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Guest Data Import Option */}
          {hasLocalGuestData && (
            <label className="flex items-start gap-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 p-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={importGuest}
                onChange={(e) => setImportGuest(e.target.checked)}
                className="mt-0.5 accent-sky-400"
              />
              <div>
                <div className="font-bold text-sky-300 text-[11px]">
                  현재 기기의 게스트 기록(프로필·식단·운동·API키) 가져오기
                </div>
                <div className="text-[10px] text-zinc-400 mt-0.5">
                  체크해 두면 로그인·가입 직후 기존 게스트 데이터를 내 계정에 안전하게 합쳐 저장합니다.
                </div>
              </div>
            </label>
          )}

          {/* Social Login Buttons (Kakao + Google) */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleSocial('kakao')}
              className="w-full py-3 rounded-xl bg-[#FEE500] hover:bg-[#f5dc00] text-[#191919] font-bold text-xs flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
                <path d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.87 5.31 4.68 6.72-.15.56-.97 3.63-1.01 3.87 0 0-.02.17.09.24.11.06.24.01.24.01.32-.04 3.7-2.44 4.28-2.85.56.08 1.14.12 1.72.12 5.52 0 10-3.58 10-8.11C22 6.58 17.52 3 12 3z" />
              </svg>
              카카오톡으로 3초 시작하기
              {providers && !providers.kakao && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/15 font-semibold">키 설정 필요</span>
              )}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleSocial('google')}
              className="w-full py-3 rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 font-bold text-xs flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Google 계정으로 시작하기
              {providers && !providers.google && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-600 font-semibold">키 설정 필요</span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-zinc-500">
            <div className="flex-1 h-px bg-zinc-800" />
            <span>또는 휴대폰 번호로 간편 가입/로그인</span>
            <div className="flex-1 h-px bg-zinc-800" />
          </div>

          {/* Phone Login / Signup Switch */}
          <div className="flex bg-zinc-950 border border-zinc-800 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setErrorMsg('');
              }}
              className={`flex-1 py-2 rounded-lg font-bold transition ${
                tab === 'login' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500'
              }`}
            >
              휴대폰 로그인
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setErrorMsg('');
              }}
              className={`flex-1 py-2 rounded-lg font-bold transition ${
                tab === 'signup' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500'
              }`}
            >
              휴대폰 간편 회원가입
            </button>
          </div>

          <form onSubmit={handlePhoneSubmit} className="space-y-2.5">
            {tab === 'signup' && (
              <div className="relative">
                <UserIcon className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="닉네임 (예: 민수)"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-9 pr-3 py-2.5 text-xs"
                />
              </div>
            )}

            <div className="relative">
              <Phone className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(formatPhoneDisplay(e.target.value))}
                placeholder="휴대폰 번호 (예: 010-1234-5678)"
                required
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-9 pr-3 py-2.5 text-xs"
              />
            </div>

            {/* Password input with Eye / EyeOff blind toggle */}
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="비밀번호 (6자리 이상)"
                required
                minLength={6}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 pl-9 pr-10 py-2.5 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-2 p-1 text-zinc-400 hover:text-zinc-200"
                aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                title={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-60 ${
                mode === 'bulk'
                  ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-zinc-950'
                  : 'bg-gradient-to-r from-rose-500 to-purple-500 text-white'
              }`}
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {tab === 'signup' ? '휴대폰 번호로 즉시 가입' : '로그인'}
            </button>
          </form>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 text-[11px] text-zinc-500 hover:text-zinc-300"
          >
            로그인 없이 이 기기에만 저장하고 계속하기
          </button>
        </div>
      </div>
    </div>
  );
};
