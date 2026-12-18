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
exports.seedDefaultCategories = void 0;
const categoryModel_1 = __importDefault(require("../app/model/categoryModel"));
const DEFAULT_CATEGORIES = [
    {
        name: "Photography",
        slug: "photography",
        description: "Portrait, wedding, editorial, product, and commercial photography.",
        sortOrder: 1,
    },
    {
        name: "Videography",
        slug: "videography",
        description: "Event films, brand reels, social video production, and highlight edits.",
        sortOrder: 2,
    },
    {
        name: "Cinematography",
        slug: "cinematography",
        description: "Cinema-grade production crews, music videos, documentaries, and commercials.",
        sortOrder: 3,
    },
    {
        name: "Event Coverage",
        slug: "event-coverage",
        description: "Full photo and video coverage for weddings, summits, concerts, and galas.",
        sortOrder: 4,
    },
    {
        name: "Livestreaming",
        slug: "livestreaming",
        description: "Multi-camera live broadcast and streaming for conferences and ceremonies.",
        sortOrder: 5,
    },
    {
        name: "Drone & Aerial",
        slug: "drone-aerial",
        description: "Licensed aerial cinematography, real estate flyovers, and event drone capture.",
        sortOrder: 6,
    },
    {
        name: "Video Editing",
        slug: "video-editing",
        description: "Post-production editing, color grading, sound design, and motion graphics.",
        sortOrder: 7,
    },
    {
        name: "Photo Editing",
        slug: "photo-editing",
        description: "High-end retouching, color correction, and editorial finishing.",
        sortOrder: 8,
    },
    {
        name: "Content Creation",
        slug: "content-creation",
        description: "Short-form reels, TikTok, UGC, and creative social campaign production.",
        sortOrder: 9,
    },
    {
        name: "Camera Operators",
        slug: "camera-operators",
        description: "Experienced Steadicam, gimbal, and A/B-cam operators for productions.",
        sortOrder: 10,
    },
];
const seedDefaultCategories = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const existingCount = yield categoryModel_1.default.countDocuments();
        if (existingCount > 0)
            return;
        yield categoryModel_1.default.insertMany(DEFAULT_CATEGORIES, { ordered: false });
        console.log("✅ Seeded default Pixora visual production categories.");
    }
    catch (error) {
        if ((error === null || error === void 0 ? void 0 : error.code) !== 11000) {
            console.warn("⚠️ Category seeding notice:", error === null || error === void 0 ? void 0 : error.message);
        }
    }
});
exports.seedDefaultCategories = seedDefaultCategories;
