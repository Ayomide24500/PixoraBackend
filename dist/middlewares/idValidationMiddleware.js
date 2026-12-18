"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateObjectIdParam = exports.validateObjectId = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const enums_1 = require("../utils/enums");
const validateObjectId = (req, res, next) => {
    const id = req.params.id;
    if (!id || id === "undefined" || !mongoose_1.default.Types.ObjectId.isValid(id)) {
        return res.status(enums_1.Http.Bad_Request).json({
            success: false,
            status: enums_1.Http.Bad_Request,
            message: "Invalid ID format provided",
            error: "Invalid ID format provided",
        });
    }
    next();
};
exports.validateObjectId = validateObjectId;
const validateObjectIdParam = (...paramNames) => (req, res, next) => {
    for (const paramName of paramNames) {
        const value = req.params[paramName];
        if (!value ||
            value === "undefined" ||
            !mongoose_1.default.Types.ObjectId.isValid(value)) {
            return res.status(enums_1.Http.Bad_Request).json({
                success: false,
                status: enums_1.Http.Bad_Request,
                message: `Invalid ${paramName} format provided`,
                error: `Invalid ${paramName} format provided`,
            });
        }
    }
    next();
};
exports.validateObjectIdParam = validateObjectIdParam;
