import { FitnessMode } from '../types';

export interface AnalyzedFoodResult {
  name: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  aiComment: string;
  modelUsed?: string;
}

const CACHED_MODEL_KEY = 'fitdual_active_gemini_model_v2';

function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number, externalSignal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timer);
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return fetch(url, { ...options, signal: controller.signal }).finally(() => {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  });
}

export async function resizeImageToBase64(
  file: File,
  maxDim = 640,
  quality = 0.72
): Promise<{ base64: string; dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('이미지를 읽을 수 없습니다.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('이미지 디코딩에 실패했습니다.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('캔버스 초기화 실패'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ base64, dataUrl, mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function scoreModelName(name: string): number {
  const lower = name.toLowerCase();
  if (
    lower.includes('tts') ||
    lower.includes('audio') ||
    lower.includes('embed') ||
    lower.includes('imagen') ||
    lower.includes('veo') ||
    lower.includes('live') ||
    lower.includes('image-generation') ||
    lower.includes('robotics') ||
    lower.includes('computer-use') ||
    lower.includes('thinking')
  ) {
    return -1;
  }
  if (!lower.includes('gemini')) return -1;

  let score = 0;
  // Prefer fast, reliable Flash / Flash-Lite models for quick food recognition
  if (lower.includes('flash-lite')) score += 1200;
  else if (lower.includes('flash')) score += 1050;
  else if (lower.includes('pro')) score += 400;

  if (lower.includes('latest')) score += 150;
  if (lower.includes('preview') || lower.includes('exp')) score -= 40;

  const verMatch = lower.match(/gemini-(\d+(?:\.\d+)?)/);
  if (verMatch) {
    score += parseFloat(verMatch[1]) * 100;
  }
  return score;
}

async function discoverCandidateModels(apiKey: string, signal?: AbortSignal): Promise<string[]> {
  const candidates: string[] = [];

  try {
    const cached = localStorage.getItem(CACHED_MODEL_KEY);
    if (cached) candidates.push(cached);
  } catch {
    // ignore
  }

  try {
    const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
    const res = await fetchWithTimeout(listUrl, {}, 6000, signal);
    if (res.ok) {
      const json = await res.json();
      const models: Array<{ name: string; supportedGenerationMethods?: string[] }> = Array.isArray(json.models)
        ? json.models
        : [];

      const ranked = models
        .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map((m) => {
          const shortName = m.name.replace(/^models\//, '');
          return { shortName, score: scoreModelName(shortName) };
        })
        .filter((m) => m.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((m) => m.shortName);

      for (const name of ranked) {
        if (!candidates.includes(name)) candidates.push(name);
      }
    }
  } catch {
    // fall through to static fallbacks
  }

  const staticFallbacks = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-3-flash-preview'];
  for (const fb of staticFallbacks) {
    if (!candidates.includes(fb)) candidates.push(fb);
  }

  return candidates.slice(0, 4);
}

export async function analyzeFoodWithGemini(
  apiKey: string,
  base64Image: string,
  mimeType: string,
  mode: FitnessMode,
  onStatus?: (msg: string) => void,
  signal?: AbortSignal
): Promise<AnalyzedFoodResult> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('설정에서 Google Gemini API 키를 먼저 입력해 주세요.');
  }

  const modeContext =
    mode === 'bulk'
      ? '사용자는 벌크업(증량·근성장) 모드입니다. 단백질과 탄수화물 보충 관점에서 한 줄 한국어 평가를 작성하세요.'
      : '사용자는 다이어트(체중 감량) 모드입니다. 칼로리 조절과 탄단지 비중 관점에서 한 줄 한국어 평가를 작성하세요.';

  const prompt = `이 음식·간식·음료 사진을 분석하여 아래 JSON 객체만 정확히 반환하세요. 식사뿐 아니라 간식, 디저트, 단백질 쉐이크, 과일, 카페 음료도 모두 정확히 추정해 주세요.
${modeContext}
{"name":"음식 또는 간식명","calories":520,"carbs":58,"protein":42,"fat":12,"aiComment":"45자 이내 한 줄 평가"}`;

  onStatus?.('사용 가능한 AI 모델 확인 중...');
  const candidates = await discoverCandidateModels(cleanKey, signal);
  let lastError = 'AI 서버 응답이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.';

  for (let i = 0; i < candidates.length; i++) {
    if (signal?.aborted) {
      throw new Error('분석이 취소되었습니다.');
    }

    const modelName = candidates[i];
    onStatus?.(`AI 음식 분석 중... (${modelName}, ${i + 1}/${candidates.length})`);

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(cleanKey)}`;

    let response: Response;
    try {
      response = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  {
                    inline_data: {
                      mime_type: mimeType,
                      data: base64Image,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 320,
              responseMimeType: 'application/json',
            },
          }),
        },
        14000,
        signal
      );
    } catch (err) {
      if (signal?.aborted) {
        throw new Error('분석이 취소되었습니다.');
      }
      lastError = `${modelName} 응답 시간 초과 (14초) — 다음 모델로 전환합니다.`;
      continue;
    }

    if (response.ok) {
      try {
        localStorage.setItem(CACHED_MODEL_KEY, modelName);
      } catch {
        // ignore
      }
      const data = await response.json();
      const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!rawText) {
        lastError = `${modelName} 응답이 비어 있습니다.`;
        continue;
      }

      const cleaned = rawText.replace(/```json\s*/gi, '').replace(/```/g, '').trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);

      return {
        name: String(parsed.name || '분석된 식단'),
        calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
        carbs: Math.max(0, Math.round(Number(parsed.carbs) || 0)),
        protein: Math.max(0, Math.round(Number(parsed.protein) || 0)),
        fat: Math.max(0, Math.round(Number(parsed.fat) || 0)),
        aiComment: String(parsed.aiComment || ''),
        modelUsed: modelName,
      };
    }

    const errText = await response.text().catch(() => '');
    lastError = `Gemini API 오류 (${response.status}, ${modelName}): ${errText.slice(0, 120)}`;

    if (response.status === 404 || response.status === 429 || response.status >= 500) {
      try {
        if (localStorage.getItem(CACHED_MODEL_KEY) === modelName) {
          localStorage.removeItem(CACHED_MODEL_KEY);
        }
      } catch {
        // ignore
      }
      continue;
    }

    throw new Error(lastError);
  }

  throw new Error(lastError);
}
