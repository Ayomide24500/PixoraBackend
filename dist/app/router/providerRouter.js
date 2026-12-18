"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const providerController_1 = require("../controller/providerController");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const idValidationMiddleware_1 = require("../../middlewares/idValidationMiddleware");
const enums_1 = require("../../utils/enums");
const multer_1 = require("../../utils/multer");
const router = (0, express_1.Router)();
router.route("/").get(authMiddleware_1.optionalAuth, providerController_1.discoverProviders);
router
    .route("/me/profile")
    .get(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), providerController_1.getMyProviderProfile)
    .put(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), providerController_1.upsertMyProviderProfile);
router
    .route("/me/verification")
    .post(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), multer_1.uploadVerificationDoc.single("document"), providerController_1.submitProviderVerification);
router
    .route("/me/services")
    .post(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), providerController_1.createProviderService);
router
    .route("/me/services/:serviceId")
    .patch(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), (0, idValidationMiddleware_1.validateObjectIdParam)("serviceId"), providerController_1.updateProviderService)
    .delete(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), (0, idValidationMiddleware_1.validateObjectIdParam)("serviceId"), providerController_1.deleteProviderService);
router
    .route("/me/portfolio")
    .post(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), multer_1.uploadPortfolioMedia.single("media"), providerController_1.addPortfolioItem);
router
    .route("/me/portfolio/:itemId")
    .delete(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), (0, idValidationMiddleware_1.validateObjectIdParam)("itemId"), providerController_1.deletePortfolioItem);
router.route("/:id").get(authMiddleware_1.optionalAuth, idValidationMiddleware_1.validateObjectId, providerController_1.getProviderById);
exports.default = router;
