import { FitnessMode } from '../types';

export function playTimerCompleteSignal(soundEnabled = true) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([180, 90, 180, 90, 320]);
    } catch {
      // ignore vibration errors
    }
  }

  if (!soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66, 1318.51];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.14, ctx.currentTime + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.16);
      osc.stop(ctx.currentTime + i * 0.16 + 0.15);
    });
  } catch {
    // ignore audio errors
  }
}

export async function sendTestNotification(mode: FitnessMode): Promise<{ ok: boolean; message: string }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, message: '이 브라우저는 웹 알림을 지원하지 않습니다.' };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return { ok: false, message: '알림 권한이 거부되었습니다. 브라우저 설정에서 허용해 주세요.' };
  }

  const title = mode === 'bulk' ? '💪 FitDual 벌크업 루틴 알림' : '🔥 FitDual 다이어트 루틴 알림';
  const body =
    mode === 'bulk'
      ? '오늘의 맨몸운동 3세트 + 단백질 목표 달성할 시간이에요!'
      : '오늘의 루틴 & 유산소 기록으로 목표 체중에 한 걸음 더 다가가요!';

  new Notification(title, { body });
  return { ok: true, message: '테스트 알림을 발송했습니다.' };
}

const ICS_DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export function downloadWorkoutIcs(days: number[], timeStr: string, mode: FitnessMode) {
  const safeDays = days.length > 0 ? days : [1, 3, 5];
  const byDay = safeDays.map((d) => ICS_DAY_CODES[d] || 'MO').join(',');
  const [hh = '19', mm = '30'] = timeStr.split(':');

  const now = new Date();
  const yyyy = now.getFullYear();
  const mon = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const startStamp = `${yyyy}${mon}${dd}T${hh.padStart(2, '0')}${mm.padStart(2, '0')}00`;

  const endHour = String((parseInt(hh, 10) + 1) % 24).padStart(2, '0');
  const endStamp = `${yyyy}${mon}${dd}T${endHour}${mm.padStart(2, '0')}00`;

  const summary = mode === 'bulk' ? 'FitDual 벌크업 맨몸운동 루틴' : 'FitDual 다이어트 운동 & 유산소 루틴';
  const desc = '스쿼트 · 푸쉬업 · 슈퍼맨 풀 · 레그레이즈 · 슬로우 마운틴 클라이머 · 플랭크 (3세트)';

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FitDual//Workout Schedule//KO',
    'BEGIN:VEVENT',
    `UID:fitdual-${Date.now()}@fitdual.app`,
    `DTSTAMP:${yyyy}${mon}${dd}T000000Z`,
    `DTSTART:${startStamp}`,
    `DTEND:${endStamp}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${desc}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${summary} 15분 전입니다!`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fitdual-routine-${mode}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
