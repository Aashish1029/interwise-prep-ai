import { NextResponse } from "next/server";
import { auth } from "@/lib/auth-config";

export async function GET() {
  const config = {
    baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
    hasGoogleCredentials: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    hasGithubCredentials: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
    hasSecret: !!process.env.BETTER_AUTH_SECRET,
    hasMongoURI: !!process.env.MONGODB_URI,
    googleClientId: process.env.GOOGLE_CLIENT_ID ? "Set" : "Missing",
    githubClientId: process.env.GITHUB_CLIENT_ID ? "Set" : "Missing",
    authObject: {
      hasHandler: typeof auth.handler === 'function',
      authKeys: Object.keys(auth),
      handlerType: typeof auth.handler,
      apiKeys: auth.api ? Object.keys(auth.api) : 'No API object',
      apiType: typeof auth.api,
    }
  };

  return NextResponse.json(config);
}