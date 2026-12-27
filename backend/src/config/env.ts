import dotenv from 'dotenv';
import type { SignOptions } from 'jsonwebtoken';
import { z } from 'zod';

dotenv.config();

type DurationUnit =
  | 'years'
  | 'year'
  | 'yrs'
  | 'yr'
  | 'y'
  | 'weeks'
  | 'week'
  | 'w'
  | 'days'
  | 'day'
  | 'd'
  | 'hours'
  | 'hour'
  | 'hrs'
  | 'hr'
  | 'h'
  | 'minutes'
  | 'minute'
  | 'mins'
  | 'min'
  | 'm'
  | 'seconds'
  | 'second'
  | 'secs'
  | 'sec'
  | 's'
  | 'milliseconds'
  | 'millisecond'
  | 'msecs'
  | 'msec'
  | 'ms';

type JwtExpiresIn = NonNullable<SignOptions['expiresIn']>;

const MS_UNIT_MAP: Readonly<Record<string, DurationUnit>> = {
  years: 'years',
  year: 'year',
  yrs: 'yrs',
  yr: 'yr',
  y: 'y',
  weeks: 'weeks',
  week: 'week',
  w: 'w',
  days: 'days',
  day: 'day',
  d: 'd',
  hours: 'hours',
  hour: 'hour',
  hrs: 'hrs',
  hr: 'hr',
  h: 'h',
  minutes: 'minutes',
  minute: 'minute',
  mins: 'mins',
  min: 'min',
  m: 'm',
  seconds: 'seconds',
  second: 'second',
  secs: 'secs',
  sec: 'sec',
  s: 's',
  milliseconds: 'milliseconds',
  millisecond: 'millisecond',
  msecs: 'msecs',
  msec: 'msec',
  ms: 'ms',
};

function parseJwtExpiresIn(raw: string): JwtExpiresIn | null {
  const trimmed = raw.trim();
  const match = /^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?$/.exec(trimmed);
  if (!match) return null;

  const num = Number(match[1]);
  if (!Number.isFinite(num) || num <= 0) return null;

  const unitToken = match[2];
  if (!unitToken) {
    return num;
  }

  const normalizedUnit = MS_UNIT_MAP[unitToken.toLowerCase()];
  if (!normalizedUnit) return null;

  const formatted: `${number}${DurationUnit}` = `${num}${normalizedUnit}`;
  return formatted;
}

const jwtExpiresInSchema = z
  .string()
  .trim()
  .default('7d')
  .transform((val, ctx): JwtExpiresIn => {
    const parsed = parseJwtExpiresIn(val);
    if (parsed === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'JWT_EXPIRES_IN must be a positive number of seconds or a duration like "7d", "12h", or "30m"',
      });
      return z.NEVER;
    }
    return parsed;
  });

const envSchema = z.object({
  PORT: z.coerce
    .number({ invalid_type_error: 'PORT must be a valid port number' })
    .int('PORT must be an integer')
    .min(1, 'PORT must be between 1 and 65535')
    .max(65535, 'PORT must be between 1 and 65535')
    .default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CORS_ORIGIN: z
    .string()
    .trim()
    .min(1, 'CORS_ORIGIN must not be empty')
    .default('http://localhost:5173'),
  DATABASE_URL: z
    .string({ required_error: 'DATABASE_URL is required' })
    .trim()
    .min(1, 'DATABASE_URL is required')
    .refine(
      (val) => /^(?:postgres(?:ql)?|prisma\+postgres):\/\//i.test(val),
      'DATABASE_URL must be a valid PostgreSQL connection string'
    ),
  JWT_SECRET: z
    .string({ required_error: 'JWT_SECRET is required' })
    .trim()
    .min(16, 'JWT_SECRET is required and must be at least 16 characters'),
  JWT_EXPIRES_IN: jwtExpiresInSchema,
  LLM_PROVIDER: z.enum(['gemini', 'openai']).default('gemini'),
  GEMINI_API_KEY: z.string().trim().optional().default(''),
  GEMINI_MODEL: z
    .string()
    .trim()
    .min(1, 'GEMINI_MODEL must not be empty')
    .default('gemini-2.5-flash'),
  OPENAI_API_KEY: z.string().trim().optional().default(''),
  OPENAI_MODEL: z
    .string()
    .trim()
    .min(1, 'OPENAI_MODEL must not be empty')
    .default('gpt-4o-mini'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(rawEnv: Record<string, string | undefined>): Env {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const formattedErrors = Object.entries(fieldErrors)
      .map(([key, messages]) => `  - ${key}: ${(messages ?? ['Invalid value']).join('; ')}`)
      .join('\n');

    throw new Error(`Invalid environment configuration:\n${formattedErrors}`);
  }

  return parsed.data;
}

function loadEnv(): Env {
  try {
    return validateEnv(process.env);
  } catch (err) {
    console.error(err instanceof Error ? err.message : 'Invalid environment configuration');
    return process.exit(1);
  }
}

export const env: Env = loadEnv();
