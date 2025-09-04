import { createAuthClient } from "better-auth/react";

const baseURL = typeof window !== 'undefined' 
  ? window.location.origin 
  : process.env.NEXT_PUBLIC_BETTER_AUTH_URL || "http://localhost:3000";

export const authClient = createAuthClient({
  baseURL: baseURL,
});

export const {
  signIn,
  signOut,
  signUp,
  useSession,
} = authClient;

// Alternative approach - export the client for direct API calls
export { authClient as client };