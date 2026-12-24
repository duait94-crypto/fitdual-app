import React from 'react';
import { Download, Sparkles, X, ExternalLink } from 'lucide-react';
import { FitnessMode, ReleaseInfo } from '../types';
import { APP_VERSION } from '../version';
import { getModeTheme } from '../utils/theme';

interface Props {
  release: ReleaseInfo;
  mode: FitnessMode;
  onClose: () => void;
}

export const UpdateModal: React.FC<Props> = ({ release, mode, onClose }) => {
  const theme = getModeTheme(mode);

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
          <button onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-3 text-xs text-zinc-300 whitespace-pre-line leading-relaxed max-h-44 overflow-y-auto">
          {release.releaseNotes}
        </div>

        <div className="space-y-2">
          <a
            href={release.apkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`w-full py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
              mode === 'bulk'
                ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-zinc-950'
                : 'bg-gradient-to-r from-rose-500 to-purple-500 text-white'
            }`}
          >
            <Download className="w-4 h-4" /> 최신 APK 다운로드 및 설치
          </a>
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
