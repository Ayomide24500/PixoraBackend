import { Schema, Document, model, Types } from "mongoose";
import {
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  PayoutStatus,
} from "../../utils/enums";

export interface IBooking {
  bookingReference: string;
  customerId: Types.ObjectId; // ref -> User
  providerId: Types.ObjectId; // ref -> ProviderProfile
  categoryId: Types.ObjectId; // ref -> Category
  serviceId?: Types.ObjectId; // ref -> Service

  serviceDescription: string;
  jobDescription?: string;

  agreedPrice: number;
  currency: string;

  // Backend-controlled minor currency unit ledger snapshot (e.g. kobo)
  agreedPriceMinor: number;
  customerFeeMinor: number;
  customerTotalMinor: number;
  providerCommissionMinor: number;
  providerNetMinor: number;
  amountPaidMinor: number;
  amountSecuredMinor: number;
  amountHeldMinor: number;
  amountReleasedMinor: number;
  amountRefundedMinor: number;
  outstandingAmountMinor: number;

  eventDate: Date;
  eventTime?: string; // e.g. "14:00"
  durationHours?: number;

  locationText: string;

  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  bookingStatus: BookingStatus;
  payoutStatus: PayoutStatus;

  customerTermsAccepted: boolean;
  customerTermsAcceptedAt?: Date;
  termsVersion?: string;
  agreementSnapshot?: {
    version: string;
    text: string;
    priceMinor: number;
    commissionMinor: number;
    creatorShareMinor: number;
    customerAcceptedAt?: Date;
    providerAcceptedAt?: Date;
    revision: number;
  };
  providerAgreed: boolean;
  customerConfirmed: boolean;

  cancelledBy?: Types.ObjectId; // ref -> User (customer or provider's userId)
  cancellationReason?: string;
  completionRequestedAt?: Date;
  completedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

interface IBookingData extends IBooking, Document {}

// -------------------- MAIN SCHEMA --------------------

const bookingSchema = new Schema<IBookingData>(
  {
    bookingReference: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    providerId: {
      type: Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    serviceId: { type: Schema.Types.ObjectId, ref: "Service" },

    serviceDescription: { type: String, required: true },
    jobDescription: { type: String },

    agreedPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: "NGN" },

    agreedPriceMinor: { type: Number, required: true, min: 0, default: 0 },
    customerFeeMinor: { type: Number, required: true, min: 0, default: 0 },
    customerTotalMinor: { type: Number, required: true, min: 0, default: 0 },
    providerCommissionMinor: { type: Number, required: true, min: 0, default: 0 },
    providerNetMinor: { type: Number, required: true, min: 0, default: 0 },
    amountPaidMinor: { type: Number, required: true, min: 0, default: 0 },
    amountSecuredMinor: { type: Number, required: true, min: 0, default: 0 },
    amountHeldMinor: { type: Number, required: true, min: 0, default: 0 },
    amountReleasedMinor: { type: Number, required: true, min: 0, default: 0 },
    amountRefundedMinor: { type: Number, required: true, min: 0, default: 0 },
    outstandingAmountMinor: { type: Number, required: true, min: 0, default: 0 },

    eventDate: { type: Date, required: true },
    eventTime: { type: String },
    durationHours: { type: Number, min: 1, default: 2 },

    locationText: { type: String, required: true },

    paymentMethod: {
      type: String,
      enum: Object.values(PaymentMethod),
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.UNPAID,
    },
    bookingStatus: {
      type: String,
      enum: Object.values(BookingStatus),
      default: BookingStatus.PENDING,
    },
    payoutStatus: {
      type: String,
      enum: Object.values(PayoutStatus),
      default: PayoutStatus.NOT_REQUESTED,
    },

    customerTermsAccepted: { type: Boolean, default: false },
    customerTermsAcceptedAt: { type: Date },
    termsVersion: { type: String, default: "v1.0" },
    agreementSnapshot: {
      version: { type: String },
      text: { type: String },
      priceMinor: { type: Number, min: 0 },
      commissionMinor: { type: Number, min: 0 },
      creatorShareMinor: { type: Number, min: 0 },
      customerAcceptedAt: { type: Date },
      providerAcceptedAt: { type: Date },
      revision: { type: Number, min: 1 },
    },
    providerAgreed: { type: Boolean, default: false },
    customerConfirmed: { type: Boolean, default: false },

    cancelledBy: { type: Schema.Types.ObjectId, ref: "User" },
    cancellationReason: { type: String },
    completionRequestedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

bookingSchema.index(
  { bookingReference: 1 },
  { name: "idx_booking_reference_unique", unique: true },
);
bookingSchema.index(
  { customerId: 1, bookingStatus: 1 },
  { name: "idx_booking_customer_status" },
);
bookingSchema.index(
  { providerId: 1, bookingStatus: 1 },
  { name: "idx_booking_provider_status" },
);
bookingSchema.index({ eventDate: 1 }, { name: "idx_booking_event_date" });
bookingSchema.index(
  { providerId: 1, eventDate: 1 },
  { name: "idx_booking_provider_availability_check" },
);

export default model<IBookingData>("Booking", bookingSchema);
