import mongoose from "mongoose";

const questionSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
  },
  answer: {
    type: String,
    default: "",
  },
  analysis: {
    score: {
      type: Number,
      default: 0,
    },
    technicalFeedback: String,
    communicationFeedback: String,
    improvementSuggestions: [String],
  },
});

const feedbackSchema = new mongoose.Schema({
  overallFeedback: String,
  strengths: [String],
  areasForImprovement: [String],
  nextSteps: [String],
});

const interviewSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    jobRole: {
      type: String,
      required: true,
    },
    techStack: {
      type: [String],
      required: true,
    },
    yearsOfExperience: {
      type: Number,
      required: true,
    },
    resumeText: {
      type: String,
      default: "",
    },
    questions: [questionSchema],
    overallScore: {
      type: Number,
      default: 0,
    },
    feedback: feedbackSchema,
    status: {
      type: String,
      enum: ["pending", "in-progress", "completed"],
      default: "pending",
    },
    completedAt: {
      type: Date,
      default: null,
    },
    usedFallbackQuestions: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Performance indexes for scalability
interviewSchema.index({ user: 1, createdAt: -1 }); // For user's interviews sorted by creation date
interviewSchema.index({ user: 1, status: 1 }); // For filtering by user and status
interviewSchema.index({ status: 1, createdAt: -1 }); // For admin queries
interviewSchema.index({ jobRole: 1, techStack: 1 }); // For analytics queries
interviewSchema.index({ completedAt: 1 }); // For completion analytics
interviewSchema.index({ overallScore: 1 }); // For score analytics

// Compound index for efficient user queries
interviewSchema.index({ user: 1, status: 1, createdAt: -1 });

// Text index for search functionality (if needed in future)
// interviewSchema.index({ jobRole: 'text', 'techStack': 'text' });

const Interview =
  mongoose.models.Interview || mongoose.model("Interview", interviewSchema);
export default Interview;
