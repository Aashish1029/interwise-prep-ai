import { auth } from "@/lib/auth-config";
import { NextRequest } from "next/server";

export async function getUserFromRequest(req: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) {
      return null;
    }
    return session.user;
  } catch (error) {
    console.error("Error getting user from session:", error);
    return null;
  }
}

export async function requireAuth(req: NextRequest) {
  const user = await getUserFromRequest(req);
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}