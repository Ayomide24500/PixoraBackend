import { Router } from "express";
import {
  listFavorites,
  toggleFavorite,
} from "../controller/favoriteController";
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
  .get(protect, requireRole(UserRole.CUSTOMER), listFavorites);

router
  .route("/:providerId")
  .post(
    protect,
    requireVerifiedEmail,
    requireRole(UserRole.CUSTOMER),
    validateObjectIdParam("providerId"),
    toggleFavorite,
  );

export default router;
