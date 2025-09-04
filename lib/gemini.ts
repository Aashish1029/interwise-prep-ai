import { GoogleGenerativeAI } from "@google/generative-ai";
import { logger } from "./logger";
import { cache, CACHE_DURATIONS } from "./performance";

if (!process.env.GEMINI_API_KEY) {
  throw new Error("Missing GEMINI_API_KEY environment variable");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Configure for Flash model with optimized settings
const generationConfig = {
  temperature: 0.7,
  topP: 0.95,
  topK: 32,
  maxOutputTokens: 2000,
  candidateCount: 1,
};

// Enhanced retry configuration
const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000;
const MAX_RETRY_DELAY = 10000;

/**
 * Enhanced retry mechanism with exponential backoff and jitter
 */
const retryWithExponentialBackoff = async <T>(
  fn: () => Promise<T>,
  retries = MAX_RETRIES,
  delay = INITIAL_RETRY_DELAY,
  operation = 'API call'
): Promise<T> => {
  try {
    return await fn();
  } catch (error: any) {
    logger.error(`${operation} failed`, error, { retries, delay });

    // Check if it's a retryable error
    const isRetryable = 
      error?.status === 429 || // Rate limit
      error?.status === 500 || // Server error
      error?.status === 502 || // Bad gateway
      error?.status === 503 || // Service unavailable
      error?.code === 'ECONNRESET' || // Connection reset
      error?.code === 'ETIMEDOUT'; // Timeout

    if (retries > 0 && isRetryable) {
      // Add jitter to prevent thundering herd
      const jitter = Math.random() * 0.1 * delay;
      const nextDelay = Math.min(delay * 2 + jitter, MAX_RETRY_DELAY);
      
      logger.warn(`Retrying ${operation}`, {
        retries,
        delay: nextDelay,
        error: error?.message
      });

      await new Promise((resolve) => setTimeout(resolve, nextDelay));
      return retryWithExponentialBackoff(fn, retries - 1, nextDelay, operation);
    }

    // Log final failure
    logger.error(`${operation} failed after all retries`, error);
    throw error;
  }
};

interface AnalysisResult {
  score: number;
  technicalFeedback: string;
  communicationFeedback: string;
  improvementSuggestions: string[];
}

interface FeedbackResult {
  overallFeedback: string;
  strengths: string[];
  areasForImprovement: string[];
  nextSteps: string[];
}

/**
 * Generate interview questions with caching and validation
 */
export const generateInterviewQuestions = async (
  context: string
): Promise<string[]> => {
  const operation = 'Generate Interview Questions';
  
  try {
    // Check cache first
    const cacheKey = `questions:${Buffer.from(context).toString('base64').slice(0, 50)}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      logger.info('Serving questions from cache');
      return cached;
    }

    logger.info('Generating interview questions', { contextLength: context.length });

    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      generationConfig,
    });

    const prompt = `You are an expert technical interviewer.
    - Generate exactly 15 interview questions from ${context}.
    - Goal:
    - The first 3 questions MUST be soft-skill questions commonly asked across companies.
    - Exactly 5 questions in total MUST be soft-skill; the remaining 10 MUST be technical.
    - Place the remaining two soft-skill questions at positions 8 and 13.
    - Keep the tone professional and concise, suitable for a formal interview loop.

    Output rules (strict):
    - Return ONLY valid JSON; no prose, markdown, or comments.
    - JSON shape must be exactly:
    { "questions": ["question1", "question2", ...] }
    - The "questions" array length MUST be 15.
    - Each element MUST be a single-string question ending with "?" (no numbering, no labels, no multi-part).
    - Use standard JSON quoting (double quotes) with proper escaping; no trailing commas.

    Soft-skill guidance:
    - For the first 3 questions, choose from these common themes:
    1) Ownership/accountability under setbacks.
    2) Handling conflict or disagreement with a teammate/stakeholder.
    3) Prioritization/time management amid ambiguity.
    - The additional soft-skill questions at positions 8 and 13 should focus on:
    4) Receiving/giving feedback and adapting.
    5) Cross-functional communication or influencing without authority.
    - Keep each soft-skill question scenario-based, neutral, and ≤ 28 words.

    Technical guidance:
    - Derive topics directly from ${context}. If ${context} lacks detail, assume modern full-stack web development (Node.js/TypeScript/React/Next.js, REST/GraphQL, SQL/NoSQL, testing, security, performance, cloud, CI/CD).
    - Mix fundamentals and applied problem-solving: API design, data modeling, authentication/authorization, caching/performance, debugging, testing strategy, scalability, reliability, system design at the appropriate scope.
    - Avoid trivia and brainteasers; prefer "How would you…", "What trade-offs…", "Given X, how would you…".
    - Keep each technical question ≤ 28 words, specific, and unambiguous.

    Language:
    - Use the language implied by ${context}; default to English.

    Validation checklist BEFORE responding (internal):
    1) Count = 15.
    2) Q1–Q3 are soft-skill; exactly 5 soft-skill in total; additional soft-skill at Q8 and Q13.
    3) All items end with "?" and are single sentences.
    4) JSON is syntactically valid and matches the exact shape.
    5) No explanations or extra keys.

    Now generate the JSON for ${context}.
