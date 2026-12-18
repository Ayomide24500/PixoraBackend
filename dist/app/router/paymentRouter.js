"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const paymentController_1 = require("../controller/paymentController");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const idValidationMiddleware_1 = require("../../middlewares/idValidationMiddleware");
const enums_1 = require("../../utils/enums");
const router = (0, express_1.Router)();
const securedPaymentsUnavailable = (_req, res) => {
    res.status(503).json({
        success: false,
        status: 503,
        configured: false,
        message: "Pixora-secured payment processing and provider payouts are unavailable pending approved payment and legal arrangements.",
    });
};
router.route("/config").get(paymentController_1.getPaymentConfigurationStatus);
router.route("/transactions").get(authMiddleware_1.protect, paymentController_1.listTransactions);
router
    .route("/:bookingId/direct/declare")
    .post(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, (0, authMiddleware_1.requireRole)(enums_1.UserRole.CUSTOMER), (0, idValidationMiddleware_1.validateObjectIdParam)("bookingId"), paymentController_1.declareDirectPayment);
router
    .route("/:bookingId/direct/confirm")
    .post(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER, enums_1.UserRole.ADMIN), (0, idValidationMiddleware_1.validateObjectIdParam)("bookingId"), paymentController_1.confirmDirectPayment);
router
    .route("/:bookingId/secured/initialize")
    .post(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.CUSTOMER), (0, idValidationMiddleware_1.validateObjectIdParam)("bookingId"), securedPaymentsUnavailable, paymentController_1.initializeSecuredPayment);
router
    .route("/secured/verify/:reference")
    .get(authMiddleware_1.protect, securedPaymentsUnavailable, paymentController_1.verifySecuredPayment);
router
    .route("/webhook/paystack")
    .post(securedPaymentsUnavailable, paymentController_1.handlePaystackWebhook);
router
    .route("/:bookingId/request-payout")
    .post(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), (0, idValidationMiddleware_1.validateObjectIdParam)("bookingId"), securedPaymentsUnavailable, paymentController_1.requestBookingPayout);
exports.default = router;
