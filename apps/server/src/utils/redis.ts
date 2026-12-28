import { Redis } from 'ioredis';
import { CONFIG } from '../config.js';
import { logger } from './logger.js';

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

class CacheService {
  private client: Redis | null = null;
  private memory = new Map<string, MemoryEntry>();
  private connected = false;

  constructor() {
    if (CONFIG.REDIS_URL) {
      try {
        this.client = new Redis(CONFIG.REDIS_URL, {
          maxRetriesPerRequest: 2,
          lazyConnect: true,
          enableOfflineQueue: false,
        });
        this.client.on('connect', () => {
          this.connected = true;
          logger.info('Redis connected');
        });
        this.client.on('error', (err: Error) => {
          this.connected = false;
          logger.warn({ err: err.message }, 'Redis error — using in-memory fallback');
        });
        this.client.connect().catch(() => {
          this.connected = false;
        });
      } catch {
        this.client = null;
      }
    }
  }

  public isRedisActive(): boolean {
    return Boolean(this.client && this.connected);
  }

  async get(key: string): Promise<string | null> {
    if (this.client && this.connected) {
      try {
        return await this.client.get(key);
      } catch {
        // fall through to memory
      }
    }
    const entry = this.memory.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.memory.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (this.client && this.connected) {
      try {
        if (ttlSeconds) {
          await this.client.set(key, value, 'EX', ttlSeconds);
        } else {
          await this.client.set(key, value);
        }
        return;
      } catch {
        // fall through
      }
    }
    this.memory.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    });
  }

  async setNx(key: string, value: string, ttlSeconds: number): Promise<boolean> {
    if (this.client && this.connected) {
      try {
        const res = await this.client.set(key, value, 'EX', ttlSeconds, 'NX');
        return res === 'OK';
      } catch {
        // fall through
      }
    }
    const existing = await this.get(key);
    if (existing !== null) return false;
    await this.set(key, value, ttlSeconds);
    return true;
  }

  async del(key: string): Promise<void> {
    if (this.client && this.connected) {
      try {
        await this.client.del(key);
      } catch {
        // fall through
      }
    }
    this.memory.delete(key);
  }
}

export const cache = new CacheService();
