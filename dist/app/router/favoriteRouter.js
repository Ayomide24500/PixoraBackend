"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const favoriteController_1 = require("../controller/favoriteController");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const idValidationMiddleware_1 = require("../../middlewares/idValidationMiddleware");
const enums_1 = require("../../utils/enums");
const router = (0, express_1.Router)();
router
    .route("/")
    .get(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.CUSTOMER), favoriteController_1.listFavorites);
router
    .route("/:providerId")
    .post(authMiddleware_1.protect, authMiddleware_1.requireVerifiedEmail, (0, authMiddleware_1.requireRole)(enums_1.UserRole.CUSTOMER), (0, idValidationMiddleware_1.validateObjectIdParam)("providerId"), favoriteController_1.toggleFavorite);
exports.default = router;
