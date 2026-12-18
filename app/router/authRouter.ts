import { Router } from "express";
import {
  changePassword,
  forgotPassword,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  resendVerificationEmail,
  resetPassword,
  updateCurrentUserProfile,
  verifyEmail,
} from "../controller/authController";
import { protect } from "../../middlewares/authMiddleware";
import { authLimiter } from "../../middlewares/rateLimiters";
import { forgotPasswordLimiter } from "../../utils/restrictions";

const router = Router();

router.route("/register").post(authLimiter, registerUser);
router.route("/login").post(authLimiter, loginUser);
router.route("/logout").post(logoutUser);

router.route("/verify-email").post(authLimiter, verifyEmail);
router.route("/resend-verification").post(authLimiter, resendVerificationEmail);

router.route("/forgot-password").post(forgotPasswordLimiter, forgotPassword);
router.route("/reset-password").post(authLimiter, resetPassword);

router
  .route("/me")
  .get(protect, getCurrentUser)
  .patch(protect, updateCurrentUserProfile);
router.route("/change-password").patch(protect, changePassword);

export default router;
