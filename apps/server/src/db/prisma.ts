import { PrismaClient } from '@prisma/client';
import { CONFIG } from '../config.js';
import { logger } from '../utils/logger.js';

let prismaInstance: PrismaClient | null = null;

export function getPrisma(): PrismaClient | null {
  if (!CONFIG.DATABASE_URL) {
    return null;
  }
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: CONFIG.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }
  return prismaInstance;
}

export async function checkDatabaseHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  provider: 'postgresql' | 'memory-fallback';
  latencyMs?: number;
  error?: string;
}> {
  const client = getPrisma();
  if (!client) {
    return {
      configured: false,
      connected: false,
      provider: 'memory-fallback',
    };
  }
  const start = Date.now();
  try {
    await client.$queryRaw`SELECT 1`;
    return {
      configured: true,
      connected: true,
      provider: 'postgresql',
      latencyMs: Date.now() - start,
    };
  } catch (err: any) {
    logger.error({ err: err.message }, 'PostgreSQL health check failed');
    return {
      configured: true,
      connected: false,
      provider: 'postgresql',
      latencyMs: Date.now() - start,
      error: err.message,
    };
  }
}
