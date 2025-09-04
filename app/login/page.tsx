"use client";
import React from "react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import OAuthLoginButtons from "@/components/auth-components/OAuthLoginButtons";
import { useAuth } from "@/context/AuthContext";
import Image from "next/image";

export default function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();

  // Check if already logged in
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      // Add small delay to prevent rapid redirects
      setTimeout(() => {
        router.push("/dashboard");
      }, 100);
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center w-full h-screen text-white">
        <div className="text-xl flex items-center gap-3">
          <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          Loading...
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center text-white bg-[var(--background)]">
      <div className="w-full max-w-md mx-4">
        <div className="bg-[var(--input-bg)] rounded-xl p-8 shadow-lg border border-gray-700">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-3 mb-4">
              <Image width={35} height={35} src="/images/logo.svg" alt="Logo" />
              <h1 className="text-2xl font-bold">
                inter<span className="text-[var(--theme-color)]">wise</span>
              </h1>
            </div>
            <h2 className="text-xl font-semibold text-white mb-2">Welcome Back!</h2>
            <p className="text-[var(--secondry-text)]">Sign in to continue your interview journey</p>
          </div>

          {/* OAuth Buttons */}
          <OAuthLoginButtons />

          {/* Footer */}
          <div className="mt-6 text-center">
            <p className="text-sm text-[var(--secondry-text)]">
              By signing in, you agree to our{" "}
              <span className="text-[var(--theme-color)] hover:underline cursor-pointer">Terms of Service</span>
              {" "}and{" "}
              <span className="text-[var(--theme-color)] hover:underline cursor-pointer">Privacy Policy</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
