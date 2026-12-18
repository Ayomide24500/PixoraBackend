"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bookingController_1 = require("../controller/bookingController");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const idValidationMiddleware_1 = require("../../middlewares/idValidationMiddleware");
const enums_1 = require("../../utils/enums");
const router = (0, express_1.Router)();
router
    .route("/")
    .get(authMiddleware_1.protect, bookingController_1.listBookings)
    .post(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, (0, authMiddleware_1.requireRole)(enums_1.UserRole.CUSTOMER), bookingController_1.createBooking);
router.route("/:id").get(authMiddleware_1.protect, idValidationMiddleware_1.validateObjectId, bookingController_1.getBookingById);
router
    .route("/:id/respond")
    .patch(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), idValidationMiddleware_1.validateObjectId, bookingController_1.respondToBooking);
router
    .route("/:id/confirm")
    .patch(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, idValidationMiddleware_1.validateObjectId, bookingController_1.confirmBookingAgreement);
router
    .route("/:id/start")
    .patch(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), idValidationMiddleware_1.validateObjectId, bookingController_1.startBookingWork);
router
    .route("/:id/request-completion")
    .patch(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, (0, authMiddleware_1.requireRole)(enums_1.UserRole.PROVIDER), idValidationMiddleware_1.validateObjectId, bookingController_1.requestBookingCompletion);
router
    .route("/:id/confirm-completion")
    .patch(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, (0, authMiddleware_1.requireRole)(enums_1.UserRole.CUSTOMER), idValidationMiddleware_1.validateObjectId, bookingController_1.confirmBookingCompletion);
router
    .route("/:id/cancel")
    .patch(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, idValidationMiddleware_1.validateObjectId, bookingController_1.cancelBooking);
exports.default = router;
