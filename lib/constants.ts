/**
 * Application constants for production readiness
 * Centralized configuration values to improve maintainability
 */

// API Configuration
export const API_CONFIG = {
  // Rate limiting
  RATE_LIMITS: {
    API_REQUESTS_PER_MINUTE: 100,
    AUTH_ATTEMPTS_PER_15_MIN: 5,
    GEMINI_REQUESTS_PER_MINUTE: 10,
  },
  
  // Timeouts
  TIMEOUTS: {
    API_REQUEST_TIMEOUT: 30000, // 30 seconds
    DATABASE_TIMEOUT: 5000, // 5 seconds
    AI_REQUEST_TIMEOUT: 60000, // 60 seconds
  },
  
  // Retry configuration
  RETRY: {
    MAX_RETRIES: 3,
    INITIAL_DELAY: 1000,
    MAX_DELAY: 10000,
  },
} as const;

// Cache Configuration
export const CACHE_CONFIG = {
  DURATIONS: {
    INTERVIEW_DATA: 5 * 60, // 5 minutes
    USER_PROFILE: 10 * 60, // 10 minutes
    STATIC_CONTENT: 60 * 60, // 1 hour
    API_RESPONSES: 2 * 60, // 2 minutes
    QUESTIONS: 30 * 60, // 30 minutes
  },
  
  CLEANUP_INTERVAL: 5 * 60 * 1000, // 5 minutes
} as const;

// Database Configuration
export const DB_CONFIG = {
  CONNECTION: {
    MAX_POOL_SIZE: 10,
    MIN_POOL_SIZE: 2,
    MAX_IDLE_TIME: 30000,
    SERVER_SELECTION_TIMEOUT: 5000,
    SOCKET_TIMEOUT: 45000,
    HEARTBEAT_FREQUENCY: 10000,
  },
  
  INDEXES: {
    // Common query patterns for indexing
    USER_INTERVIEWS: ['user', 'createdAt'],
    USER_STATUS: ['user', 'status'],
    STATUS_DATE: ['status', 'createdAt'],
    COMPLETION_DATE: ['completedAt'],
  },
} as const;

// Interview Configuration
export const INTERVIEW_CONFIG = {
  LIMITS: {
    MAX_QUESTIONS: 20,
    MAX_ANSWER_LENGTH: 5000,
    MAX_TECH_STACK_ITEMS: 10,
    MAX_YEARS_EXPERIENCE: 50,
    MAX_RESUME_SIZE: 10 * 1024 * 1024, // 10MB
  },
  
  STATUSES: {
    PENDING: 'pending',
    IN_PROGRESS: 'in-progress',
    COMPLETED: 'completed',
  } as const,
  
  QUESTION_CATEGORIES: {
    FRONTEND: 'frontend',
    BACKEND: 'backend',
    FULLSTACK: 'fullstack',
    DEFAULT: 'default',
  } as const,
} as const;

// Validation Configuration
export const VALIDATION_CONFIG = {
  FIELD_LIMITS: {
    EMAIL_MAX_LENGTH: 255,
    NAME_MAX_LENGTH: 100,
    JOB_ROLE_MAX_LENGTH: 100,
    TECH_STACK_ITEM_MAX_LENGTH: 50,
    FEEDBACK_MAX_LENGTH: 2000,
    IMPROVEMENT_SUGGESTION_MAX_LENGTH: 200,
  },
  
  PATTERNS: {
    MONGODB_OBJECT_ID: /^[0-9a-fA-F]{24}$/,
    EMAIL: /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/,
  },
} as const;

// Security Configuration
export const SECURITY_CONFIG = {
  HEADERS: {
    FRAME_OPTIONS: 'DENY',
    CONTENT_TYPE_OPTIONS: 'nosniff',
    REFERRER_POLICY: 'strict-origin-when-cross-origin',
    PERMISSIONS_POLICY: 'camera=(), microphone=(), geolocation=()',
  },
  
  SESSION: {
    MAX_AGE: 7 * 24 * 60 * 60, // 7 days
    SECURE_COOKIES: process.env.NODE_ENV === 'production',
  },
  
  RATE_LIMITING: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_REQUESTS: 100,
  },
} as const;

// File Upload Configuration
export const FILE_CONFIG = {
  ALLOWED_TYPES: {
    PDF: 'application/pdf',
  },
  
  SIZE_LIMITS: {
    MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  },
  
  VALIDATION: {
    MAX_FILENAME_LENGTH: 255,
  },
} as const;

// Error Messages
export const ERROR_MESSAGES = {
  VALIDATION: {
    REQUIRED_FIELD: 'This field is required',
    INVALID_EMAIL: 'Please enter a valid email address',
    INVALID_OBJECT_ID: 'Invalid ID format',
    FILE_TOO_LARGE: 'File size exceeds the maximum limit',
    INVALID_FILE_TYPE: 'Invalid file type',
  },
  
  AUTH: {
    UNAUTHORIZED: 'Authentication required',
    FORBIDDEN: 'Insufficient permissions',
    SESSION_EXPIRED: 'Session has expired',
    INVALID_CREDENTIALS: 'Invalid credentials provided',
  },
  
  API: {
    INTERNAL_SERVER_ERROR: 'Internal server error',
    SERVICE_UNAVAILABLE: 'Service temporarily unavailable',
    RATE_LIMIT_EXCEEDED: 'Too many requests, please try again later',
    RESOURCE_NOT_FOUND: 'Requested resource not found',
  },
  
  INTERVIEW: {
    NOT_FOUND: 'Interview not found',
    ALREADY_COMPLETED: 'Interview has already been completed',
    QUESTIONS_NOT_ANSWERED: 'Please answer all questions before completing',
    INVALID_QUESTION_INDEX: 'Invalid question index',
  },
} as const;

// Success Messages
export const SUCCESS_MESSAGES = {
  INTERVIEW: {
    CREATED: 'Interview created successfully',
    UPDATED: 'Interview updated successfully',
    COMPLETED: 'Interview completed successfully',
    ANSWER_SAVED: 'Answer saved successfully',
  },
  
  AUTH: {
    LOGIN_SUCCESS: 'Login successful',
    LOGOUT_SUCCESS: 'Logout successful',
  },
  
  API: {
    REQUEST_SUCCESS: 'Request completed successfully',
  },
} as const;

// Environment Variables (with validation)
export const ENV_CONFIG = {
  isDevelopment: process.env.NODE_ENV === 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
} as const;

// Export all configurations as a single object for easier importing
export const CONFIG = {
  API: API_CONFIG,
  CACHE: CACHE_CONFIG,
  DB: DB_CONFIG,
  INTERVIEW: INTERVIEW_CONFIG,
  VALIDATION: VALIDATION_CONFIG,
  SECURITY: SECURITY_CONFIG,
  FILE: FILE_CONFIG,
  ENV: ENV_CONFIG,
} as const;

// Type exports for better TypeScript support
export type InterviewStatus = typeof INTERVIEW_CONFIG.STATUSES[keyof typeof INTERVIEW_CONFIG.STATUSES];
export type QuestionCategory = typeof INTERVIEW_CONFIG.QUESTION_CATEGORIES[keyof typeof INTERVIEW_CONFIG.QUESTION_CATEGORIES];