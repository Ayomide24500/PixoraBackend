import { Router } from "express";
import {
  cancelBooking,
  confirmBookingAgreement,
  confirmBookingCompletion,
  createBooking,
  getBookingById,
  listBookings,
  requestBookingCompletion,
  respondToBooking,
  startBookingWork,
} from "../controller/bookingController";
import {
  protect,
  requireRole,
  requireVerifiedEmail,
} from "../../middlewares/authMiddleware";
import { validateObjectId } from "../../middlewares/idValidationMiddleware";
import { UserRole } from "../../utils/enums";

const router = Router();

router
  .route("/")
  .get(protect, listBookings)
  .post(
    protect,
    requireVerifiedEmail,
    requireRole(UserRole.CUSTOMER),
    createBooking,
  );

router.route("/:id").get(protect, validateObjectId, getBookingById);

router
  .route("/:id/respond")
  .patch(
    protect,
    requireVerifiedEmail,
    requireRole(UserRole.PROVIDER),
    validateObjectId,
    respondToBooking,
  );

router
  .route("/:id/confirm")
  .patch(protect, requireVerifiedEmail, validateObjectId, confirmBookingAgreement);

router
  .route("/:id/start")
  .patch(
    protect,
    requireVerifiedEmail,
    requireRole(UserRole.PROVIDER),
    validateObjectId,
    startBookingWork,
  );

router
  .route("/:id/request-completion")
  .patch(
    protect,
    requireVerifiedEmail,
    requireRole(UserRole.PROVIDER),
    validateObjectId,
    requestBookingCompletion,
  );

router
  .route("/:id/confirm-completion")
  .patch(
    protect,
    requireVerifiedEmail,
    requireRole(UserRole.CUSTOMER),
    validateObjectId,
    confirmBookingCompletion,
  );

router
  .route("/:id/cancel")
  .patch(protect, requireVerifiedEmail, validateObjectId, cancelBooking);

export default router;
