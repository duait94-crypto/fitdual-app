import { FitnessMode } from '../types';

export interface AnalyzedFoodResult {
  name: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  aiComment: string;
}

const CACHED_MODEL_KEY = 'fitdual_active_gemini_model_v1';

export async function resizeImageToBase64(
  file: File,
  maxDim = 900,
  quality = 0.78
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
  // Exclude non-vision/specialized models
  if (
    lower.includes('tts') ||
    lower.includes('audio') ||
    lower.includes('embed') ||
    lower.includes('imagen') ||
    lower.includes('veo') ||
    lower.includes('live') ||
    lower.includes('image-generation') ||
    lower.includes('robotics') ||
    lower.includes('computer-use')
  ) {
    return -1;
  }
  if (!lower.includes('gemini')) return -1;

  let score = 0;
  if (lower.includes('flash')) score += 1000;
  if (lower.includes('flash-latest')) score += 500;
  if (lower.includes('lite')) score -= 80;
  if (lower.includes('preview') || lower.includes('exp')) score -= 30;

  // Extract version number e.g. gemini-3.8-flash -> 3.8, gemini-2.5-flash -> 2.5
  const verMatch = lower.match(/gemini-(\d+(?:\.\d+)?)/);
  if (verMatch) {
    score += parseFloat(verMatch[1]) * 100;
  }
  return score;
}

async function discoverCandidateModels(apiKey: string): Promise<string[]> {
  const candidates: string[] = [];

  try {
    const cached = localStorage.getItem(CACHED_MODEL_KEY);
    if (cached) candidates.push(cached);
  } catch {
    // ignore
  }

  try {
    const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(listUrl);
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

  const staticFallbacks = ['gemini-flash-latest', 'gemini-3-flash-preview', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
  for (const fb of staticFallbacks) {
    if (!candidates.includes(fb)) candidates.push(fb);
  }

  return candidates.slice(0, 6);
}

async function callGeminiModel(
  apiKey: string,
  modelName: string,
  prompt: string,
  base64Image: string,
  mimeType: string
): Promise<Response> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelName
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  return fetch(url, {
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
        responseMimeType: 'application/json',
      },
    }),
  });
}

export async function analyzeFoodWithGemini(
  apiKey: string,
  base64Image: string,
  mimeType: string,
  mode: FitnessMode
): Promise<AnalyzedFoodResult> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('설정에서 Google Gemini API 키를 먼저 입력해 주세요.');
  }

  const modeContext =
    mode === 'bulk'
      ? '사용자는 현재 벌크업(근육량·체중 증가) 모드입니다. 단백질과 탄수화물 보충 관점에서 긍정적이고 실용적인 한 줄 한국어 평가를 작성하세요.'
      : '사용자는 현재 다이어트(체중 감량) 모드입니다. 칼로리 조절, 포만감, 탄수화물/지방 비중 관점에서 실용적인 한 줄 한국어 평가를 작성하세요.';

  const prompt = `이 음식 사진을 분석하여 아래 JSON 형식으로만 정확히 응답해 주세요. 마크다운 코드블록 없이 순수 JSON 객체만 반환하세요.
${modeContext}

{
  "name": "한국어 음식명 (예: 닭가슴살 현미 도시락)",
  "calories": 520,
  "carbs": 58,
  "protein": 42,
  "fat": 12,
  "aiComment": "모드에 맞는 한 줄 평가 (45자 이내)"
}`;

  const candidates = await discoverCandidateModels(cleanKey);
  let lastError = '사용 가능한 Gemini 모델을 찾지 못했습니다.';

  for (const modelName of candidates) {
    const response = await callGeminiModel(cleanKey, modelName, prompt, base64Image, mimeType);

    if (response.ok) {
      try {
        localStorage.setItem(CACHED_MODEL_KEY, modelName);
      } catch {
        // ignore
      }
      const data = await response.json();
      const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!rawText) {
        throw new Error('AI 응답이 비어 있습니다. 다시 시도해 주세요.');
      }

      const cleaned = rawText.replace(/```json\s*/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);

      return {
        name: String(parsed.name || '분석된 식단'),
        calories: Math.max(0, Math.round(Number(parsed.calories) || 0)),
        carbs: Math.max(0, Math.round(Number(parsed.carbs) || 0)),
        protein: Math.max(0, Math.round(Number(parsed.protein) || 0)),
        fat: Math.max(0, Math.round(Number(parsed.fat) || 0)),
        aiComment: String(parsed.aiComment || ''),
      };
    }

    const errText = await response.text().catch(() => '');
    lastError = `Gemini API 오류 (${response.status}, ${modelName}): ${errText.slice(0, 140)}`;

    // If model is deprecated (404), rate-limited (429), or temporarily overloaded (5xx), try the next model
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

    // For auth errors (400/401/403), fail immediately
    throw new Error(lastError);
  }

  throw new Error(lastError);
}
