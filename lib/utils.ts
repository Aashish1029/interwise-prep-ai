/**
 * Shared utility functions for improved code quality and maintainability
 * These utilities promote DRY principles and consistent patterns across the application
 */

import { CONFIG, ERROR_MESSAGES } from './constants';
import { logger } from './logger';

/**
 * Format utilities for consistent data presentation
 */
export const formatUtils = {
  /**
   * Format file size in human-readable format
   */
  formatFileSize: (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  },
  
  /**
   * Format duration in human-readable format
   */
  formatDuration: (milliseconds: number): string => {
    if (milliseconds < 1000) return `${milliseconds}ms`;
    if (milliseconds < 60000) return `${(milliseconds / 1000).toFixed(1)}s`;
    if (milliseconds < 3600000) return `${(milliseconds / 60000).toFixed(1)}m`;
    return `${(milliseconds / 3600000).toFixed(1)}h`;
  },
  
  /**
   * Format date in a consistent format
   */
  formatDate: (date: Date | string, options?: Intl.DateTimeFormatOptions): string => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      ...options,
    });
  },
  
  /**
   * Format score with color coding
   */
  formatScore: (score: number): { formatted: string; color: string } => {
    const formatted = `${score.toFixed(1)}%`;
    let color = 'text-red-600';
    
    if (score >= 80) color = 'text-green-600';
    else if (score >= 60) color = 'text-yellow-600';
    else if (score >= 40) color = 'text-orange-600';
    
    return { formatted, color };
  },
};

/**
 * Validation utilities for consistent data validation
 */
export const validationUtils = {
  /**
   * Validate MongoDB ObjectId
   */
  isValidObjectId: (id: string): boolean => {
    return CONFIG.VALIDATION.PATTERNS.MONGODB_OBJECT_ID.test(id);
  },
  
  /**
   * Validate email format
   */
  isValidEmail: (email: string): boolean => {
    return CONFIG.VALIDATION.PATTERNS.EMAIL.test(email);
  },
  
  /**
   * Sanitize string input
   */
  sanitizeString: (input: string, maxLength?: number): string => {
    const cleaned = input.trim().replace(/[<>\"'&]/g, '');
    return maxLength ? cleaned.slice(0, maxLength) : cleaned;
  },
  
  /**
   * Validate file upload
   */
  validateFile: (file: File): { isValid: boolean; error?: string } => {
    if (file.size > CONFIG.FILE.SIZE_LIMITS.MAX_FILE_SIZE) {
      return { isValid: false, error: ERROR_MESSAGES.VALIDATION.FILE_TOO_LARGE };
    }
    
    if (file.type !== CONFIG.FILE.ALLOWED_TYPES.PDF) {
      return { isValid: false, error: ERROR_MESSAGES.VALIDATION.INVALID_FILE_TYPE };
    }
    
    return { isValid: true };
  },
  
  /**
   * Validate interview status
   */
  isValidInterviewStatus: (status: string): boolean => {
    return Object.values(CONFIG.INTERVIEW.STATUSES).includes(status as any);
  },
};

/**
 * Array utilities for data manipulation
 */
export const arrayUtils = {
  /**
   * Remove duplicates from array
   */
  unique: <T>(array: T[]): T[] => {
    return [...new Set(array)];
  },
  
  /**
   * Group array items by key
   */
  groupBy: <T, K extends keyof T>(array: T[], key: K): Record<string, T[]> => {
    return array.reduce((groups, item) => {
      const groupKey = String(item[key]);
      groups[groupKey] = groups[groupKey] || [];
      groups[groupKey].push(item);
      return groups;
    }, {} as Record<string, T[]>);
  },
  
  /**
   * Chunk array into smaller arrays
   */
  chunk: <T>(array: T[], size: number): T[][] => {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  },
  
  /**
   * Safely get array item by index
   */
  safeGet: <T>(array: T[], index: number, defaultValue?: T): T | undefined => {
    return array[index] ?? defaultValue;
  },
};

/**
 * Object utilities for data manipulation
 */
export const objectUtils = {
  /**
   * Deep clone an object
   */
  deepClone: <T>(obj: T): T => {
    return JSON.parse(JSON.stringify(obj));
  },
  
  /**
   * Pick specific keys from object
   */
  pick: <T extends Record<string, any>, K extends keyof T>(obj: T, keys: K[]): Pick<T, K> => {
    const result = {} as Pick<T, K>;
    keys.forEach(key => {
      if (key in obj) {
        result[key] = obj[key];
      }
    });
    return result;
  },
  
  /**
   * Omit specific keys from object
   */
  omit: <T, K extends keyof T>(obj: T, keys: K[]): Omit<T, K> => {
    const result = { ...obj } as any;
    keys.forEach(key => {
      delete result[key];
    });
    return result;
  },
  
  /**
   * Check if object is empty
   */
  isEmpty: (obj: Record<string, any>): boolean => {
    return Object.keys(obj).length === 0;
  },
};

/**
 * Async utilities for handling promises and async operations
 */
export const asyncUtils = {
  /**
   * Sleep for a specified duration
   */
  sleep: (ms: number): Promise<void> => {
    return new Promise(resolve => setTimeout(resolve, ms));
  },
  
  /**
   * Retry async operation with exponential backoff
   */
  retry: async <T>(
    fn: () => Promise<T>,
    options: {
      retries?: number;
      delay?: number;
      maxDelay?: number;
      onRetry?: (error: Error, attempt: number) => void;
    } = {}
  ): Promise<T> => {
    const {
      retries = CONFIG.API.RETRY.MAX_RETRIES,
      delay = CONFIG.API.RETRY.INITIAL_DELAY,
      maxDelay = CONFIG.API.RETRY.MAX_DELAY,
      onRetry,
    } = options;
    
    let lastError: Error;
    
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;
        
        if (attempt === retries) {
          break;
        }
        
        onRetry?.(lastError, attempt + 1);
        
        const backoffDelay = Math.min(delay * Math.pow(2, attempt), maxDelay);
        await asyncUtils.sleep(backoffDelay);
      }
    }
    
    throw lastError!;
  },
  
  /**
   * Timeout wrapper for promises
   */
  timeout: <T>(promise: Promise<T>, ms: number): Promise<T> => {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Operation timed out')), ms);
    });
    
    return Promise.race([promise, timeoutPromise]);
  },
  
  /**
   * Parallel execution with concurrency limit
   */
  parallel: async <T, R>(
    items: T[],
    fn: (item: T) => Promise<R>,
    concurrency = 5
  ): Promise<R[]> => {
    const results: R[] = [];
    const chunks = arrayUtils.chunk(items, concurrency);
    
    for (const chunk of chunks) {
      const chunkResults = await Promise.all(chunk.map(fn));
      results.push(...chunkResults);
    }
    
    return results;
  },
};

