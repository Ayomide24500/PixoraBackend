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
exports.uploadVideoBuffer = exports.processAndUpload = exports.isCloudinaryConfigured = void 0;
const cloudinary_1 = __importDefault(require("../utils/cloudinary"));
const sharp_1 = __importDefault(require("sharp"));
const stream_1 = require("stream");
const isCloudinaryConfigured = () => {
    var _a, _b, _c;
    return Boolean(((_a = process.env.CLOUD_NAME) === null || _a === void 0 ? void 0 : _a.trim()) &&
        ((_b = process.env.API_KEY) === null || _b === void 0 ? void 0 : _b.trim()) &&
        ((_c = process.env.API_SECRET_KEY) === null || _c === void 0 ? void 0 : _c.trim()));
};
exports.isCloudinaryConfigured = isCloudinaryConfigured;
const processAndUpload = (fileBuffer, folderKey) => __awaiter(void 0, void 0, void 0, function* () {
    if (!fileBuffer)
        throw new Error("Sharp received an undefined buffer.");
    if (!(0, exports.isCloudinaryConfigured)()) {
        throw new Error("Cloud media storage (Cloudinary) is not configured in environment variables.");
    }
    const processedBuffer = yield (0, sharp_1.default)(fileBuffer)
        .resize({
        width: 1400,
        height: 1400,
        fit: "inside",
        withoutEnlargement: true,
    })
        .jpeg({
        quality: 80,
        progressive: true,
        chromaSubsampling: "4:2:0",
        mozjpeg: true,
    })
        .toBuffer();
    return new Promise((resolve, reject) => {
        const stream = cloudinary_1.default.uploader.upload_stream({ folder: `pixora/${folderKey}`, resource_type: "image" }, (error, result) => {
            if (error)
                return reject(error);
            resolve(result);
        });
        stream_1.Readable.from(processedBuffer).pipe(stream);
    });
});
exports.processAndUpload = processAndUpload;
const uploadVideoBuffer = (fileBuffer, folderKey) => __awaiter(void 0, void 0, void 0, function* () {
    if (!fileBuffer)
        throw new Error("Received an undefined video buffer.");
    if (!(0, exports.isCloudinaryConfigured)()) {
        throw new Error("Cloud media storage (Cloudinary) is not configured in environment variables.");
    }
    return new Promise((resolve, reject) => {
        const stream = cloudinary_1.default.uploader.upload_stream({ folder: `pixora/${folderKey}`, resource_type: "video" }, (error, result) => {
            if (error)
                return reject(error);
            resolve(result);
        });
        stream_1.Readable.from(fileBuffer).pipe(stream);
    });
});
exports.uploadVideoBuffer = uploadVideoBuffer;
