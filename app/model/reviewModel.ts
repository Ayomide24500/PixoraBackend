import { Schema, Document, model, Types } from "mongoose";

export interface IReview {
  bookingId: Types.ObjectId; // ref -> Booking (one review per completed booking)
  customerId: Types.ObjectId; // ref -> User
  providerId: Types.ObjectId; // ref -> ProviderProfile

  overallRating: number; // 1-5
  qualityRating?: number;
  communicationRating?: number;
  professionalismRating?: number;
  timelinessRating?: number;
  valueRating?: number;

  comment?: string;
  isVerifiedTransaction: boolean; // true if tied to a completed, paid booking

  createdAt: Date;
  updatedAt: Date;
}

interface IReviewData extends IReview, Document {}

// -------------------- MAIN SCHEMA --------------------

const reviewSchema = new Schema<IReviewData>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking", required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    providerId: {
      type: Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
    },

    overallRating: { type: Number, required: true, min: 1, max: 5 },
    qualityRating: { type: Number, min: 1, max: 5 },
    communicationRating: { type: Number, min: 1, max: 5 },
    professionalismRating: { type: Number, min: 1, max: 5 },
    timelinessRating: { type: Number, min: 1, max: 5 },
    valueRating: { type: Number, min: 1, max: 5 },

    comment: { type: String },
    isVerifiedTransaction: { type: Boolean, default: true },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

reviewSchema.index(
  { bookingId: 1 },
  { name: "idx_review_booking_unique", unique: true },
);
reviewSchema.index({ providerId: 1 }, { name: "idx_review_provider" });
reviewSchema.index({ customerId: 1 }, { name: "idx_review_customer" });

export default model<IReviewData>("Review", reviewSchema);
