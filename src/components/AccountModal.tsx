import React, { useRef, useState } from 'react';
import { X, Cloud, RefreshCw, LogOut, Database, Download, Upload, ShieldCheck } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { AppState } from '../types';
import { getUserDisplayLabel } from '../utils/supabase';

interface Props {
  state: AppState;
  authUser: User;
  lastCloudSync?: string;
  onSyncCloudNow: () => Promise<string>;
  onSignOut: () => void;
  onImportJson: (raw: string) => { ok: boolean; message: string };
  onClose: () => void;
}

export const AccountModal: React.FC<Props> = ({
  state,
  authUser,
  lastCloudSync,
  onSyncCloudNow,
  onSignOut,
  onImportJson,
  onClose,
}) => {
  const [statusMsg, setStatusMsg] = useState('');
  const [syncing, setSyncing] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const providerLabel =
    authUser.app_metadata?.provider === 'kakao'
      ? '카카오 로그인'
      : authUser.app_metadata?.provider === 'google'
      ? '구글 로그인'
      : '휴대폰 로그인';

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

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 pb-6">
      <div className="w-full max-w-[380px] rounded-3xl bg-zinc-900 border border-zinc-800 flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-bold text-zinc-100">로그인 · 계정 관리</h2>
          </div>
          <button onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-200">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          {statusMsg && (
            <div className="rounded-xl bg-zinc-950 border border-emerald-500/40 px-3 py-2 text-emerald-300">
              {statusMsg}
            </div>
          )}

          {/* Logged-in Profile Card */}
          <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-zinc-100 truncate">{getUserDisplayLabel(authUser)}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold shrink-0">
                {providerLabel}
              </span>
            </div>
            {authUser.email && !authUser.email.endsWith('@fitdual.com') && (
              <div className="text-[11px] text-zinc-400 truncate">{authUser.email}</div>
            )}
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>
                {lastCloudSync ? `마지막 클라우드 저장: ${lastCloudSync}` : '자동 클라우드 동기화 활성화됨'}
              </span>
            </div>
          </div>

          {/* Sync & Logout */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={async () => {
                setSyncing(true);
                const msg = await onSyncCloudNow();
                setSyncing(false);
                setStatusMsg(msg);
              }}
              className="py-2.5 rounded-xl bg-sky-500/20 border border-sky-500/35 text-sky-300 font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} /> 지금 동기화
            </button>
            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="py-2.5 rounded-xl bg-red-500/15 border border-red-500/35 text-red-300 font-bold flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" /> 로그아웃
            </button>
          </div>

          {/* Local JSON Backup & Restore */}
          <div className="pt-3 border-t border-zinc-800 space-y-2">
            <div className="font-bold text-zinc-300 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-purple-400" /> 데이터 파일 백업 / 복원 (JSON)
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
          </div>
        </div>
      </div>
    </div>
  );
};
