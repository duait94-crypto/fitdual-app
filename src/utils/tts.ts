// Korean TTS (ko-KR) Speech Manager with Queue & Priority Cancel

const KOREAN_ONES = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'];
const KOREAN_TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];

export function toKoreanCountWord(n: number): string {
  if (n <= 0) return String(n);
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return `${KOREAN_TENS[tens]}${KOREAN_ONES[ones]}`;
  }
  return `${n}개`;
}

export function formatRestKorean(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m > 0 && s > 0) return `${m}분 ${s}초`;
  if (m > 0) return `${m}분`;
  return `${s}초`;
}

class KoreanTtsManager {
  private muted = false;
  private queue: string[] = [];
  private speaking = false;

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopAll();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  // Unlock speechSynthesis on mobile browsers/WebView via user interaction
  unlock() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.resume();
    } catch {
      // ignore
    }
  }

  stopAll() {
    this.queue = [];
    this.speaking = false;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  /**
   * Speak Korean text.
   * @param text Text to speak
   * @param interrupt If true, cancels current speech and speaks immediately (ideal for live rep counts & urgent cues)
   */
  speak(text: string, interrupt = false) {
    if (this.muted || !text.trim()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    if (interrupt) {
      this.queue = [text];
      this.speaking = false;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
      this.flushNext();
      return;
    }

    // Avoid duplicate queued phrases
    if (this.queue[this.queue.length - 1] !== text) {
      this.queue.push(text);
    }
    if (!this.speaking) {
      this.flushNext();
    }
  }

  private flushNext() {
    if (this.muted || this.queue.length === 0) {
      this.speaking = false;
      return;
    }
    const nextText = this.queue.shift()!;
    this.speaking = true;

    try {
      const utter = new SpeechSynthesisUtterance(nextText);
      utter.lang = 'ko-KR';
      utter.rate = 1.05;
      utter.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const koVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ko'));
      if (koVoice) utter.voice = koVoice;

      utter.onend = () => {
        this.speaking = false;
        this.flushNext();
      };
      utter.onerror = () => {
        this.speaking = false;
        this.flushNext();
      };

      window.speechSynthesis.speak(utter);
    } catch {
      this.speaking = false;
    }
  }
}

export const koreanTts = new KoreanTtsManager();
