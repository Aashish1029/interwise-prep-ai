import { auth } from "@/lib/auth-config";
import { NextRequest } from "next/server";
import { logger } from "@/lib/logger";

// Use the handler function for all HTTP methods
export async function GET(request: NextRequest) {
  logger.debug('Auth GET request', { 
    url: request.url, 
    pathname: request.nextUrl.pathname 
  });
  return auth.handler(request);
}

export async function POST(request: NextRequest) {
  logger.debug('Auth POST request', { 
    url: request.url, 
    pathname: request.nextUrl.pathname 
  });
  return auth.handler(request);
}

export async function PUT(request: NextRequest) {
  return auth.handler(request);
}

export async function DELETE(request: NextRequest) {
  return auth.handler(request);
}

export async function PATCH(request: NextRequest) {
  return auth.handler(request);
}
