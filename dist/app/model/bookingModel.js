"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const enums_1 = require("../../utils/enums");
// -------------------- MAIN SCHEMA --------------------
const bookingSchema = new mongoose_1.Schema({
    bookingReference: {
        type: String,
        required: true,
        trim: true,
        uppercase: true,
    },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    providerId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "ProviderProfile",
        required: true,
    },
    categoryId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Category",
        required: true,
    },
    serviceId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Service" },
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
        enum: Object.values(enums_1.PaymentMethod),
        required: true,
    },
    paymentStatus: {
        type: String,
        enum: Object.values(enums_1.PaymentStatus),
        default: enums_1.PaymentStatus.UNPAID,
    },
    bookingStatus: {
        type: String,
        enum: Object.values(enums_1.BookingStatus),
        default: enums_1.BookingStatus.PENDING,
    },
    payoutStatus: {
        type: String,
        enum: Object.values(enums_1.PayoutStatus),
        default: enums_1.PayoutStatus.NOT_REQUESTED,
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
    cancelledBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    cancellationReason: { type: String },
    completionRequestedAt: { type: Date },
    completedAt: { type: Date },
}, { timestamps: true });
// -------------------- INDEXES --------------------
bookingSchema.index({ bookingReference: 1 }, { name: "idx_booking_reference_unique", unique: true });
bookingSchema.index({ customerId: 1, bookingStatus: 1 }, { name: "idx_booking_customer_status" });
bookingSchema.index({ providerId: 1, bookingStatus: 1 }, { name: "idx_booking_provider_status" });
bookingSchema.index({ eventDate: 1 }, { name: "idx_booking_event_date" });
bookingSchema.index({ providerId: 1, eventDate: 1 }, { name: "idx_booking_provider_availability_check" });
exports.default = (0, mongoose_1.model)("Booking", bookingSchema);
