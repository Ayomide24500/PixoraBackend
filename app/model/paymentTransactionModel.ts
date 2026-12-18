import { Schema, Document, model, Types } from "mongoose";
import {
  PaymentMethod,
  TransactionStatus,
  TransactionType,
} from "../../utils/enums";

export interface IPaymentTransaction {
  bookingId: Types.ObjectId;
  bookingReference: string;
  customerId: Types.ObjectId;
  providerId: Types.ObjectId; // ref -> ProviderProfile

  paymentMethod: PaymentMethod;
  type: TransactionType;
  status: TransactionStatus;

  currency: string;
  amountMinor: number; // integer minor units (kobo)
  serviceAmountMinor: number;
  customerFeeMinor: number;
  providerCommissionMinor: number;

  milestoneLabel?: string;
  milestoneIndex?: number;
  releaseConditions?: string;
  cancellationConditions?: string;
  refundConditions?: string;

  providerReference?: string; // e.g., Paystack reference
  idempotencyKey?: string;
  declaredBy?: Types.ObjectId;
  confirmedBy?: Types.ObjectId;
  notes?: string;

  verifiedAt?: Date;
  releasedAt?: Date;
  refundedAt?: Date;
  metadata?: Record<string, any>;

  createdAt: Date;
  updatedAt: Date;
}

interface IPaymentTransactionData extends IPaymentTransaction, Document {}

// -------------------- MAIN SCHEMA --------------------

const paymentTransactionSchema = new Schema<IPaymentTransactionData>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking", required: true },
    bookingReference: { type: String, required: true, trim: true },
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    providerId: {
      type: Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
    },

    paymentMethod: {
      type: String,
      enum: Object.values(PaymentMethod),
      required: true,
    },
    type: {
      type: String,
      enum: Object.values(TransactionType),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(TransactionStatus),
      default: TransactionStatus.PENDING,
    },

    currency: { type: String, required: true, default: "NGN" },
    amountMinor: { type: Number, required: true, min: 0 },
    serviceAmountMinor: { type: Number, default: 0, min: 0 },
    customerFeeMinor: { type: Number, default: 0, min: 0 },
    providerCommissionMinor: { type: Number, default: 0, min: 0 },

    milestoneLabel: { type: String, trim: true },
    milestoneIndex: { type: Number, min: 1 },
    releaseConditions: { type: String, trim: true },
    cancellationConditions: { type: String, trim: true },
    refundConditions: { type: String, trim: true },

    providerReference: { type: String, trim: true },
    idempotencyKey: { type: String, trim: true },
    declaredBy: { type: Schema.Types.ObjectId, ref: "User" },
    confirmedBy: { type: Schema.Types.ObjectId, ref: "User" },
    notes: { type: String, trim: true },

    verifiedAt: { type: Date },
    releasedAt: { type: Date },
    refundedAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

paymentTransactionSchema.index(
  { bookingId: 1, createdAt: -1 },
  { name: "idx_tx_booking_created" },
);
paymentTransactionSchema.index(
  { customerId: 1, createdAt: -1 },
  { name: "idx_tx_customer_created" },
);
paymentTransactionSchema.index(
  { providerId: 1, createdAt: -1 },
  { name: "idx_tx_provider_created" },
);
paymentTransactionSchema.index(
  { providerReference: 1 },
  { name: "idx_tx_provider_ref_unique", unique: true, sparse: true },
);
paymentTransactionSchema.index(
  { idempotencyKey: 1 },
  { name: "idx_tx_idempotency_unique", unique: true, sparse: true },
);

export default model<IPaymentTransactionData>(
  "PaymentTransaction",
  paymentTransactionSchema,
);
