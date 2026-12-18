import { Router } from "express";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "../controller/categoryController";
import { protect, requireRole } from "../../middlewares/authMiddleware";
import { validateObjectId } from "../../middlewares/idValidationMiddleware";
import { UserRole } from "../../utils/enums";

const router = Router();

router
  .route("/")
  .get(listCategories)
  .post(protect, requireRole(UserRole.ADMIN), createCategory);

router
  .route("/:id")
  .patch(protect, requireRole(UserRole.ADMIN), validateObjectId, updateCategory)
  .delete(
    protect,
    requireRole(UserRole.ADMIN),
    validateObjectId,
    deleteCategory,
  );

export default router;
