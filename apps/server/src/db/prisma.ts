import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { CONFIG } from '../config.js';
import { logger } from '../utils/logger.js';

let prismaInstance: PrismaClient | null = null;
let schemaEnsured = false;

export function getPrisma(): PrismaClient | null {
  const isUnitTest = (process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST)) && process.env.RUN_DB_INTEGRATION_TESTS !== 'true';
  if (!CONFIG.DATABASE_URL || isUnitTest) {
    return null;
  }
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: CONFIG.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }
  return prismaInstance;
}

/**
 * Ensures PostgreSQL tables exist on startup even if the host Start Command
 * did not explicitly run `prisma migrate deploy`.
 */
export async function ensureDatabaseSchema(): Promise<void> {
  if (schemaEnsured) return;
  const client = getPrisma();
  if (!client) return;

  try {
    const check: Array<{ reg: string | null }> = await client.$queryRawUnsafe(
      `SELECT to_regclass('public."User"')::text AS reg`
    );
    if (check?.[0]?.reg) {
      schemaEnsured = true;
      return;
    }

    const candidates = [
      path.resolve(process.cwd(), 'prisma/migrations/20261228000000_init/migration.sql'),
      path.resolve(process.cwd(), 'apps/server/prisma/migrations/20261228000000_init/migration.sql'),
    ];
    const migrationPath = candidates.find((p) => fs.existsSync(p));
    if (!migrationPath) {
      logger.warn('Migration SQL file not found for automatic schema bootstrap');
      return;
    }

    const sql = fs.readFileSync(migrationPath, 'utf8');
    const statements = sql
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith('--'));

    logger.info({ count: statements.length }, 'Bootstrapping PostgreSQL schema...');
    for (const stmt of statements) {
      try {
        await client.$executeRawUnsafe(stmt);
      } catch (err: any) {
        // Ignore already-exists errors for idempotency
        if (!String(err.message).includes('already exists')) {
          throw err;
        }
      }
    }
    schemaEnsured = true;
    logger.info('PostgreSQL schema bootstrap completed');
  } catch (err: any) {
    logger.error({ err: err.message }, 'PostgreSQL schema bootstrap failed');
  }
}

export async function checkDatabaseHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  provider: 'postgresql' | 'memory-fallback';
  schemaReady?: boolean;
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
    await ensureDatabaseSchema();
    const check: Array<{ reg: string | null }> = await client.$queryRawUnsafe(
      `SELECT to_regclass('public."User"')::text AS reg`
    );
    return {
      configured: true,
      connected: true,
      provider: 'postgresql',
      schemaReady: Boolean(check?.[0]?.reg),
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
