import { Schema, Document, model, Types } from "mongoose";

export interface IFavorite {
  customerId: Types.ObjectId; // ref -> User
  providerId: Types.ObjectId; // ref -> ProviderProfile
  createdAt: Date;
  updatedAt: Date;
}

interface IFavoriteData extends IFavorite, Document {}

// -------------------- MAIN SCHEMA --------------------

const favoriteSchema = new Schema<IFavoriteData>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    providerId: {
      type: Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
    },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

favoriteSchema.index(
  { customerId: 1, providerId: 1 },
  { name: "idx_favorite_customer_provider_unique", unique: true },
);

export default model<IFavoriteData>("Favorite", favoriteSchema);
