import { GoogleGenAI } from '@google/genai';

export type AIProviderKind = 'openrouter' | 'openai' | 'gemini';

export class AIProviderError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'AIProviderError';
    this.statusCode = statusCode;
  }
}

export interface AICompletionRequest {
  systemPrompt: string;
  userPrompt: string;
  jsonMode?: boolean;
  maxTokens?: number;
}

export interface AICompletionResult {
  text: string;
  provider: AIProviderKind;
  model: string;
}

export function resolveActiveAIProvider(): {
  provider: AIProviderKind;
  model: string;
} | null {
  const openRouterKey = process.env['OPENROUTER_API_KEY']?.trim();
  if (openRouterKey) {
    return {
      provider: 'openrouter',
      model: process.env['OPENROUTER_MODEL']?.trim() || 'anthropic/claude-haiku-5.5',
    };
  }

  const openAiKey = process.env['OPENAI_API_KEY']?.trim();
  if (openAiKey) {
    return {
      provider: 'openai',
      model: process.env['OPENAI_MODEL']?.trim() || 'anthropic/claude-haiku-5.5',
    };
  }

  const geminiKey = process.env['GEMINI_API_KEY']?.trim();
  if (geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
    return {
      provider: 'gemini',
      model: 'gemini-4-hydrogen',
    };
  }

  return null;
}

export async function generateAICompletion(
  req: AICompletionRequest
): Promise<AICompletionResult> {
  const active = resolveActiveAIProvider();
  if (!active) {
    throw new AIProviderError(
      'No AI API key configured. Add OPENROUTER_API_KEY (recommended) or GEMINI_API_KEY in Settings > Secrets.',
      503
    );
  }

  if (active.provider === 'openrouter') {
    const apiKey = process.env['OPENROUTER_API_KEY']!.trim();
    const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': process.env['APP_URL'] || 'https://aurumdesk.app',
        'X-Title': 'PropPayouts Dashboard XAUUSD',
      },
      body: JSON.stringify({
        model: active.model,
        messages: [
          { role: 'system', content: req.systemPrompt },
          { role: 'user', content: req.userPrompt },
        ],
        ...(req.jsonMode ? { response_format: { type: 'json_object' } } : {}),
        ...(req.maxTokens ? { max_tokens: req.maxTokens } : {}),
      }),
    });

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '');
      throw new AIProviderError(
        `OpenRouter API error (${resp.status}): ${errBody.slice(0, 220) || resp.statusText}`,
        resp.status === 429 ? 429 : 502
      );
    }

    const data = (await resp.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) {
      throw new AIProviderError('OpenRouter returned an empty response.', 502);
    }
    return {
      text,
      provider: 'openrouter',
      model: data.model || active.model,
    };
  }

  if (active.provider === 'openai') {
    const apiKey = process.env['OPENAI_API_KEY']!.trim();
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: active.model,
        messages: [
          { role: 'system', content: req.systemPrompt },
          { role: 'user', content: req.userPrompt },
        ],
        ...(req.jsonMode ? { response_format: { type: 'json_object' } } : {}),
      }),
    });

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '');
      throw new AIProviderError(
        `OpenAI API error (${resp.status}): ${errBody.slice(0, 220) || resp.statusText}`,
        resp.status === 429 ? 429 : 502
      );
    }

    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) {
      throw new AIProviderError('OpenAI returned an empty response.', 502);
    }
    return { text, provider: 'openai', model: active.model };
  }

  // Gemini fallback via @google/genai
  const geminiKey = process.env['GEMINI_API_KEY']!.trim();
  const ai = new GoogleGenAI({
    apiKey: geminiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  try {
    const response = await ai.models.generateContent({
      model: active.model,
      contents: req.userPrompt,
      config: {
        systemInstruction: req.systemPrompt,
        ...(req.jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    });
    const text = response.text?.trim();
    if (!text) {
      throw new AIProviderError('AI model returned an empty response.', 502);
    }
    return { text, provider: 'gemini', model: active.model };
  } catch (err) {
    if (err instanceof AIProviderError) throw err;
    const msg = err instanceof Error ? err.message : 'AI request failed.';
    if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
      throw new AIProviderError(
        'AI API key is invalid or unauthorized. Please check Settings > Secrets.',
        403
      );
    }
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      throw new AIProviderError(
        'AI API quota exceeded (429). Please retry shortly or check Settings > Secrets.',
        429
      );
    }
    throw new AIProviderError(msg, 502);
  }
}

export function extractJsonFromAI<T>(rawText: string): T | null {
  try {
    return JSON.parse(rawText) as T;
  } catch {
    const fenced = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(rawText);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1]) as T;
      } catch {
        return null;
      }
    }
    const braceStart = rawText.indexOf('{');
    const braceEnd = rawText.lastIndexOf('}');
    if (braceStart >= 0 && braceEnd > braceStart) {
      try {
        return JSON.parse(rawText.slice(braceStart, braceEnd + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}
