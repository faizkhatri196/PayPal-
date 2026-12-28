import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import { CONFIG } from './config.js';
import { apiRouter } from './api/routes.js';
import { authRouter } from './api/authRoutes.js';
import { v1Router } from './api/v1Routes.js';
import { orchestrationRouter } from './api/orchestrationRoutes.js';
import { logger } from './utils/logger.js';
import { checkDatabaseHealth, ensureDatabaseSchema } from './db/prisma.js';
import { cache } from './utils/redis.js';

const app = express();

// Trust reverse proxy headers (Render / Vercel / Cloud Run)
app.set('trust proxy', 1);

// Security headers
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// CORS configuration
const allowedOrigins = CONFIG.CORS_ORIGIN === '*'
  ? true
  : CONFIG.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}));

app.use(cookieParser());
app.use(express.json({ limit: '4mb' }));

// Request ID & structured request logging
app.use((req, res, next) => {
  const reqId = (req.headers['x-request-id'] as string) || `req_${crypto.randomUUID().slice(0, 8)}`;
  req.requestId = reqId;
  res.setHeader('x-request-id', reqId);
  const start = Date.now();
  res.on('finish', () => {
    logger.info({
      requestId: reqId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
    }, 'http_request');
  });
  next();
});

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: CONFIG.NODE_ENV === 'test' ? 10000 : 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again shortly.' } },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: CONFIG.NODE_ENV === 'test' ? 1000 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'AUTH_RATE_LIMITED', message: 'Too many authentication attempts. Try again later.' } },
});

app.use('/api', apiLimiter);
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);
app.use('/api/v1/auth/forgot-password', authLimiter);

app.get('/', (req, res) => {
  res.status(200).json({
    service: 'Holdfast Protocol API',
    status: 'online',
    version: '2.0.0',
    description: 'Trust infrastructure for AI-powered commerce on PayPal',
    endpoints: {
      health: '/api/health',
      v1_auth: '/api/v1/auth',
      v1_orgs: '/api/v1/orgs',
      v1_webhooks: '/api/v1/webhooks/paypal',
    },
  });
});

// Health endpoint with DB & Redis telemetry
app.get('/api/v1/health', async (req, res) => {
  const dbHealth = await checkDatabaseHealth();
  res.json({
    status: 'ok',
    service: 'Holdfast Protocol API',
    version: '2.0.0',
    database: dbHealth,
    redis: { configured: Boolean(CONFIG.REDIS_URL), connected: cache.isRedisActive() },
    timestamp: new Date().toISOString(),
  });
});

// Mount v1 multi-tenant, auth & orchestration routes
app.use('/api/v1', authRouter);
app.use('/api/v1', v1Router);
app.use('/api/v1', orchestrationRouter);

// Mount legacy/sandbox routes for backwards compatibility
app.use('/api', apiRouter);

// Secure error handler (never leaks stack traces in production)
app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error({ err: err.message, requestId: req.requestId, path: req.path }, 'unhandled_server_error');
  res.status(err.status || 500).json({
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: CONFIG.IS_PRODUCTION ? 'An unexpected server error occurred.' : err.message,
      requestId: req.requestId,
    },
  });
});

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  ensureDatabaseSchema().catch(() => {});
  app.listen(CONFIG.PORT, () => {
    logger.info({
      port: CONFIG.PORT,
      paypalBaseUrl: CONFIG.PAYPAL.BASE_URL,
      aiProvider: CONFIG.AI.PROVIDER,
    }, 'Holdfast Protocol 2.0 server listening');
  });
}

export default app;
