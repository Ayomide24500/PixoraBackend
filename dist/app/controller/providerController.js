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
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deletePortfolioItem = exports.addPortfolioItem = exports.deleteProviderService = exports.updateProviderService = exports.createProviderService = exports.submitProviderVerification = exports.upsertMyProviderProfile = exports.getMyProviderProfile = exports.getProviderById = exports.discoverProviders = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const providerProfileModel_1 = __importDefault(require("../model/providerProfileModel"));
const categoryModel_1 = __importDefault(require("../model/categoryModel"));
const portfolioItemModel_1 = __importDefault(require("../model/portfolioItemModel"));
const serviceModel_1 = __importDefault(require("../model/serviceModel"));
const reviewModel_1 = __importDefault(require("../model/reviewModel"));
const bookingModel_1 = __importDefault(require("../model/bookingModel"));
const favoriteModel_1 = __importDefault(require("../model/favoriteModel"));
const userModel_1 = __importDefault(require("../model/userModel"));
const cloudinary_1 = __importDefault(require("../../utils/cloudinary"));
const mainError_1 = require("../../error/mainError");
const enums_1 = require("../../utils/enums");
const processAndUpload_1 = require("../../middlewares/processAndUpload");
const helperFunctions_1 = require("../../utils/helperFunctions");
const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const discoverProviders = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { q, category, state, city, area, location, minPrice, maxPrice, verifiedOnly, availableDate, minRating, page = "1", limit = "18", } = req.query;
        const pageNum = Math.max(1, Number(page) || 1);
        const limitNum = Math.min(50, Math.max(1, Number(limit) || 18));
        const query = {
            isActive: true,
            isAcceptingBookings: true,
        };
        if (verifiedOnly === "true") {
            query.verificationStatus = enums_1.VerificationStatus.VERIFIED;
        }
        if (minRating && Number(minRating) > 0) {
            query.ratingAverage = { $gte: Number(minRating) };
        }
        let matchedCategoryId = null;
        if (category && category.trim() && category.toLowerCase() !== "all") {
            if (mongoose_1.default.Types.ObjectId.isValid(category)) {
                matchedCategoryId = category;
                query.categoryIds = new mongoose_1.default.Types.ObjectId(category);
            }
            else {
                const catDoc = yield categoryModel_1.default
                    .findOne({
                    $or: [
                        { slug: category.trim().toLowerCase() },
                        { name: new RegExp(category.trim(), "i") },
                    ],
                })
                    .lean();
                if (catDoc) {
                    matchedCategoryId = String(catDoc._id);
                    query.categoryIds = catDoc._id;
                }
                else {
                    return void res.status(enums_1.Http.Ok).json({
                        success: true,
                        status: enums_1.Http.Ok,
                        message: "Providers retrieved successfully",
                        data: [],
                        pagination: { page: pageNum, limit: limitNum, total: 0, pages: 0 },
                    });
                }
            }
        }
        if (state === null || state === void 0 ? void 0 : state.trim()) {
            query.state = new RegExp(state.trim(), "i");
        }
        if (city === null || city === void 0 ? void 0 : city.trim()) {
            query.city = new RegExp(city.trim(), "i");
        }
        if (area === null || area === void 0 ? void 0 : area.trim()) {
            query.area = new RegExp(area.trim(), "i");
        }
        if (location === null || location === void 0 ? void 0 : location.trim()) {
            const tokens = location
                .split(/[\s,]+/)
                .map((t) => t.trim())
                .filter((t) => t.length > 1 && t.toLowerCase() !== "nigeria");
            if (tokens.length > 0) {
                const regexList = tokens.map((t) => new RegExp(t, "i"));
                query.$or = [
                    { area: { $in: regexList } },
                    { city: { $in: regexList } },
                    { state: { $in: regexList } },
                ];
            }
        }
        const minP = minPrice !== undefined && minPrice !== "" ? Number(minPrice) : null;
        const maxP = maxPrice !== undefined && maxPrice !== "" ? Number(maxPrice) : null;
        if (minP !== null && !Number.isNaN(minP)) {
            query.priceRangeMax = { $gte: minP };
        }
        if (maxP !== null && !Number.isNaN(maxP)) {
            query.priceRangeMin = { $lte: maxP };
        }
        if (q === null || q === void 0 ? void 0 : q.trim()) {
            const qRegex = new RegExp(q.trim(), "i");
            query.$and = query.$and || [];
            query.$and.push({
                $or: [
                    { businessName: qRegex },
                    { bio: qRegex },
                    { area: qRegex },
                    { city: qRegex },
                    { state: qRegex },
                    { equipment: qRegex },
                ],
            });
        }
        let excludedProviderIds = new Set();
        if (availableDate === null || availableDate === void 0 ? void 0 : availableDate.trim()) {
            const parsedDate = new Date(availableDate);
            if (!Number.isNaN(parsedDate.getTime())) {
                const dateISO = parsedDate.toISOString().slice(0, 10);
                const dayKey = DAY_KEYS[parsedDate.getUTCDay()];
                query.availabilityDays = dayKey;
                query.blockedDates = { $ne: dateISO };
                const dayStart = new Date(`${dateISO}T00:00:00.000Z`);
                const dayEnd = new Date(`${dateISO}T23:59:59.999Z`);
                const busyBookings = yield bookingModel_1.default
                    .find({
                    eventDate: { $gte: dayStart, $lte: dayEnd },
                    bookingStatus: {
                        $in: [
                            enums_1.BookingStatus.CONFIRMED,
                            enums_1.BookingStatus.IN_PROGRESS,
                            enums_1.BookingStatus.AWAITING_COMPLETION,
                        ],
                    },
                })
                    .select("providerId")
                    .lean();
                excludedProviderIds = new Set(busyBookings.map((b) => String(b.providerId)));
            }
        }
        const candidates = yield providerProfileModel_1.default
            .find(query)
            .populate({
            path: "userId",
            select: "fullName avatarUrl isActive isSuspended",
            match: { isActive: true, isSuspended: false },
        })
            .populate("categoryIds", "name slug")
            .lean();
        const activeCandidates = candidates.filter((p) => p.userId && !excludedProviderIds.has(String(p._id)));
        const providerIds = activeCandidates.map((p) => p._id);
        const [portfolioRows, serviceRows, favoriteRows] = yield Promise.all([
            portfolioItemModel_1.default
                .find({ providerId: { $in: providerIds } })
                .sort({ isFeatured: -1, sortOrder: 1, createdAt: -1 })
                .lean(),
            serviceModel_1.default
                .find({
                providerId: { $in: providerIds },
                isActive: true,
                isPublished: true,
            })
                .populate("categoryId", "name slug")
                .lean(),
            ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId)
                ? favoriteModel_1.default
                    .find({
                    customerId: req.user.userId,
                    providerId: { $in: providerIds },
                })
                    .select("providerId")
                    .lean()
                : Promise.resolve([]),
        ]);
        const portfolioMap = new Map();
        for (const item of portfolioRows) {
            const key = String(item.providerId);
            const list = portfolioMap.get(key) || [];
            if (list.length < 6)
                list.push(item);
            portfolioMap.set(key, list);
        }
        const serviceMap = new Map();
        for (const srv of serviceRows) {
            const key = String(srv.providerId);
            const list = serviceMap.get(key) || [];
            list.push(srv);
            serviceMap.set(key, list);
        }
        const favoriteSet = new Set(favoriteRows.map((f) => String(f.providerId)));
        const scored = activeCandidates.map((provider) => {
            var _a;
            const pid = String(provider._id);
            const portfolio = portfolioMap.get(pid) || [];
            const services = serviceMap.get(pid) || [];
            let score = 0;
            if (provider.verificationStatus === enums_1.VerificationStatus.VERIFIED) {
                score += 30;
            }
            score += (provider.ratingAverage || 0) * 12;
            score += Math.min(20, Math.log10((provider.completedJobsCount || 0) + 1) * 10);
            score += (((_a = provider.responseRatePercent) !== null && _a !== void 0 ? _a : 90) / 100) * 10;
            if (provider.responseTimeMinutes && provider.responseTimeMinutes <= 30) {
                score += 8;
            }
            if (portfolio.length > 0) {
                score += Math.min(12, portfolio.length * 3);
            }
            if (matchedCategoryId &&
                (provider.categoryIds || []).some((c) => String(c._id || c) === matchedCategoryId)) {
                score += 15;
            }
            if ((location === null || location === void 0 ? void 0 : location.trim()) &&
                provider.area &&
                location.toLowerCase().includes(provider.area.toLowerCase())) {
                score += 15;
            }
            if (maxP !== null &&
                !Number.isNaN(maxP) &&
                provider.priceRangeMin <= maxP) {
                score += 12;
            }
            return Object.assign(Object.assign({}, provider), { portfolioItems: portfolio, services, isFavorited: favoriteSet.has(pid), _suitabilityScore: score });
        });
        scored.sort((a, b) => b._suitabilityScore - a._suitabilityScore);
        const total = scored.length;
        const start = (pageNum - 1) * limitNum;
        const paginated = scored
            .slice(start, start + limitNum)
            .map((_a) => {
            var { _suitabilityScore } = _a, rest = __rest(_a, ["_suitabilityScore"]);
            return rest;
        });
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Providers retrieved successfully",
            data: paginated,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                pages: Math.ceil(total / limitNum),
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.discoverProviders = discoverProviders;
const getProviderById = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const { id } = req.params;
        const provider = yield providerProfileModel_1.default
            .findById(id)
            .select("-idDocumentUrl -idDocumentType -verificationNotes -verificationSubmittedAt -verificationReviewedAt -providerTermsAcceptedAt")
            .populate("userId", "fullName avatarUrl isEmailVerified isActive isSuspended")
            .populate("categoryIds", "name slug description")
            .lean();
        if (!provider || !provider.isActive) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Provider profile not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const [portfolioItems, services, reviews, fav] = yield Promise.all([
            portfolioItemModel_1.default
                .find({ providerId: provider._id })
                .populate("categoryId", "name slug")
                .sort({ isFeatured: -1, sortOrder: 1, createdAt: -1 })
                .lean(),
            serviceModel_1.default
                .find({
                providerId: provider._id,
                isActive: true,
                isPublished: true,
            })
                .populate("categoryId", "name slug")
                .sort({ basePrice: 1 })
                .lean(),
            reviewModel_1.default
                .find({ providerId: provider._id })
                .populate("customerId", "fullName avatarUrl")
                .sort({ createdAt: -1 })
                .limit(20)
                .lean(),
            ((_a = req.user) === null || _a === void 0 ? void 0 : _a.userId)
                ? favoriteModel_1.default
                    .findOne({
                    customerId: req.user.userId,
                    providerId: provider._id,
                })
                    .lean()
                : Promise.resolve(null),
        ]);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Provider details retrieved",
            data: {
                provider,
                portfolioItems,
                services,
                reviews,
                isFavorited: Boolean(fav),
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getProviderById = getProviderById;
const getMyProviderProfile = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        let profile = yield providerProfileModel_1.default
            .findOne({ userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId })
            .populate("categoryIds", "name slug");
        if (!profile) {
            const user = yield userModel_1.default.findById((_b = req.user) === null || _b === void 0 ? void 0 : _b.userId);
            if (!user) {
                return next(new mainError_1.mainError({
                    name: "Not Found",
                    message: "User not found",
                    status: enums_1.Http.Bad,
                    success: false,
                }));
            }
            profile = yield providerProfileModel_1.default.create({
                userId: user._id,
                businessName: user.fullName,
                country: "Nigeria",
                state: "Lagos",
                city: "Lagos",
                priceRangeMin: 0,
                priceRangeMax: 0,
                currency: "NGN",
            });
        }
        const [services, portfolioItems, reviews] = yield Promise.all([
            serviceModel_1.default
                .find({ providerId: profile._id, isActive: true })
                .populate("categoryId", "name slug")
                .sort({ createdAt: -1 })
                .lean(),
            portfolioItemModel_1.default
                .find({ providerId: profile._id })
                .populate("categoryId", "name slug")
                .sort({ isFeatured: -1, sortOrder: 1, createdAt: -1 })
                .lean(),
            reviewModel_1.default
                .find({ providerId: profile._id })
                .populate("customerId", "fullName avatarUrl")
                .sort({ createdAt: -1 })
                .lean(),
        ]);
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Provider workspace profile retrieved",
            data: {
                providerProfile: profile,
                services,
                portfolioItems,
                reviews,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getMyProviderProfile = getMyProviderProfile;
const upsertMyProviderProfile = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d, _e;
    try {
        const userId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
        if (!userId) {
            return next(new mainError_1.mainError({
                name: "Authentication Error",
                message: "Unauthorized",
                status: enums_1.Http.Unauthorized,
                success: false,
            }));
        }
        const { businessName, bio, categoryIds, country, state, city, area, priceRangeMin, priceRangeMax, currency, equipment, socialLinks, availabilityDays, blockedDates, isAcceptingBookings, providerTermsAccepted, providerTermsVersion, phone, } = req.body;
        if (phone !== undefined) {
            const cleaned = String(phone).trim();
            if (cleaned) {
                const dup = yield userModel_1.default.findOne({
                    phone: cleaned,
                    _id: { $ne: userId },
                });
                if (dup) {
                    return next(new mainError_1.mainError({
                        name: "Conflict Error",
                        message: "Phone number is already associated with another account",
                        status: enums_1.Http.Conflict,
                        success: false,
                    }));
                }
                yield userModel_1.default.findByIdAndUpdate(userId, { $set: { phone: cleaned } });
            }
        }
        let profile = yield providerProfileModel_1.default.findOne({ userId });
        if (!profile) {
            profile = new providerProfileModel_1.default({
                userId,
                country: country || "Nigeria",
                state: state || "Lagos",
                city: city || "Lagos",
                priceRangeMin: 0,
                priceRangeMax: 0,
            });
        }
        if (businessName !== undefined) {
            profile.businessName = String(businessName).trim();
        }
        if (bio !== undefined)
            profile.bio = String(bio).trim();
        if (Array.isArray(categoryIds)) {
            const validIds = [];
            for (const cid of categoryIds) {
                if (mongoose_1.default.Types.ObjectId.isValid(cid)) {
                    validIds.push(new mongoose_1.default.Types.ObjectId(cid));
                }
                else if (typeof cid === "string" && cid.trim()) {
                    const catDoc = yield categoryModel_1.default
                        .findOne({
                        $or: [
                            { slug: cid.trim().toLowerCase() },
                            { name: new RegExp(`^${cid.trim()}$`, "i") },
                        ],
                    })
                        .lean();
                    if (catDoc)
                        validIds.push(catDoc._id);
                }
            }
            profile.categoryIds = validIds;
        }
        if (country !== undefined)
            profile.country = String(country).trim();
        if (state !== undefined)
            profile.state = String(state).trim();
        if (city !== undefined)
            profile.city = String(city).trim();
        if (area !== undefined)
            profile.area = String(area).trim();
        if (currency !== undefined)
            profile.currency = String(currency).trim();
        if (priceRangeMin !== undefined) {
            const minVal = Number(priceRangeMin);
            if (Number.isNaN(minVal) || minVal < 0) {
                return next(new mainError_1.mainError({
                    name: "Validation Error",
                    message: "Minimum price must be zero or positive",
                    status: enums_1.Http.Bad_Request,
                    success: false,
                }));
            }
            profile.priceRangeMin = minVal;
        }
        if (priceRangeMax !== undefined) {
            const maxVal = Number(priceRangeMax);
            if (Number.isNaN(maxVal) || maxVal < 0) {
                return next(new mainError_1.mainError({
                    name: "Validation Error",
                    message: "Maximum price must be zero or positive",
                    status: enums_1.Http.Bad_Request,
                    success: false,
                }));
            }
            profile.priceRangeMax = maxVal;
        }
        if (profile.priceRangeMax < profile.priceRangeMin) {
            profile.priceRangeMax = profile.priceRangeMin;
        }
        if (Array.isArray(equipment)) {
            profile.equipment = equipment
                .map((e) => String(e).trim())
                .filter(Boolean);
        }
        if (socialLinks && typeof socialLinks === "object") {
            profile.socialLinks = {
                instagram: ((_b = socialLinks.instagram) === null || _b === void 0 ? void 0 : _b.trim()) || undefined,
                tiktok: ((_c = socialLinks.tiktok) === null || _c === void 0 ? void 0 : _c.trim()) || undefined,
                youtube: ((_d = socialLinks.youtube) === null || _d === void 0 ? void 0 : _d.trim()) || undefined,
                website: ((_e = socialLinks.website) === null || _e === void 0 ? void 0 : _e.trim()) || undefined,
            };
        }
        if (Array.isArray(availabilityDays)) {
            profile.availabilityDays = availabilityDays
                .map((d) => String(d).toLowerCase().trim())
                .filter((d) => DAY_KEYS.includes(d));
        }
        if (Array.isArray(blockedDates)) {
            profile.blockedDates = blockedDates
                .map((d) => String(d).trim())
                .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
        }
        if (typeof isAcceptingBookings === "boolean") {
            profile.isAcceptingBookings = isAcceptingBookings;
        }
        if (providerTermsAccepted === true && !profile.providerTermsAccepted) {
            profile.providerTermsAccepted = true;
            profile.providerTermsVersion = providerTermsVersion || "v1.0";
            profile.providerTermsAcceptedAt = new Date();
        }
        yield profile.save();
        yield profile.populate("categoryIds", "name slug");
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Provider profile saved successfully",
            data: profile,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.upsertMyProviderProfile = upsertMyProviderProfile;
const submitProviderVerification = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const profile = yield providerProfileModel_1.default.findOne({
            userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId,
        });
        if (!profile) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Provider profile not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const { idDocumentType, idDocumentUrl, verificationNotes } = req.body;
        let resolvedDocUrl = idDocumentUrl ? String(idDocumentUrl).trim() : "";
        if (req.file) {
            if (!(0, processAndUpload_1.isCloudinaryConfigured)()) {
                return next(new mainError_1.mainError({
                    name: "Configuration Error",
                    message: "Cloud storage (Cloudinary) is not configured for document uploads yet.",
                    status: enums_1.Http.Bad_Request,
                    success: false,
                }));
            }
            if (req.file.mimetype === "application/pdf") {
                const result = yield new Promise((resolve, reject) => {
                    const stream = cloudinary_1.default.uploader.upload_stream({
                        folder: `pixora/verifications/${profile._id}`,
                        resource_type: "raw",
                    }, (err, resUpload) => (err ? reject(err) : resolve(resUpload)));
                    stream.end(req.file.buffer);
                });
                resolvedDocUrl = result.secure_url;
            }
            else {
                const uploaded = yield (0, processAndUpload_1.processAndUpload)(req.file.buffer, `verifications/${profile._id}`);
                resolvedDocUrl = uploaded.secure_url;
            }
        }
        profile.idDocumentType = idDocumentType
            ? String(idDocumentType).trim()
            : profile.idDocumentType || "Government ID";
        if (resolvedDocUrl) {
            profile.idDocumentUrl = resolvedDocUrl;
        }
        if (verificationNotes !== undefined) {
            profile.verificationNotes = String(verificationNotes).trim();
        }
        profile.verificationStatus = enums_1.VerificationStatus.PENDING;
        profile.verificationSubmittedAt = new Date();
        yield profile.save();
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Verification request submitted for admin review",
            data: profile,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.submitProviderVerification = submitProviderVerification;
// -------------------- SERVICES MANAGEMENT --------------------
const createProviderService = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const profile = yield providerProfileModel_1.default.findOne({
            userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId,
        });
        if (!profile) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Provider profile not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const { categoryId, title, description, basePrice, durationHours, deliverables, isPublished, } = req.body;
        if (!categoryId || !title || basePrice === undefined) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Category, title, and base price are required",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const numericPrice = Number(basePrice);
        if (Number.isNaN(numericPrice) || numericPrice <= 0) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "Base price must be greater than zero",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const wantsPublish = isPublished !== false;
        if (wantsPublish && !profile.providerTermsAccepted) {
            return next(new mainError_1.mainError({
                name: "Agreement Required",
                message: "Please accept the Pixora Provider Agreement before publishing a service",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const service = yield serviceModel_1.default.create({
            providerId: profile._id,
            categoryId,
            title: String(title).trim(),
            description: description ? String(description).trim() : undefined,
            basePrice: numericPrice,
            basePriceMinor: (0, helperFunctions_1.toMinorUnits)(numericPrice),
            currency: profile.currency || "NGN",
            durationHours: Math.max(1, Number(durationHours) || 3),
            deliverables: Array.isArray(deliverables)
                ? deliverables.map((d) => String(d).trim()).filter(Boolean)
                : [],
            isPublished: wantsPublish,
        });
        if (profile.priceRangeMin === 0 || numericPrice < profile.priceRangeMin) {
            profile.priceRangeMin = numericPrice;
        }
        if (numericPrice > profile.priceRangeMax) {
            profile.priceRangeMax = numericPrice;
        }
        if (!profile.categoryIds.some((c) => String(c) === String(categoryId)) &&
            mongoose_1.default.Types.ObjectId.isValid(categoryId)) {
            profile.categoryIds.push(new mongoose_1.default.Types.ObjectId(categoryId));
        }
        yield profile.save();
        yield service.populate("categoryId", "name slug");
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
            message: "Service created successfully",
            data: service,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.createProviderService = createProviderService;
const updateProviderService = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const profile = yield providerProfileModel_1.default.findOne({
            userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId,
        });
        if (!profile) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Provider profile not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const { serviceId } = req.params;
        const service = yield serviceModel_1.default.findOne({
            _id: serviceId,
            providerId: profile._id,
            isActive: true,
        });
        if (!service) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Service not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const { title, description, basePrice, durationHours, deliverables, isPublished, categoryId, } = req.body;
        if (isPublished === true && !profile.providerTermsAccepted) {
            return next(new mainError_1.mainError({
                name: "Agreement Required",
                message: "Please accept the Pixora Provider Agreement before publishing a service",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        if (title !== undefined)
            service.title = String(title).trim();
        if (description !== undefined)
            service.description = String(description).trim();
        if (categoryId !== undefined &&
            mongoose_1.default.Types.ObjectId.isValid(categoryId)) {
            service.categoryId = new mongoose_1.default.Types.ObjectId(categoryId);
        }
        if (basePrice !== undefined) {
            const numericPrice = Number(basePrice);
            if (Number.isNaN(numericPrice) || numericPrice <= 0) {
                return next(new mainError_1.mainError({
                    name: "Validation Error",
                    message: "Base price must be greater than zero",
                    status: enums_1.Http.Bad_Request,
                    success: false,
                }));
            }
            service.basePrice = numericPrice;
            service.basePriceMinor = (0, helperFunctions_1.toMinorUnits)(numericPrice);
        }
        if (durationHours !== undefined) {
            service.durationHours = Math.max(1, Number(durationHours) || 1);
        }
        if (Array.isArray(deliverables)) {
            service.deliverables = deliverables
                .map((d) => String(d).trim())
                .filter(Boolean);
        }
        if (typeof isPublished === "boolean") {
            service.isPublished = isPublished;
        }
        yield service.save();
        yield service.populate("categoryId", "name slug");
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Service updated successfully",
            data: service,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.updateProviderService = updateProviderService;
const deleteProviderService = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const profile = yield providerProfileModel_1.default.findOne({
            userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId,
        });
        if (!profile) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Provider profile not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const { serviceId } = req.params;
        const service = yield serviceModel_1.default.findOneAndUpdate({ _id: serviceId, providerId: profile._id }, { $set: { isActive: false, isPublished: false } }, { new: true });
        if (!service) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Service not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Service removed successfully",
        });
    }
    catch (error) {
        next(error);
    }
});
exports.deleteProviderService = deleteProviderService;
// -------------------- PORTFOLIO MANAGEMENT --------------------
const addPortfolioItem = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const profile = yield providerProfileModel_1.default.findOne({
            userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId,
        });
        if (!profile) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Provider profile not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const { categoryId, mediaType, mediaUrl, thumbnailUrl, caption, isFeatured, } = req.body;
        let resolvedMediaUrl = mediaUrl ? String(mediaUrl).trim() : "";
        let resolvedPublicId;
        let resolvedMediaType = mediaType === enums_1.MediaType.VIDEO ? enums_1.MediaType.VIDEO : enums_1.MediaType.IMAGE;
        if (req.file) {
            const isVideo = req.file.mimetype.startsWith("video/");
            resolvedMediaType = isVideo ? enums_1.MediaType.VIDEO : enums_1.MediaType.IMAGE;
            if (!(0, processAndUpload_1.isCloudinaryConfigured)()) {
                return next(new mainError_1.mainError({
                    name: "Configuration Error",
                    message: "Cloud storage (Cloudinary) is not configured for file uploads yet. Please configure CLOUD_NAME, API_KEY, API_SECRET_KEY or provide an external media URL.",
                    status: enums_1.Http.Bad_Request,
                    success: false,
                }));
            }
            const uploaded = isVideo
                ? yield (0, processAndUpload_1.uploadVideoBuffer)(req.file.buffer, `portfolio/${profile._id}`)
                : yield (0, processAndUpload_1.processAndUpload)(req.file.buffer, `portfolio/${profile._id}`);
            resolvedMediaUrl = uploaded.secure_url;
            resolvedPublicId = uploaded.public_id;
        }
        if (!resolvedMediaUrl || resolvedMediaUrl.startsWith("data:")) {
            return next(new mainError_1.mainError({
                name: "Validation Error",
                message: "A valid cloud/object storage media file or HTTPS URL is required (base64 data URIs are not permitted)",
                status: enums_1.Http.Bad_Request,
                success: false,
            }));
        }
        const item = yield portfolioItemModel_1.default.create({
            providerId: profile._id,
            categoryId: categoryId && mongoose_1.default.Types.ObjectId.isValid(categoryId)
                ? categoryId
                : undefined,
            mediaType: resolvedMediaType,
            mediaUrl: resolvedMediaUrl,
            mediaPublicId: resolvedPublicId,
            thumbnailUrl: thumbnailUrl ? String(thumbnailUrl).trim() : undefined,
            caption: caption ? String(caption).trim() : undefined,
            isFeatured: isFeatured === true || isFeatured === "true",
        });
        yield item.populate("categoryId", "name slug");
        return void res.status(enums_1.Http.Created).json({
            success: true,
            status: enums_1.Http.Created,
            message: "Portfolio item added successfully",
            data: item,
        });
    }
    catch (error) {
        next(error);
    }
});
exports.addPortfolioItem = addPortfolioItem;
const deletePortfolioItem = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    try {
        const profile = yield providerProfileModel_1.default.findOne({
            userId: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId,
        });
        if (!profile) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Provider profile not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        const { itemId } = req.params;
        const item = yield portfolioItemModel_1.default.findOneAndDelete({
            _id: itemId,
            providerId: profile._id,
        });
        if (!item) {
            return next(new mainError_1.mainError({
                name: "Not Found",
                message: "Portfolio item not found",
                status: enums_1.Http.Bad,
                success: false,
            }));
        }
        if (item.mediaPublicId && (0, processAndUpload_1.isCloudinaryConfigured)()) {
            try {
                yield cloudinary_1.default.uploader.destroy(item.mediaPublicId, {
                    resource_type: item.mediaType === enums_1.MediaType.VIDEO ? "video" : "image",
                });
            }
            catch (err) {
                console.warn("Cloudinary cleanup warning:", err === null || err === void 0 ? void 0 : err.message);
            }
        }
        return void res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Portfolio item deleted",
        });
    }
    catch (error) {
        next(error);
    }
});
exports.deletePortfolioItem = deletePortfolioItem;
