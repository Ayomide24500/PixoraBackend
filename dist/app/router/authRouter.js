"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authController_1 = require("../controller/authController");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const rateLimiters_1 = require("../../middlewares/rateLimiters");
const restrictions_1 = require("../../utils/restrictions");
const router = (0, express_1.Router)();
router.route("/register").post(rateLimiters_1.authLimiter, authController_1.registerUser);
router.route("/login").post(rateLimiters_1.authLimiter, authController_1.loginUser);
router.route("/logout").post(authController_1.logoutUser);
router.route("/verify-email").post(rateLimiters_1.authLimiter, authController_1.verifyEmail);
router.route("/resend-verification").post(rateLimiters_1.authLimiter, authController_1.resendVerificationEmail);
router.route("/forgot-password").post(restrictions_1.forgotPasswordLimiter, authController_1.forgotPassword);
router.route("/reset-password").post(rateLimiters_1.authLimiter, authController_1.resetPassword);
router
    .route("/me")
    .get(authMiddleware_1.protect, authController_1.getCurrentUser)
    .patch(authMiddleware_1.protect, authController_1.updateCurrentUserProfile);
router.route("/change-password").patch(authMiddleware_1.protect, authController_1.changePassword);
exports.default = router;
