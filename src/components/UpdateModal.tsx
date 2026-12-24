import React, { useState } from 'react';
import { Download, Sparkles, X, ExternalLink, Loader2, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { FitnessMode, ReleaseInfo } from '../types';
import { APP_VERSION } from '../version';
import { getModeTheme } from '../utils/theme';
import { downloadAndInstallApk, isNativeAndroid } from '../utils/updater';

interface Props {
  release: ReleaseInfo;
  mode: FitnessMode;
  onClose: () => void;
}

export const UpdateModal: React.FC<Props> = ({ release, mode, onClose }) => {
  const theme = getModeTheme(mode);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusNote, setStatusNote] = useState('');
  const [needPerm, setNeedPerm] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleInstantInstall = async () => {
    if (release.isPreview) {
      setStatusNote('미리보기 모드입니다. 실제 새 버전 배포 시 이 자리에서 바로 다운로드·설치됩니다.');
      return;
    }

    setErrorMsg('');
    setNeedPerm(false);
    setStatusNote('');
    setDownloading(true);
    setProgress(0);

    try {
      const result = await downloadAndInstallApk(release.apkUrl, release.tagName, (pct) => {
        setProgress(pct);
      });

      if (result.status === 'permission_required') {
        setNeedPerm(true);
        setStatusNote("열린 설정 화면에서 '이 출처 허용'을 켠 뒤 돌아와서 버튼을 한 번 더 눌러주세요.");
      } else if (result.status === 'installing') {
        setProgress(100);
        setStatusNote("다운로드 완료! 안드로이드 설치 팝업에서 '업데이트'를 눌러 적용하세요.");
      } else {
        setStatusNote('브라우저에서 APK 다운로드를 시작했습니다.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '다운로드 중 오류가 발생했습니다.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-zinc-900 border border-zinc-700 p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${theme.accentSoftBg}`}>
              <Sparkles className={`w-5 h-5 ${theme.accentText}`} />
            </div>
            <div>
              <div className="text-sm font-bold text-zinc-100">
                새 버전 업데이트 {release.isPreview ? '(미리보기)' : ''}
              </div>
              <div className="text-xs text-zinc-400">
                v{APP_VERSION} → <span className={`font-bold ${theme.accentText}`}>v{release.version}</span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={downloading}
            className="p-1 text-zinc-400 hover:text-zinc-200 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-3 text-xs text-zinc-300 whitespace-pre-line leading-relaxed max-h-40 overflow-y-auto">
          {release.releaseNotes}
        </div>

        {/* Live Download Progress Bar */}
        {downloading && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-zinc-300 font-semibold">
              <span>APK 다운로드 중...</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-150 ${theme.barColor}`}
                style={{ width: `${Math.max(4, progress)}%` }}
              />
            </div>
          </div>
        )}

        {needPerm && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 p-2.5 text-xs text-amber-300 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusNote}</span>
          </div>
        )}

        {!needPerm && statusNote && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 p-2.5 text-xs text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusNote}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-red-500/15 border border-red-500/40 p-2.5 text-xs text-red-300">
            {errorMsg}
          </div>
        )}

        <div className="space-y-2">
          <button
            type="button"
            disabled={downloading}
            onClick={handleInstantInstall}
            className={`w-full py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60 ${
              mode === 'bulk'
                ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-zinc-950'
                : 'bg-gradient-to-r from-rose-500 to-purple-500 text-white'
            }`}
          >
            {downloading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> 다운로드 중 ({progress}%)
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                {isNativeAndroid() ? '지금 바로 다운로드 및 적용' : '최신 APK 다운로드 및 설치'}
              </>
            )}
          </button>

          <a
            href={release.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2.5 rounded-xl bg-zinc-800 text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" /> GitHub Release 페이지 열기
          </a>
        </div>
      </div>
    </div>
  );
};
