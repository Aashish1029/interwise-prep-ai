/**
 * Comprehensive type definitions for the InterviewAI application
 * Centralized types improve code quality and development experience
 */

// Base entity types
export interface BaseEntity {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
}

// User types
export interface User extends BaseEntity {
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string;
}

export interface UserProfile extends User {
  interviewCount: number;
  averageScore: number;
  lastLoginAt?: Date;
}

// Interview types
export type InterviewStatus = 'pending' | 'in-progress' | 'completed';
export type QuestionCategory = 'frontend' | 'backend' | 'fullstack' | 'default';

export interface QuestionAnalysis {
  score: number;
  technicalFeedback: string;
  communicationFeedback: string;
  improvementSuggestions: string[];
}

export interface InterviewQuestion {
  text: string;
  answer: string;
  analysis?: QuestionAnalysis;
}

export interface InterviewFeedback {
  overallFeedback: string;
  strengths: string[];
  areasForImprovement: string[];
  nextSteps: string[];
}

export interface Interview extends BaseEntity {
  user: string; // User ID
  jobRole: string;
  techStack: string[];
  yearsOfExperience: number;
  resumeText?: string;
  questions: InterviewQuestion[];
  overallScore: number;
  feedback?: InterviewFeedback;
  status: InterviewStatus;
  completedAt?: Date;
  usedFallbackQuestions: boolean;
}

// API types
export interface ApiResponse<T = any> {
  message: string;
  data?: T;
  error?: string;
  details?: any;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// Request/Response types for specific endpoints
export interface CreateInterviewRequest {
  jobRole: string;
  techStack: string[];
  yearsOfExperience: number;
  resume?: File;
}

export interface CreateInterviewResponse extends ApiResponse<Interview> {}

export interface SubmitAnswerRequest {
  questionIndex: number;
  answer: string;
}

export interface SubmitAnswerResponse extends ApiResponse {
  analysis?: QuestionAnalysis;
}

export interface GetInterviewResponse extends ApiResponse<Interview> {}

export interface GetUserInterviewsResponse extends PaginatedResponse<Interview> {}

export interface CompleteInterviewResponse extends ApiResponse<Interview> {}

// Authentication types
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image?: string;
}

export interface AuthSession {
  user: AuthUser;
  expires: string;
}

// Form types
export interface InterviewFormData {
  jobRole: string;
  techStack: string[];
  yearsOfExperience: number;
  resume?: File;
}

export interface LoginFormData {
  email: string;
  password: string;
}

// Validation types
export interface ValidationError {
  field: string;
  message: string;
  code?: string;
}

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  errors?: ValidationError[];
}

// Cache types
export interface CacheEntry<T> {
  data: T;
  expires: number;
}

export interface CacheStats {
  size: number;
  keys: string[];
  hitRate?: number;
  missRate?: number;
}

// Performance types
export interface PerformanceMetrics {
  duration: number;
  memoryUsage?: {
    heapUsed: number;
    heapTotal: number;
    external: number;
  };
  timestamp: Date;
}

export interface DatabaseStats {
  connected: boolean;
  readyState: number;
  host?: string;
  port?: number;
  database?: string;
  collections?: string[];
  stats?: {
    collections: number;
    indexes: number;
    dataSize: number;
    indexSize: number;
    storageSize: number;
    avgObjSize: number;
  };
  connections?: any;
  error?: string;
}

// Rate limiting types
export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  identifier: string;
}

export interface RateLimitInfo {
  remaining: number;
  resetTime: Date;
  totalRequests: number;
}

// File upload types
export interface FileUploadConfig {
  maxSize: number;
  allowedTypes: string[];
  destination?: string;
}

export interface FileValidationResult {
  isValid: boolean;
  error?: string;
  warnings?: string[];
}

// Error types
export interface ApiError extends Error {
  status: number;
  code?: string;
  details?: any;
}

export interface ErrorContext {
  userId?: string;
  endpoint?: string;
  method?: string;
  timestamp: Date;
  userAgent?: string;
  ip?: string;
}

// Monitoring types
export interface HealthCheckResult {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  memory: {
    used: string;
    total: string;
    external: string;
  };
  database: DatabaseStats;
  environment: string;
  version: string;
  services: {
    gemini: boolean;
    auth: boolean;
    oauth: {
      google: boolean;
      github: boolean;
    };
  };
}

export interface LogEntry {
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  timestamp: string;
  context?: Record<string, any>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

// Component props types
export interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

export interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  color?: string;
  className?: string;
}

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

// Hook types
export interface UseApiOptions {
  immediate?: boolean;
  onSuccess?: (data: any) => void;
  onError?: (error: Error) => void;
}

export interface UseApiReturn<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  execute: (...args: any[]) => Promise<T>;
  reset: () => void;
}

export interface UsePaginationOptions {
  initialPage?: number;
  initialLimit?: number;
}

export interface UsePaginationReturn {
  page: number;
  limit: number;
  setPage: (page: number) => void;
  setLimit: (limit: number) => void;
  nextPage: () => void;
  prevPage: () => void;
  reset: () => void;
}

// Utility types
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
export type RequiredNonNull<T> = { [P in keyof T]-?: NonNullable<T[P]> };
export type DeepPartial<T> = { [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P] };
export type Flatten<T> = T extends (infer U)[] ? U : T;

// Environment types
export interface Environment {
  NODE_ENV: 'development' | 'production' | 'test';
  MONGODB_URI: string;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  GEMINI_API_KEY: string;
}

// Search and filter types
export interface SearchParams {
  query?: string;
  category?: QuestionCategory;
  status?: InterviewStatus;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface FilterOptions {
  statuses?: InterviewStatus[];
  categories?: QuestionCategory[];
  dateRange?: {
    from: Date;
    to: Date;
  };
  scoreRange?: {
    min: number;
    max: number;
  };
}

// Analytics types
export interface InterviewAnalytics {
  totalInterviews: number;
  completedInterviews: number;
  averageScore: number;
  improvementTrends: {
    category: string;
    improvement: number;
  }[];
  popularTechStacks: {
    technology: string;
    count: number;
  }[];
  scoreDistribution: {
    range: string;
    count: number;
  }[];
}

export interface UserStats {
  totalInterviews: number;
  completedInterviews: number;
  averageScore: number;
  bestScore: number;
  recentImprovement: number;
  favoriteCategories: string[];
}

// Export commonly used type unions
export type ID = string;
export type Timestamp = Date | string;
export type JSONValue = string | number | boolean | null | JSONObject | JSONArray;
export type JSONObject = { [key: string]: JSONValue };
export type JSONArray = JSONValue[];