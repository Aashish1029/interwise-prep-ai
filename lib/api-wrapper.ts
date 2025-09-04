import { NextRequest, NextResponse } from 'next/server';
import { logger } from './logger';
import { rateLimiters, cache, getCacheKey } from './performance';
import { connectDB } from './mongodb';
import { requireAuth } from './auth-helpers';

interface ApiHandlerOptions {
  requireAuth?: boolean;
  rateLimit?: 'api' | 'auth' | 'gemini';
  cache?: {
    key: string;
    ttl: number;
  };
  validate?: (req: NextRequest) => Promise<void> | void;
}

type ApiHandler = (
  req: NextRequest,
  context: { params?: any; user?: any }
) => Promise<NextResponse>;

// Enhanced API wrapper with production features
export function withApiHandler(
  handler: ApiHandler,
  options: ApiHandlerOptions = {}
) {
  return async (req: NextRequest, context?: { params?: any }) => {
    const startTime = Date.now();
    const method = req.method;
    const url = new URL(req.url);
    const pathname = url.pathname;
    const userIP = req.ip || req.headers.get('x-forwarded-for') || 'unknown';
    
    try {
      // Log incoming request
      logger.apiRequest(method!, pathname, userIP);

      // Rate limiting
      if (options.rateLimit) {
        const rateLimiter = rateLimiters[options.rateLimit];
        const identifier = userIP;
        
        if (!rateLimiter.isAllowed(identifier)) {
          const remaining = rateLimiter.getRemainingRequests(identifier);
          return NextResponse.json(
            { 
              error: 'Rate limit exceeded',
              message: 'Too many requests. Please try again later.',
              retryAfter: 60
            },
            { 
              status: 429,
              headers: {
                'Retry-After': '60',
                'X-RateLimit-Remaining': remaining.toString()
              }
            }
          );
        }
      }

      // Database connection
      await connectDB();

      // Authentication
      let user = null;
      if (options.requireAuth) {
        try {
          user = await requireAuth(req);
        } catch (authError) {
          logger.warn('Authentication failed', { pathname, userIP });
          return NextResponse.json(
            { error: 'Unauthorized', message: 'Authentication required' },
            { status: 401 }
          );
        }
      }

      // Check cache
      if (options.cache && method === 'GET') {
        const cacheKey = options.cache.key;
        const cachedData = cache.get(cacheKey);
        
        if (cachedData) {
          logger.debug('Serving from cache', { cacheKey, pathname });
          return NextResponse.json(cachedData, {
            headers: {
              'X-Cache': 'HIT',
              'Cache-Control': `public, max-age=${options.cache.ttl}`
            }
          });
        }
      }

      // Input validation
      if (options.validate) {
        await options.validate(req);
      }

      // Execute handler - Extract params properly for Next.js 13+ App Router
      const params = context?.params;
      const response = await handler(req, { params, user });
      
      // Cache successful GET responses
      if (options.cache && method === 'GET' && response.status === 200) {
        try {
          const responseData = await response.clone().json();
          cache.set(options.cache.key, responseData, options.cache.ttl);
          
          // Add cache headers
          response.headers.set('X-Cache', 'MISS');
          response.headers.set('Cache-Control', `public, max-age=${options.cache.ttl}`);
        } catch (error) {
          logger.warn('Failed to cache response', { error });
        }
      }

      // Log successful response
      const duration = Date.now() - startTime;
      logger.apiResponse(method!, pathname, response.status, duration, user?.id);
      
      // Add performance headers
      response.headers.set('X-Response-Time', `${duration}ms`);
      
      return response;

    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error('API handler error', error, {
        method,
        pathname,
        userIP,
        duration
      });

      // Don't expose internal errors in production
      const isDevelopment = process.env.NODE_ENV === 'development';
      const errorMessage = isDevelopment 
        ? (error instanceof Error ? error.message : 'Unknown error')
        : 'Internal server error';

      return NextResponse.json(
        { 
          error: 'Internal Server Error',
          message: errorMessage,
          ...(isDevelopment && { stack: error instanceof Error ? error.stack : undefined })
        },
        { status: 500 }
      );
    }
  };
}

// Specialized wrappers for common patterns
export const withAuth = (handler: ApiHandler) => 
  withApiHandler(handler, { requireAuth: true, rateLimit: 'api' });

export const withCache = (handler: ApiHandler, cacheKey: string, ttl: number) =>
  withApiHandler(handler, { cache: { key: cacheKey, ttl } });

export const withRateLimit = (handler: ApiHandler, type: 'api' | 'auth' | 'gemini') =>
  withApiHandler(handler, { rateLimit: type });

// Input validation helpers
export const validateJSON = async (req: NextRequest) => {
  const contentType = req.headers.get('content-type');
  if (req.method !== 'GET' && !contentType?.includes('application/json')) {
    throw new Error('Content-Type must be application/json');
  }
};

export const validateBody = <T>(schema: any) => async (req: NextRequest) => {
  if (req.method === 'GET') return;
  
  try {
    const body = await req.json();
    schema.parse(body);
  } catch (error) {
    throw new Error('Invalid request body');
  }
};

// Health check endpoint
export const healthCheck = withApiHandler(async () => {
  const { isDBConnected, getDBStats } = await import('./mongodb');
  
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    database: {
      connected: isDBConnected(),
      stats: getDBStats()
    }
  };
  
  return NextResponse.json(health);
}, { cache: { key: 'health', ttl: 30 } });