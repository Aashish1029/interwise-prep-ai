import { NextResponse, NextRequest } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Interview from "@/models/Interview";
import { withAuth } from "@/lib/api-wrapper";
import { generateInterviewQuestions } from "@/lib/gemini";
import { extractTextFromPDF } from "@/lib/pdfExtractor";
import { logger } from "@/lib/logger";
import { createInterviewFormSchema, fileUploadSchema, safeValidate } from "@/lib/validation";
import { cache, getCacheKey, CACHE_DURATIONS } from "@/lib/performance";

// default questions by category for fallback
const DEFAULT_QUESTIONS = {
  frontend: [
    "Explain the difference between localStorage, sessionStorage, and cookies.",
    "What are React hooks and how do they improve component development?",
    "Describe how you would optimize a web application's performance.",
    "Explain the concept of responsive design and how you implement it.",
    "What is the virtual DOM in React and why is it important?",
    "Describe your experience with state management libraries like Redux or Context API.",
  ],
  backend: [
    "Explain RESTful API design principles and best practices.",
    "How do you handle database transactions and ensure data integrity?",
    "Describe your experience with authentication and authorization mechanisms.",
    "How would you design a scalable microservice architecture?",
    "Explain how you would implement error handling in a backend application.",
    "Describe your approach to API security and preventing common vulnerabilities.",
  ],
  fullstack: [
    "Explain how you would structure a full-stack application from frontend to backend.",
    "Describe your experience with API integration between frontend and backend.",
    "How do you handle state management across the full application stack?",
    "Explain your approach to testing in a full-stack application.",
    "Describe your experience with deployment and CI/CD pipelines.",
    "How would you implement real-time features in a full-stack application?",
  ],
  default: [
    "Describe a challenging technical problem you've solved recently.",
    "How do you stay updated with the latest technologies in your field?",
    "Explain your approach to debugging complex issues.",
    "Describe your experience working in agile development environments.",
    "How do you ensure code quality and maintainability?",
    "Describe your experience with version control and collaborative development.",
  ],
};

const getFallBackQuestions = (
  jobRole: string,
  techStack: string[]
): string[] => {
  const role = jobRole.toLowerCase();
  const stack = techStack.map((tech) => tech.toLowerCase());

  if (
    role.includes("frontend") ||
    stack.some((tech) =>
      [
        "react",
        "vue",
        "angular",
        "javascript",
        "typescript",
        "html",
        "css",
      ].includes(tech)
    )
  ) {
    return DEFAULT_QUESTIONS.frontend;
  }

  if (
    role.includes("backend") ||
    stack.some((tech) =>
      [
        "node",
        "express",
        "django",
        "flask",
        "spring",
        "java",
        "python",
        "c#",
        ".net",
      ].includes(tech)
    )
  ) {
    return DEFAULT_QUESTIONS.backend;
  }

  if (
    role.includes("fullstack") ||
    role.includes("full stack") ||
    (stack.some((tech) => ["react", "vue", "angular"].includes(tech)) &&
      stack.some((tech) => ["node", "express", "django"].includes(tech)))
  ) {
    return DEFAULT_QUESTIONS.fullstack;
  }

  return DEFAULT_QUESTIONS.default;
};

