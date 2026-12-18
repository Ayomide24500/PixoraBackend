import { Router } from "express";
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../controller/notificationController";
import { protect } from "../../middlewares/authMiddleware";
import { validateObjectId } from "../../middlewares/idValidationMiddleware";

const router = Router();

router.route("/").get(protect, listMyNotifications);
router.route("/read-all").patch(protect, markAllNotificationsRead);
router
  .route("/:id/read")
  .patch(protect, validateObjectId, markNotificationRead);

export default router;
