import { ApiError } from '../api/client';

export type ErrorContext =
  | 'auth'
  | 'register'
  | 'analysis'
  | 'risk'
  | 'structured'
  | 'save'
  | 'load'
  | 'generic';

const TECHNICAL_PATTERNS = [
  /internal server error/i,
  /something went wrong/i,
  /gemini/i,
  /openai/i,
  /prisma/i,
  /postgres/i,
  /sql/i,
  /econnrefused/i,
  /etimedout/i,
  /enotfound/i,
  /stack/i,
  /syntaxerror/i,
  /typeerror/i,
  /request failed with status/i,
  /unexpected token/i,
  /json/i,
  /\b(404|500|502|503|504)\b/i,
];

function isNetworkFailure(err: unknown): boolean {
  if (err instanceof TypeError) {
    const msg = err.message.toLowerCase();
    return msg.includes('fetch') || msg.includes('network') || msg.includes('load failed');
  }
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return msg.includes('network error') || msg.includes('failed to fetch');
  }
  return false;
}

export function getFriendlyErrorMessage(
  err: unknown,
  context: ErrorContext = 'generic'
): string {
  // Always log full error for developer diagnostics
  console.error(`[ZeroGuess:${context}]`, err);

  if (isNetworkFailure(err)) {
    return 'Unable to connect to the server. Check your connection and try again.';
  }

  if (err instanceof ApiError) {
    const raw = err.message || '';

    if (err.status === 429) {
      return 'Too many requests in a short time. Please wait a moment and try again.';
    }

    if (context === 'auth' && (err.status === 401 || err.status === 400)) {
      return 'Invalid email or password. Please check your credentials and try again.';
    }

    if (context === 'register' && err.status === 409) {
      return 'An account with this email already exists. Try signing in instead.';
    }

    if (err.status === 401 || err.status === 403) {
      if (raw.toLowerCase().includes('demo')) {
        return raw;
      }
      return 'Your session may have expired or you do not have access to this action.';
    }

    if (err.status === 400 || err.status === 422 || /invalid input/i.test(raw)) {
      if (
        raw &&
        !/invalid input/i.test(raw) &&
        !TECHNICAL_PATTERNS.some((p) => p.test(raw)) &&
        raw.length <= 160
      ) {
        return raw;
      }
      return 'Please review the highlighted fields and correct the information.';
    }

    if (context === 'analysis') {
      return 'AI analysis is temporarily unavailable. Your original project request has been saved. Please try again shortly.';
    }

    if (context === 'risk') {
      return 'Risk analysis could not be completed right now. Your brief data is safe — please try again shortly.';
    }

    if (context === 'structured') {
      return 'Structured brief generation is temporarily unavailable. Please try again shortly.';
    }

    if (err.status >= 500 || TECHNICAL_PATTERNS.some((p) => p.test(raw))) {
      return "We couldn't complete your request. Please try again.";
    }

    if (raw.length > 0 && raw.length <= 160) {
      return raw;
    }
  }

  if (err instanceof Error) {
    if (context === 'analysis') {
      return 'AI analysis is temporarily unavailable. Your original project request has been saved. Please try again shortly.';
    }
    if (TECHNICAL_PATTERNS.some((p) => p.test(err.message))) {
      return "We couldn't complete your request. Please try again.";
    }
  }

  if (context === 'load') {
    return "We couldn't load the latest data. Please refresh or try again.";
  }

  return "We couldn't complete your request. Please try again.";
}
