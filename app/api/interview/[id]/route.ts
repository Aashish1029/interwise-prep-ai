import { NextResponse, NextRequest } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Interview from "@/models/Interview";
import { withAuth, withApiHandler } from "@/lib/api-wrapper";
import { logger } from "@/lib/logger";
import { interviewParamsSchema, updateAnswerSchema, safeValidate } from "@/lib/validation";
import { cache, getCacheKey, CACHE_DURATIONS } from "@/lib/performance";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Await params as required by Next.js 15+
  const resolvedParams = await params;
  
  return withApiHandler(async (req: NextRequest, context: { params?: any; user?: any }) => {
    const operation = 'Update Interview Answer';
    const { user } = context;
    logger.info(`${operation} started`, { userId: user.id });
    
    try {
      // Validate params
      const paramsValidation = safeValidate(interviewParamsSchema, resolvedParams);
    if (!paramsValidation.success) {
      return NextResponse.json(
        { error: 'Invalid interview ID', details: paramsValidation.details },
        { status: 400 }
      );
    }
    
    const { id } = paramsValidation.data;
    logger.debug('Processing interview answer update', { interviewId: id, userId: user.id });

    // Parse and validate request body
    const body = await request.json();
    const bodyValidation = safeValidate(updateAnswerSchema, body);
    if (!bodyValidation.success) {
      return NextResponse.json(
        { error: 'Invalid request body', details: bodyValidation.details },
        { status: 400 }
      );
    }

    const { questionIndex, answer, analysis } = bodyValidation.data;

    await connectDB();

    // Fetch the interview session
    const interview = await Interview.findById(id);
    if (!interview) {
      logger.warn('Interview not found', { interviewId: id, userId: user.id });
      return NextResponse.json(
        { error: "Interview not found" },
        { status: 404 }
      );
    }

    // Verify the interview belongs to user
    if (interview.user.toString() !== user.id) {
      logger.warn('Unauthorized interview access attempt', { 
        interviewId: id, 
        userId: user.id, 
        interviewUserId: interview.user.toString() 
      });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Validate question index
    if (questionIndex < 0 || questionIndex >= interview.questions.length) {
      logger.error('Invalid question index', { questionIndex, totalQuestions: interview.questions.length });
      return NextResponse.json(
        { error: "Invalid question index" },
        { status: 400 }
      );
    }

    // Update the question with the user's answer and analysis
    const question = interview.questions[questionIndex];
    if (!question) {
      logger.error('Question not found', { questionIndex });
      return NextResponse.json(
        { error: "Question not found" },
        { status: 404 }
      );
    }

    question.answer = answer;
    if (analysis) {
      question.analysis = analysis;
    }

    // Calculate the overall score
    const totalScore = interview.questions.reduce(
      (sum: number, q: { analysis?: { score?: number } }) =>
        sum + (q.analysis?.score || 0),
      0
    );
    interview.overallScore = totalScore / interview.questions.length;

    await interview.save();
    
    // Clear cache for this interview
    const cacheKey = getCacheKey.interview(id, user.id);
    cache.delete(cacheKey);

    logger.info('Interview answer updated successfully', { 
      interviewId: id, 
      questionIndex, 
      overallScore: interview.overallScore 
    });

    return NextResponse.json({ 
      message: "Answer saved successfully",
      overallScore: interview.overallScore 
    });
  } catch (error) {
    logger.error(`${operation} failed`, error, { userId: user.id });
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}, { requireAuth: true, rateLimit: 'api' })(request, { params: resolvedParams });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Await params as required by Next.js 15+
  const resolvedParams = await params;
  
  return withApiHandler(async (req: NextRequest, context: { params?: any; user?: any }) => {
    const operation = 'Get Interview';
    const { user } = context;
    logger.info(`${operation} started`, { userId: user.id });
    
    try {
      // Debug: Log the actual params structure
      logger.debug('Raw params received', { params: resolvedParams, type: typeof resolvedParams });
      
      // Validate params
      const paramsValidation = safeValidate(interviewParamsSchema, resolvedParams);
      if (!paramsValidation.success) {
        return NextResponse.json(
          { error: 'Invalid interview ID', details: paramsValidation.details },
          { status: 400 }
        );
      }
      
      const { id } = paramsValidation.data;
      logger.debug('Retrieving interview', { interviewId: id, userId: user.id });

      // Check cache first
      const cacheKey = getCacheKey.interview(id, user.id);
      const cached = cache.get(cacheKey);
      if (cached) {
        logger.info('Serving interview from cache', { interviewId: id });
        return NextResponse.json(
          { message: "Interview retrieved successfully", interview: cached },
          { status: 200 }
        );
      }

      await connectDB();

      // Find the interview
      const interview = await Interview.findById(id);
      
      if (!interview) {
        logger.warn('Interview not found', { interviewId: id, userId: user.id });
        return NextResponse.json(
          { error: "Interview not found" },
          { status: 404 }
        );
      }

      // Verify the interview belongs to user
      if (interview.user.toString() !== user.id) {
        logger.warn('Unauthorized interview access attempt', { 
          interviewId: id, 
          userId: user.id, 
          interviewUserId: interview.user.toString() 
        });
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      // Cache the result
      cache.set(cacheKey, interview, CACHE_DURATIONS.INTERVIEW_DATA);

      logger.info('Interview retrieved successfully', { interviewId: id });
      return NextResponse.json(
        { message: "Interview retrieved successfully", interview },
        { status: 200 }
      );
    } catch (error) {
      logger.error(`${operation} failed`, error, { userId: user.id });
      
      return NextResponse.json(
        { error: "Internal server error" },
        { status: 500 }
      );
    }
  }, { requireAuth: true, rateLimit: 'api' })(request, { params: resolvedParams });
}
