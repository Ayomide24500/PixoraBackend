"use strict";
// -------------------- SHARED ENUMS --------------------
// Centralized so every model references the same literal values.
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModerationFlagType = exports.PayoutStatus = exports.TransactionStatus = exports.TransactionType = exports.NotificationType = exports.DisputeStatus = exports.PaymentStatus = exports.PaymentMethod = exports.BookingStatus = exports.Http = exports.MediaType = exports.VerificationStatus = exports.UserRole = void 0;
var UserRole;
(function (UserRole) {
    UserRole["CUSTOMER"] = "customer";
    UserRole["PROVIDER"] = "provider";
    UserRole["ADMIN"] = "admin";
})(UserRole || (exports.UserRole = UserRole = {}));
var VerificationStatus;
(function (VerificationStatus) {
    VerificationStatus["UNVERIFIED"] = "unverified";
    VerificationStatus["PENDING"] = "pending";
    VerificationStatus["VERIFIED"] = "verified";
})(VerificationStatus || (exports.VerificationStatus = VerificationStatus = {}));
var MediaType;
(function (MediaType) {
    MediaType["IMAGE"] = "image";
    MediaType["VIDEO"] = "video";
})(MediaType || (exports.MediaType = MediaType = {}));
var Http;
(function (Http) {
    Http[Http["Ok"] = 200] = "Ok";
    Http[Http["Created"] = 201] = "Created";
    Http[Http["Bad"] = 404] = "Bad";
    Http[Http["Bad_Request"] = 400] = "Bad_Request";
    Http[Http["Unauthorized"] = 401] = "Unauthorized";
    Http[Http["Forbidden"] = 403] = "Forbidden";
    Http[Http["Conflict"] = 409] = "Conflict";
    Http[Http["Server_Error"] = 500] = "Server_Error";
    Http[Http["Too_Many_Requests"] = 429] = "Too_Many_Requests";
})(Http || (exports.Http = Http = {}));
var BookingStatus;
(function (BookingStatus) {
    BookingStatus["PENDING"] = "pending";
    BookingStatus["ACCEPTED"] = "accepted";
    BookingStatus["CONFIRMED"] = "confirmed";
    BookingStatus["IN_PROGRESS"] = "in_progress";
    BookingStatus["AWAITING_COMPLETION"] = "awaiting_completion";
    BookingStatus["COMPLETED"] = "completed";
    BookingStatus["REJECTED"] = "rejected";
    BookingStatus["CANCELLED"] = "cancelled";
    BookingStatus["DISPUTED"] = "disputed";
})(BookingStatus || (exports.BookingStatus = BookingStatus = {}));
var PaymentMethod;
(function (PaymentMethod) {
    PaymentMethod["DIRECT"] = "direct";
    PaymentMethod["PIXORA_SECURED"] = "pixora_secured";
})(PaymentMethod || (exports.PaymentMethod = PaymentMethod = {}));
var PaymentStatus;
(function (PaymentStatus) {
    PaymentStatus["UNPAID"] = "unpaid";
    PaymentStatus["AWAITING_CONFIRMATION"] = "awaiting_confirmation";
    PaymentStatus["PARTIALLY_PAID"] = "partially_paid";
    PaymentStatus["PAID"] = "paid";
    PaymentStatus["HELD"] = "held";
    PaymentStatus["RELEASED"] = "released";
    PaymentStatus["REFUNDED"] = "refunded";
})(PaymentStatus || (exports.PaymentStatus = PaymentStatus = {}));
var DisputeStatus;
(function (DisputeStatus) {
    DisputeStatus["OPEN"] = "open";
    DisputeStatus["UNDER_REVIEW"] = "under_review";
    DisputeStatus["RESOLVED_REFUND"] = "resolved_refund";
    DisputeStatus["RESOLVED_RELEASE"] = "resolved_release";
    DisputeStatus["DISMISSED"] = "dismissed";
})(DisputeStatus || (exports.DisputeStatus = DisputeStatus = {}));
var NotificationType;
(function (NotificationType) {
    NotificationType["BOOKING_REQUEST"] = "booking_request";
    NotificationType["BOOKING_ACCEPTED"] = "booking_accepted";
    NotificationType["BOOKING_REJECTED"] = "booking_rejected";
    NotificationType["BOOKING_CONFIRMED"] = "booking_confirmed";
    NotificationType["BOOKING_CANCELLED"] = "booking_cancelled";
    NotificationType["BOOKING_COMPLETION_REQUESTED"] = "booking_completion_requested";
    NotificationType["BOOKING_COMPLETED"] = "booking_completed";
    NotificationType["PAYMENT_CONFIRMED"] = "payment_confirmed";
    NotificationType["PAYMENT_STATUS_CHANGED"] = "payment_status_changed";
    NotificationType["NEW_MESSAGE"] = "new_message";
    NotificationType["DISPUTE_OPENED"] = "dispute_opened";
    NotificationType["DISPUTE_UPDATED"] = "dispute_updated";
    NotificationType["REVIEW_RECEIVED"] = "review_received";
    NotificationType["VERIFICATION_UPDATED"] = "verification_updated";
    NotificationType["PAYOUT_UPDATED"] = "payout_updated";
    NotificationType["SYSTEM"] = "system";
})(NotificationType || (exports.NotificationType = NotificationType = {}));
var TransactionType;
(function (TransactionType) {
    TransactionType["DIRECT_DECLARED"] = "direct_declared";
    TransactionType["SECURED_PAYMENT"] = "secured_payment";
    TransactionType["CUSTOMER_PLATFORM_FEE"] = "customer_platform_fee";
    TransactionType["PROVIDER_COMMISSION"] = "provider_commission";
    TransactionType["PAYOUT_REQUEST"] = "payout_request";
    TransactionType["PAYOUT_RELEASE"] = "payout_release";
    TransactionType["REFUND"] = "refund";
})(TransactionType || (exports.TransactionType = TransactionType = {}));
var TransactionStatus;
(function (TransactionStatus) {
    TransactionStatus["PENDING"] = "pending";
    TransactionStatus["INITIATED"] = "initiated";
    TransactionStatus["SUCCEEDED"] = "succeeded";
    TransactionStatus["HELD"] = "held";
    TransactionStatus["RELEASED"] = "released";
    TransactionStatus["REFUNDED"] = "refunded";
    TransactionStatus["FAILED"] = "failed";
    TransactionStatus["CANCELLED"] = "cancelled";
})(TransactionStatus || (exports.TransactionStatus = TransactionStatus = {}));
var PayoutStatus;
(function (PayoutStatus) {
    PayoutStatus["NOT_REQUESTED"] = "not_requested";
    PayoutStatus["REQUESTED"] = "requested";
    PayoutStatus["APPROVED"] = "approved";
    PayoutStatus["PAID"] = "paid";
    PayoutStatus["REJECTED"] = "rejected";
})(PayoutStatus || (exports.PayoutStatus = PayoutStatus = {}));
var ModerationFlagType;
(function (ModerationFlagType) {
    ModerationFlagType["OFF_PLATFORM_CONTACT"] = "off_platform_contact";
    ModerationFlagType["OFF_PLATFORM_PAYMENT"] = "off_platform_payment";
    ModerationFlagType["BOOKING_BYPASS_ATTEMPT"] = "booking_bypass_attempt";
})(ModerationFlagType || (exports.ModerationFlagType = ModerationFlagType = {}));
