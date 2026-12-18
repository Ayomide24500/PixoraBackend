import { Response, NextFunction, Request } from "express";
import mongoose from "mongoose";
import providerProfileModel from "../model/providerProfileModel";
import categoryModel from "../model/categoryModel";
import portfolioItemModel from "../model/portfolioItemModel";
import serviceModel from "../model/serviceModel";
import reviewModel from "../model/reviewModel";
import bookingModel from "../model/bookingModel";
import favoriteModel from "../model/favoriteModel";
import userModel from "../model/userModel";
import cloudinary from "../../utils/cloudinary";
import { mainError } from "../../error/mainError";
import {
  BookingStatus,
  Http,
  MediaType,
  VerificationStatus,
} from "../../utils/enums";
import { AuthenticatedRequest } from "../../utils/interfaces";
import {
  isCloudinaryConfigured,
  processAndUpload,
  uploadVideoBuffer,
} from "../../middlewares/processAndUpload";
import { toMinorUnits } from "../../utils/helperFunctions";

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export const discoverProviders = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const {
      q,
      category,
      state,
      city,
      area,
      location,
      minPrice,
      maxPrice,
      verifiedOnly,
      availableDate,
      minRating,
      page = "1",
      limit = "18",
    } = req.query as Record<string, string | undefined>;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 18));
    const query: Record<string, any> = {
      isActive: true,
      isAcceptingBookings: true,
    };
    if (verifiedOnly === "true") {
      query.verificationStatus = VerificationStatus.VERIFIED;
    }
    if (minRating && Number(minRating) > 0) {
      query.ratingAverage = { $gte: Number(minRating) };
    }
    let matchedCategoryId: string | null = null;
    if (category && category.trim() && category.toLowerCase() !== "all") {
      if (mongoose.Types.ObjectId.isValid(category)) {
        matchedCategoryId = category;
        query.categoryIds = new mongoose.Types.ObjectId(category);
      } else {
        const catDoc = await categoryModel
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
        } else {
          return void res.status(Http.Ok).json({
            success: true,
            status: Http.Ok,
            message: "Providers retrieved successfully",
            data: [],
            pagination: { page: pageNum, limit: limitNum, total: 0, pages: 0 },
          });
        }
      }
    }
    if (state?.trim()) {
      query.state = new RegExp(state.trim(), "i");
    }
    if (city?.trim()) {
      query.city = new RegExp(city.trim(), "i");
    }
    if (area?.trim()) {
      query.area = new RegExp(area.trim(), "i");
    }
    if (location?.trim()) {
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
    const minP =
      minPrice !== undefined && minPrice !== "" ? Number(minPrice) : null;
    const maxP =
      maxPrice !== undefined && maxPrice !== "" ? Number(maxPrice) : null;
    if (minP !== null && !Number.isNaN(minP)) {
      query.priceRangeMax = { $gte: minP };
    }
    if (maxP !== null && !Number.isNaN(maxP)) {
      query.priceRangeMin = { $lte: maxP };
    }
    if (q?.trim()) {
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
    let excludedProviderIds = new Set<string>();
    if (availableDate?.trim()) {
      const parsedDate = new Date(availableDate);
      if (!Number.isNaN(parsedDate.getTime())) {
        const dateISO = parsedDate.toISOString().slice(0, 10);
        const dayKey = DAY_KEYS[parsedDate.getUTCDay()];
        query.availabilityDays = dayKey;
        query.blockedDates = { $ne: dateISO };

        const dayStart = new Date(`${dateISO}T00:00:00.000Z`);
        const dayEnd = new Date(`${dateISO}T23:59:59.999Z`);
        const busyBookings = await bookingModel
          .find({
            eventDate: { $gte: dayStart, $lte: dayEnd },
            bookingStatus: {
              $in: [
                BookingStatus.CONFIRMED,
                BookingStatus.IN_PROGRESS,
                BookingStatus.AWAITING_COMPLETION,
              ],
            },
          })
          .select("providerId")
          .lean();
        excludedProviderIds = new Set(
          busyBookings.map((b) => String(b.providerId)),
        );
      }
    }
    const candidates = await providerProfileModel
      .find(query)
      .populate({
        path: "userId",
        select: "fullName avatarUrl isActive isSuspended",
        match: { isActive: true, isSuspended: false },
      })
      .populate("categoryIds", "name slug")
      .lean();
    const activeCandidates = candidates.filter(
      (p) => p.userId && !excludedProviderIds.has(String(p._id)),
    );
    const providerIds = activeCandidates.map((p) => p._id);
    const [portfolioRows, serviceRows, favoriteRows] = await Promise.all([
      portfolioItemModel
        .find({ providerId: { $in: providerIds } })
        .sort({ isFeatured: -1, sortOrder: 1, createdAt: -1 })
        .lean(),
      serviceModel
        .find({
          providerId: { $in: providerIds },
          isActive: true,
          isPublished: true,
        })
        .populate("categoryId", "name slug")
        .lean(),
      req.user?.userId
        ? favoriteModel
            .find({
              customerId: req.user.userId,
              providerId: { $in: providerIds },
            })
            .select("providerId")
            .lean()
        : Promise.resolve([]),
    ]);
    const portfolioMap = new Map<string, any[]>();
    for (const item of portfolioRows) {
      const key = String(item.providerId);
      const list = portfolioMap.get(key) || [];
      if (list.length < 6) list.push(item);
      portfolioMap.set(key, list);
    }
    const serviceMap = new Map<string, any[]>();
    for (const srv of serviceRows) {
      const key = String(srv.providerId);
      const list = serviceMap.get(key) || [];
      list.push(srv);
      serviceMap.set(key, list);
    }
    const favoriteSet = new Set(
      favoriteRows.map((f: any) => String(f.providerId)),
    );
    const scored = activeCandidates.map((provider: any) => {
      const pid = String(provider._id);
      const portfolio = portfolioMap.get(pid) || [];
      const services = serviceMap.get(pid) || [];

      let score = 0;
      if (provider.verificationStatus === VerificationStatus.VERIFIED) {
        score += 30;
      }
      score += (provider.ratingAverage || 0) * 12;
      score += Math.min(
        20,
        Math.log10((provider.completedJobsCount || 0) + 1) * 10,
      );
      score += ((provider.responseRatePercent ?? 90) / 100) * 10;
      if (provider.responseTimeMinutes && provider.responseTimeMinutes <= 30) {
        score += 8;
      }
      if (portfolio.length > 0) {
        score += Math.min(12, portfolio.length * 3);
      }
      if (
        matchedCategoryId &&
        (provider.categoryIds || []).some(
          (c: any) => String(c._id || c) === matchedCategoryId,
        )
      ) {
        score += 15;
      }
      if (
        location?.trim() &&
        provider.area &&
        location.toLowerCase().includes(provider.area.toLowerCase())
      ) {
        score += 15;
      }
      if (
        maxP !== null &&
        !Number.isNaN(maxP) &&
        provider.priceRangeMin <= maxP
      ) {
        score += 12;
      }

      return {
        ...provider,
        portfolioItems: portfolio,
        services,
        isFavorited: favoriteSet.has(pid),
        _suitabilityScore: score,
      };
    });
    scored.sort((a, b) => b._suitabilityScore - a._suitabilityScore);
    const total = scored.length;
    const start = (pageNum - 1) * limitNum;
    const paginated = scored
      .slice(start, start + limitNum)
      .map(({ _suitabilityScore, ...rest }) => rest);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Providers retrieved successfully",
      data: paginated,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const getProviderById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const provider = await providerProfileModel
      .findById(id)
      .select(
        "-idDocumentUrl -idDocumentType -verificationNotes -verificationSubmittedAt -verificationReviewedAt -providerTermsAcceptedAt",
      )
      .populate(
        "userId",
        "fullName avatarUrl isEmailVerified isActive isSuspended",
      )
      .populate("categoryIds", "name slug description")
      .lean();
    if (!provider || !provider.isActive) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Provider profile not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const [portfolioItems, services, reviews, fav] = await Promise.all([
      portfolioItemModel
        .find({ providerId: provider._id })
        .populate("categoryId", "name slug")
        .sort({ isFeatured: -1, sortOrder: 1, createdAt: -1 })
        .lean(),
      serviceModel
        .find({
          providerId: provider._id,
          isActive: true,
          isPublished: true,
        })
        .populate("categoryId", "name slug")
        .sort({ basePrice: 1 })
        .lean(),
      reviewModel
        .find({ providerId: provider._id })
        .populate("customerId", "fullName avatarUrl")
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      req.user?.userId
        ? favoriteModel
            .findOne({
              customerId: req.user.userId,
              providerId: provider._id,
            })
            .lean()
        : Promise.resolve(null),
    ]);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Provider details retrieved",
      data: {
        provider,
        portfolioItems,
        services,
        reviews,
        isFavorited: Boolean(fav),
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const getMyProviderProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    let profile = await providerProfileModel
      .findOne({ userId: req.user?.userId })
      .populate("categoryIds", "name slug");
    if (!profile) {
      const user = await userModel.findById(req.user?.userId);
      if (!user) {
        return next(
          new mainError({
            name: "Not Found",
            message: "User not found",
            status: Http.Bad,
            success: false,
          }),
        );
      }
      profile = await providerProfileModel.create({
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
    const [services, portfolioItems, reviews] = await Promise.all([
      serviceModel
        .find({ providerId: profile._id, isActive: true })
        .populate("categoryId", "name slug")
        .sort({ createdAt: -1 })
        .lean(),
      portfolioItemModel
        .find({ providerId: profile._id })
        .populate("categoryId", "name slug")
        .sort({ isFeatured: -1, sortOrder: 1, createdAt: -1 })
        .lean(),
      reviewModel
        .find({ providerId: profile._id })
        .populate("customerId", "fullName avatarUrl")
        .sort({ createdAt: -1 })
        .lean(),
    ]);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Provider workspace profile retrieved",
      data: {
        providerProfile: profile,
        services,
        portfolioItems,
        reviews,
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const upsertMyProviderProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return next(
        new mainError({
          name: "Authentication Error",
          message: "Unauthorized",
          status: Http.Unauthorized,
          success: false,
        }),
      );
    }
    const {
      businessName,
      bio,
      categoryIds,
      country,
      state,
      city,
      area,
      priceRangeMin,
      priceRangeMax,
      currency,
      equipment,
      socialLinks,
      availabilityDays,
      blockedDates,
      isAcceptingBookings,
      providerTermsAccepted,
      providerTermsVersion,
      phone,
    } = req.body;
    if (phone !== undefined) {
      const cleaned = String(phone).trim();
      if (cleaned) {
        const dup = await userModel.findOne({
          phone: cleaned,
          _id: { $ne: userId },
        });
        if (dup) {
          return next(
            new mainError({
              name: "Conflict Error",
              message:
                "Phone number is already associated with another account",
              status: Http.Conflict,
              success: false,
            }),
          );
        }
        await userModel.findByIdAndUpdate(userId, { $set: { phone: cleaned } });
      }
    }
    let profile = await providerProfileModel.findOne({ userId });
    if (!profile) {
      profile = new providerProfileModel({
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
    if (bio !== undefined) profile.bio = String(bio).trim();
    if (Array.isArray(categoryIds)) {
      const validIds: mongoose.Types.ObjectId[] = [];
      for (const cid of categoryIds) {
        if (mongoose.Types.ObjectId.isValid(cid)) {
          validIds.push(new mongoose.Types.ObjectId(cid));
        } else if (typeof cid === "string" && cid.trim()) {
          const catDoc = await categoryModel
            .findOne({
              $or: [
                { slug: cid.trim().toLowerCase() },
                { name: new RegExp(`^${cid.trim()}$`, "i") },
              ],
            })
            .lean();
          if (catDoc) validIds.push(catDoc._id as mongoose.Types.ObjectId);
        }
      }
      profile.categoryIds = validIds;
    }
    if (country !== undefined) profile.country = String(country).trim();
    if (state !== undefined) profile.state = String(state).trim();
    if (city !== undefined) profile.city = String(city).trim();
    if (area !== undefined) profile.area = String(area).trim();
    if (currency !== undefined) profile.currency = String(currency).trim();
    if (priceRangeMin !== undefined) {
      const minVal = Number(priceRangeMin);
      if (Number.isNaN(minVal) || minVal < 0) {
        return next(
          new mainError({
            name: "Validation Error",
            message: "Minimum price must be zero or positive",
            status: Http.Bad_Request,
            success: false,
          }),
        );
      }
      profile.priceRangeMin = minVal;
    }
    if (priceRangeMax !== undefined) {
      const maxVal = Number(priceRangeMax);
      if (Number.isNaN(maxVal) || maxVal < 0) {
        return next(
          new mainError({
            name: "Validation Error",
            message: "Maximum price must be zero or positive",
            status: Http.Bad_Request,
            success: false,
          }),
        );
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
        instagram: socialLinks.instagram?.trim() || undefined,
        tiktok: socialLinks.tiktok?.trim() || undefined,
        youtube: socialLinks.youtube?.trim() || undefined,
        website: socialLinks.website?.trim() || undefined,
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
    await profile.save();
    await profile.populate("categoryIds", "name slug");
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Provider profile saved successfully",
      data: profile,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const submitProviderVerification = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const profile = await providerProfileModel.findOne({
      userId: req.user?.userId,
    });
    if (!profile) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Provider profile not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const { idDocumentType, idDocumentUrl, verificationNotes } = req.body;
    let resolvedDocUrl = idDocumentUrl ? String(idDocumentUrl).trim() : "";
    if (req.file) {
      if (!isCloudinaryConfigured()) {
        return next(
          new mainError({
            name: "Configuration Error",
            message:
              "Cloud storage (Cloudinary) is not configured for document uploads yet.",
            status: Http.Bad_Request,
            success: false,
          }),
        );
      }

      if (req.file.mimetype === "application/pdf") {
        const result: any = await new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder: `pixora/verifications/${profile._id}`,
              resource_type: "raw",
            },
            (err, resUpload) => (err ? reject(err) : resolve(resUpload)),
          );
          stream.end(req.file!.buffer);
        });
        resolvedDocUrl = result.secure_url;
      } else {
        const uploaded = await processAndUpload(
          req.file.buffer,
          `verifications/${profile._id}`,
        );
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
    profile.verificationStatus = VerificationStatus.PENDING;
    profile.verificationSubmittedAt = new Date();
    await profile.save();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Verification request submitted for admin review",
      data: profile,
    });
  } catch (error: unknown) {
    next(error);
  }
};

// -------------------- SERVICES MANAGEMENT --------------------

export const createProviderService = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const profile = await providerProfileModel.findOne({
      userId: req.user?.userId,
    });
    if (!profile) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Provider profile not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const {
      categoryId,
      title,
      description,
      basePrice,
      durationHours,
      deliverables,
      isPublished,
    } = req.body;
    if (!categoryId || !title || basePrice === undefined) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Category, title, and base price are required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const numericPrice = Number(basePrice);
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Base price must be greater than zero",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const wantsPublish = isPublished !== false;
    if (wantsPublish && !profile.providerTermsAccepted) {
      return next(
        new mainError({
          name: "Agreement Required",
          message:
            "Please accept the Pixora Provider Agreement before publishing a service",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const service = await serviceModel.create({
      providerId: profile._id,
      categoryId,
      title: String(title).trim(),
      description: description ? String(description).trim() : undefined,
      basePrice: numericPrice,
      basePriceMinor: toMinorUnits(numericPrice),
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
    if (
      !profile.categoryIds.some((c) => String(c) === String(categoryId)) &&
      mongoose.Types.ObjectId.isValid(categoryId)
    ) {
      profile.categoryIds.push(new mongoose.Types.ObjectId(categoryId));
    }
    await profile.save();
    await service.populate("categoryId", "name slug");
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message: "Service created successfully",
      data: service,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const updateProviderService = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const profile = await providerProfileModel.findOne({
      userId: req.user?.userId,
    });
    if (!profile) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Provider profile not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const { serviceId } = req.params;
    const service = await serviceModel.findOne({
      _id: serviceId,
      providerId: profile._id,
      isActive: true,
    });
    if (!service) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Service not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const {
      title,
      description,
      basePrice,
      durationHours,
      deliverables,
      isPublished,
      categoryId,
    } = req.body;
    if (isPublished === true && !profile.providerTermsAccepted) {
      return next(
        new mainError({
          name: "Agreement Required",
          message:
            "Please accept the Pixora Provider Agreement before publishing a service",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (title !== undefined) service.title = String(title).trim();
    if (description !== undefined)
      service.description = String(description).trim();
    if (
      categoryId !== undefined &&
      mongoose.Types.ObjectId.isValid(categoryId)
    ) {
      service.categoryId = new mongoose.Types.ObjectId(categoryId);
    }
    if (basePrice !== undefined) {
      const numericPrice = Number(basePrice);
      if (Number.isNaN(numericPrice) || numericPrice <= 0) {
        return next(
          new mainError({
            name: "Validation Error",
            message: "Base price must be greater than zero",
            status: Http.Bad_Request,
            success: false,
          }),
        );
      }
      service.basePrice = numericPrice;
      service.basePriceMinor = toMinorUnits(numericPrice);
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
    await service.save();
    await service.populate("categoryId", "name slug");
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Service updated successfully",
      data: service,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const deleteProviderService = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const profile = await providerProfileModel.findOne({
      userId: req.user?.userId,
    });
    if (!profile) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Provider profile not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const { serviceId } = req.params;
    const service = await serviceModel.findOneAndUpdate(
      { _id: serviceId, providerId: profile._id },
      { $set: { isActive: false, isPublished: false } },
      { new: true },
    );
    if (!service) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Service not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Service removed successfully",
    });
  } catch (error: unknown) {
    next(error);
  }
};

// -------------------- PORTFOLIO MANAGEMENT --------------------

export const addPortfolioItem = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const profile = await providerProfileModel.findOne({
      userId: req.user?.userId,
    });
    if (!profile) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Provider profile not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const {
      categoryId,
      mediaType,
      mediaUrl,
      thumbnailUrl,
      caption,
      isFeatured,
    } = req.body;
    let resolvedMediaUrl = mediaUrl ? String(mediaUrl).trim() : "";
    let resolvedPublicId: string | undefined;
    let resolvedMediaType: MediaType =
      mediaType === MediaType.VIDEO ? MediaType.VIDEO : MediaType.IMAGE;
    if (req.file) {
      const isVideo = req.file.mimetype.startsWith("video/");
      resolvedMediaType = isVideo ? MediaType.VIDEO : MediaType.IMAGE;

      if (!isCloudinaryConfigured()) {
        return next(
          new mainError({
            name: "Configuration Error",
            message:
              "Cloud storage (Cloudinary) is not configured for file uploads yet. Please configure CLOUD_NAME, API_KEY, API_SECRET_KEY or provide an external media URL.",
            status: Http.Bad_Request,
            success: false,
          }),
        );
      }

      const uploaded = isVideo
        ? await uploadVideoBuffer(req.file.buffer, `portfolio/${profile._id}`)
        : await processAndUpload(req.file.buffer, `portfolio/${profile._id}`);

      resolvedMediaUrl = uploaded.secure_url;
      resolvedPublicId = uploaded.public_id;
    }
    if (!resolvedMediaUrl || resolvedMediaUrl.startsWith("data:")) {
      return next(
        new mainError({
          name: "Validation Error",
          message:
            "A valid cloud/object storage media file or HTTPS URL is required (base64 data URIs are not permitted)",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const item = await portfolioItemModel.create({
      providerId: profile._id,
      categoryId:
        categoryId && mongoose.Types.ObjectId.isValid(categoryId)
          ? categoryId
          : undefined,
      mediaType: resolvedMediaType,
      mediaUrl: resolvedMediaUrl,
      mediaPublicId: resolvedPublicId,
      thumbnailUrl: thumbnailUrl ? String(thumbnailUrl).trim() : undefined,
      caption: caption ? String(caption).trim() : undefined,
      isFeatured: isFeatured === true || isFeatured === "true",
    });
    await item.populate("categoryId", "name slug");
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message: "Portfolio item added successfully",
      data: item,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const deletePortfolioItem = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const profile = await providerProfileModel.findOne({
      userId: req.user?.userId,
    });
    if (!profile) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Provider profile not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const { itemId } = req.params;
    const item = await portfolioItemModel.findOneAndDelete({
      _id: itemId,
      providerId: profile._id,
    });
    if (!item) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Portfolio item not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    if (item.mediaPublicId && isCloudinaryConfigured()) {
      try {
        await cloudinary.uploader.destroy(item.mediaPublicId, {
          resource_type: item.mediaType === MediaType.VIDEO ? "video" : "image",
        });
      } catch (err: any) {
        console.warn("Cloudinary cleanup warning:", err?.message);
      }
    }
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Portfolio item deleted",
    });
  } catch (error: unknown) {
    next(error);
  }
};