export const POST = withAuth(async (
  request: NextRequest,
  { user }
) => {
  const operation = 'Create Interview';
  logger.info(`${operation} started`, { userId: user.id });
  
  try {
    await connectDB();

    // Parse and validate form data
    const formData = await request.formData();
    const jobRole = formData.get("jobRole") as string;
    const techStackString = formData.get("techStack") as string;
    const yearsOfExperienceString = formData.get("yearsOfExperience") as string;
    const resumeFile = formData.get("resume") as File | null;

    // Basic validation
    if (!jobRole || !techStackString || !yearsOfExperienceString) {
      return NextResponse.json(
        { error: 'All fields are required' },
        { status: 400 }
      );
    }

    // Parse and validate tech stack
    let techStack: string[];
    try {
      techStack = JSON.parse(techStackString);
      if (!Array.isArray(techStack) || techStack.length === 0) {
        throw new Error('Invalid tech stack format');
      }
    } catch {
      return NextResponse.json(
        { error: 'Invalid tech stack format' },
        { status: 400 }
      );
    }

    // Parse and validate years of experience
    const yearsOfExperience = parseInt(yearsOfExperienceString, 10);
    if (isNaN(yearsOfExperience) || yearsOfExperience < 0 || yearsOfExperience > 50) {
      return NextResponse.json(
        { error: 'Invalid years of experience' },
        { status: 400 }
      );
    }

    // Validate resume file if provided
    if (resumeFile) {
      const fileValidation = safeValidate(fileUploadSchema, {
        filename: resumeFile.name,
        mimetype: resumeFile.type,
        size: resumeFile.size,
      });
      
      if (!fileValidation.success) {
        logger.warn('Invalid file upload', { 
          filename: resumeFile.name, 
          type: resumeFile.type, 
          size: resumeFile.size,
          errors: fileValidation.details
        });
        return NextResponse.json(
          { error: 'Invalid file upload', details: fileValidation.details },
          { status: 400 }
        );
      }
    }

    // Extract text from resume
    let resumeText = "";
    try {
      if (resumeFile) {
        logger.debug('Extracting text from resume', { filename: resumeFile.name });
        resumeText = await extractTextFromPDF(resumeFile);
        logger.info('Resume text extracted', { length: resumeText.length });
      }
    } catch (error) {
      logger.error("Error processing resume", error, { filename: resumeFile?.name });
      // Continue without resume text rather than failing the entire request
    }

    // Generate cache key for questions
    const contextKey = `${jobRole}-${techStack.join(',')}-${yearsOfExperience}-${resumeText.slice(0, 100)}`;
    const questionsCacheKey = `questions:${Buffer.from(contextKey).toString('base64').slice(0, 50)}`;

    // Check cache first
    let questions = cache.get(questionsCacheKey);
    let usedFallback = false;

    if (!questions) {
      // Generate questions using Gemini
      const context = resumeText
        ? `Job Role: ${jobRole}, Tech Stack: ${techStack.join(
            ", "
          )}, Experience: ${yearsOfExperience} years. Resume: ${resumeText}`
        : `Job Role: ${jobRole}, Tech Stack: ${techStack.join(
            ", "
          )}, Experience: ${yearsOfExperience} years`;

      logger.debug('Generating questions with context', { 
        contextLength: context.length,
        hasResume: !!resumeText 
      });

      try {
        questions = await generateInterviewQuestions(context);
        logger.info('Questions generated successfully', { count: questions.length });
        
        // Cache the generated questions
        cache.set(questionsCacheKey, questions, CACHE_DURATIONS.STATIC_CONTENT);
      } catch (error: any) {
        logger.error('Failed to generate questions with Gemini API, using fallback', error);

        // Check if it's a rate limit error
        const isRateLimitError =
          error.message &&
          (error.message.includes("429") ||
            error.message.includes("Too Many Requests") ||
            error.message.includes("RATE_LIMIT_EXCEEDED"));

        questions = getFallBackQuestions(jobRole, techStack);
        usedFallback = true;
        logger.info('Using fallback questions', { count: questions.length });
      }
    } else {
      logger.info('Serving questions from cache');
    }

    // Create new interview session
    const newInterview = new Interview({
      user: user.id,
      jobRole,
      techStack,
      yearsOfExperience,
      resumeText,
      questions: questions.map((question: string) => ({
        text: question,
        answer: "",
        analysis: null,
      })),
      status: "in-progress",
      usedFallbackQuestions: usedFallback,
    });

    await newInterview.save();
    
    logger.info('Interview created successfully', { 
      interviewId: newInterview._id,
      questionCount: questions.length,
      usedFallback 
    });

    return NextResponse.json(
      {
        message: usedFallback
          ? "Interview created with default questions due to AI service limitation. Try again later for personalized questions."
          : "Interview created successfully",
        interview: newInterview,
      },
      { status: 201 }
    );
  } catch (error: any) {
    logger.error(`${operation} failed`, error, { userId: user.id });

    // Provide more specific errors
    let errorMessage = "Internal server error";
    let statusCode = 500;

    if (
      (error.message && error.message.includes("rate limit")) ||
      (error.message && error.message.includes("429")) ||
      (error.message && error.message.includes("Too Many Requests"))
    ) {
      errorMessage =
        "AI service is currently busy. Please try again in a few minutes.";
      statusCode = 429;
    } else if (
      error.message &&
      error.message.includes("failed to generate interview questions")
    ) {
      errorMessage =
        "Unable to generate interview questions. Please try again later.";
    }

    return NextResponse.json({ error: errorMessage }, { status: statusCode });
  }
});