/**
 * Error handling utilities
 */
export const errorUtils = {
  /**
   * Create standardized API error response
   */
  createApiError: (message: string, status = 500, details?: any) => {
    const error = new Error(message) as any;
    error.status = status;
    error.details = details;
    return error;
  },
  
  /**
   * Extract error message safely
   */
  getErrorMessage: (error: unknown): string => {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === 'string') {
      return error;
    }
    return 'An unknown error occurred';
  },
  
  /**
   * Log error with context
   */
  logError: (error: unknown, context?: Record<string, any>) => {
    const message = errorUtils.getErrorMessage(error);
    logger.error(message, error, context);
  },
};

/**
 * Performance utilities
 */
export const performanceUtils = {
  /**
   * Measure execution time
   */
  measureTime: async <T>(fn: () => Promise<T>, label?: string): Promise<{ result: T; duration: number }> => {
    const start = Date.now();
    const result = await fn();
    const duration = Date.now() - start;
    
    if (label) {
      logger.debug(`Performance: ${label}`, { duration });
    }
    
    return { result, duration };
  },
  
  /**
   * Debounce function execution
   */
  debounce: <T extends (...args: any[]) => any>(
    func: T,
    delay: number
  ): (...args: Parameters<T>) => void => {
    let timeoutId: NodeJS.Timeout;
    
    return (...args: Parameters<T>) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func(...args), delay);
    };
  },
  
  /**
   * Throttle function execution
   */
  throttle: <T extends (...args: any[]) => any>(
    func: T,
    delay: number
  ): (...args: Parameters<T>) => void => {
    let lastCall = 0;
    
    return (...args: Parameters<T>) => {
      const now = Date.now();
      if (now - lastCall >= delay) {
        lastCall = now;
        func(...args);
      }
    };
  },
};

// Export all utilities as a single object
export const utils = {
  format: formatUtils,
  validation: validationUtils,
  array: arrayUtils,
  object: objectUtils,
  async: asyncUtils,
  error: errorUtils,
  performance: performanceUtils,
};

export default utils;