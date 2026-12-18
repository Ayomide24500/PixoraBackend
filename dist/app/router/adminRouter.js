"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const adminController_1 = require("../controller/adminController");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const idValidationMiddleware_1 = require("../../middlewares/idValidationMiddleware");
const enums_1 = require("../../utils/enums");
const router = (0, express_1.Router)();
const securedReleaseUnavailable = (_req, res) => {
    res.status(503).json({
        success: false,
        status: 503,
        message: "Pixora cannot release funds without an approved payment provider and legal arrangement.",
    });
};
router.use(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.ADMIN));
router.route("/analytics").get(adminController_1.getPlatformAnalytics);
router.route("/users").get(adminController_1.listAdminUsers);
router
    .route("/users/:id/suspension")
    .patch(idValidationMiddleware_1.validateObjectId, adminController_1.updateUserSuspension);
router.route("/providers").get(adminController_1.listAdminProviders);
router
    .route("/providers/:id/verification")
    .patch(idValidationMiddleware_1.validateObjectId, adminController_1.reviewProviderVerification);
router.route("/portfolios").get(adminController_1.listAdminPortfolios);
router
    .route("/portfolios/:id")
    .delete(idValidationMiddleware_1.validateObjectId, adminController_1.deleteAdminPortfolioItem);
router.route("/reviews").get(adminController_1.listAdminReviews);
router.route("/reviews/:id").delete(idValidationMiddleware_1.validateObjectId, adminController_1.deleteAdminReview);
router.route("/disputes").get(adminController_1.listAdminDisputes);
router.route("/disputes/:id").patch(idValidationMiddleware_1.validateObjectId, adminController_1.resolveDispute);
router.route("/moderation-events").get(adminController_1.listModerationEvents);
router
    .route("/moderation-events/:id")
    .patch(idValidationMiddleware_1.validateObjectId, adminController_1.updateModerationEvent);
router.route("/inquiries").get(adminController_1.listAdminInquiries);
router
    .route("/payments/:bookingId/release")
    .post((0, idValidationMiddleware_1.validateObjectIdParam)("bookingId"), securedReleaseUnavailable, adminController_1.authorizeSecuredRelease);
exports.default = router;
