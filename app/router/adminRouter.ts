import { Router } from "express";
import {
  authorizeSecuredRelease,
  deleteAdminPortfolioItem,
  deleteAdminReview,
  getPlatformAnalytics,
  listAdminDisputes,
  listAdminInquiries,
  listAdminPortfolios,
  listAdminProviders,
  listAdminReviews,
  listAdminUsers,
  listModerationEvents,
  resolveDispute,
  reviewProviderVerification,
  updateModerationEvent,
  updateUserSuspension,
} from "../controller/adminController";
import { protect, requireRole } from "../../middlewares/authMiddleware";
import {
  validateObjectId,
  validateObjectIdParam,
} from "../../middlewares/idValidationMiddleware";
import { UserRole } from "../../utils/enums";

const router = Router();

const securedReleaseUnavailable = (
  _req: import("express").Request,
  res: import("express").Response,
): void => {
  res.status(503).json({
    success: false,
    status: 503,
    message:
      "Pixora cannot release funds without an approved payment provider and legal arrangement.",
  });
};

router.use(protect as any, requireRole(UserRole.ADMIN) as any);

router.route("/analytics").get(getPlatformAnalytics);
router.route("/users").get(listAdminUsers);
router
  .route("/users/:id/suspension")
  .patch(validateObjectId, updateUserSuspension);

router.route("/providers").get(listAdminProviders);
router
  .route("/providers/:id/verification")
  .patch(validateObjectId, reviewProviderVerification);

router.route("/portfolios").get(listAdminPortfolios);
router
  .route("/portfolios/:id")
  .delete(validateObjectId, deleteAdminPortfolioItem);

router.route("/reviews").get(listAdminReviews);
router.route("/reviews/:id").delete(validateObjectId, deleteAdminReview);

router.route("/disputes").get(listAdminDisputes);
router.route("/disputes/:id").patch(validateObjectId, resolveDispute);

router.route("/moderation-events").get(listModerationEvents);
router
  .route("/moderation-events/:id")
  .patch(validateObjectId, updateModerationEvent);

router.route("/inquiries").get(listAdminInquiries);

router
  .route("/payments/:bookingId/release")
  .post(validateObjectIdParam("bookingId"), securedReleaseUnavailable, authorizeSecuredRelease);

export default router;
