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
exports.toggleFavorite = exports.listFavorites = void 0;
const favoriteModel_1 = __importDefault(require("../model/favoriteModel"));
const providerProfileModel_1 = __importDefault(require("../model/providerProfileModel"));
const portfolioItemModel_1 = __importDefault(require("../model/portfolioItemModel"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const listFavorites = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const favorites = yield favoriteModel_1.default
            .find({ customerId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId })
            .populate({
            path: "providerId",
            populate: [
                { path: "userId", select: "fullName avatarUrl" },
                { path: "categoryIds", select: "name slug" },
            ],
        })
            .sort({ createdAt: -1 })
            .lean();
        const validProviders = favorites
            .map((f) => f.providerId)
            .filter(Boolean);
        const pids = validProviders.map((p) => p._id);
        const portfolioRows = yield portfolioItemModel_1.default
            .find({ providerId: { $in: pids } })
            .sort({ isFeatured: -1, sortOrder: 1 })
            .lean();
        const portfolioMap = new Map();
        for (const item of portfolioRows) {
            const key = String(item.providerId);
            const list = portfolioMap.get(key) || [];
            if (list.length < 4)
                list.push(item);
            portfolioMap.set(key, list);
        }
        const enriched = validProviders.map((p) => (Object.assign(Object.assign({}, p), { portfolioItems: portfolioMap.get(String(p._id)) || [], isFavorited: true })));
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Saved creators retrieved",
            data: enriched,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.listFavorites = listFavorites;
const toggleFavorite = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { providerId } = req.params;
        const customerId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
        const provider = yield providerProfileModel_1.default.findById(providerId).lean();
        if (!provider) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Provider not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const existing = yield favoriteModel_1.default.findOne({ customerId, providerId });
        if (existing) {
            yield existing.deleteOne();
            return void res.status(enums_1.Http.Ok).json({
                success: true,
                status: enums_1.Http.Ok,
                message: "Removed from saved favorites",
                data: { isFavorited: false },
            });
        }
        yield favoriteModel_1.default.create({ customerId, providerId });
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
            message: "Saved to favorites",
            data: { isFavorited: true },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.toggleFavorite = toggleFavorite;