`;

    const result = await retryWithExponentialBackoff(
      () => model.generateContent(prompt),
      MAX_RETRIES,
      INITIAL_RETRY_DELAY,
      operation
    );

    const text = await result.response.text();
    logger.debug('Raw Gemini response for questions', { text: text.substring(0, 200) });

    // Clean response and parse
    const cleaned = text
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();
    
    let parsed: any;
    try {
      parsed = JSON.parse(cleaned);
    } catch (parseError) {
      logger.error('Failed to parse Gemini questions response', parseError, { text: cleaned });
      throw new Error('Invalid JSON response from AI service');
    }

    if (!parsed.questions || !Array.isArray(parsed.questions)) {
      logger.error('Invalid question format from API', { parsed });
      throw new Error("Invalid question format from API");
    }

    // Validate questions
    const validQuestions = parsed.questions.filter(
      (q: any) => typeof q === 'string' && q.trim().length > 5
    );

    if (validQuestions.length < 10) {
      logger.error('Insufficient valid questions', { 
        total: parsed.questions.length, 
        valid: validQuestions.length 
      });
      throw new Error('Insufficient valid questions generated');
    }

    // Cache successful result
    cache.set(cacheKey, validQuestions, CACHE_DURATIONS.STATIC_CONTENT);
    
    logger.info('Questions generated successfully', { 
      count: validQuestions.length,
      cached: true
    });

    return validQuestions;
  } catch (error) {
    logger.error(`${operation} failed`, error);
    throw new Error("Failed to generate interview questions");
  }
};

/**
 * Analyze interview response with enhanced error handling and caching
 */
export const analyzeResponse = async (
  question: string,
  answer: string
): Promise<AnalysisResult> => {
  const operation = 'Analyze Response';
  
  try {
    // Check cache
    const cacheKey = `analysis:${Buffer.from(question + answer).toString('base64').slice(0, 50)}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      logger.info('Serving analysis from cache');
      return cached;
    }

    logger.info('Analyzing interview response', { 
      questionLength: question.length, 
      answerLength: answer.length 
    });

    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      generationConfig,
    });

    const prompt = `Analyze this interview response (1-100 score) considering:
      - Technical accuracy (40%)
      - Communication clarity (30%)
      - Problem-solving (20%)
      - Best practices (10%)
      
      Question: ${question}
      Answer: ${answer}
      
      Return valid JSON format:
      {
        "score": number,
        "technicalFeedback": string,
        "communicationFeedback": string,
        "improvementSuggestions": string[]
      }`;

    const result = await retryWithExponentialBackoff(
      () => model.generateContent(prompt),
      MAX_RETRIES,
      INITIAL_RETRY_DELAY,
      operation
    );

    const text = await result.response.text();
    logger.debug('Raw Gemini response for analysis', { text: text.substring(0, 200) });

    // Clean and validate response
    const cleaned = text
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();
    
    let parsed: AnalysisResult;
    try {
      parsed = JSON.parse(cleaned);
    } catch (parseError) {
      logger.error('Failed to parse Gemini analysis response', parseError, { text: cleaned });
      throw new Error('Invalid JSON response from AI service');
    }

    // Validate response structure
    if (
      typeof parsed.score !== "number" ||
      typeof parsed.technicalFeedback !== "string" ||
      typeof parsed.communicationFeedback !== "string" ||
      !Array.isArray(parsed.improvementSuggestions)
    ) {
      logger.error('Invalid analysis format from API', { parsed });
      throw new Error("Invalid analysis format from API");
    }

    // Validate score range
    if (parsed.score < 0 || parsed.score > 100) {
      logger.warn('Score out of range, clamping', { originalScore: parsed.score });
      parsed.score = Math.max(0, Math.min(100, parsed.score));
    }

    // Cache successful result
    cache.set(cacheKey, parsed, CACHE_DURATIONS.API_RESPONSES);
    
    logger.info('Analysis completed successfully', { 
      score: parsed.score,
      cached: true
    });

    return parsed;
  } catch (error) {
    logger.error(`${operation} failed`, error);
    throw new Error("Failed to analyze interview response");
  }
};

export const generateInterviewFeedback = async (
  interview: any
): Promise<FeedbackResult> => {
  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      generationConfig,
    });

    // Prepare the interview data for the prompt
    const questionsAndAnswers = interview.questions
      .map((q: any, index: number) => {
        return `
      Question ${index + 1}: ${q.text}
      Answer: ${q.answer || "No answer provided"}
      Score: ${q.analysis?.score || "N/A"}
      Technical Feedback: ${q.analysis?.technicalFeedback || "N/A"}
      Communication Feedback: ${q.analysis?.communicationFeedback || "N/A"}
      `;
      })
      .join("\n");

    const prompt = `Generate comprehensive interview feedback based on the following interview for a ${
      interview.jobRole
    } position with ${
      interview.yearsOfExperience
    } years of experience in ${interview.techStack.join(", ")}.
    
    ${questionsAndAnswers}
    
    Provide an overall assessment of the candidate's performance, highlighting strengths, areas for improvement, and specific next steps for growth.
    
    Return valid JSON format:
    {
      "overallFeedback": string,
      "strengths": string[],
      "areasForImprovement": string[],
      "nextSteps": string[]
    }`;

    const result = await retryWithExponentialBackoff(() =>
      model.generateContent(prompt)
    );

    const text = await result.response.text();

    // Clean and validate response
    const cleaned = text
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();
    const parsed: FeedbackResult = JSON.parse(cleaned);

    // Validate response structure
    if (
      typeof parsed.overallFeedback !== "string" ||
      !Array.isArray(parsed.strengths) ||
      !Array.isArray(parsed.areasForImprovement) ||
      !Array.isArray(parsed.nextSteps)
    ) {
      throw new Error("Invalid feedback format from API");
    }

    return parsed;
  } catch (error) {
    console.error("Error generating interview feedback:", error);
    throw new Error("Failed to generate interview feedback");
  }
};
