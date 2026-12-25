import { AiLearningEntry, AnalyzedFoodItem, FitnessMode, SupplementTemplate } from '../types';

export interface AnalyzedFoodResult {
  name: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  aiComment: string;
  items: AnalyzedFoodItem[];
  modelUsed?: string;
}

const CACHED_MODEL_KEY = 'fitdual_active_gemini_model_v2';

function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<Response> {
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
  maxDim = 896,
  quality = 0.82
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
    // fall through
  }

  const staticFallbacks = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-3-flash-preview'];
  for (const fb of staticFallbacks) {
    if (!candidates.includes(fb)) candidates.push(fb);
  }

  return candidates.slice(0, 4);
}

function buildLearningPromptBlock(history: AiLearningEntry[]): string {
  if (!history || history.length === 0) return '';
  const recent = history.slice(0, 10);
  const avgDelta = Math.round(recent.reduce((acc, h) => acc + h.deltaKcal, 0) / recent.length);
  const lines = recent.map(
    (h) =>
      `- AI추정 "${h.aiName}"(${h.aiCalories}kcal) → 사용자 보정 "${h.userName}"(${h.userCalories}kcal, 탄${h.userCarbs}g/단${h.userProtein}g/지${h.userFat}g)`
  );

  return `
[사용자 개인 보정 학습 데이터 (${history.length}건 누적, 최근 평균 칼로리 보정치: ${avgDelta >= 0 ? '+' : ''}${avgDelta}kcal)]
아래는 이 사용자가 과거 AI 추정치를 직접 수정·확정한 기준입니다. 유사한 음식이나 그릇 크기·밥 분량이 보이면 사용자의 실제 기준에 맞춰 오차를 줄여 추정하세요:
${lines.join('\n')}
`;
}

