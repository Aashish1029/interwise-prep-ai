'use client';

import { useState, useCallback, useEffect } from 'react';
import { logger } from '@/lib/logger';
import { errorUtils, asyncUtils } from '@/lib/utils';
import type { UseApiOptions, UseApiReturn, ApiResponse } from '@/types';

/**
 * Custom hook for handling API calls with loading states, error handling, and retry logic
 * Provides consistent patterns for API interactions across the application
 */
export function useApi<T = any>(
  apiFunction: (...args: any[]) => Promise<T>,
  options: UseApiOptions = {}
): UseApiReturn<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const { immediate = false, onSuccess, onError } = options;

  const execute = useCallback(
    async (...args: any[]): Promise<T> => {
      try {
        setLoading(true);
        setError(null);

        logger.debug('API call started', { 
          function: apiFunction.name,
          args: args.length 
        });

        const result = await apiFunction(...args);
        
        setData(result);
        onSuccess?.(result);
        
        logger.debug('API call completed successfully', { 
          function: apiFunction.name 
        });
        
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Unknown error');
        
        logger.error('API call failed', error, {
          function: apiFunction.name,
          args: args.length
        });
        
        setError(error);
        onError?.(error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [apiFunction, onSuccess, onError]
  );

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setLoading(false);
  }, []);

  // Execute immediately if requested
  useEffect(() => {
    if (immediate) {
      execute();
    }
  }, [immediate, execute]);

  return {
    data,
    loading,
    error,
    execute,
    reset,
  };
}

/**
 * Hook for handling paginated API calls
 */
export function usePaginatedApi<T = any>(
  apiFunction: (page: number, limit: number, ...args: any[]) => Promise<{ data: T[]; pagination: any }>,
  initialPage = 1,
  initialLimit = 10
) {
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);
  const [allData, setAllData] = useState<T[]>([]);
  const [pagination, setPagination] = useState<any>(null);

  const {
    data,
    loading,
    error,
    execute: executeApi,
    reset: resetApi,
  } = useApi(apiFunction);

  const execute = useCallback(
    async (...args: any[]) => {
      const result = await executeApi(page, limit, ...args);
      
      if (result) {
        setAllData(result.data);
        setPagination(result.pagination);
      }
      
      return result;
    },
    [executeApi, page, limit]
  );

  const loadMore = useCallback(async (...args: any[]) => {
    if (pagination?.hasNext) {
      const nextPage = page + 1;
      setPage(nextPage);
      
      const result = await executeApi(nextPage, limit, ...args);
      
      if (result) {
        setAllData(prev => [...prev, ...result.data]);
        setPagination(result.pagination);
      }
      
      return result;
    }
  }, [executeApi, page, limit, pagination]);

  const reset = useCallback(() => {
    setPage(initialPage);
    setLimit(initialLimit);
    setAllData([]);
    setPagination(null);
    resetApi();
  }, [initialPage, initialLimit, resetApi]);

  return {
    data: allData,
    pagination,
    loading,
    error,
    execute,
    loadMore,
    reset,
    page,
    limit,
    setPage,
    setLimit,
  };
}

/**
 * Hook for handling form submissions with API calls
 */
export function useFormSubmission<T = any>(
  submitFunction: (data: any) => Promise<T>,
  options: {
    onSuccess?: (data: T) => void;
    onError?: (error: Error) => void;
    resetOnSuccess?: boolean;
  } = {}
) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const { onSuccess, onError, resetOnSuccess = true } = options;

  const submit = useCallback(
    async (formData: any): Promise<T | undefined> => {
      try {
        setSubmitting(true);
        setError(null);
        setSuccess(false);

        const result = await submitFunction(formData);
        
        setSuccess(true);
        onSuccess?.(result);
        
        if (resetOnSuccess) {
          // Reset success state after a delay
          setTimeout(() => setSuccess(false), 3000);
        }
        
        return result;
      } catch (err) {
        const errorMessage = errorUtils.getErrorMessage(err);
        setError(errorMessage);
        
        const error = err instanceof Error ? err : new Error(errorMessage);
        onError?.(error);
        
        throw error;
      } finally {
        setSubmitting(false);
      }
    },
    [submitFunction, onSuccess, onError, resetOnSuccess]
  );

  const reset = useCallback(() => {
    setError(null);
    setSuccess(false);
    setSubmitting(false);
  }, []);

  return {
    submit,
    submitting,
    error,
    success,
    reset,
  };
}

/**
 * Hook for handling retryable operations
 */
export function useRetryableOperation<T = any>(
  operation: () => Promise<T>,
  maxRetries = 3
) {
  const [retrying, setRetrying] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  
  const { data, loading, error, execute, reset } = useApi(async () => {
    return asyncUtils.retry(operation, {
      retries: maxRetries,
      onRetry: (error, attempt) => {
        setRetryCount(attempt);
        setRetrying(true);
        logger.warn(`Retrying operation (attempt ${attempt})`, { error: error.message });
      },
    });
  });

  const executeWithRetry = useCallback(async () => {
    setRetrying(false);
    setRetryCount(0);
    return execute();
  }, [execute]);

  const resetRetry = useCallback(() => {
    setRetrying(false);
    setRetryCount(0);
    reset();
  }, [reset]);

  return {
    data,
    loading,
    error,
    retrying,
    retryCount,
    maxRetries,
    execute: executeWithRetry,
    reset: resetRetry,
  };
}

/**
 * Hook for handling file uploads
 */
export function useFileUpload(
  uploadFunction: (file: File, ...args: any[]) => Promise<any>,
  options: {
    acceptedTypes?: string[];
    maxSize?: number;
    onProgress?: (progress: number) => void;
  } = {}
) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const { acceptedTypes, maxSize, onProgress } = options;

  const upload = useCallback(
    async (file: File, ...args: any[]) => {
      try {
        setUploading(true);
        setError(null);
        setProgress(0);

        // Validate file
        if (acceptedTypes && !acceptedTypes.includes(file.type)) {
          throw new Error(`File type ${file.type} is not accepted`);
        }

        if (maxSize && file.size > maxSize) {
          throw new Error(`File size exceeds maximum limit of ${maxSize} bytes`);
        }

        // Simulate progress for upload function that doesn't provide it
        const progressInterval = setInterval(() => {
          setProgress(prev => {
            const next = prev + 10;
            onProgress?.(next);
            return next >= 90 ? 90 : next;
          });
        }, 100);

        const result = await uploadFunction(file, ...args);
        
        clearInterval(progressInterval);
        setProgress(100);
        setUploadedFile(file);
        
        return result;
      } catch (err) {
        const errorMessage = errorUtils.getErrorMessage(err);
        setError(errorMessage);
        throw new Error(errorMessage);
      } finally {
        setUploading(false);
      }
    },
    [uploadFunction, acceptedTypes, maxSize, onProgress]
  );

  const reset = useCallback(() => {
    setProgress(0);
    setError(null);
    setUploadedFile(null);
    setUploading(false);
  }, []);

  return {
    upload,
    uploading,
    progress,
    error,
    uploadedFile,
    reset,
  };
}