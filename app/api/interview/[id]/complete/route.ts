import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Interview from "@/models/Interview";
import { withAuth, withApiHandler } from "@/lib/api-wrapper";
import { generateInterviewFeedback } from "@/lib/gemini";
import { logger } from "@/lib/logger";
import { interviewParamsSchema, safeValidate } from "@/lib/validation";
import { cache, getCacheKey } from "@/lib/performance";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Await params as required by Next.js 15+
  const resolvedParams = await params;
  
  return withApiHandler(async (req: NextRequest, context: { params?: any; user?: any }) => {
    const operation = 'Complete Interview';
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
    logger.debug('Completing interview', { interviewId: id, userId: user.id });

    await connectDB();

    // Find the interview
    const interview = await Interview.findById(id);
    if (!interview) {
      logger.warn('Interview not found for completion', { interviewId: id, userId: user.id });
      return NextResponse.json(
        { error: "Interview not found" },
        { status: 404 }
      );
    }

    // Verify that the interview belongs to the user
    if (interview.user.toString() !== user.id) {
      logger.warn('Unauthorized interview completion attempt', { 
        interviewId: id, 
        userId: user.id, 
        interviewUserId: interview.user.toString() 
      });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if already completed
    if (interview.status === 'completed') {
      logger.info('Interview already completed', { interviewId: id });
      return NextResponse.json(
        {
          message: "Interview already completed",
          interview: {
            _id: interview._id,
            jobRole: interview.jobRole,
            techStack: interview.techStack,
            yearsOfExperience: interview.yearsOfExperience,
            questions: interview.questions,
            overallScore: interview.overallScore,
            status: interview.status,
            feedback: interview.feedback,
            createdAt: interview.createdAt,
            completedAt: interview.completedAt,
          },
        },
        { status: 200 }
      );
    }

    // Check if all questions have been answered
    const unansweredQuestions = interview.questions.filter(
      (q: any) => !q.answer || q.answer.trim() === ""
    );

    if (unansweredQuestions.length > 0) {
      logger.warn('Attempt to complete interview with unanswered questions', {
        interviewId: id,
        unansweredCount: unansweredQuestions.length
      });
      return NextResponse.json(
        {
          error: "Please answer all questions before completing the interview",
          unansweredCount: unansweredQuestions.length,
        },
        { status: 400 }
      );
    }

    // Generate overall feedback using Gemini
    try {
      logger.debug('Generating interview feedback', { interviewId: id });
      const feedback = await generateInterviewFeedback(interview);
      interview.feedback = feedback;
      logger.info('Feedback generated successfully', { interviewId: id });
    } catch (feedbackError) {
      logger.error('Error generating feedback', feedbackError, { interviewId: id });
      // Continue without feedback if generation fails
      interview.feedback = {
        overallFeedback: "Interview completed successfully. Individual question feedback is available in the analysis.",
        strengths: ["Completed all questions"],
        areasForImprovement: ["Review individual question feedback for specific areas"],
        nextSteps: ["Continue practicing with more interviews"]
      };
    }

    // Mark the interview as completed
    interview.status = "completed";
    interview.completedAt = new Date();

    // Save the updated interview
    await interview.save();
    
    // Clear cache for this interview
    const cacheKey = getCacheKey.interview(id, user.id);
    cache.delete(cacheKey);

    logger.info('Interview completed successfully', { 
      interviewId: id, 
      overallScore: interview.overallScore 
    });

    return NextResponse.json(
      {
        message: "Interview completed successfully",
        interview: {
          _id: interview._id,
          jobRole: interview.jobRole,
          techStack: interview.techStack,
          yearsOfExperience: interview.yearsOfExperience,
          questions: interview.questions,
          overallScore: interview.overallScore,
          status: interview.status,
          feedback: interview.feedback,
          createdAt: interview.createdAt,
          completedAt: interview.completedAt,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    logger.error(`${operation} failed`, error, { userId: user.id });
    
    return NextResponse.json(
      {
        error: "Internal server error",
      },
      { status: 500 }
    );
  }
}, { requireAuth: true, rateLimit: 'api' })(request, { params: resolvedParams });
}