import { z } from 'zod';

// User validation schemas
export const userSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  name: z.string().min(1).max(100),
  image: z.string().url().optional(),
  emailVerified: z.boolean().optional(),
});

// Interview validation schemas
export const createInterviewSchema = z.object({
  jobRole: z.string().min(1).max(100).trim(),
  techStack: z.array(z.string().min(1).max(50)).min(1).max(10),
  yearsOfExperience: z.number().int().min(0).max(50),
  resumeText: z.string().max(10000).optional(),
});

export const createInterviewFormSchema = z.object({
  jobRole: z.string().min(1).max(100).trim(),
  techStack: z.string().transform((val) => {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }).pipe(z.array(z.string().min(1).max(50)).min(1).max(10)),
  yearsOfExperience: z.string().transform((val) => {
    const num = parseInt(val, 10);
    return isNaN(num) ? 0 : num;
  }).pipe(z.number().int().min(0).max(50)),
});

// Analysis validation schemas
export const analysisResultSchema = z.object({
  score: z.number().min(0).max(100),
  technicalFeedback: z.string().min(1).max(1000),
  communicationFeedback: z.string().min(1).max(1000),
  improvementSuggestions: z.array(z.string().min(1).max(200)).min(1).max(5),
});

export const submitAnswerSchema = z.object({
  questionIndex: z.number().int().min(0).max(20),
  answer: z.string().min(1).max(5000).trim(),
});

export const updateAnswerSchema = z.object({
  questionIndex: z.number().int().min(0).max(20),
  answer: z.string().min(1).max(5000).trim(),
  analysis: analysisResultSchema.optional(),
});

export const interviewParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId'),
});

export const feedbackResultSchema = z.object({
  overallFeedback: z.string().min(1).max(2000),
  strengths: z.array(z.string().min(1).max(200)).min(1).max(10),
  areasForImprovement: z.array(z.string().min(1).max(200)).min(1).max(10),
  nextSteps: z.array(z.string().min(1).max(200)).min(1).max(10),
});

// API response schemas
export const apiSuccessSchema = z.object({
  message: z.string(),
  data: z.any().optional(),
});

export const apiErrorSchema = z.object({
  error: z.string(),
  message: z.string(),
  details: z.any().optional(),
});

// Environment validation
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGODB_URI: z.string().url(),
  GEMINI_API_KEY: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url(),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  GITHUB_CLIENT_ID: z.string().min(1),
  GITHUB_CLIENT_SECRET: z.string().min(1),
});

// Validate environment variables on startup
export const validateEnv = () => {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    console.error('Environment validation failed:', error);
    process.exit(1);
  }
};

// Utility functions for validation
export const validateObjectId = (id: string): boolean => {
  return /^[0-9a-fA-F]{24}$/.test(id);
};

export const sanitizeString = (str: string, maxLength = 1000): string => {
  return str.trim().slice(0, maxLength);
};

export const sanitizeArray = <T>(arr: T[], maxLength = 10): T[] => {
  return Array.isArray(arr) ? arr.slice(0, maxLength) : [];
};

// Rate limiting schemas
export const rateLimitSchema = z.object({
  windowMs: z.number().positive(),
  maxRequests: z.number().positive(),
  identifier: z.string().min(1),
});

// File upload validation
export const fileUploadSchema = z.object({
  filename: z.string().min(1).max(255),
  mimetype: z.enum(['application/pdf']),
  size: z.number().max(10 * 1024 * 1024), // 10MB max
});

// Security validation
export const ipAddressSchema = z.string().ip();
export const userAgentSchema = z.string().max(500);

// Pagination schemas
export const paginationSchema = z.object({
  page: z.number().int().min(1),
  limit: z.number().int().min(1).max(100),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
}).transform((data) => ({
  page: data.page ?? 1,
  limit: data.limit ?? 10,
  sortBy: data.sortBy,
  sortOrder: data.sortOrder ?? 'desc' as const,
}));

// Search schemas
export const searchSchema = z.object({
  query: z.string().min(1).max(100).trim(),
  filters: z.record(z.any()).optional(),
});

type ValidationResult<T> = {
  success: true;
  data: T;
} | {
  success: false;
  error: string;
  details?: any;
};

export const safeValidate = <T>(
  schema: z.ZodSchema<T>,
  data: unknown
): ValidationResult<T> => {
  try {
    const result = schema.parse(data);
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: 'Validation failed',
        details: error.errors,
      };
    }
    return {
      success: false,
      error: 'Unknown validation error',
      details: error,
    };
  }
};