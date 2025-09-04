import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Interview from "@/models/Interview";
import { withAuth, withApiHandler } from "@/lib/api-wrapper";
import { analyzeResponse } from "@/lib/gemini";
import { logger } from "@/lib/logger";
import { submitAnswerSchema, interviewParamsSchema, safeValidate } from "@/lib/validation";
import { cache, getCacheKey, CACHE_DURATIONS } from "@/lib/performance";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Await params as required by Next.js 15+
  const resolvedParams = await params;
  
  return withApiHandler(async (req: NextRequest, context: { params?: any; user?: any }) => {
    const operation = 'Submit Answer';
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
    logger.debug('Processing interview answer', { interviewId: id, userId: user.id });

    // Parse and validate request body
    const body = await request.json();
    const bodyValidation = safeValidate(submitAnswerSchema, body);
    if (!bodyValidation.success) {
      return NextResponse.json(
        { error: 'Invalid request body', details: bodyValidation.details },
        { status: 400 }
      );
    }
    
    const { questionIndex, answer } = bodyValidation.data;
    logger.debug('Answer submission details', { questionIndex, answerLength: answer.length });

    // Find the interview
    const interview = await Interview.findById(id);
    if (!interview) {
      logger.warn('Interview not found', { interviewId: id, userId: user.id });
      return NextResponse.json(
        { error: 'Interview not found' },
        { status: 404 }
      );
    }

    // Verify ownership
    if (interview.user.toString() !== user.id) {
      logger.warn('Unauthorized interview access attempt', {
        interviewId: id,
        userId: user.id,
        ownerId: interview.user.toString()
      });
      return NextResponse.json(
        { error: 'Unauthorized access' },
        { status: 403 }
      );
    }

    // Validate question index
    if (questionIndex < 0 || questionIndex >= interview.questions.length) {
      logger.error('Invalid question index', {
        questionIndex,
        totalQuestions: interview.questions.length,
        interviewId: id
      });
      return NextResponse.json(
        {
          error: 'Invalid question index',
          details: {
            provided: questionIndex,
            validRange: `0 to ${interview.questions.length - 1}`
          }
        },
        { status: 400 }
      );
    }

    // Analyze the answer using Gemini
    const question = interview.questions[questionIndex].text;
    logger.info('Starting answer analysis', { questionIndex, userId: user.id });
    
    let analysis;
    try {
      analysis = await analyzeResponse(question, answer);
      logger.info('Answer analysis completed', {
        questionIndex,
        score: analysis.score,
        userId: user.id
      });
    } catch (analysisError) {
      logger.error('Answer analysis failed', analysisError, {
        questionIndex,
        userId: user.id,
        interviewId: id
      });
      return NextResponse.json(
        {
          error: 'Analysis service error',
          message: 'Failed to analyze your answer. Please try again.',
        },
        { status: 500 }
      );
    }

    // Update the interview with the answer and analysis
    interview.questions[questionIndex].answer = answer;
    interview.questions[questionIndex].analysis = analysis;

    // Calculate the current overall score based on answered questions
    let totalScore = 0;
    let answeredQuestions = 0;

    for (const q of interview.questions) {
      if (q.answer && q.analysis && typeof q.analysis.score === 'number') {
        totalScore += q.analysis.score;
        answeredQuestions++;
      }
    }

    // Update the overall score
    if (answeredQuestions > 0) {
      interview.overallScore = Math.round(totalScore / answeredQuestions);
    }

    // Save the updated interview
    await interview.save();
    logger.info('Interview updated successfully', {
      questionIndex,
      answeredQuestions,
      overallScore: interview.overallScore,
      userId: user.id
    });

    // Clear cache for this interview
    const cacheKey = getCacheKey.interview(id, user.id);
    cache.delete(cacheKey);
    
    // Return the updated interview data
    return NextResponse.json(
      {
        message: 'Answer submitted successfully',
        analysis,
        interview: {
          _id: interview._id,
          jobRole: interview.jobRole,
          techStack: interview.techStack,
          yearsOfExperience: interview.yearsOfExperience,
          questions: interview.questions,
          overallScore: interview.overallScore,
          status: interview.status,
          createdAt: interview.createdAt,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    logger.error(`${operation} failed`, error, { userId: user.id });
    
    // Return appropriate error response
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'An unexpected error occurred. Please try again.',
      },
      { status: 500 }
    );
  }
}, { requireAuth: true, rateLimit: 'api' })(request, { params: resolvedParams });
}
