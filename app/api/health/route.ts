import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { isDBConnected, getDBStats, getPerformanceMetrics } from '@/lib/mongodb';
import { cache } from '@/lib/performance';
import { CONFIG } from '@/lib/constants';

export const GET = async (req: NextRequest) => {
  const startTime = Date.now();
  
  try {
    logger.debug('Health check requested');
    
    // Gather all health information in parallel
    const [dbStats, performanceMetrics] = await Promise.all([
      getDBStats(),
      getPerformanceMetrics(),
    ]);
    
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      responseTime: Date.now() - startTime,
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + ' MB',
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024) + ' MB',
        external: Math.round(process.memoryUsage().external / 1024 / 1024) + ' MB',
        rss: Math.round(process.memoryUsage().rss / 1024 / 1024) + ' MB',
      },
      database: dbStats,
      cache: {
        stats: cache.getStats(),
        enabled: true,
        config: CONFIG.CACHE.DURATIONS,
      },
      environment: process.env.NODE_ENV,
      version: process.env.npm_package_version || '1.0.0',
      services: {
        gemini: !!process.env.GEMINI_API_KEY,
        auth: !!process.env.BETTER_AUTH_SECRET,
        oauth: {
          google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
          github: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
        },
        mongodb: isDBConnected(),
      },
      performance: performanceMetrics,
      security: {
        headersConfigured: true,
        rateLimitingEnabled: true,
        httpsOnly: CONFIG.ENV.isProduction,
      },
      features: {
        interviewGeneration: true,
        responseAnalysis: true,
        fileUpload: true,
        oauth: true,
        caching: true,
      },
    };

    // Check if all critical services are available
    const criticalChecks = [
      health.database.connected,
      health.services.gemini,
      health.services.auth,
      health.services.oauth.google || health.services.oauth.github,
      health.services.mongodb,
    ];

    const isHealthy = criticalChecks.every(check => check);
    
    if (!isHealthy) {
      health.status = 'degraded';
      logger.warn('Health check failed - some services unavailable', {
        database: health.database.connected,
        gemini: health.services.gemini,
        auth: health.services.auth,
        oauth: health.services.oauth,
        mongodb: health.services.mongodb,
      });
    }
    
    // Additional performance checks
    if (health.responseTime > 5000) {
      health.status = 'degraded';
      logger.warn('Health check response time too high', { responseTime: health.responseTime });
    }
    
    if (health.uptime < 10) {
      health.status = 'degraded';
      logger.warn('Service recently restarted', { uptime: health.uptime });
    }

    const statusCode = health.status === 'healthy' ? 200 : 503;
    
    logger.info('Health check completed', {
      status: health.status,
      responseTime: health.responseTime,
      checks: criticalChecks.length,
    });
    
    return NextResponse.json(health, { 
      status: statusCode,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      },
    });
  } catch (error) {
    logger.error('Health check error', error);
    
    const errorHealth = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      responseTime: Date.now() - startTime,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
    
    return NextResponse.json(errorHealth, { status: 503 });
  }
};