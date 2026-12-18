import { Schema, Document, model, Types } from "mongoose";

// Future-ready schema for Camera, Lens, Lighting, Drone, Gimbal rental & sales expansion.
export interface IEquipmentListing {
  ownerId: Types.ObjectId; // ref -> User
  providerProfileId?: Types.ObjectId; // ref -> ProviderProfile

  title: string;
  equipmentType:
    | "camera"
    | "lens"
    | "lighting"
    | "microphone"
    | "drone"
    | "gimbal"
    | "other";
  listingMode: "rental" | "sale";
  description?: string;

  dailyRate?: number;
  salePrice?: number;
  currency: string;

  city: string;
  state: string;
  images: string[];

  isAvailable: boolean;
  isActive: boolean;

  createdAt: Date;
  updatedAt: Date;
}

interface IEquipmentListingData extends IEquipmentListing, Document {}

// -------------------- MAIN SCHEMA --------------------

const equipmentListingSchema = new Schema<IEquipmentListingData>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    providerProfileId: {
      type: Schema.Types.ObjectId,
      ref: "ProviderProfile",
    },

    title: { type: String, required: true, trim: true },
    equipmentType: {
      type: String,
      enum: [
        "camera",
        "lens",
        "lighting",
        "microphone",
        "drone",
        "gimbal",
        "other",
      ],
      required: true,
    },
    listingMode: {
      type: String,
      enum: ["rental", "sale"],
      default: "rental",
    },
    description: { type: String, trim: true },

    dailyRate: { type: Number, min: 0 },
    salePrice: { type: Number, min: 0 },
    currency: { type: String, default: "NGN" },

    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    images: { type: [String], default: [] },

    isAvailable: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

equipmentListingSchema.index(
  { equipmentType: 1, listingMode: 1, isAvailable: 1, isActive: 1 },
  { name: "idx_equipment_filter" },
);

export default model<IEquipmentListingData>(
  "EquipmentListing",
  equipmentListingSchema,
);
