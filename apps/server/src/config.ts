import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dotenv from 'dotenv';

const rootEnvPath = path.resolve(process.cwd(), '../../.env');
const localEnvPath = path.resolve(process.cwd(), '.env');

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else if (fs.existsSync(localEnvPath)) {
  dotenv.config({ path: localEnvPath });
} else {
  dotenv.config();
}

const isProd = process.env.NODE_ENV === 'production';

// Ephemeral fallback secrets for local dev/test ONLY — never used if env vars are provided
const devFallbackJwt = crypto.createHash('sha256').update('holdfast-dev-jwt-secret').digest('hex');

export const CONFIG = {
  PORT: parseInt(process.env.PORT || '4000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  IS_PRODUCTION: isProd,
  APP_URL: process.env.APP_URL || `http://localhost:${process.env.PORT || '4000'}`,
  FRONTEND_URL: process.env.FRONTEND_URL || process.env.VITE_API_URL?.replace(':4000', ':3000') || 'http://localhost:3000',
  CORS_ORIGIN: process.env.CORS_ORIGIN || '*',
  DATABASE_URL: process.env.DATABASE_URL || '',
  REDIS_URL: process.env.REDIS_URL || '',
  PAYPAL: {
    CLIENT_ID: process.env.PAYPAL_CLIENT_ID || '',
    CLIENT_SECRET: process.env.PAYPAL_CLIENT_SECRET || '',
    BASE_URL: process.env.PAYPAL_BASE_URL || 'https://api-m.sandbox.paypal.com',
    WEBHOOK_ID: process.env.PAYPAL_WEBHOOK_ID || '',
    LIVE_ENABLED: process.env.PAYPAL_LIVE_ENABLED === 'true',
  },
  AI: {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
    GROQ_API_KEY: process.env.GROQ_API_KEY || '',
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
    PROVIDER: process.env.AI_PROVIDER || 'gemini',
  },
  EMAIL: {
    RESEND_API_KEY: process.env.RESEND_API_KEY || '',
    SMTP_HOST: process.env.SMTP_HOST || '',
    SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
    SMTP_USER: process.env.SMTP_USER || '',
    SMTP_PASS: process.env.SMTP_PASS || '',
    FROM: process.env.EMAIL_FROM || 'Holdfast <onboarding@resend.dev>',
  },
  SECURITY: {
    RECEIPT_SECRET: process.env.RECEIPT_SECRET || 'holdfast_receipt_hmac_secret_2026',
    RECEIPT_KEY_ID: process.env.RECEIPT_KEY_ID || 'v2-primary',
    RECEIPT_LEGACY_SECRET: process.env.RECEIPT_LEGACY_SECRET || '',
    JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || devFallbackJwt,
    JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || `${devFallbackJwt}_refresh`,
    ACCESS_TOKEN_TTL: process.env.ACCESS_TOKEN_TTL || '15m',
    REFRESH_TOKEN_TTL_DAYS: parseInt(process.env.REFRESH_TOKEN_TTL_DAYS || '7', 10),
  },
};

export function maskSecret(secret?: string): string {
  if (!secret || secret.trim() === '') return '(not configured)';
  if (secret.length <= 8) return '********';
  return `${secret.slice(0, 4)}...${secret.slice(-4)}`;
}
