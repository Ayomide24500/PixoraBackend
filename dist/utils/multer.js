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
exports.uploadRawLessonFile = exports.rawLessonStorage = exports.uploadObjectivePaper = exports.uploadTheoryPaper = exports.uploadFiles = exports.upload = exports.uploadFile = exports.uploadStudentCSV = exports.uploadVerificationDoc = exports.uploadPortfolioMedia = exports.uploadImageGeneric = exports.uploadImage = void 0;
const multer_1 = __importDefault(require("multer"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const uploadDir = "./uploads";
if (!fs_1.default.existsSync(uploadDir)) {
    fs_1.default.mkdirSync(uploadDir);
}
const storage = multer_1.default.diskStorage({
    destination: function (req, file, cb) {
        cb(null, "./uploads/");
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
        const fileName = file.fieldname + "-" + uniqueSuffix + ".jpg";
        console.log("Saving file as:", fileName);
        cb(null, fileName);
    },
});
const storage2 = multer_1.default.memoryStorage();
exports.uploadImage = (0, multer_1.default)({
    storage: storage,
    fileFilter: function (req, file, callback) {
        return __awaiter(this, void 0, void 0, function* () {
            var ext = file.mimetype;
            if (ext !== "image/jpeg" &&
                ext !== "image/jpg" &&
                ext !== "image/gif" &&
                ext !== "image/png") {
                return callback(new Error("Only images are allowed"));
            }
            callback(null, true);
        });
    },
    limits: { fileSize: 1048576 },
}).single("file");
exports.uploadImageGeneric = (0, multer_1.default)({
    storage: storage2,
    fileFilter: (req, file, callback) => {
        const allowedTypes = [
            "image/jpeg",
            "image/jpg",
            "image/gif",
            "image/png",
            "image/webp",
        ];
        if (!allowedTypes.includes(file.mimetype)) {
            return callback(new Error("Only images are allowed"));
        }
        callback(null, true);
    },
    limits: { fileSize: 10 * 1024 * 1024 },
});
exports.uploadPortfolioMedia = (0, multer_1.default)({
    storage: storage2,
    fileFilter: (req, file, callback) => {
        const allowedTypes = [
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "video/mp4",
            "video/quicktime",
            "video/webm",
        ];
        if (!allowedTypes.includes(file.mimetype)) {
            return callback(new Error("Only JPG, PNG, WebP images or MP4, MOV, WebM videos are allowed"));
        }
        callback(null, true);
    },
    limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max
});
exports.uploadVerificationDoc = (0, multer_1.default)({
    storage: storage2,
    fileFilter: (req, file, callback) => {
        const allowedTypes = [
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "application/pdf",
        ];
        if (!allowedTypes.includes(file.mimetype)) {
            return callback(new Error("Only JPG, PNG, WebP images or PDF files are allowed"));
        }
        callback(null, true);
    },
    limits: { fileSize: 5 * 1024 * 1024 },
});
exports.uploadStudentCSV = (0, multer_1.default)({
    storage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype === "text/csv" ||
            file.mimetype === "application/vnd.ms-excel") {
            cb(null, true);
        }
        else {
            cb(new Error("Only CSV files are allowed!"));
        }
    },
});
const fileFilter = (req, file, cb) => {
    if (file.mimetype ===
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
        file.mimetype === "text/csv") {
        cb(null, true);
    }
    else {
        cb(new Error("Only Excel files (.xlsx) and CSV files are allowed"));
    }
};
exports.uploadFile = (0, multer_1.default)({
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 1024 * 1024 * 5 },
});
exports.upload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    fileFilter: (req, file, cb) => {
        if (file.mimetype !== "application/json") {
            return cb(new Error("Only .json files are allowed"));
        }
        cb(null, true);
    },
});
exports.uploadFiles = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ];
        if (!allowedTypes.includes(file.mimetype)) {
            return cb(new Error("Only PDF and Word (.docx) files are allowed"));
        }
        cb(null, true);
    },
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB (adjust if needed)
    },
});
const theoryUploadDir = path_1.default.join(__dirname, "../../uploads/theory-papers");
if (!fs_1.default.existsSync(theoryUploadDir)) {
    fs_1.default.mkdirSync(theoryUploadDir, { recursive: true });
}
const theoryStorage = multer_1.default.diskStorage({
    destination: function (req, file, cb) {
        cb(null, theoryUploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
        const originalName = path_1.default.basename(file.originalname, path_1.default.extname(file.originalname));
        const filename = `${originalName}-${uniqueSuffix}.docx`;
        console.log("Uploading theory paper:", filename);
        cb(null, filename);
    },
});
exports.uploadTheoryPaper = (0, multer_1.default)({
    storage: theoryStorage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype !==
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
            return cb(new Error("Only .docx theory papers are allowed!"));
        }
        cb(null, true);
    },
    limits: {
        fileSize: 1024 * 1024 * 10,
    },
}).single("theoryPaperFile");
exports.uploadObjectivePaper = (0, multer_1.default)({
    storage: multer_1.default.diskStorage({
        destination: (req, file, cb) => {
            cb(null, uploadDir);
        },
        filename: (req, file, cb) => {
            const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
            const ext = path_1.default.extname(file.originalname);
            cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
        },
    }),
    fileFilter: (req, file, cb) => {
        const allowedMimes = [
            "text/csv",
            "application/vnd.ms-excel",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ];
        if (allowedMimes.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            req.fileValidationError =
                "Only .csv, .xls, or .xlsx files are allowed for question upload.";
            cb(null, false);
        }
    },
});
const rawLessonUploadDir = path_1.default.join(__dirname, "../../uploads/raw-lesson-notes");
if (!fs_1.default.existsSync(rawLessonUploadDir)) {
    fs_1.default.mkdirSync(rawLessonUploadDir, { recursive: true });
}
exports.rawLessonStorage = multer_1.default.diskStorage({
    destination: (req, file, cb) => cb(null, rawLessonUploadDir),
    filename: (req, file, cb) => {
        const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        cb(null, `${unique}${path_1.default.extname(file.originalname)}`);
    },
});
exports.uploadRawLessonFile = (0, multer_1.default)({
    storage: exports.rawLessonStorage,
    fileFilter: (req, file, cb) => {
        const allowed = [
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/msword",
        ];
        if (!allowed.includes(file.mimetype)) {
            return cb(new Error("Only PDF or Word (.doc/.docx) files are allowed!"));
        }
        cb(null, true);
    },
    limits: { fileSize: 1024 * 1024 * 15 },
}).single("file");
