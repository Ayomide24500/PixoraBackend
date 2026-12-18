"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const notificationController_1 = require("../controller/notificationController");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const idValidationMiddleware_1 = require("../../middlewares/idValidationMiddleware");
const router = (0, express_1.Router)();
router.route("/").get(authMiddleware_1.protect, notificationController_1.listMyNotifications);
router.route("/read-all").patch(authMiddleware_1.protect, notificationController_1.markAllNotificationsRead);
router
    .route("/:id/read")
    .patch(authMiddleware_1.protect, idValidationMiddleware_1.validateObjectId, notificationController_1.markNotificationRead);
exports.default = router;
