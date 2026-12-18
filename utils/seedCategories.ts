import categoryModel from "../app/model/categoryModel";

const DEFAULT_CATEGORIES = [
  {
    name: "Photography",
    slug: "photography",
    description:
      "Portrait, wedding, editorial, product, and commercial photography.",
    sortOrder: 1,
  },
  {
    name: "Videography",
    slug: "videography",
    description:
      "Event films, brand reels, social video production, and highlight edits.",
    sortOrder: 2,
  },
  {
    name: "Cinematography",
    slug: "cinematography",
    description:
      "Cinema-grade production crews, music videos, documentaries, and commercials.",
    sortOrder: 3,
  },
  {
    name: "Event Coverage",
    slug: "event-coverage",
    description:
      "Full photo and video coverage for weddings, summits, concerts, and galas.",
    sortOrder: 4,
  },
  {
    name: "Livestreaming",
    slug: "livestreaming",
    description:
      "Multi-camera live broadcast and streaming for conferences and ceremonies.",
    sortOrder: 5,
  },
  {
    name: "Drone & Aerial",
    slug: "drone-aerial",
    description:
      "Licensed aerial cinematography, real estate flyovers, and event drone capture.",
    sortOrder: 6,
  },
  {
    name: "Video Editing",
    slug: "video-editing",
    description:
      "Post-production editing, color grading, sound design, and motion graphics.",
    sortOrder: 7,
  },
  {
    name: "Photo Editing",
    slug: "photo-editing",
    description:
      "High-end retouching, color correction, and editorial finishing.",
    sortOrder: 8,
  },
  {
    name: "Content Creation",
    slug: "content-creation",
    description:
      "Short-form reels, TikTok, UGC, and creative social campaign production.",
    sortOrder: 9,
  },
  {
    name: "Camera Operators",
    slug: "camera-operators",
    description:
      "Experienced Steadicam, gimbal, and A/B-cam operators for productions.",
    sortOrder: 10,
  },
];

export const seedDefaultCategories = async (): Promise<void> => {
  try {
    const existingCount = await categoryModel.countDocuments();
    if (existingCount > 0) return;

    await categoryModel.insertMany(DEFAULT_CATEGORIES, { ordered: false });
    console.log("✅ Seeded default Pixora visual production categories.");
  } catch (error: any) {
    if (error?.code !== 11000) {
      console.warn("⚠️ Category seeding notice:", error?.message);
    }
  }
};
