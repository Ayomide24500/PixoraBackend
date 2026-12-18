"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const categoryController_1 = require("../controller/categoryController");
const authMiddleware_1 = require("../../middlewares/authMiddleware");
const idValidationMiddleware_1 = require("../../middlewares/idValidationMiddleware");
const enums_1 = require("../../utils/enums");
const router = (0, express_1.Router)();
router
    .route("/")
    .get(categoryController_1.listCategories)
    .post(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.ADMIN), categoryController_1.createCategory);
router
    .route("/:id")
    .patch(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.ADMIN), idValidationMiddleware_1.validateObjectId, categoryController_1.updateCategory)
    .delete(authMiddleware_1.protect, (0, authMiddleware_1.requireRole)(enums_1.UserRole.ADMIN), idValidationMiddleware_1.validateObjectId, categoryController_1.deleteCategory);
exports.default = router;
