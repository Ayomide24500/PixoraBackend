import { Schema, Document, model, Types } from "mongoose";
import { MediaType } from "../../utils/enums";
export interface IPortfolioItem {
  providerId: Types.ObjectId; // ref -> ProviderProfile
  categoryId?: Types.ObjectId; // ref -> Category

  mediaType: MediaType;
  mediaUrl: string; // object storage URL, not stored in DB directly
  mediaPublicId?: string;
  thumbnailUrl?: string;
  caption?: string;

  sortOrder: number;
  isFeatured: boolean;

  createdAt: Date;
  updatedAt: Date;
}

interface IPortfolioItemData extends IPortfolioItem, Document {}

// -------------------- MAIN SCHEMA --------------------

const portfolioItemSchema = new Schema<IPortfolioItemData>(
  {
    providerId: {
      type: Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
    },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category" },

    mediaType: {
      type: String,
      enum: Object.values(MediaType),
      required: true,
    },
    mediaUrl: { type: String, required: true },
    mediaPublicId: { type: String },
    thumbnailUrl: { type: String },
    caption: { type: String },

    sortOrder: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

portfolioItemSchema.index(
  { providerId: 1, sortOrder: 1 },
  { name: "idx_portfolio_provider_order" },
);
portfolioItemSchema.index(
  { categoryId: 1 },
  { name: "idx_portfolio_category" },
);
portfolioItemSchema.index(
  { providerId: 1, isFeatured: 1 },
  { name: "idx_portfolio_featured" },
);

export default model<IPortfolioItemData>("PortfolioItem", portfolioItemSchema);
