"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteCategory = exports.updateCategory = exports.createCategory = exports.listCategories = void 0;
const categoryModel_1 = __importDefault(require("../model/categoryModel"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const listCategories = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const includeInactive = req.query.includeInactive === "true";
        const filter = includeInactive ? {} : { isActive: true };
        const categories = yield categoryModel_1.default
            .find(filter)
            .sort({ sortOrder: 1, name: 1 })
            .lean();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Categories retrieved successfully",
            data: categories,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listCategories = listCategories;
const createCategory = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { name, slug, description, iconUrl, sortOrder } = req.body;
        if (!name) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Category name is required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const generatedSlug = (slug || name)
            .toString()
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "");
        const existing = yield categoryModel_1.default.findOne({ slug: generatedSlug });
        if (existing) {
            return next(new mainError_1.mainError({
                name: "Conflict Error",
                message: "A category with this slug already exists",
                status: enums_1.Http.Conflict,
                success: false,
            }));
        }
        const category = yield categoryModel_1.default.create({
            name: String(name).trim(),
            slug: generatedSlug,
            description: description ? String(description).trim() : undefined,
            iconUrl: iconUrl ? String(iconUrl).trim() : undefined,
            sortOrder: typeof sortOrder === "number" ? sortOrder : 0,
        });
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
            message: "Category created successfully",
            data: category,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.createCategory = createCategory;
const updateCategory = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const { name, description, iconUrl, isActive, sortOrder } = req.body;
        const category = yield categoryModel_1.default.findById(id);
        if (!category) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Category not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        if (name !== undefined)
            category.name = String(name).trim();
        if (description !== undefined)
            category.description = String(description).trim();
        if (iconUrl !== undefined)
            category.iconUrl = String(iconUrl).trim();
        if (typeof isActive === "boolean")
            category.isActive = isActive;
        if (typeof sortOrder === "number")
            category.sortOrder = sortOrder;
        yield category.save();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Category updated successfully",
            data: category,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.updateCategory = updateCategory;
const deleteCategory = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const category = yield categoryModel_1.default.findByIdAndUpdate(id, { $set: { isActive: false } }, { new: true });
        if (!category) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Category not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Category deactivated successfully",
            data: category,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.deleteCategory = deleteCategory;
