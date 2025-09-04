// Production-ready logging utility
type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogContext {
  userId?: string;
  sessionId?: string;
  endpoint?: string;
  duration?: number;
  [key: string]: any;
}

class Logger {
  private isDevelopment = process.env.NODE_ENV === 'development';
  private isProduction = process.env.NODE_ENV === 'production';

  private formatMessage(level: LogLevel, message: string, context?: LogContext): string {
    const timestamp = new Date().toISOString();
    const contextStr = context ? JSON.stringify(context) : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message} ${contextStr}`;
  }

  debug(message: string, context?: LogContext): void {
    if (this.isDevelopment) {
      console.debug(this.formatMessage('debug', message, context));
    }
  }

  info(message: string, context?: LogContext): void {
    if (this.isDevelopment || this.isProduction) {
      console.info(this.formatMessage('info', message, context));
    }
  }

  warn(message: string, context?: LogContext): void {
    console.warn(this.formatMessage('warn', message, context));
  }

  error(message: string, error?: Error | unknown, context?: LogContext): void {
    const errorContext = {
      ...context,
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
        stack: this.isDevelopment ? error.stack : undefined
      } : error
    };
    console.error(this.formatMessage('error', message, errorContext));
  }

  // Performance monitoring
  time(label: string): void {
    if (this.isDevelopment) {
      console.time(label);
    }
  }

  timeEnd(label: string): void {
    if (this.isDevelopment) {
      console.timeEnd(label);
    }
  }

  // API request logging
  apiRequest(method: string, endpoint: string, userId?: string): void {
    this.info(`API ${method} ${endpoint}`, { userId, endpoint, method });
  }

  apiResponse(method: string, endpoint: string, status: number, duration: number, userId?: string): void {
    this.info(`API ${method} ${endpoint} - ${status}`, { 
      userId, 
      endpoint, 
      method, 
      status, 
      duration 
    });
  }
}

// Create singleton instance
export const logger = new Logger();

// Helper for API route timing
export const withTiming = async <T>(
  label: string,
  fn: () => Promise<T>
): Promise<T> => {
  const start = Date.now();
  try {
    const result = await fn();
    const duration = Date.now() - start;
    logger.info(`${label} completed`, { duration });
    return result;
  } catch (error) {
    const duration = Date.now() - start;
    logger.error(`${label} failed`, error, { duration });
    throw error;
  }
};