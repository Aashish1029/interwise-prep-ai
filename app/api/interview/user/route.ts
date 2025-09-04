import { NextResponse, NextRequest } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Interview from "@/models/Interview";
import { withAuth } from "@/lib/api-wrapper";
import { logger } from "@/lib/logger";
import { cache, getCacheKey, CACHE_DURATIONS } from "@/lib/performance";
import { paginationSchema, safeValidate } from "@/lib/validation";

export const GET = withAuth(async (
  request: NextRequest,
  { user }
) => {
  const operation = 'Get User Interviews';
  logger.info(`${operation} started`, { userId: user.id });
  
  try {
    // Parse query parameters for pagination
    const { searchParams } = new URL(request.url);
    const paginationParams = {
      page: Math.max(1, parseInt(searchParams.get('page') || '1', 10)),
      limit: Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10))),
      status: searchParams.get('status') || undefined,
    };

    // These are now guaranteed to be valid numbers
    const page = paginationParams.page;
    const limit = paginationParams.limit;
    const skip = (page - 1) * limit;

    // Check cache first
    const cacheKey = getCacheKey.userInterviews(`${user.id}-${page}-${limit}-${paginationParams.status}`);
    const cached = cache.get(cacheKey);
    
    if (cached) {
      logger.info('Serving user interviews from cache', { userId: user.id, page, limit });
      return NextResponse.json(
        { message: "Interviews retrieved successfully", ...cached },
        { status: 200 }
      );
    }

    await connectDB();

    // Build query with proper indexing
    const query: any = { user: user.id };
    if (paginationParams.status && ['pending', 'in-progress', 'completed'].includes(paginationParams.status)) {
      query.status = paginationParams.status;
    }

    // Execute queries in parallel for better performance
    const [interviews, totalCount] = await Promise.all([
      Interview.find(query)
        .sort({ createdAt: -1 }) // Use indexed field
        .skip(skip)
        .limit(limit)
        .select("-questions.answer -resumeText") // Exclude large fields
        .lean(), // Use lean() for better performance
      Interview.countDocuments(query)
    ]);

    const result = {
      interviews,
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit),
        hasNext: page * limit < totalCount,
        hasPrev: page > 1,
      },
    };

    // Cache the result
    cache.set(cacheKey, result, CACHE_DURATIONS.USER_PROFILE);

    logger.info('User interviews retrieved successfully', { 
      userId: user.id, 
      count: interviews.length, 
      total: totalCount,
      page,
      limit 
    });

    return NextResponse.json(
      { message: "Interviews retrieved successfully", ...result },
      { status: 200 }
    );
  } catch (error) {
    logger.error(`${operation} failed`, error, { userId: user.id });
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
});
