import { Schema, Document, model, Types } from "mongoose";

export interface IService {
  providerId: Types.ObjectId; // ref -> ProviderProfile
  categoryId: Types.ObjectId; // ref -> Category

  title: string;
  description?: string;

  basePrice: number;
  basePriceMinor: number;
  currency: string;
  durationHours: number;
  deliverables: string[];

  isPublished: boolean;
  isActive: boolean;

  createdAt: Date;
  updatedAt: Date;
}

interface IServiceData extends IService, Document {}

// -------------------- MAIN SCHEMA --------------------

const serviceSchema = new Schema<IServiceData>(
  {
    providerId: {
      type: Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },

    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },

    basePrice: { type: Number, required: true, min: 0 },
    basePriceMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: "NGN" },
    durationHours: { type: Number, required: true, min: 1, default: 3 },
    deliverables: { type: [String], default: [] },

    isPublished: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

serviceSchema.index(
  { providerId: 1, isActive: 1, isPublished: 1 },
  { name: "idx_service_provider_published" },
);
serviceSchema.index({ categoryId: 1 }, { name: "idx_service_category" });

export default model<IServiceData>("Service", serviceSchema);
