import { env } from '../config/env';
import { GeminiProvider } from './geminiProvider';
import { OpenAIProvider } from './openaiProvider';

export interface LLMGenerateOptions {
  systemInstruction: string;
  userPrompt: string;
  timeoutMs?: number;
}

export interface LLMProvider {
  readonly name: string;
  generateJson(options: LLMGenerateOptions): Promise<string>;
}

export type LLMProviderName = 'gemini' | 'openai';

export type LLMErrorCode =
  | 'VALIDATION_FAILED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'CONFIG_ERROR'
  | 'PROVIDER_ERROR';

export class LLMAnalysisError extends Error {
  constructor(
    public readonly code: LLMErrorCode,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'LLMAnalysisError';
  }
}

export function parseLLMProviderName(value: unknown): LLMProviderName {
  if (value === 'openai') {
    return 'openai';
  }
  if (value === 'gemini') {
    return 'gemini';
  }
  throw new LLMAnalysisError(
    'CONFIG_ERROR',
    `Unsupported LLM provider "${String(value)}". Expected "gemini" or "openai".`
  );
}

export function getLLMProvider(providerName: LLMProviderName = env.LLM_PROVIDER): LLMProvider {
  const resolvedProvider = parseLLMProviderName(providerName);
  if (resolvedProvider === 'openai') {
    return new OpenAIProvider();
  }
  return new GeminiProvider();
}
