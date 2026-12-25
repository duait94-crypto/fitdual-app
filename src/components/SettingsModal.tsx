import React, { useRef, useState } from 'react';
import {
  X,
  Dumbbell,
  Flame,
  KeyRound,
  Github,
  RefreshCw,
  Eye,
  Bell,
  CalendarPlus,
  Download,
  Upload,
  Trash2,
  Database,
  Cloud,
  LogIn,
  LogOut,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { AppSettings, AppState, FitnessMode, UserProfile } from '../types';
import { APP_VERSION } from '../version';
import { checkLatestRelease } from '../utils/updater';
import { downloadWorkoutIcs, sendTestNotification } from '../utils/helpers';
import { getUserDisplayLabel } from '../utils/supabase';

interface Props {
  state: AppState;
  authUser: User | null;
  lastCloudSync?: string;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onSyncCloudNow: () => Promise<string>;
  onClose: () => void;
  onUpdateProfile: (profile: UserProfile) => void;
  onUpdateSettings: (settings: AppSettings) => void;
  onLoadSample: (mode: FitnessMode) => void;
  onResetAll: () => void;
  onImportJson: (raw: string) => { ok: boolean; message: string };
  onPreviewUpdateModal: () => void;
  onFoundRelease: (release: NonNullable<Awaited<ReturnType<typeof checkLatestRelease>>['release']>) => void;
}

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

export const SettingsModal: React.FC<Props> = ({
  state,
  authUser,
  lastCloudSync,
  onOpenAuth,
  onSignOut,
  onSyncCloudNow,
  onClose,
  onUpdateProfile,
  onUpdateSettings,
  onLoadSample,
  onResetAll,
  onImportJson,
  onPreviewUpdateModal,
  onFoundRelease,
}) => {
  const [profile, setProfile] = useState<UserProfile>(state.profile);
  const [settings, setSettings] = useState<AppSettings>(state.settings);
  const [statusMsg, setStatusMsg] = useState('');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const handleSave = () => {
    onUpdateProfile(profile);
    onUpdateSettings(settings);
    setStatusMsg('설정이 저장되었습니다.');
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setStatusMsg('');
    onUpdateSettings(settings);
    const res = await checkLatestRelease(settings.githubRepo);
    setCheckingUpdate(false);
    if (res.error) {
      setStatusMsg(res.error);
    } else if (res.hasUpdate && res.release) {
      onFoundRelease(res.release);
    } else {
      setStatusMsg(`현재 최신 버전(v${APP_VERSION})을 사용 중입니다.`);
    }
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitdual-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMsg('JSON 백업 파일을 다운로드했습니다.');
  };

  const handleImportFile = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportJson(String(reader.result || ''));
      setStatusMsg(result.message);
    };
    reader.readAsText(file);
  };

  const toggleDay = (d: number) => {
    setSettings((prev) => {
      const exists = prev.reminderDays.includes(d);
      const nextDays = exists ? prev.reminderDays.filter((x) => x !== d) : [...prev.reminderDays, d].sort();
      return { ...prev, reminderDays: nextDays };
    });
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 pb-6">
      <div className="w-full max-w-[390px] max-h-[82dvh] rounded-3xl bg-zinc-900 border border-zinc-800 flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800 shrink-0">
          <h2 className="text-sm font-bold text-zinc-100">설정 · 모드 · 업데이트</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="px-3 py-1 rounded-lg bg-zinc-100 text-zinc-950 font-bold text-xs hover:bg-white"
            >
              저장
            </button>
            <button onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-200">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 space-y-5 text-xs">
          {statusMsg && (
            <div className="rounded-xl bg-zinc-950 border border-emerald-500/40 px-3 py-2 text-emerald-300">
              {statusMsg}
            </div>
          )}

          {/* Account & Cloud Sync */}
          <section className="space-y-2 rounded-2xl bg-zinc-950 border border-zinc-800 p-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-zinc-200 flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-sky-400" /> 계정 로그인 & 클라우드 동기화
              </span>
              {authUser && <span className="text-[10px] text-emerald-400 font-semibold">연결됨</span>}
            </div>

            {authUser ? (
              <div className="space-y-2.5">
                <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-100 font-bold text-xs truncate">{getUserDisplayLabel(authUser)}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold shrink-0">
                      {authUser.app_metadata?.provider === 'kakao'
                        ? '카카오 로그인'
                        : authUser.app_metadata?.provider === 'google'
                        ? '구글 로그인'
                        : '휴대폰 로그인'}
                    </span>
                  </div>
                  {authUser.email && !authUser.email.endsWith('@fitdual.com') && (
                    <div className="text-[11px] text-zinc-400 truncate">{authUser.email}</div>
                  )}
                  <div className="text-[10px] text-zinc-500">
                    {lastCloudSync ? `마지막 클라우드 저장: ${lastCloudSync}` : '자동 클라우드 동기화 활성화됨'}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const msg = await onSyncCloudNow();
                      setStatusMsg(msg);
                    }}
                    className="py-2 rounded-xl bg-sky-500/20 border border-sky-500/35 text-sky-300 font-bold flex items-center justify-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> 지금 동기화
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSignOut();
                      setStatusMsg('로그아웃되었습니다.');
                    }}
                    className="py-2 rounded-xl bg-red-500/15 border border-red-500/35 text-red-300 font-bold flex items-center justify-center gap-1"
                  >
                    <LogOut className="w-3.5 h-3.5" /> 로그아웃
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] text-zinc-400">
                  구글·카카오 또는 휴대폰 번호로 로그인하면 폰을 바꿔도 모든 운동·식단 기록이 자동 동기화됩니다.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="w-full py-2.5 rounded-xl bg-sky-500 text-zinc-950 font-bold flex items-center justify-center gap-1.5"
                >
                  <LogIn className="w-4 h-4" /> 로그인 / 간편 회원가입
                </button>
              </div>
            )}
          </section>

          {/* Mode Switch & Profile */}
          <section className="space-y-2.5">
            <div className="font-bold text-zinc-200">모드 전환 & 신체 프로필</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setProfile((p) => ({ ...p, mode: 'bulk' }))}
                className={`py-2.5 px-3 rounded-xl border flex items-center justify-center gap-1.5 font-bold ${
                  profile.mode === 'bulk'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                }`}
              >
                <Dumbbell className="w-4 h-4" /> 벌크업 모드
              </button>
              <button
                type="button"
                onClick={() => setProfile((p) => ({ ...p, mode: 'diet' }))}
                className={`py-2.5 px-3 rounded-xl border flex items-center justify-center gap-1.5 font-bold ${
                  profile.mode === 'diet'
                    ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                }`}
              >
                <Flame className="w-4 h-4" /> 다이어트 모드
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] text-zinc-400">키 (cm)</label>
                <input
                  type="number"
                  value={profile.heightCm}
                  onChange={(e) => setProfile({ ...profile, heightCm: Number(e.target.value) || 170 })}
                  className="w-full mt-0.5 rounded-xl bg-zinc-950 border border-zinc-800 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-400">현재 체중</label>
                <input
                  type="number"
                  step="0.1"
                  value={profile.currentWeightKg}
                  onChange={(e) => setProfile({ ...profile, currentWeightKg: Number(e.target.value) || 65 })}
                  className="w-full mt-0.5 rounded-xl bg-zinc-950 border border-zinc-800 px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-400">목표 체중</label>
                <input
                  type="number"
                  step="0.1"
                  value={profile.targetWeightKg}
                  onChange={(e) => setProfile({ ...profile, targetWeightKg: Number(e.target.value) || 70 })}
                  className="w-full mt-0.5 rounded-xl bg-zinc-950 border border-zinc-800 px-2.5 py-1.5"
                />
              </div>
            </div>
          </section>

          {/* Gemini API Key */}
          <section className="space-y-2">
            <div className="font-bold text-zinc-200 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-amber-400" /> Google Gemini API 키 (AI 음식 분석)
            </div>
            <input
              type="password"
              value={settings.geminiApiKey}
              onChange={(e) => setSettings({ ...settings, geminiApiKey: e.target.value })}
              placeholder="AIza... (LocalStorage에 안전하게 저장)"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2"
            />
          </section>

          {/* GitHub Auto-Update */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-zinc-200 flex items-center gap-1.5">
                <Github className="w-3.5 h-3.5" /> GitHub 앱 내 업데이트
              </span>
              <span className="text-[11px] text-zinc-400">현재 v{APP_VERSION}</span>
            </div>
            <input
              type="text"
              value={settings.githubRepo}
              onChange={(e) => setSettings({ ...settings, githubRepo: e.target.value })}
              placeholder="owner/repo (예: hong/fitdual-app)"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={checkingUpdate}
                onClick={handleCheckUpdate}
                className="py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-semibold flex items-center justify-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} /> 업데이트 확인
              </button>
              <button
                type="button"
                onClick={onPreviewUpdateModal}
                className="py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-zinc-300 font-semibold flex items-center justify-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" /> 업데이트 팝업 미리보기
              </button>
            </div>
          </section>

          {/* Reminder & ICS */}
          <section className="space-y-2">
            <div className="font-bold text-zinc-200 flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-sky-400" /> 운동 알림 & 캘린더(.ics)
            </div>
            <div className="flex items-center justify-between gap-1">
              {DAY_NAMES.map((dn, idx) => (
                <button
                  key={dn}
                  type="button"
                  onClick={() => toggleDay(idx)}
                  className={`w-8 h-8 rounded-lg font-bold text-[11px] ${
                    settings.reminderDays.includes(idx)
                      ? 'bg-sky-500 text-zinc-950'
                      : 'bg-zinc-950 border border-zinc-800 text-zinc-400'
                  }`}
                >
                  {dn}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={settings.reminderTime}
                onChange={(e) => setSettings({ ...settings, reminderTime: e.target.value })}
                className="rounded-xl bg-zinc-950 border border-zinc-800 px-2.5 py-1.5"
              />
              <button
                type="button"
                onClick={async () => {
                  const res = await sendTestNotification(profile.mode);
                  setStatusMsg(res.message);
                }}
                className="flex-1 py-2 rounded-xl bg-zinc-800 text-zinc-200 font-medium"
              >
                웹 알림 테스트
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadWorkoutIcs(settings.reminderDays, settings.reminderTime, profile.mode);
                  setStatusMsg('.ics 반복 일정 파일을 다운로드했습니다.');
                }}
                className="px-2.5 py-2 rounded-xl bg-sky-500/20 border border-sky-500/30 text-sky-300 font-medium flex items-center gap-1"
              >
                <CalendarPlus className="w-3.5 h-3.5" /> .ics
              </button>
            </div>
          </section>

          {/* JSON Backup & Restore */}
          <section className="space-y-2">
            <div className="font-bold text-zinc-200 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-purple-400" /> 데이터 백업 / 복원 (JSON)
            </div>
            <input
              ref={importRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => handleImportFile(e.target.files?.[0])}
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> JSON 백업
              </button>
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> JSON 복원
              </button>
            </div>
          </section>

          {/* Sample Data & Reset */}
          <section className="space-y-2 pt-2 border-t border-zinc-800">
            <div className="font-bold text-zinc-200">PC / 앱 테스트용 샘플 데이터</div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onLoadSample('bulk');
                  onClose();
                }}
                className="py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold"
              >
                벌크업 샘플
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoadSample('diet');
                  onClose();
                }}
                className="py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 font-semibold"
              >
                다이어트 샘플
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('모든 기록과 설정을 초기화할까요?')) {
                    onResetAll();
                    onClose();
                  }
                }}
                className="py-2 rounded-xl bg-red-500/15 border border-red-500/35 text-red-300 font-semibold flex items-center justify-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> 초기화
              </button>
            </div>
          </section>
        </div>

        <div className="p-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-zinc-800 shrink-0">
          <button
            type="button"
            onClick={handleSave}
            className="w-full py-3 rounded-xl bg-zinc-100 text-zinc-950 font-bold text-xs hover:bg-white"
          >
            변경사항 저장
          </button>
        </div>
      </div>
    </div>
  );
};
