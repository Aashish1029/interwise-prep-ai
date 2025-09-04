import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
// import { auth } from "@/lib/auth-config";

export async function middleware(req: NextRequest) {
  // Skip middleware for static files and images
  if (
    req.nextUrl.pathname.startsWith('/_next') ||
    req.nextUrl.pathname.startsWith('/images') ||
    req.nextUrl.pathname.startsWith('/favicon.ico') ||
    req.nextUrl.pathname.includes('.') // Skip files with extensions
  ) {
    return NextResponse.next();
  }

  // Public routes that don't require authentication
  const publicRoutes = [
    '/', 
    '/login', 
    '/about',
    '/api/auth'
  ];
  
  // Check if the current path is a public route
  const isPublicRoute = publicRoutes.some(route => 
    req.nextUrl.pathname === route || 
    req.nextUrl.pathname.startsWith(route + '/')
  );
  
  if (isPublicRoute) {
    return NextResponse.next();
  }

  // For now, allow all requests (we'll enable auth later after setup is complete)
  return NextResponse.next();

  // TODO: Enable better-auth session checking once everything is working
  // const session = await auth.api.getSession({ headers: req.headers });
  // if (!session) {
  //   if (req.nextUrl.pathname.startsWith('/api/')) {
  //     return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  //   }
  //   return NextResponse.redirect(new URL("/login", req.url));
  // }
  // return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images).*)"]
};