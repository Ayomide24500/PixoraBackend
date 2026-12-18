import { Router } from "express";
import { listMyDisputes, raiseDispute } from "../controller/disputeController";
import {
  protect,
  requireRole,
  requireVerifiedEmail,
} from "../../middlewares/authMiddleware";
import { UserRole } from "../../utils/enums";

const router = Router();

router
  .route("/")
  .get(protect, listMyDisputes)
  .post(
    protect,
    requireVerifiedEmail,
    requireRole(UserRole.CUSTOMER, UserRole.PROVIDER),
    raiseDispute,
  );

export default router;
