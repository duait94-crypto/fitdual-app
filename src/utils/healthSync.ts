import { Capacitor, registerPlugin } from '@capacitor/core';
import { HealthSyncData } from '../types';

interface HealthSyncPlugin {
  syncToday(): Promise<{
    status: 'ok' | 'install_required' | 'permission_denied';
    steps?: number;
    activeCaloriesKcal?: number;
    totalCaloriesKcal?: number;
    exerciseMinutes?: number;
    syncedAt?: string;
  }>;
  openHealthConnect(): Promise<void>;
}

const HealthSync = registerPlugin<HealthSyncPlugin>('HealthSync');

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function syncSamsungHealthToday(): Promise<{
  ok: boolean;
  status: 'ok' | 'install_required' | 'permission_denied' | 'web_unsupported' | 'error';
  data?: HealthSyncData;
  message: string;
}> {
  if (!isAndroidNative()) {
    return {
      ok: false,
      status: 'web_unsupported',
      message: 'PC 브라우저에서는 직접 입력으로 테스트할 수 있습니다. (안드로이드 APK에서 삼성 헬스 자동 연동)',
    };
  }

  try {
    const res = await HealthSync.syncToday();
    if (res.status === 'install_required') {
      return {
        ok: false,
        status: 'install_required',
        message: 'Google Play에서 Health Connect(헬스 커넥트) 업데이트가 필요합니다.',
      };
    }
    if (res.status === 'permission_denied') {
      return {
        ok: false,
        status: 'permission_denied',
        message: 'Health Connect 읽기 권한이 허용되지 않았습니다. 권한을 허용해 주세요.',
      };
    }

    const data: HealthSyncData = {
      steps: Math.max(0, Math.round(res.steps ?? 0)),
      activeCaloriesKcal: Math.max(0, Math.round(res.activeCaloriesKcal ?? 0)),
      totalCaloriesKcal: Math.max(0, Math.round(res.totalCaloriesKcal ?? 0)),
      exerciseMinutes: Math.max(0, Math.round(res.exerciseMinutes ?? 0)),
      syncedAt: res.syncedAt ?? new Date().toISOString(),
      source: 'samsung_health',
    };

    return {
      ok: true,
      status: 'ok',
      data,
      message: `삼성 헬스 동기화 완료! (${data.steps.toLocaleString()}걸음 · 활동 ${data.activeCaloriesKcal}kcal)`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      message: err instanceof Error ? err.message : '삼성 헬스 동기화 중 오류가 발생했습니다.',
    };
  }
}

export async function openHealthConnectSettings(): Promise<void> {
  if (!isAndroidNative()) return;
  await HealthSync.openHealthConnect();
}
