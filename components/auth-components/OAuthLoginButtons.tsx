"use client";
import React, { useState } from "react";
import Image from "next/image";
import { signIn } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { Github } from "lucide-react";

interface OAuthProviderButtonProps {
  provider: "google" | "github";
  src?: string;
  alt: string;
  name: string;
  icon?: React.ReactNode;
}

const OAuthProviderButton = ({
  provider,
  src,
  alt,
  name,
  icon,
}: OAuthProviderButtonProps) => {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSignIn = async () => {
    setLoading(true);
    try {
      console.log(`Attempting ${provider} sign-in using better-auth client...`);

      // Use the better-auth client method directly
      const result = await signIn.social({
        provider: provider,
        callbackURL: "/dashboard",
      });

      console.log("signIn.social result:", result);

      // The client method should handle the redirect automatically
      // If not, we might need to handle it manually
      if (result && typeof result === "object" && "url" in result) {
        console.log("Redirecting to:", result.url);
        window.location.href = result.url;
      } else if (result && typeof result === "string") {
        console.log("Redirecting to string URL:", result);
        window.location.href = result;
      } else {
        console.log("No redirect needed, auth client handled it");
        // The client might have already initiated the redirect
      }
    } catch (error) {
      console.error(`${provider} sign-in error:`, error);
      console.log("Trying fallback approach...");

      // Fallback: try direct redirect to OAuth provider URL
      try {
        // This follows the pattern from your original error message
        window.location.href = `/api/auth/signin/${provider}?callbackURL=${encodeURIComponent(
          "/dashboard"
        )}`;
      } catch (fallbackError) {
        console.error("Fallback approach failed:", fallbackError);
        setLoading(false);
      }
    }
  };

  return (
    <button
      className="btn-primary w-full flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
      onClick={handleSignIn}
      disabled={loading}
    >
      {loading ? (
        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
      ) : icon ? (
        icon
      ) : (
        <Image width={20} height={20} src={src!} alt={alt} />
      )}
      {loading ? `Connecting to ${name}...` : `Continue with ${name}`}
    </button>
  );
};

const OAuthLoginButtons = () => {
  return (
    <div className="space-y-4 w-full">
      {/* Divider */}
      <div className="flex items-center">
        <div className="flex-1 border-t border-gray-600"></div>
        <span className="px-4 text-[var(--secondry-text)] text-sm">
          Sign in with
        </span>
        <div className="flex-1 border-t border-gray-600"></div>
      </div>

      {/* OAuth Buttons */}
      <div className="space-y-3">
        <OAuthProviderButton
          provider="google"
          src="/images/google.svg"
          alt="google"
          name="Google"
        />
        <OAuthProviderButton
          provider="github"
          alt="github"
          name="GitHub"
          icon={<Github className="w-5 h-5 text-white" />}
        />
      </div>
    </div>
  );
};

export default OAuthLoginButtons;
