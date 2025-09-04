"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import InterviewList from "@/components/interview/InterviewList";
import Loader from "@/components/Loader";
import InterviewBtn from "@/components/interview/InterviewBtn";
import { useAuth } from "@/context/AuthContext";
// import Button from '@/components/Button';

const Dashboard = () => {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, userData } = useAuth();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) {
        // Add small delay to prevent rapid redirects
        setTimeout(() => {
          router.push("/login");
        }, 100);
      } else {
        setIsLoading(false);
      }
    }
  }, [isAuthenticated, authLoading, router]);

  // loader
  if (authLoading || isLoading) {
    return <Loader />;
  }

  // If not authenticated, don't render dashboard content
  if (!isAuthenticated) {
    return null;
  }

  const handleCreateInterview = () => {
    router.push(`/interview/new`);
  };

  return (
    <div className="p-10 mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center justify-between w-full max-sm:flex-col max-sm:text-center">
          <div>
            <h1 className="text-3xl font-bold text-white sm:mb-2">
              {userData?.name ? `Welcome, ${userData.name}!` : 'Your Interviews'}
            </h1>
            <p className="text-gray-500 max-sm:text-sm">
              Practice your interview skills with AI-powered feedback
            </p>
          </div>

          <div className="max-sm:mt-4">
            <InterviewBtn
              onClick={handleCreateInterview}
              text="Create new Interview"
            />
          </div>
        </div>
      </div>

      <div className="mt-8">
        <InterviewList />
      </div>
    </div>
  );
};

export default Dashboard;
