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
exports.submitContactInquiry = void 0;
const contactInquiryModel_1 = __importDefault(require("../model/contactInquiryModel"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const submitContactInquiry = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { name, email, topic, message } = req.body;
        if (!name || !email || !message) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Name, email, and message are required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const inquiry = yield contactInquiryModel_1.default.create({
            name: String(name).trim(),
            email: String(email).trim().toLowerCase(),
            topic: topic ? String(topic).trim() : "General Inquiry",
            message: String(message).trim(),
        });
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
            message: "Your inquiry has been received by the Pixora support team.",
            data: inquiry,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.submitContactInquiry = submitContactInquiry;
