import { Request, Response, NextFunction } from "express";
import categoryModel from "../model/categoryModel";
import { mainError } from "../../error/mainError";
import { Http } from "../../utils/enums";

export const listCategories = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const includeInactive = req.query.includeInactive === "true";
    const filter = includeInactive ? {} : { isActive: true };
    const categories = await categoryModel
      .find(filter)
      .sort({ sortOrder: 1, name: 1 })
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Categories retrieved successfully",
      data: categories,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const createCategory = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { name, slug, description, iconUrl, sortOrder } = req.body;
    if (!name) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Category name is required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const generatedSlug = (slug || name)
      .toString()
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const existing = await categoryModel.findOne({ slug: generatedSlug });
    if (existing) {
      return next(
        new mainError({
          name: "Conflict Error",
          message: "A category with this slug already exists",
          status: Http.Conflict,
          success: false,
        }),
      );
    }
    const category = await categoryModel.create({
      name: String(name).trim(),
      slug: generatedSlug,
      description: description ? String(description).trim() : undefined,
      iconUrl: iconUrl ? String(iconUrl).trim() : undefined,
      sortOrder: typeof sortOrder === "number" ? sortOrder : 0,
    });
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message: "Category created successfully",
      data: category,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const updateCategory = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, description, iconUrl, isActive, sortOrder } = req.body;
    const category = await categoryModel.findById(id);
    if (!category) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Category not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    if (name !== undefined) category.name = String(name).trim();
    if (description !== undefined)
      category.description = String(description).trim();
    if (iconUrl !== undefined) category.iconUrl = String(iconUrl).trim();
    if (typeof isActive === "boolean") category.isActive = isActive;
    if (typeof sortOrder === "number") category.sortOrder = sortOrder;
    await category.save();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Category updated successfully",
      data: category,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const deleteCategory = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const category = await categoryModel.findByIdAndUpdate(
      id,
      { $set: { isActive: false } },
      { new: true },
    );
    if (!category) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Category not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Category deactivated successfully",
      data: category,
    });
  } catch (error: unknown) {
    next(error);
  }
};
