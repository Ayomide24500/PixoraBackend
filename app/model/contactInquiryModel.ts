import { Schema, Document, model } from "mongoose";

export interface IContactInquiry {
  name: string;
  email: string;
  topic: string;
  message: string;
  status: "new" | "in_progress" | "resolved";
  createdAt: Date;
  updatedAt: Date;
}

interface IContactInquiryData extends IContactInquiry, Document {}

// -------------------- MAIN SCHEMA --------------------

const contactInquirySchema = new Schema<IContactInquiryData>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    topic: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["new", "in_progress", "resolved"],
      default: "new",
    },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

contactInquirySchema.index(
  { status: 1, createdAt: -1 },
  { name: "idx_contact_status_created" },
);

export default model<IContactInquiryData>(
  "ContactInquiry",
  contactInquirySchema,
);
