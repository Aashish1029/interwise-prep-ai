"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import OAuthLoginButtons from "@/components/auth-components/OAuthLoginButtons";
import { useAuth } from "@/context/AuthContext";
import Image from "next/image";
import Link from "next/link";

export default function SignupPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();

  // Check if already logged in
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.push("/dashboard");
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center w-full h-screen text-white">
        <div className="text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-center justify-center w-full h-screen gap-10 text-white max-sm:px-8">
      <Image
        width={200}
        height={200}
        className="absolute max-sm:hidden left-6 top-4"
        src="/images/circle-shape3.svg"
        alt="circle-shape"
      />
      <Image
        width={200}
        height={200}
        className="absolute max-sm:hidden right-6 top-60"
        src="/images/circle-shape2.svg"
        alt="circle-shape"
      />
      <Image
        width={200}
        height={200}
        className="absolute bottom-0 max-sm:hidden left-6"
        src="/images/circle-shape1.svg"
        alt="circle-shape"
      />

      <div className="flex items-center justify-center gap-6">
        <div className="bg-[var(--theme-color)] max-sm:hidden rounded-full w-[73px] h-[73px]"></div>
        <h1 className="text-4xl font-bold max-sm:text-2xl max-sm:text-center">
          Welcome to Sign Up{" "}
          <span className="text-[var(--theme-color)]"> Buddy! </span>
        </h1>
      </div>

      <div className="flex flex-col items-center w-full gap-6">
        <div className="text-center text-lg text-[var(--secondry-text)] mb-4">
          Create your account using one of the providers below
        </div>
        
        <OAuthLoginButtons />
        
        <div className="flex gap-3 items-center justify-center mt-6">
          <h5>Already have an account?</h5>
          <Link href="/login">
            <span className="text-base font-semibold text-[var(--secondry-text)] cursor-pointer hover:text-[var(--theme-color)] transition-colors">
              Sign In
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
