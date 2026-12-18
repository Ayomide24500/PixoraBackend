import { Router } from "express";
import {
  confirmDirectPayment,
  declareDirectPayment,
  getPaymentConfigurationStatus,
  handlePaystackWebhook,
  initializeSecuredPayment,
  listTransactions,
  requestBookingPayout,
  verifySecuredPayment,
} from "../controller/paymentController";
import {
  protect,
  requireRole,
  requireVerifiedEmail,
} from "../../middlewares/authMiddleware";
import { validateObjectIdParam } from "../../middlewares/idValidationMiddleware";
import { UserRole } from "../../utils/enums";

const router = Router();

const securedPaymentsUnavailable = (
  _req: import("express").Request,
  res: import("express").Response,
): void => {
  res.status(503).json({
    success: false,
    status: 503,
    configured: false,
    message:
      "Pixora-secured payment processing and provider payouts are unavailable pending approved payment and legal arrangements.",
  });
};

router.route("/config").get(getPaymentConfigurationStatus);
router.route("/transactions").get(protect, listTransactions);

router
  .route("/:bookingId/direct/declare")
  .post(
    protect,
    requireVerifiedEmail,
    requireRole(UserRole.CUSTOMER),
    validateObjectIdParam("bookingId"),
    declareDirectPayment,
  );

router
  .route("/:bookingId/direct/confirm")
  .post(
    protect,
    requireVerifiedEmail,
    requireRole(UserRole.PROVIDER, UserRole.ADMIN),
    validateObjectIdParam("bookingId"),
    confirmDirectPayment,
  );

router
  .route("/:bookingId/secured/initialize")
  .post(
    protect,
    requireRole(UserRole.CUSTOMER),
    validateObjectIdParam("bookingId"),
    securedPaymentsUnavailable,
    initializeSecuredPayment,
  );

router
  .route("/secured/verify/:reference")
  .get(protect, securedPaymentsUnavailable, verifySecuredPayment);

router
  .route("/webhook/paystack")
  .post(securedPaymentsUnavailable, handlePaystackWebhook);

router
  .route("/:bookingId/request-payout")
  .post(
    protect,
    requireRole(UserRole.PROVIDER),
    validateObjectIdParam("bookingId"),
    securedPaymentsUnavailable,
    requestBookingPayout,
  );

export default router;
