import { Router } from "express";
import {
  addPortfolioItem,
  createProviderService,
  deletePortfolioItem,
  deleteProviderService,
  discoverProviders,
  getMyProviderProfile,
  getProviderById,
  submitProviderVerification,
  updateProviderService,
  upsertMyProviderProfile,
} from "../controller/providerController";
import {
  optionalAuth,
  protect,
  requireRole,
} from "../../middlewares/authMiddleware";
import {
  validateObjectId,
  validateObjectIdParam,
} from "../../middlewares/idValidationMiddleware";
import { UserRole } from "../../utils/enums";
import {
  uploadPortfolioMedia,
  uploadVerificationDoc,
} from "../../utils/multer";

const router = Router();

router.route("/").get(optionalAuth, discoverProviders);

router
  .route("/me/profile")
  .get(protect, requireRole(UserRole.PROVIDER), getMyProviderProfile)
  .put(protect, requireRole(UserRole.PROVIDER), upsertMyProviderProfile);

router
  .route("/me/verification")
  .post(
    protect,
    requireRole(UserRole.PROVIDER),
    uploadVerificationDoc.single("document"),
    submitProviderVerification,
  );

router
  .route("/me/services")
  .post(protect, requireRole(UserRole.PROVIDER), createProviderService);

router
  .route("/me/services/:serviceId")
  .patch(
    protect,
    requireRole(UserRole.PROVIDER),
    validateObjectIdParam("serviceId"),
    updateProviderService,
  )
  .delete(
    protect,
    requireRole(UserRole.PROVIDER),
    validateObjectIdParam("serviceId"),
    deleteProviderService,
  );

router
  .route("/me/portfolio")
  .post(
    protect,
    requireRole(UserRole.PROVIDER),
    uploadPortfolioMedia.single("media"),
    addPortfolioItem,
  );

router
  .route("/me/portfolio/:itemId")
  .delete(
    protect,
    requireRole(UserRole.PROVIDER),
    validateObjectIdParam("itemId"),
    deletePortfolioItem,
  );

router.route("/:id").get(optionalAuth, validateObjectId, getProviderById);

export default router;
