"use client";
import { useState, useRef, useEffect } from "react";
import Webcam from "react-webcam";
import {
  ISpeechRecognition,
  ISpeechRecognitionEvent,
  ISpeechRecognitionErrorEvent,
  InterviewSessionProps,
} from "./SessionTypes";
import PrevNextBtn from "./PrevNextBtn";
import RecordingBtn from "./RecordingBtn";
import {
  Mic,
  Sparkles,
  Lightbulb,
  Zap,
  CheckCircle2,
  Camera,
  CameraOff,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function InterviewSession({
  interview,
  onInterviewUpdate,
}: InterviewSessionProps) {
  const { isAuthenticated } = useAuth();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [progress, setProgress] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [recordingTime, setRecordingTime] = useState(0);
  const [isCameraEnabled, setIsCameraEnabled] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraPermissionGranted, setCameraPermissionGranted] = useState(false);

  const webcamRef = useRef<Webcam>(null);
  const recognitionRef = useRef<ISpeechRecognition | null>(null);
  const timeRef = useRef<NodeJS.Timeout | null>(null);

  // initialize the interview session based on interview data, interview -> data.interview
  useEffect(() => {
    if (
      interview &&
      interview.questions &&
      Array.isArray(interview.questions)
    ) {
      try {
        // find the first unanswered questions
        const firstUnansweredIndex = interview.questions.findIndex(
          (q) => !q.answer || q.answer.trim() === ""
        );

        // if all questions are unanswered, set to the last question
        const newIndex =
          firstUnansweredIndex === -1
            ? interview.questions.length - 1
            : firstUnansweredIndex;
        setCurrentIndex(newIndex);

        // if the current question has the answer, load it
        const currentQuestion = interview.questions[newIndex];
        if (currentQuestion && currentQuestion.answer) {
          setUserAnswer(currentQuestion.answer);
        } else {
          setUserAnswer("");
        }
      } catch (err) {
        setError("Error initializing interview. Please refresh the page");
      }
    }
  }, [interview]);

  // update progress when current index changes
  useEffect(() => {
    try {
      // calculate progress percentage
      if (
        interview &&
        interview.questions &&
        Array.isArray(interview.questions) &&
        interview.questions.length > 0
      ) {
        setProgress(
          Math.round((currentIndex / interview.questions.length) * 100)
        );
      }
    } catch (err) {
      console.log("Error calculating progress: ", err);
    }
  }, [currentIndex, interview]);

  // Check microphone and camera permissions on mount
  useEffect(() => {
    const checkMediaPermissions = async () => {
      try {
        // First check if browser supports getUserMedia
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setError(
            "Your browser does not support media access. Please use Chrome, Firefox, or Edge."
          );
          return;
        }

        // Check microphone permission
        try {
          const micPermissionStatus = await navigator.permissions.query({
            name: "microphone" as PermissionName,
          });
          console.log(
            "Microphone permission status:",
            micPermissionStatus.state
          );

          if (micPermissionStatus.state === "denied") {
            setError(
              "Microphone access is blocked. Please enable microphone permissions in your browser settings."
            );
          } else if (micPermissionStatus.state === "prompt") {
            console.log("Microphone permission will be requested when needed");
          } else if (micPermissionStatus.state === "granted") {
            console.log("Microphone permission already granted");
          }
        } catch (error) {
          console.log("Microphone permission check failed:", error);
        }

        // Check camera permission status (don't request yet)
        try {
          const cameraPermissionStatus = await navigator.permissions.query({
            name: "camera" as PermissionName,
          });
          console.log("Camera permission status:", cameraPermissionStatus.state);
          
          if (cameraPermissionStatus.state === "granted") {
            setCameraPermissionGranted(true);
            console.log("Camera permission already granted");
          } else if (cameraPermissionStatus.state === "denied") {
            setCameraError("Camera access is blocked. Please enable camera permissions in your browser settings and refresh the page.");
          } else {
            console.log("Camera permission will be requested when user enables camera");
          }
        } catch (error) {
          console.log("Camera permission check failed:", error);
        }
      } catch (error) {
        console.log(
          "Permission API not supported, will request permissions when needed"
        );
      }
    };

    checkMediaPermissions();
  }, []);

  // clean up speech recoginiton on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }

      if (timeRef.current) {
        clearInterval(timeRef.current);
      }
    };
  }, []);

  // handle speech to text
  const handleSpeechToText = () => {
    if (isRecording) {
      // stop recording
      stopRecording();
      return;
    }

    // start recording
    startRecording();
  };

  // Request camera permission
  const requestCameraPermission = async (): Promise<boolean> => {
    try {
      console.log('🎥 Starting camera permission request...');
      
      // Check if browser supports getUserMedia
      if (typeof window === 'undefined') {
        console.error('❌ Not in browser environment');
        setCameraError('Not in browser environment');
        return false;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const errorMsg = 'Your browser does not support camera access. Please use Chrome, Firefox, or Edge.';
        console.error('❌', errorMsg);
        setCameraError(errorMsg);
        return false;
      }

      // Skip permission status check and directly try getUserMedia
      // The Permissions API can be unreliable and may show 'denied' even when user allowed access
      console.log('🎥 Directly requesting camera access (skipping permission status check)...');
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: {
          width: { ideal: 640, min: 320 },
          height: { ideal: 480, min: 240 },
          facingMode: 'user'
        }
      });
      
      console.log('✅ Camera permission granted! Stream:', stream);
      console.log('📊 Stream details:', {
        active: stream.active,
        tracks: stream.getVideoTracks().length,
        trackLabels: stream.getVideoTracks().map(track => track.label)
      });
      
      // Stop the stream immediately since we only need permission
      stream.getTracks().forEach(track => {
        console.log('🛑 Stopping track:', track.label);
        track.stop();
      });
      
      console.log('✅ Camera permission granted successfully');
      setCameraPermissionGranted(true);
      setCameraError('');
      return true;
    } catch (error: any) {
      console.error('❌ Camera permission denied:', error);
      console.error('❌ Error name:', error.name);
      console.error('❌ Error message:', error.message);
      console.error('❌ Error stack:', error.stack);
      
      setCameraPermissionGranted(false);
      
      let errorMessage = '';
      
      switch (error.name) {
        case 'NotAllowedError':
          errorMessage = `🚫 Camera access was denied!

🔧 This usually means:
1. You clicked "Block" when prompted for camera access
2. Camera access is disabled in browser settings
3. Your site is not trusted for camera access
4. Server configuration is blocking camera access

🛠️ Quick fixes to try:
1. Refresh this page and click "Allow" when prompted
2. Check for a camera icon (🎥) in your browser address bar
3. Try opening this page in an incognito/private window
4. Restart your browser and try again
5. Check if camera works on other websites

🌐 Browser: ${navigator.userAgent.split(' ').slice(-2).join(' ')}
📍 URL: ${window.location.origin}
🔒 Protocol: ${window.location.protocol}

💡 Note: If this problem persists, the server configuration might be blocking camera access.`;
          break;
        case 'NotFoundError':
          errorMessage = '📹 No camera detected. Please connect a camera to your device and refresh the page.';
          break;
        case 'NotReadableError':
          errorMessage = '🔒 Camera is busy. Please close other apps using the camera (Zoom, Teams, Skype, etc.) and try again.';
          break;
        case 'OverconstrainedError':
          errorMessage = '⚙️ Camera settings not supported. Your camera might not support the required resolution.';
          break;
        case 'SecurityError':
          errorMessage = '🔐 Security error. Please ensure you are using HTTPS or localhost.';
          break;
        case 'AbortError':
          errorMessage = '❌ Camera access was canceled. Please try again.';
          break;
        default:
          errorMessage = `❓ Unknown camera error: ${error.message || 'Please check your camera settings and try again.'}`;
      }
      
      console.error('❌ Final error message:', errorMessage);
      setCameraError(errorMessage);
      return false;
    }
  };

  // Request microphone permission first
  const requestMicrophonePermission = async (): Promise<boolean> => {
    try {
      // Check if browser supports getUserMedia
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          "Your browser does not support microphone access. Please use Chrome, Firefox, or Edge."
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      // Stop the stream immediately since we only need permission
      stream.getTracks().forEach((track) => {
        track.stop();
      });
      console.log("Microphone permission granted successfully");
      return true;
    } catch (error: any) {
      console.error("Microphone permission denied:", error);

      let errorMessage = "Microphone access denied. ";
      if (error.name === "NotAllowedError") {
        errorMessage +=
          'Please click "Allow" when prompted for microphone access, or check your browser settings.';
      } else if (error.name === "NotFoundError") {
        errorMessage +=
          "No microphone found. Please connect a microphone and try again.";
      } else if (error.name === "NotReadableError") {
        errorMessage += "Microphone is already in use by another application.";
      } else {
        errorMessage += error.message || "Unknown error occurred.";
      }

      setError(errorMessage);
      return false;
    }
  };

  // Simple camera test without constraints
  const testBasicCamera = async (): Promise<boolean> => {
    try {
      console.log('🟢 Testing basic camera access (no constraints)...');
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      console.log('✅ Basic camera test successful!', stream);
      stream.getTracks().forEach(track => track.stop());
      return true;
    } catch (error: any) {
      console.error('❌ Basic camera test failed:', error);
      return false;
    }
  };

  // Helper function to get browser-specific instructions
  const getBrowserInstructions = () => {
    if (typeof window === 'undefined') return 'Unknown browser';
    
    const userAgent = navigator.userAgent;
    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const protocol = window.location.protocol;
    
    let instructions = '';
    
    if (userAgent.includes('Chrome')) {
      instructions = `Chrome Instructions:
1. Look for camera icon (🎥) in address bar
2. Click it and select "Allow"
3. Or go to: Settings > Privacy and security > Site settings > Camera
4. Find "${window.location.origin}" and set to "Allow"
5. Refresh this page`;
    } else if (userAgent.includes('Firefox')) {
      instructions = `Firefox Instructions:
1. Click the shield/lock icon in address bar
2. Look for "Camera" permission
3. Change from "Blocked" to "Allow"
4. Refresh this page`;
    } else if (userAgent.includes('Edge')) {
      instructions = `Edge Instructions:
1. Look for camera icon in address bar
2. Click it and select "Allow"
3. Or go to: Settings > Site permissions > Camera
4. Add "${window.location.origin}" to allow list
5. Refresh this page`;
    } else {
      instructions = `Browser Instructions:
1. Look for camera/permission icon in address bar
2. Click it and allow camera access
3. Check browser settings for camera permissions
4. Refresh this page`;
    }
    
    if (protocol !== 'https:' && !isLocalhost) {
      instructions += '\n\n⚠️ IMPORTANT: Camera access requires HTTPS. You may need to use a secure connection.';
    }
    
    return instructions;
  };

  // Toggle camera on/off
  const toggleCamera = async () => {
    console.log('🔄 Toggle camera clicked. Current state:', { isCameraEnabled, cameraPermissionGranted });
    
    if (!isCameraEnabled) {
      console.log('🟢 Attempting to turn camera ON...');
      // When turning camera on, request permission first
      const hasPermission = await requestCameraPermission();
      console.log('📋 Permission result:', hasPermission);
      
      if (hasPermission) {
        setIsCameraEnabled(true);
        console.log('✅ Camera enabled successfully');
      } else {
        console.error('❌ Failed to enable camera due to permission denial');
      }
    } else {
      console.log('🔴 Turning camera OFF...');
      // When turning camera off, just disable it
      setIsCameraEnabled(false);
      setCameraPermissionGranted(false);
      console.log('✅ Camera disabled successfully');
    }
  };

  // Handle webcam success
  const handleWebcamUserMedia = (stream: MediaStream) => {
    console.log('Webcam loaded successfully');
    setCameraPermissionGranted(true);
    setCameraError('');
  };

  // Handle webcam errors
  const handleWebcamError = (error: string | DOMException) => {
    console.error("Webcam error:", error);
    setCameraPermissionGranted(false);
    
    let errorMessage = "Camera error: ";

    if (typeof error === "string") {
      errorMessage += error;
    } else if (error.name === "NotAllowedError") {
      errorMessage +=
        "Camera access denied. Please allow camera access and refresh the page.";
    } else if (error.name === "NotFoundError") {
      errorMessage +=
        "No camera found. Please connect a camera and refresh the page.";
    } else if (error.name === "NotReadableError") {
      errorMessage += "Camera is already in use by another application. Please close other apps using the camera and refresh the page.";
    } else if (error.name === "OverconstrainedError") {
      errorMessage += "Camera constraints not supported. Please try a different camera.";
    } else {
      errorMessage += error.message || "Unknown camera error occurred.";
    }

    setCameraError(errorMessage);
    console.log(errorMessage);
  };

  const startRecording = async () => {
    try {
      // Check if microphone permission is granted
      const hasPermission = await requestMicrophonePermission();
      if (!hasPermission) {
        setError(
          "Microphone access denied. Please enable microphone permissions in your browser settings and try again."
        );
        return;
      }

      // Check if we're in the browser environment
      if (typeof window === "undefined") {
        setError("Speech recognition is only available in the browser.");
        return;
      }

      const SpeechRecognition =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        setError(
          "Speech Recognition is not supported in your browser. Try using Chrome or Edge."
        );
        return;
      }

      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;

      recognition.lang = "en-US";
      recognition.continuous = true;
      recognition.interimResults = true;

      // clear previous transcripts
      setTranscript("");

      // start timer
      setRecordingTime(0);
      timeRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);

      recognition.onstart = () => {
        console.log("Speech recognition started");
        setIsRecording(true);
      };

      recognition.onresult = (event: ISpeechRecognitionEvent) => {
        let finalTranscript = "";
        let interimResults = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript + " ";

            // add final transcript to answer
            setUserAnswer((prev) => {
              const trimmedPrev = prev.trim();
              return trimmedPrev ? trimmedPrev + " " + transcript : transcript;
            });
          } else {
            interimResults += transcript;
          }
        }

        // update the interim transcript
        setTranscript(interimResults);
      };

      recognition.onerror = (event: ISpeechRecognitionErrorEvent) => {
        console.error("Speech recognition error:", event.error);

        let errorMessage = "Speech recognition error: ";
        switch (event.error) {
          case "not-allowed":
            errorMessage =
              "Microphone access denied. Please allow microphone access in your browser and try again. You may need to refresh the page after granting permission.";
            break;
          case "no-speech":
            errorMessage =
              "No speech detected. Please speak clearly into your microphone and try again.";
            break;
          case "audio-capture":
            errorMessage =
              "Audio capture failed. Please check your microphone connection and ensure it's not being used by another application.";
            break;
          case "network":
            errorMessage =
              "Network error occurred. Please check your internet connection and try again.";
            break;
          case "aborted":
            errorMessage = "Speech recognition was aborted. Please try again.";
            break;
          case "service-not-allowed":
            errorMessage =
              "Speech recognition service is not allowed. Please enable it in your browser settings.";
            break;
          case "language-not-supported":
            errorMessage =
              "Language not supported. Please ensure your browser supports English speech recognition.";
            break;
          default:
            errorMessage +=
              event.error + ". Please try again or use the text input instead.";
        }

        setError(errorMessage);
        stopRecording();
      };

      recognition.onend = () => {
        console.log("speech recognition ended");
        stopRecording();
      };

      recognition.start();
    } catch (error: unknown) {
      console.log("Error starting speech recognition:", error);
      setError("Failed to start speech recognition. Please try again");
      stopRecording();
    }
  };

  // stop recording
  const stopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }

    if (timeRef.current) {
      clearInterval(timeRef.current);
      timeRef.current = null;
    }

    setIsRecording(false);
    setTranscript("");
  };

  // formate recording time
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  // handle navigation between questions
  const handleNextQuestion = () => {
    if (currentIndex < interview.questions.length - 1) {
      // Stop recording if active
      if (isRecording) {
        stopRecording();
      }

      // Save the current answer before moving to the next question
      saveCurrentAnswer()
        .then(() => {
          setCurrentIndex((prevIndex) => {
            const newIndex = prevIndex + 1; // Corrected the increment

            // Load the next question's answer if it exists
            const nextQuestion = interview.questions[newIndex];
            setUserAnswer(nextQuestion?.answer || "");
            setTranscript("");

            return newIndex; // Return the updated index
          });
        })
        .catch((error) => {
          console.error("Error saving answer before navigation:", error);
          setError("Failed to save your answer. Please try again.");
        });
    }
  };

  const handlePreviousQuestion = () => {
    if (currentIndex > 0) {
      // stop recording if active
      if (isRecording) {
        stopRecording();
      }

      // save the current answer before moving to the previous question
      saveCurrentAnswer()
        .then(() => {
          setCurrentIndex(currentIndex - 1);

          // load prevoius question's answer if exists
          const prevQuestion = interview.questions[currentIndex - 1];
          setUserAnswer(
            prevQuestion && prevQuestion.answer ? prevQuestion.answer : ""
          );
          setTranscript("");
        })
        .catch((error) => {
          console.error("Error saving answer before navigation: ", error);
          setError("Failed to save your answer. Please try again");
        });
    }
  };

  // function to save the current answer without navigation
  const saveCurrentAnswer = async () => {
    // dont save if answer is empty or unchanged
    const trimmedAnswer = userAnswer.trim();
    const currentQuestion = interview.questions[currentIndex];

    if (!trimmedAnswer || currentQuestion.answer === trimmedAnswer) {
      return Promise.resolve(); // nothing to save
    }

    try {
      setIsSubmitting(true);

      // Check if user is authenticated
      if (!isAuthenticated) {
        throw new Error("User not authenticated");
      }

      // update the interview session in database
      const response = await fetch(`/api/interview/${interview._id}/answer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include", // Use session cookies
        body: JSON.stringify({
          questionIndex: currentIndex,
          answer: trimmedAnswer,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to save answer");
      }

      // get the updated interview data
      const data = await response.json();
      console.log(`Answer saved for question: ${currentIndex}`);

      // update the parent component with the updated interview data
      if (onInterviewUpdate && data.interview) {
        onInterviewUpdate(data.interview);
      }

      return Promise.resolve();
    } catch (error: any) {
      console.log("Error saving answer: ", error);
      return Promise.reject(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // modify the handlesubmitanswer function to use the savecurrentanswer function
  const handleSubmitAnswer = async () => {
    try {
      setIsSubmitting(true);
      setError("");

      // validate interview data
      if (!interview || !interview._id) {
        throw new Error("Invalid interview data");
      }

      // get token from localstorage
      if (!isAuthenticated) {
        throw new Error("User not authenticated");
      }

      const trimmedAnswer = userAnswer.trim();
      if (!trimmedAnswer) {
        throw new Error("Please provide an answer before submitting");
      }

      // update the interview session in the database
      const response = await fetch(`/api/interview/${interview._id}/answer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include", // Use session cookies
        body: JSON.stringify({
          questionIndex: currentIndex,
          answer: trimmedAnswer,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to submit answer");
      }

      // get the updated interview data
      const data = await response.json();
      console.log(
        `Answer submitting for question ${currentIndex} with score: ${data.analysis?.score}`
      );

      // update the present component with the updated interview data
      if (onInterviewUpdate && data.interview) {
        onInterviewUpdate(data.interview);
      }

      // move to the next question
      if (
        interview.questions &&
        Array.isArray(interview.questions) &&
        currentIndex < interview.questions.length - 1
      ) {
        setCurrentIndex(currentIndex + 1);

        // check if the next question already has the answer
        const nextQuestion = interview.questions[currentIndex + 1];
        setUserAnswer(
          nextQuestion && nextQuestion.answer ? nextQuestion.answer : ""
        );
        setTranscript("");
      } else {
        // all questions answered complete the interview
        try {
          console.log("completing interview directly...");

          // first, ensure the current answer is saved
          await saveCurrentAnswer();

          // complete the interview
          const completeResponse = await fetch(
            `/api/interview/${interview._id}/complete`,
            {
              method: "POST",
              credentials: "include", // Use session cookies
            }
          );

          if (!completeResponse.ok) {
            const errorData = await completeResponse.json();
            console.error("Error response from complete endpoint: ", errorData);

            // if there are unanswered question show specific error
            if (errorData.unansweredCount) {
              throw new Error(
                `Please answer all questions before completing the interview. ${errorData.unansweredCount} questions remain unanswered`
              );
            }

            throw new Error(
              errorData.message || "Failed to complete interview"
            );
          }

          const completionData = await completeResponse.json();
          console.log(
            "Interview completed successfully, redirecting to result page",
            completionData
          );

          // redirect directly to result page without waiting
          window.location.href = `/interview/${interview._id}/results`;
        } catch (completeError: any) {
          console.log("Error completing interview: ", completeError);
          setError(
            completeError.message ||
              "Error completing interview. Please try again later"
          );
        }
      }
    } catch (error: any) {
      console.error("Error submitting answer: ", error);
      setError(error.message || "Error submitting answer. Please try again");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-6 text-white bg-[var(--input-bg)]/30 rounded-lg shadow-sm">
      {/*previous, next btn question length  */}

      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-gray-400">
          <div className="flex items-center gap-2">
            Question
            <span className="bg-gradient-to-br from-[#b87a9c] to-[#d8a1bc] text-white font-bold rounded-full w-7 h-7 flex items-center justify-center text-xs shadow-lg shadow-[#b87a9c]/20">
              {currentIndex + 1}
            </span>{" "}
            <span> of {interview.questions.length}</span>
          </div>
        </div>

        <div className="flex gap-2">
          <PrevNextBtn
            onClick={handlePreviousQuestion}
            disabled={currentIndex === 0 || isSubmitting}
            classes={currentIndex === 0 || isSubmitting}
            label="Previous"
          />
          <PrevNextBtn
            onClick={handleNextQuestion}
            disabled={
              currentIndex === interview.questions.length - 1 || isSubmitting
            }
            classes={
              currentIndex === interview.questions.length - 1 || isSubmitting
            }
            label="Next"
          />
        </div>
      </div>

      {/* progress bar */}
      <div className="w-full rounded-full h-2.5 bg-slate-800">
        <div
          className="bg-gradient-to-r from-[#b87a9c] to-[#d8a1bc] h-2.5 rounded-full transition-all duration-300"
          style={{ width: `${progress}%` }}
        ></div>
      </div>
      <div className="flex flex-col gap-6 lg:flex-row">
        {/* web cam section */}
        <div className="lg:w-1/3 bg-gradient-to-r from-[#b87a9c]/20 to-[#d8a1bc]/10 rounded-xl backdrop-blur-sm border border-[#b87a9c]/30 shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-[#b87a9c]/20 to-transparent p-6">
            <h1 className="flex items-center gap-2 text-xl font-semibold text-white">
              <span className="h-5 w-1 bg-[#b87a9c] rounded-full"></span>
              Camera & Voice
            </h1>
          </div>

          <div className="w-full p-6">
            <div className="relative">
              {isCameraEnabled ? (
                <>
                  {cameraPermissionGranted ? (
                    <Webcam
                      audio={false}
                      ref={webcamRef}
                      className="rounded-lg w-full h-[200px] shadow-md bg-zinc-900"
                      videoConstraints={{
                        width: 640,
                        height: 480,
                        facingMode: "user",
                      }}
                      onUserMedia={handleWebcamUserMedia}
                      onUserMediaError={handleWebcamError}
                      screenshotFormat="image/jpeg"
                      screenshotQuality={0.8}
                    />
                  ) : (
                    <div className="rounded-lg w-full h-[200px] shadow-md bg-zinc-900 flex items-center justify-center">
                      <div className="text-center text-zinc-400">
                        <Camera className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p className="text-sm mb-2">Camera permission needed</p>
                        <button
                          onClick={requestCameraPermission}
                          className="text-xs bg-[#b87a9c] hover:bg-[#a06a8c] text-white px-3 py-1 rounded-full transition-all"
                        >
                          Enable Camera
                        </button>
                      </div>
                    </div>
                  )}
                  {cameraPermissionGranted && (
                    <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-1 text-xs text-white bg-black/50 rounded-full">
                      <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                      <span>LIVE</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-lg w-full h-[200px] shadow-md bg-zinc-900 flex items-center justify-center">
                  <div className="text-center text-zinc-400">
                    <CameraOff className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p className="text-sm mb-2">Camera is turned off</p>
                    <p className="text-xs text-gray-500 mb-3">Click the "ON" button above to enable camera</p>
                    <button
                      onClick={toggleCamera}
                      className="text-xs bg-[#b87a9c] hover:bg-[#a06a8c] text-white px-4 py-2 rounded-full transition-all"
                    >
                      🎥 Enable Camera
                    </button>
                  </div>
                </div>
              )}
              {isRecording && (
                <div className="absolute flex items-center px-2 py-1 text-xs text-white bg-red-500 rounded-full top-3 right-3">
                  <span className="inline-block w-2 h-2 mr-1 bg-white rounded-full animate-pulse"></span>
                  REC {formatTime(recordingTime)}
                </div>
              )}
              {/* Camera toggle button */}
              <button
                onClick={toggleCamera}
                className="absolute top-2 left-2 flex items-center gap-1 px-2 py-1 text-xs text-white bg-black/50 hover:bg-black/70 rounded-full transition-all"
                title={isCameraEnabled ? "Turn off camera" : "Turn on camera"}
              >
                {isCameraEnabled ? (
                  <Camera className="w-3 h-3" />
                ) : (
                  <CameraOff className="w-3 h-3" />
                )}
                <span>{isCameraEnabled ? "ON" : "OFF"}</span>
              </button>
            </div>
            <div className="flex gap-2 mt-3">
              <Camera className="w-5 text-[#b87a9c]" />
              <Mic className="w-5 text-[#b87a9c]" />
              <span>Video & Audio Input</span>
            </div>

            <RecordingBtn
              Icon={Mic}
              style="bg-gradient-to-r from-[#b87a9c] to-[#d8a1bc] hover:from-[#a06a8c] hover:to-[#c890ab] shadow-[#b87a9c]/20"
              trueText="Stop Recording"
              falseText="Start Voice Recording"
              color="bg-red-500 hover:bg-red-600"
              onClick={handleSpeechToText}
              isRecording={isRecording}
              disabled={isSubmitting}
            />
            <div className="mt-3 text-sm text-center text-gray-500 dark:text-gray-400">
              {isRecording
                ? "Speak clearly into your microphone. Your speech will be transcribed automatically."
                : "Click the button above to start recording your answer. Make sure to allow microphone access when prompted."}
            </div>

            {error && (
              <div className="mt-3 p-3 text-sm text-red-400 bg-red-900/20 border border-red-700/30 rounded-lg">
                <div className="font-medium mb-1">⚠️ Recording Issue</div>
                <div>{error}</div>
                {error.includes("denied") ||
                  (error.includes("not-allowed") && (
                    <div className="mt-2 text-xs text-gray-400">
                      <strong>How to fix:</strong>
                      <br />• Click the microphone icon in your browser's
                      address bar
                      <br />• Select "Allow" for microphone access
                      <br />• Refresh the page and try again
                    </div>
                  ))}
              </div>
            )}

            {cameraError && (
              <div className="mt-3 p-3 text-sm text-yellow-400 bg-yellow-900/20 border border-yellow-700/30 rounded-lg">
                <div className="font-medium mb-1">📹 Camera Issue</div>
                <div className="whitespace-pre-line">{cameraError}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={async () => {
                      console.log('🔄 Retrying camera permission...');
                      setCameraError('');
                      const success = await requestCameraPermission();
                      if (success) {
                        alert('✅ Camera access granted! You can now enable the camera.');
                      }
                    }}
                    className="text-xs bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1 rounded-full transition-all"
                  >
                    Retry Camera
                  </button>
                  <button
                    onClick={() => {
                      // Try to reset camera state completely
                      setCameraError('');
                      setCameraPermissionGranted(false);
                      setIsCameraEnabled(false);
                      console.log('📋 Camera state reset');
                    }}
                    className="text-xs bg-orange-600 hover:bg-orange-700 text-white px-3 py-1 rounded-full transition-all"
                  >
                    Reset Camera
                  </button>
                  <button
                    onClick={() => {
                      window.open('https://support.google.com/chrome/answer/2693767?hl=en', '_blank');
                    }}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-full transition-all"
                  >
                    Camera Help
                  </button>
                  <button
                    onClick={() => {
                      alert(getBrowserInstructions());
                    }}
                    className="text-xs bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded-full transition-all"
                  >
                    Browser Help
                  </button>
                  <button
                    onClick={() => setCameraError('')}
                    className="text-xs bg-gray-600 hover:bg-gray-700 text-white px-3 py-1 rounded-full transition-all"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {/* Debug info for camera issues */}
            {(cameraError || !cameraPermissionGranted) && (
              <div className="mt-3 p-3 text-xs text-blue-400 bg-blue-900/20 border border-blue-700/30 rounded-lg">
                <div className="font-medium mb-2">🔧 Camera Debug Info</div>
                <div className="space-y-1">
                  <div>Camera Enabled: {isCameraEnabled ? '✅' : '❌'}</div>
                  <div>Permission Granted: {cameraPermissionGranted ? '✅' : '❌'}</div>
                  <div>Browser: {typeof window !== 'undefined' ? navigator.userAgent.split(' ').slice(-2).join(' ') : 'Unknown'}</div>
                  <div>HTTPS: {typeof window !== 'undefined' ? (location.protocol === 'https:' ? '✅' : '❌') : 'Unknown'}</div>
                  <div>MediaDevices Support: {typeof window !== 'undefined' && navigator.mediaDevices ? '✅' : '❌'}</div>
                </div>
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={async () => {
                      console.clear();
                      console.log('🔍 Manual camera test starting...');
                      
                      // First try a simple camera test
                      try {
                        console.log('🧨 Testing camera capabilities...');
                        const devices = await navigator.mediaDevices.enumerateDevices();
                        const videoDevices = devices.filter(device => device.kind === 'videoinput');
                        console.log('📹 Video devices found:', videoDevices.length, videoDevices);
                        
                        if (videoDevices.length === 0) {
                          console.error('❌ No video devices found!');
                          setCameraError('📹 No camera devices detected on your system.');
                          return;
                        }
                        
                        console.log('🎥 Attempting direct camera access...');
                        const stream = await navigator.mediaDevices.getUserMedia({
                          video: { 
                            deviceId: videoDevices[0].deviceId ? { exact: videoDevices[0].deviceId } : undefined,
                            width: { ideal: 640 },
                            height: { ideal: 480 }
                          }
                        });
                        
                        console.log('✅ SUCCESS! Camera test passed:', stream);
                        stream.getTracks().forEach(track => track.stop());
                        setCameraPermissionGranted(true);
                        setCameraError('');
                        alert('✅ Camera test successful! Your camera is working properly.');
                      } catch (testError: any) {
                        console.error('❌ Camera test failed:', testError);
                        setCameraError(`🔴 Camera test failed: ${testError.name} - ${testError.message}`);
                      }
                    }}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded-full transition-all"
                  >
                    Advanced Test
                  </button>
                  <button
                    onClick={async () => {
                      console.clear();
                      console.log('🔍 Testing basic camera...');
                      const basicSuccess = await testBasicCamera();
                      if (basicSuccess) {
                        console.log('🎥 Basic camera works, trying full permission...');
                        await requestCameraPermission();
                      } else {
                        console.error('❌ Basic camera test failed');
                      }
                    }}
                    className="text-xs bg-purple-600 hover:bg-purple-700 text-white px-3 py-1 rounded-full transition-all"
                  >
                    Simple Test
                  </button>
                  <button
                    onClick={() => {
                      console.clear();
                      console.log('📊 Browser capabilities:');
                      console.log('- MediaDevices:', !!navigator.mediaDevices);
                      console.log('- getUserMedia:', !!navigator.mediaDevices?.getUserMedia);
                      console.log('- Permissions API:', !!navigator.permissions);
                      console.log('- Protocol:', location.protocol);
                      console.log('- User Agent:', navigator.userAgent);
                    }}
                    className="text-xs bg-gray-600 hover:bg-gray-700 text-white px-3 py-1 rounded-full transition-all"
                  >
                    Log Info
                  </button>
                </div>
              </div>
            )}

            <div className="border-t mt-6 border-[#b87a9c]/30">
              <h2 className="flex items-center gap-2 mt-7">
                <Lightbulb className="w-4 text-[#b87a9c]" />
                Interview Tips:
              </h2>

              <ul className="mt-4 space-y-3 text-xs text-slate-400">
                <li className="flex items-center gap-2 bg-[#b87a9c]/10 p-2 rounded-md border border-[#b8a1bc]/30 hover:border-[#b87a9c]/30 transition-all">
                  <span className="bg-[#b87a9c]/20 text-[#d8a1bc] rounded-full p-1 mt-0.5">
                    <Zap className="w-3 h-3" />
                  </span>
                  <span>
                    Speak clearly and at a moderate pace for better voice
                    recognition
                  </span>
                </li>
                <li className="flex items-center gap-2 bg-[#b87a9c]/10 p-2 rounded-md border border-[#b8a1bc]/30 hover:border-[#b87a9c]/30 transition-all">
                  <span className="bg-[#b87a9c]/20 text-[#d8a1bc] rounded-full p-1 mt-0.5">
                    <Sparkles className="w-3 h-3" />
                  </span>
                  <span>
                    Structure your answer with an introduction, main points, and
                    conclusion
                  </span>
                </li>
                <li className="flex items-center gap-2 bg-[#b87a9c]/10 p-2 rounded-md border border-[#b8a1bc]/30 hover:border-[#b87a9c]/30 transition-all">
                  <span className="bg-[#b87a9c]/20 text-[#d8a1bc] rounded-full p-1 mt-0.5">
                    <CheckCircle2 className="w-3 h-3" />
                  </span>
                  <span>
                    Use specific examples from your experience to demonstrate
                    your knowledge
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* interview section */}
        <div className="space-y-6 lg:w-2/3">
          {/* questioin appear */}
          <div className="bg-gradient-to-r from-[#b87a9c]/20 to-[#d8a1bc]/10 rounded-xl backdrop-blur-sm border border-[#b87a9c]/30 shadow-lg overflow-hidden">
            <div className="bg-[#b87a9c]/10 px-1 py-3">
              <div className="flex items-center gap-2 px-4 py-2">
                <div className="h-2 w-2 rounded-full bg-[#d8a1bc]"></div>
                <div className="h-2 w-2 rounded-full bg-[#b87a9c]"></div>
                <div className="h-2 w-2 rounded-full bg-[#a06a8c]"></div>
                <div className="flex-1"></div>
              </div>
            </div>
            <div className="p-6">
              <h2 className="flex items-center gap-2 mb-4 text-xl font-bold">
                <span className="h-5 w-1 bg-[#b87a9c] rounded-full"></span>
                Current Question
              </h2>
              <p className="text-lg max-sm:text-sm">
                {interview.questions[currentIndex].text}
              </p>
            </div>
          </div>

          <div className="bg-gradient-to-r from-[#b87a9c]/20 to-[#d8a1bc]/10 rounded-xl backdrop-blur-sm border border-[#b87a9c]/30 shadow-lg overflow-hidden">
            <div className="bg-[#b87a9c]/10 p-1 text-sm">
              <div className="flex items-center gap-2 px-4 py-2">
                <div className="w-2 h-2 rounded-full bg-slate-600"></div>
                <div className="w-2 h-2 rounded-full bg-slate-700"></div>
                <div className="w-2 h-2 rounded-full bg-slate-800"></div>
                <div className="flex-1"></div>
                <div className="bg-[#b87a9c]/20 text-[#d8a1bc] hover:bg-[#b87a9c]/30 px-3 py-1 rounded-full border-[#b87a9c]/30 font-semibold">
                  Your Response
                </div>
              </div>
            </div>
            <div className="p-6">
              <h2 className="flex items-center gap-2 mb-4 text-xl font-bold">
                <span className="h-5 w-1 bg-[#b87a9c] rounded-full"></span>
                Your Answer
              </h2>
              <textarea
                className="min-h-[180px] w-full rounded-xl p-4 border border-[#b8a1bc]/30 bg-[var(--input-bg)]/80 text-slate-200 placeholder:text-slate-500 resize-none focus:border-[#b87a9c] focus:ring-[#b87a9c]/20 shadow-inner"
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                placeholder="Your answer will appear here as you speak. You can also type or edit your answer."
                disabled={isSubmitting}
              />

              {isRecording && transcript && (
                <div className="p-2 mt-2 text-sm text-gray-300 bg-gray-700 rounded">
                  <span className="font-medium">Currently transcribing:</span>{" "}
                  {transcript}
                </div>
              )}

              {/* submit answer */}

              <div className="flex items-center justify-between mt-4">
                <div className="text-sm font-medium text-zinc-300">
                  {interview.questions[currentIndex].answer
                    ? "This question has been asnwered. You can edit your answer."
                    : ""}
                </div>

                {/* submit answer btn */}

                <div>
                  <RecordingBtn
                    Icon={Sparkles}
                    color="bg-[#c890ab] cursor-not-allowed"
                    style="bg-gradient-to-r from-[#b87a9c] to-[#d8a1bc] hover:from-[#a06a8c] hover:to-[#c890ab] text-white rounded-lg text-lg font-medium transition-all duration-300 shadow-lg hover:shadow-[#b87a9c]/30 border border-[#d8a1bc]/20"
                    trueText="Submitting..."
                    falseText="Submit Answer"
                    isRecording={isSubmitting}
                    onClick={handleSubmitAnswer}
                    disabled={isSubmitting || !userAnswer.trim()}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
