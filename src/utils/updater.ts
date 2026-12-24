import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { ReleaseInfo } from '../types';
import { APP_VERSION } from '../version';

interface AppUpdaterPlugin {
  downloadAndInstall(options: { url: string; fileName?: string }): Promise<{ status: 'installing' | 'permission_required' }>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (data: { progress: number; downloadedBytes?: number; totalBytes?: number }) => void
  ): Promise<PluginListenerHandle>;
}

const AppUpdater = registerPlugin<AppUpdaterPlugin>('AppUpdater');

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function downloadAndInstallApk(
  apkUrl: string,
  tagName: string,
  onProgress: (percent: number) => void
): Promise<{ status: 'installing' | 'permission_required' | 'web_fallback'; message?: string }> {
  if (!isNativeAndroid()) {
    window.open(apkUrl, '_blank', 'noopener,noreferrer');
    return { status: 'web_fallback' };
  }

  let listener: PluginListenerHandle | null = null;
  try {
    listener = await AppUpdater.addListener('downloadProgress', (data) => {
      if (typeof data.progress === 'number') {
        onProgress(data.progress);
      }
    });

    const safeTag = tagName.replace(/[^a-zA-Z0-9._-]/g, '');
    const res = await AppUpdater.downloadAndInstall({
      url: apkUrl,
      fileName: `FitDual-${safeTag || 'latest'}.apk`,
    });

    return { status: res.status };
  } finally {
    if (listener) {
      await listener.remove().catch(() => {});
    }
  }
}

export function compareSemver(a: string, b: string): number {
  const cleanA = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const cleanB = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(cleanA.length, cleanB.length, 3); i++) {
    const numA = cleanA[i] ?? 0;
    const numB = cleanB[i] ?? 0;
    if (numA > numB) return 1;
    if (numA < numB) return -1;
  }
  return 0;
}

export async function checkLatestRelease(githubRepo: string): Promise<{
  hasUpdate: boolean;
  release?: ReleaseInfo;
  error?: string;
}> {
  const trimmed = githubRepo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
  if (!trimmed || !trimmed.includes('/')) {
    return { hasUpdate: false, error: '올바른 GitHub 저장소 형식(owner/repo)을 입력해 주세요.' };
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${trimmed}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });

    if (res.status === 404) {
      return { hasUpdate: false, error: '아직 배포된 GitHub Release가 없거나 저장소를 찾을 수 없습니다.' };
    }
    if (!res.ok) {
      return { hasUpdate: false, error: `GitHub API 오류 (${res.status})` };
    }

    const data = await res.json();
    const tagName: string = data.tag_name || 'v1.0.0';
    const latestVersion = tagName.replace(/^v/i, '');
    const assets: Array<{ name: string; browser_download_url: string }> = Array.isArray(data.assets) ? data.assets : [];
    const apkAsset = assets.find((a) => a.name.toLowerCase().endsWith('.apk'));

    const release: ReleaseInfo = {
      version: latestVersion,
      tagName,
      releaseNotes: data.body || '버그 수정 및 성능 개선이 포함되었습니다.',
      apkUrl: apkAsset?.browser_download_url || data.html_url,
      htmlUrl: data.html_url,
      publishedAt: data.published_at || new Date().toISOString(),
    };

    const hasUpdate = compareSemver(latestVersion, APP_VERSION) > 0;
    return { hasUpdate, release };
  } catch {
    return { hasUpdate: false, error: '네트워크 연결을 확인해 주세요.' };
  }
}

export function createPreviewRelease(githubRepo: string): ReleaseInfo {
  const cleanRepo = githubRepo.trim() || 'duait94-crypto/fitdual-app';
  return {
    version: '1.1.0',
    tagName: 'v1.1.0',
    releaseNotes:
      '• 앱 내 즉시 APK 다운로드 및 자동 설치 창 실행 지원\n• AI 음식 분석 정확도 향상 및 모드별 코멘트 개선\n• 갤럭시 하단 조작부 여백 최적화',
    apkUrl: `https://github.com/${cleanRepo}/releases/latest`,
    htmlUrl: `https://github.com/${cleanRepo}/releases/latest`,
    publishedAt: new Date().toISOString(),
    isPreview: true,
  };
}
