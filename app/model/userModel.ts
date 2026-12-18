import { Schema, Document, model } from "mongoose";
import { UserRole } from "../../utils/enums";

export interface IUser {
  fullName: string;
  email: string;
  phone?: string;
  passwordHash: string;

  role: UserRole;

  avatarUrl?: string;
  location?: string;
  preferredCategories?: string[];
  budgetPreference?: string;

  isEmailVerified: boolean;
  emailVerifiedAt?: Date;
  isPhoneVerified: boolean;
  isActive: boolean;
  isSuspended: boolean;
  suspensionReason?: string;

  lastLoginAt?: Date;
  passwordChangedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

interface IUserData extends IUser, Document {}

// -------------------- MAIN SCHEMA --------------------

const userSchema = new Schema<IUserData>(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: undefined },
    passwordHash: { type: String, required: true },

    role: {
      type: String,
      enum: Object.values(UserRole),
      required: true,
      index: true,
    },

    avatarUrl: { type: String },
    location: { type: String, trim: true },
    preferredCategories: [{ type: String, trim: true }],
    budgetPreference: { type: String, trim: true },

    isEmailVerified: { type: Boolean, default: false },
    emailVerifiedAt: { type: Date },
    isPhoneVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    isSuspended: { type: Boolean, default: false },
    suspensionReason: { type: String, trim: true },

    lastLoginAt: { type: Date },
    passwordChangedAt: { type: Date },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

userSchema.index({ email: 1 }, { name: "idx_user_email_unique", unique: true });
userSchema.index(
  { phone: 1 },
  { name: "idx_user_phone_unique", unique: true, sparse: true },
);
userSchema.index({ role: 1, isActive: 1 }, { name: "idx_user_role_active" });

export default model<IUserData>("User", userSchema);
