import { ReleaseInfo } from '../types';
import { APP_VERSION } from '../version';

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
  const cleanRepo = githubRepo.trim() || 'your-username/fitdual-app';
  return {
    version: '1.1.0',
    tagName: 'v1.1.0',
    releaseNotes:
      '• AI 음식 분석 정확도 향상 및 모드별 코멘트 개선\n• 푸쉬업 FM 비율 주간 통계 차트 최적화\n• 안드로이드 백그라운드 타이머 진동 안정화',
    apkUrl: `https://github.com/${cleanRepo}/releases/latest`,
    htmlUrl: `https://github.com/${cleanRepo}/releases/latest`,
    publishedAt: new Date().toISOString(),
    isPreview: true,
  };
}
