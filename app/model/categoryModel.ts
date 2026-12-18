import { Schema, Document, model } from "mongoose";

export interface ICategory {
  name: string;
  slug: string;
  description?: string;
  iconUrl?: string;

  isActive: boolean;
  sortOrder: number;

  createdAt: Date;
  updatedAt: Date;
}

interface ICategoryData extends ICategory, Document {}

// -------------------- MAIN SCHEMA --------------------

const categorySchema = new Schema<ICategoryData>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String },
    iconUrl: { type: String },

    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

categorySchema.index(
  { slug: 1 },
  { name: "idx_category_slug_unique", unique: true },
);
categorySchema.index(
  { isActive: 1, sortOrder: 1 },
  { name: "idx_category_active_order" },
);

export default model<ICategoryData>("Category", categorySchema);
