// Performance monitoring and caching utilities
import { logger } from './logger';

// Cache configuration
export const CACHE_DURATIONS = {
  INTERVIEW_DATA: 5 * 60, // 5 minutes
  USER_PROFILE: 10 * 60, // 10 minutes
  STATIC_CONTENT: 60 * 60, // 1 hour
  API_RESPONSES: 2 * 60, // 2 minutes
} as const;

// In-memory cache for development (use Redis in production)
class MemoryCache {
  private cache = new Map<string, { data: any; expires: number }>();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Clean up expired entries every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000);
  }

  set(key: string, data: any, ttlSeconds: number): void {
    const expires = Date.now() + (ttlSeconds * 1000);
    this.cache.set(key, { data, expires });
    logger.debug(`Cache SET: ${key}`, { ttl: ttlSeconds });
  }

  get(key: string): any | null {
    const entry = this.cache.get(key);
    if (!entry) {
      logger.debug(`Cache MISS: ${key}`);
      return null;
    }

    if (Date.now() > entry.expires) {
      this.cache.delete(key);
      logger.debug(`Cache EXPIRED: ${key}`);
      return null;
    }

    logger.debug(`Cache HIT: ${key}`);
    return entry.data;
  }

  delete(key: string): void {
    this.cache.delete(key);
    logger.debug(`Cache DELETE: ${key}`);
  }

  clear(): void {
    this.cache.clear();
    logger.info('Cache cleared');
  }

  private cleanup(): void {
    const now = Date.now();
    let cleaned = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expires) {
        this.cache.delete(key);
        cleaned++;
      }
    }
    
    if (cleaned > 0) {
      logger.debug(`Cache cleanup: removed ${cleaned} expired entries`);
    }
  }

  getStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys())
    };
  }
}

// Create singleton cache instance
export const cache = new MemoryCache();

// Cache key generators
export const getCacheKey = {
  interview: (id: string, userId: string) => `interview:${id}:${userId}`,
  userInterviews: (userId: string) => `user_interviews:${userId}`,
  userProfile: (userId: string) => `user_profile:${userId}`,
  analysis: (interviewId: string, userId: string) => `analysis:${interviewId}:${userId}`,
};

// Performance monitoring decorator
export function withPerformanceMonitoring<T extends any[], R>(
  name: string,
  fn: (...args: T) => Promise<R>
) {
  return async (...args: T): Promise<R> => {
    const start = Date.now();
    const startMemory = process.memoryUsage();
    
    try {
      const result = await fn(...args);
      const duration = Date.now() - start;
      const endMemory = process.memoryUsage();
      
      logger.info(`Performance: ${name}`, {
        duration,
        memoryDelta: {
          heapUsed: endMemory.heapUsed - startMemory.heapUsed,
          heapTotal: endMemory.heapTotal - startMemory.heapTotal,
        }
      });
      
      return result;
    } catch (error) {
      const duration = Date.now() - start;
      logger.error(`Performance: ${name} failed`, error, { duration });
      throw error;
    }
  };
}

// Rate limiting utility
export class RateLimiter {
  private requests = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxRequests: number;

  constructor(windowMs: number, maxRequests: number) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
  }

  isAllowed(identifier: string): boolean {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    
    // Get existing requests for this identifier
    const requests = this.requests.get(identifier) || [];
    
    // Filter out old requests
    const recentRequests = requests.filter(time => time > windowStart);
    
    // Check if we're over the limit
    if (recentRequests.length >= this.maxRequests) {
      logger.warn(`Rate limit exceeded for ${identifier}`, {
        requests: recentRequests.length,
        limit: this.maxRequests,
        window: this.windowMs
      });
      return false;
    }
    
    // Add current request
    recentRequests.push(now);
    this.requests.set(identifier, recentRequests);
    
    return true;
  }

  getRemainingRequests(identifier: string): number {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    const requests = this.requests.get(identifier) || [];
    const recentRequests = requests.filter(time => time > windowStart);
    
    return Math.max(0, this.maxRequests - recentRequests.length);
  }
}

// Pre-configured rate limiters
export const rateLimiters = {
  api: new RateLimiter(60 * 1000, 100), // 100 requests per minute
  auth: new RateLimiter(15 * 60 * 1000, 5), // 5 auth attempts per 15 minutes
  gemini: new RateLimiter(60 * 1000, 10), // 10 AI requests per minute
};