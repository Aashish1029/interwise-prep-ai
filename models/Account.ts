import mongoose from "mongoose";

const AccountSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
    },
    accountId: {
      type: String,
      required: true,
    },
    providerId: {
      type: String,
      required: true,
    },
    userId: {
      type: String,
      required: true,
      ref: "User",
    },
    accessToken: {
      type: String,
    },
    refreshToken: {
      type: String,
    },
    expiresAt: {
      type: Date,
    },
    scope: {
      type: String,
    },
  },
  { timestamps: true }
);

// Create compound index for accountId and providerId
AccountSchema.index({ accountId: 1, providerId: 1 }, { unique: true });

const Account = mongoose.models.Account || mongoose.model("Account", AccountSchema);

export default Account;