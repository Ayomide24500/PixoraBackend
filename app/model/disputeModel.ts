import { Schema, Document, model, Types } from "mongoose";
import { DisputeStatus, UserRole } from "../../utils/enums";

export interface IDispute {
  bookingId: Types.ObjectId; // ref -> Booking
  bookingReference: string;
  raisedBy: Types.ObjectId; // ref -> User
  raisedByRole: UserRole;
  customerId: Types.ObjectId; // ref -> User
  providerId: Types.ObjectId; // ref -> ProviderProfile

  reason: string;
  description: string;
  evidenceUrls: string[];

  status: DisputeStatus;
  adminNotes?: string;
  resolvedBy?: Types.ObjectId;
  resolvedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

interface IDisputeData extends IDispute, Document {}

// -------------------- MAIN SCHEMA --------------------

const disputeSchema = new Schema<IDisputeData>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking", required: true },
    bookingReference: { type: String, required: true, trim: true },
    raisedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    raisedByRole: {
      type: String,
      enum: Object.values(UserRole),
      required: true,
    },
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    providerId: {
      type: Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
    },

    reason: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    evidenceUrls: { type: [String], default: [] },

    status: {
      type: String,
      enum: Object.values(DisputeStatus),
      default: DisputeStatus.OPEN,
    },
    adminNotes: { type: String, trim: true },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    resolvedAt: { type: Date },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

disputeSchema.index({ bookingId: 1 }, { name: "idx_dispute_booking" });
disputeSchema.index(
  { status: 1, createdAt: -1 },
  { name: "idx_dispute_status_created" },
);

export default model<IDisputeData>("Dispute", disputeSchema);
