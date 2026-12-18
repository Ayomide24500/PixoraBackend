import { Response, NextFunction } from "express";
import favoriteModel from "../model/favoriteModel";
import providerProfileModel from "../model/providerProfileModel";
import portfolioItemModel from "../model/portfolioItemModel";
import { mainError } from "../../error/mainError";
import { Http } from "../../utils/enums";
import { AuthenticatedRequest } from "../../utils/interfaces";

export const listFavorites = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const favorites = await favoriteModel
      .find({ customerId: req.user?.userId })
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
      .map((f: any) => f.providerId)
      .filter(Boolean);
    const pids = validProviders.map((p: any) => p._id);
    const portfolioRows = await portfolioItemModel
      .find({ providerId: { $in: pids } })
      .sort({ isFeatured: -1, sortOrder: 1 })
      .lean();
    const portfolioMap = new Map<string, any[]>();
    for (const item of portfolioRows) {
      const key = String(item.providerId);
      const list = portfolioMap.get(key) || [];
      if (list.length < 4) list.push(item);
      portfolioMap.set(key, list);
    }
    const enriched = validProviders.map((p: any) => ({
      ...p,
      portfolioItems: portfolioMap.get(String(p._id)) || [],
      isFavorited: true,
    }));
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Saved creators retrieved",
      data: enriched,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const toggleFavorite = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { providerId } = req.params;
    const customerId = req.user?.userId!;
    const provider = await providerProfileModel.findById(providerId).lean();
    if (!provider) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Provider not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const existing = await favoriteModel.findOne({ customerId, providerId });
    if (existing) {
      await existing.deleteOne();
      return void res.status(Http.Ok).json({
        success: true,
        status: Http.Ok,
        message: "Removed from saved favorites",
        data: { isFavorited: false },
      });
    }
    await favoriteModel.create({ customerId, providerId });
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message: "Saved to favorites",
      data: { isFavorited: true },
    });
  } catch (error: unknown) {
    next(error);
  }
};
