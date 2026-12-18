import { Schema, Document, model, Types } from "mongoose";

export interface IEmailVerificationToken {
  userId: Types.ObjectId;
  email: string;
  otpHash: string;
  tokenHash: string;
  expiresAt: Date;
  attempts: number;
  isUsed: boolean;
  usedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface IEmailVerificationTokenData
  extends IEmailVerificationToken,
    Document {}

// -------------------- MAIN SCHEMA --------------------

const emailVerificationTokenSchema = new Schema<IEmailVerificationTokenData>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    otpHash: { type: String, required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    isUsed: { type: Boolean, default: false },
    usedAt: { type: Date },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

emailVerificationTokenSchema.index(
  { tokenHash: 1 },
  { name: "idx_email_verify_token_unique", unique: true },
);
emailVerificationTokenSchema.index(
  { userId: 1, isUsed: 1 },
  { name: "idx_email_verify_user" },
);
emailVerificationTokenSchema.index(
  { expiresAt: 1 },
  { name: "idx_email_verify_expiry", expireAfterSeconds: 0 },
);

export default model<IEmailVerificationTokenData>(
  "EmailVerificationToken",
  emailVerificationTokenSchema,
);
