import { Schema, Document, model, Types } from "mongoose";
import { VerificationStatus } from "../../utils/enums";

interface IGeoPoint {
  type: "Point";
  coordinates: [number, number]; // [longitude, latitude]
}

const geoPointSchema = new Schema<IGeoPoint>(
  {
    type: { type: String, enum: ["Point"], required: true },
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);

interface ISocialLinks {
  instagram?: string;
  tiktok?: string;
  youtube?: string;
  website?: string;
}

export interface IProviderProfile {
  userId: Types.ObjectId; // ref -> User

  businessName?: string;
  bio?: string;

  categoryIds: Types.ObjectId[]; // ref -> Category (a provider can span multiple)

  // location
  country: string;
  state: string;
  city: string;
  area?: string;
  geo?: IGeoPoint;

  // pricing
  priceRangeMin: number;
  priceRangeMax: number;
  currency: string;

  // equipment they own, if relevant to their listed services
  equipment: string[];

  socialLinks?: ISocialLinks;

  // availability
  availabilityDays: string[];
  blockedDates: string[];

  // reputation / discovery signals
  ratingAverage: number;
  ratingCount: number;
  completedJobsCount: number;
  responseTimeMinutes?: number;
  responseRatePercent: number;

  // provider identity verification (separate from email verification)
  verificationStatus: VerificationStatus;
  idDocumentType?: string;
  idDocumentUrl?: string;
  verificationSubmittedAt?: Date;
  verificationReviewedAt?: Date;
  verificationNotes?: string;

  // agreement record
  providerTermsAccepted: boolean;
  providerTermsVersion?: string;
  providerTermsAcceptedAt?: Date;

  isAcceptingBookings: boolean;
  isActive: boolean;

  createdAt: Date;
  updatedAt: Date;
}

interface IProviderProfileData extends IProviderProfile, Document {}

// -------------------- MAIN SCHEMA --------------------

const providerProfileSchema = new Schema<IProviderProfileData>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },

    businessName: { type: String, trim: true },
    bio: { type: String },

    categoryIds: [{ type: Schema.Types.ObjectId, ref: "Category" }],

    country: { type: String, required: true, default: "Nigeria" },
    state: { type: String, required: true, default: "Lagos" },
    city: { type: String, required: true, default: "Lagos" },
    area: { type: String, trim: true },
   
    geo: { type: geoPointSchema, default: undefined },

    priceRangeMin: { type: Number, required: true, min: 0, default: 0 },
    priceRangeMax: { type: Number, required: true, min: 0, default: 0 },
    currency: { type: String, required: true, default: "NGN" },

    equipment: [{ type: String, trim: true }],

    socialLinks: {
      instagram: { type: String, trim: true },
      tiktok: { type: String, trim: true },
      youtube: { type: String, trim: true },
      website: { type: String, trim: true },
    },

    availabilityDays: {
      type: [String],
      default: ["mon", "tue", "wed", "thu", "fri", "sat"],
    },
    blockedDates: { type: [String], default: [] },

    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0 },
    completedJobsCount: { type: Number, default: 0 },
    responseTimeMinutes: { type: Number, default: 30 },
    responseRatePercent: { type: Number, default: 100, min: 0, max: 100 },

    verificationStatus: {
      type: String,
      enum: Object.values(VerificationStatus),
      default: VerificationStatus.UNVERIFIED,
    },
    idDocumentType: { type: String, trim: true },
    idDocumentUrl: { type: String, trim: true },
    verificationSubmittedAt: { type: Date },
    verificationReviewedAt: { type: Date },
    verificationNotes: { type: String, trim: true },

    providerTermsAccepted: { type: Boolean, default: false },
    providerTermsVersion: { type: String },
    providerTermsAcceptedAt: { type: Date },

    isAcceptingBookings: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

providerProfileSchema.index(
  { userId: 1 },
  { name: "idx_provider_userId_unique", unique: true },
);
providerProfileSchema.index({ geo: "2dsphere" }, { name: "idx_provider_geo" });
providerProfileSchema.index(
  { categoryIds: 1, city: 1, state: 1 },
  { name: "idx_provider_category_location" },
);
providerProfileSchema.index(
  { priceRangeMin: 1, priceRangeMax: 1 },
  { name: "idx_provider_price_range" },
);
providerProfileSchema.index(
  { verificationStatus: 1, isActive: 1, isAcceptingBookings: 1 },
  { name: "idx_provider_status_flags" },
);
providerProfileSchema.index(
  { ratingAverage: -1, completedJobsCount: -1 },
  { name: "idx_provider_reputation" },
);

export default model<IProviderProfileData>(
  "ProviderProfile",
  providerProfileSchema,
);