export async function analyzeFoodWithGemini(
  apiKey: string,
  base64Image: string,
  mimeType: string,
  mode: FitnessMode,
  learningHistory: AiLearningEntry[] = [],
  onStatus?: (msg: string) => void,
  signal?: AbortSignal
): Promise<AnalyzedFoodResult> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('설정에서 Google Gemini API 키를 먼저 입력해 주세요.');
  }

  const modeContext =
    mode === 'bulk'
      ? '사용자는 벌크업(증량·근성장) 모드입니다. 단백질과 탄수화물 보충 관점에서 실용적인 한 줄 한국어 평가를 작성하세요.'
      : '사용자는 다이어트(체중 감량) 모드입니다. 칼로리 조절, 숨은 소스/지방, 탄단지 비중 관점에서 실용적인 한 줄 한국어 평가를 작성하세요.';

  const learningBlock = buildLearningPromptBlock(learningHistory);

  const prompt = `당신은 한국 음식·간식·영양학 전문 AI입니다. 사진의 가장자리까지 전체를 꼼꼼히 둘러보고, 눈에 보이는 모든 음식(메인 요리, 밥/면 분량, 반찬 하나하나, 국물/건더기, 케첩·마요네즈·드레싱 같은 소스, 음료, 간식)을 빠짐없이 분해해 items 배열에 나열한 뒤 전체 합계를 계산해 순수 JSON 객체로만 반환하세요.
${modeContext}
${learningBlock}
반드시 아래 JSON 형식만 반환하세요:
{
  "name": "전체 식단 요약명 (예: 부대찌개 + 계란말이(케첩) + 흰쌀밥)",
  "items": [
    {"name": "세부 음식명", "portion": "추정 분량 (예: 1그릇, 2조각, 반공기)", "calories": 350, "carbs": 20, "protein": 22, "fat": 18}
  ],
  "calories": 720,
  "carbs": 68,
  "protein": 38,
  "fat": 28,
  "aiComment": "모드에 맞는 구체적 한 줄 평가 (50자 이내)"
}`;

  onStatus?.('사용 가능한 AI 모델 확인 중...');
  const candidates = await discoverCandidateModels(cleanKey, signal);
  let lastError = 'AI 서버 응답이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.';

  for (let i = 0; i < candidates.length; i++) {
    if (signal?.aborted) {
      throw new Error('분석이 취소되었습니다.');
    }

    const modelName = candidates[i];
    onStatus?.(`사진 전체 정밀 스캔 중... (${modelName}, ${i + 1}/${candidates.length})`);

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
              maxOutputTokens: 900,
              responseMimeType: 'application/json',
            },
          }),
        },
        16000,
        signal
      );
    } catch {
      if (signal?.aborted) {
        throw new Error('분석이 취소되었습니다.');
      }
      lastError = `${modelName} 응답 시간 초과 (16초) — 다음 모델로 전환합니다.`;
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

      const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
      const items: AnalyzedFoodItem[] = rawItems.map((it: Record<string, unknown>) => ({
        name: String(it.name || '항목'),
        portion: String(it.portion || '1인분'),
        calories: Math.max(0, Math.round(Number(it.calories) || 0)),
        carbs: Math.max(0, Math.round(Number(it.carbs) || 0)),
        protein: Math.max(0, Math.round(Number(it.protein) || 0)),
        fat: Math.max(0, Math.round(Number(it.fat) || 0)),
      }));

      // If items exist, use their sum if top-level is missing or 0
      const sumItems = items.reduce(
        (acc, it) => ({
          calories: acc.calories + it.calories,
          carbs: acc.carbs + it.carbs,
          protein: acc.protein + it.protein,
          fat: acc.fat + it.fat,
        }),
        { calories: 0, carbs: 0, protein: 0, fat: 0 }
      );

      return {
        name: String(parsed.name || (items.length > 0 ? items.map((x) => x.name).join(' + ') : '분석된 식단')),
        calories: Math.max(0, Math.round(Number(parsed.calories) || sumItems.calories)),
        carbs: Math.max(0, Math.round(Number(parsed.carbs) || sumItems.carbs)),
        protein: Math.max(0, Math.round(Number(parsed.protein) || sumItems.protein)),
        fat: Math.max(0, Math.round(Number(parsed.fat) || sumItems.fat)),
        aiComment: String(parsed.aiComment || ''),
        items,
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

export async function lookupSupplementWithGemini(
  apiKey: string,
  query: string
): Promise<{
  name: string;
  dosage: string;
  timing: SupplementTemplate['timing'];
  category: SupplementTemplate['category'];
  note: string;
}> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('AI 조회를 사용하려면 앱 설정에서 Google Gemini API 키를 먼저 입력해 주세요.');
  }

  const prompt = `사용자가 입력한 영양제 또는 의약품 "${query}"의 일반적인 한국 제품/성분명, 1회 권장 복용량, 권장 복용 시간대(아침/점심/저녁/운동전후/취침전 중 택1), 분류(영양제/복용약 중 택1), 간단한 복용 팁(35자 이내)을 아래 JSON 객체로만 반환하세요.
{"name":"정확한 제품/성분명","dosage":"1정","timing":"아침","category":"영양제","note":"식후 섭취 권장"}`;

  const candidates = await discoverCandidateModels(cleanKey);
  let lastError = 'AI 약품 조회에 실패했습니다.';

  for (const modelName of candidates) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(cleanKey)}`;

    try {
      const response = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 250,
              responseMimeType: 'application/json',
            },
          }),
        },
        12000
      );

      if (response.ok) {
        const data = await response.json();
        const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        const cleaned = rawText.replace(/```json\s*/gi, '').replace(/```/g, '').trim();
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);

        const validTimings: SupplementTemplate['timing'][] = ['아침', '점심', '저녁', '운동전후', '취침전'];
        const timing = validTimings.includes(parsed.timing) ? parsed.timing : '아침';
        const category: SupplementTemplate['category'] = parsed.category === '복용약' ? '복용약' : '영양제';

        return {
          name: String(parsed.name || query),
          dosage: String(parsed.dosage || '1정'),
          timing,
          category,
          note: String(parsed.note || ''),
        };
      }
      if (response.status === 404 || response.status === 429 || response.status >= 500) continue;
      lastError = `API 오류 (${response.status})`;
      break;
    } catch {
      continue;
    }
  }

  throw new Error(lastError);
}
