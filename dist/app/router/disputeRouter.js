"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const disputeController_1 = require("../controller/disputeController");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const enums_1 = require("../../utils/enums");
const router = (0, express_1.Router)();
router
    .route("/")
    .get(authMiddleware_1.protect, disputeController_1.listMyDisputes)
    .post(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, (0, authMiddleware_1.requireRole)(enums_1.UserRole.CUSTOMER, enums_1.UserRole.PROVIDER), disputeController_1.raiseDispute);
exports.default = router;
