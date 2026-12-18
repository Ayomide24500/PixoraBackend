"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const reviewController_1 = require("../controller/reviewController");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const idValidationMiddleware_1 = require("../../middlewares/idValidationMiddleware");
const enums_1 = require("../../utils/enums");
const router = (0, express_1.Router)();
router
    .route("/")
    .post(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, (0, authMiddleware_1.requireRole)(enums_1.UserRole.CUSTOMER), reviewController_1.createReview);
router
    .route("/provider/:providerId")
    .get((0, idValidationMiddleware_1.validateObjectIdParam)("providerId"), reviewController_1.listProviderReviews);
exports.default = router;
