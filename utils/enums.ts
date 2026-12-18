// -------------------- SHARED ENUMS --------------------
// Centralized so every model references the same literal values.

export enum UserRole {
  CUSTOMER = "customer",
  PROVIDER = "provider",
  ADMIN = "admin",
}

export enum VerificationStatus {
  UNVERIFIED = "unverified",
  PENDING = "pending",
  VERIFIED = "verified",
}

export enum MediaType {
  IMAGE = "image",
  VIDEO = "video",
}

export enum Http {
  Ok = 200,
  Created = 201,
  Bad = 404,
  Bad_Request = 400,
  Unauthorized = 401,
  Forbidden = 403,
  Conflict = 409,
  Server_Error = 500,
  Too_Many_Requests = 429,
}

export enum BookingStatus {
  PENDING = "pending", // customer sent request, awaiting provider response
  ACCEPTED = "accepted", // provider accepted, awaiting confirmation/payment
  CONFIRMED = "confirmed", // both sides locked in
  IN_PROGRESS = "in_progress",
  AWAITING_COMPLETION = "awaiting_completion", // provider marked done, awaiting customer confirmation
  COMPLETED = "completed",
  REJECTED = "rejected",
  CANCELLED = "cancelled",
  DISPUTED = "disputed",
}

export enum PaymentMethod {
  DIRECT = "direct", // customer pays provider outside Pixora
  PIXORA_SECURED = "pixora_secured", // legacy method; disabled pending approved arrangements
}

export enum PaymentStatus {
  UNPAID = "unpaid",
  AWAITING_CONFIRMATION = "awaiting_confirmation", // direct payment declared by customer
  PARTIALLY_PAID = "partially_paid",
  PAID = "paid",
  HELD = "held", // funds sitting with Pixora, not yet released
  RELEASED = "released",
  REFUNDED = "refunded",
}

export enum DisputeStatus {
  OPEN = "open",
  UNDER_REVIEW = "under_review",
  RESOLVED_REFUND = "resolved_refund",
  RESOLVED_RELEASE = "resolved_release",
  DISMISSED = "dismissed",
}

export enum NotificationType {
  BOOKING_REQUEST = "booking_request",
  BOOKING_ACCEPTED = "booking_accepted",
  BOOKING_REJECTED = "booking_rejected",
  BOOKING_CONFIRMED = "booking_confirmed",
  BOOKING_CANCELLED = "booking_cancelled",
  BOOKING_COMPLETION_REQUESTED = "booking_completion_requested",
  BOOKING_COMPLETED = "booking_completed",
  PAYMENT_CONFIRMED = "payment_confirmed",
  PAYMENT_STATUS_CHANGED = "payment_status_changed",
  NEW_MESSAGE = "new_message",
  DISPUTE_OPENED = "dispute_opened",
  DISPUTE_UPDATED = "dispute_updated",
  REVIEW_RECEIVED = "review_received",
  VERIFICATION_UPDATED = "verification_updated",
  PAYOUT_UPDATED = "payout_updated",
  SYSTEM = "system",
}

export enum TransactionType {
  DIRECT_DECLARED = "direct_declared",
  SECURED_PAYMENT = "secured_payment",
  CUSTOMER_PLATFORM_FEE = "customer_platform_fee",
  PROVIDER_COMMISSION = "provider_commission",
  PAYOUT_REQUEST = "payout_request",
  PAYOUT_RELEASE = "payout_release",
  REFUND = "refund",
}

export enum TransactionStatus {
  PENDING = "pending",
  INITIATED = "initiated",
  SUCCEEDED = "succeeded",
  HELD = "held",
  RELEASED = "released",
  REFUNDED = "refunded",
  FAILED = "failed",
  CANCELLED = "cancelled",
}

export enum PayoutStatus {
  NOT_REQUESTED = "not_requested",
  REQUESTED = "requested",
  APPROVED = "approved",
  PAID = "paid",
  REJECTED = "rejected",
}

export enum ModerationFlagType {
  OFF_PLATFORM_CONTACT = "off_platform_contact",
  OFF_PLATFORM_PAYMENT = "off_platform_payment",
  BOOKING_BYPASS_ATTEMPT = "booking_bypass_attempt",
}
