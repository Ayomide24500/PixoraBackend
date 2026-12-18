import { Router } from "express";
import {
  createReview,
  listProviderReviews,
} from "../controller/reviewController";
import {
  protect,
  requireRole,
  requireVerifiedEmail,
} from "../../middlewares/authMiddleware";
import { validateObjectIdParam } from "../../middlewares/idValidationMiddleware";
import { UserRole } from "../../utils/enums";

const router = Router();

router
  .route("/")
  .post(
    protect,
    requireVerifiedEmail,
    requireRole(UserRole.CUSTOMER),
    createReview,
  );

router
  .route("/provider/:providerId")
  .get(validateObjectIdParam("providerId"), listProviderReviews);

export default router;
