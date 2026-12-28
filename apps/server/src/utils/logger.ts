import pino from 'pino';
import { CONFIG } from '../config.js';

export const logger = pino({
  level: process.env.LOG_LEVEL || (CONFIG.NODE_ENV === 'test' ? 'silent' : 'info'),
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-api-key"]',
      '*.password',
      '*.passwordHash',
      '*.clientSecret',
      '*.accessToken',
      '*.refreshToken',
      '*.apiKey',
    ],
    censor: '[REDACTED]',
  },
  base: {
    service: 'holdfast-protocol-api',
    env: CONFIG.NODE_ENV,
  },
});
