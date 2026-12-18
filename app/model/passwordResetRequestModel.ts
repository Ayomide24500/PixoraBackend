import { Schema, Document, model, Types } from "mongoose";

export interface IPasswordResetRequest {
  userId: Types.ObjectId;
  email: string;
  tokenHash: string;
  expiresAt: Date;
  isUsed: boolean;
  usedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface IPasswordResetRequestData extends IPasswordResetRequest, Document {}

// -------------------- MAIN SCHEMA --------------------

const passwordResetRequestSchema = new Schema<IPasswordResetRequestData>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    isUsed: { type: Boolean, default: false },
    usedAt: { type: Date },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

passwordResetRequestSchema.index(
  { tokenHash: 1 },
  { name: "idx_password_reset_token_hash_unique", unique: true },
);
passwordResetRequestSchema.index(
  { userId: 1, isUsed: 1 },
  { name: "idx_password_reset_user" },
);
passwordResetRequestSchema.index(
  { expiresAt: 1 },
  { name: "idx_password_reset_expiry", expireAfterSeconds: 0 },
);

export default model<IPasswordResetRequestData>(
  "PasswordResetRequest",
  passwordResetRequestSchema,
);
