import multer from "multer";
import fs from "fs";
import path from "path";

const uploadDir = "./uploads";

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "./uploads/");
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const fileName = file.fieldname + "-" + uniqueSuffix + ".jpg";
    console.log("Saving file as:", fileName);
    cb(null, fileName);
  },
});

const storage2 = multer.memoryStorage();

export const uploadImage = multer({
  storage: storage,
  fileFilter: async function (req: any, file: any, callback: any) {
    var ext: any = file.mimetype;
    if (
      ext !== "image/jpeg" &&
      ext !== "image/jpg" &&
      ext !== "image/gif" &&
      ext !== "image/png"
    ) {
      return callback(new Error("Only images are allowed"));
    }
    callback(null, true);
  },
  limits: { fileSize: 1048576 },
}).single("file");

export const uploadImageGeneric = multer({
  storage: storage2,
  fileFilter: (req, file, callback) => {
    const allowedTypes = [
      "image/jpeg",
      "image/jpg",
      "image/gif",
      "image/png",
      "image/webp",
    ];
    if (!allowedTypes.includes(file.mimetype)) {
      return callback(new Error("Only images are allowed"));
    }
    callback(null, true);
  },
  limits: { fileSize: 10 * 1024 * 1024 },
});

export const uploadPortfolioMedia = multer({
  storage: storage2,
  fileFilter: (req, file, callback) => {
    const allowedTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "video/mp4",
      "video/quicktime",
      "video/webm",
    ];
    if (!allowedTypes.includes(file.mimetype)) {
      return callback(
        new Error(
          "Only JPG, PNG, WebP images or MP4, MOV, WebM videos are allowed",
        ),
      );
    }
    callback(null, true);
  },
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max
});

export const uploadVerificationDoc = multer({
  storage: storage2,
  fileFilter: (req, file, callback) => {
    const allowedTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    if (!allowedTypes.includes(file.mimetype)) {
      return callback(
        new Error("Only JPG, PNG, WebP images or PDF files are allowed"),
      );
    }
    callback(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

export const uploadStudentCSV = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (
      file.mimetype === "text/csv" ||
      file.mimetype === "application/vnd.ms-excel"
    ) {
      cb(null, true);
    } else {
      cb(new Error("Only CSV files are allowed!"));
    }
  },
});

const fileFilter = (req: any, file: any, cb: any) => {
  if (
    file.mimetype ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    file.mimetype === "text/csv"
  ) {
    cb(null, true);
  } else {
    cb(new Error("Only Excel files (.xlsx) and CSV files are allowed"));
  }
};

export const uploadFile = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 1024 * 1024 * 5 },
});

export const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "application/json") {
      return cb(new Error("Only .json files are allowed"));
    }
    cb(null, true);
  },
});

export const uploadFiles = multer({
  storage: multer.memoryStorage(),

  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error("Only PDF and Word (.docx) files are allowed"));
    }

    cb(null, true);
  },

  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB (adjust if needed)
  },
});

const theoryUploadDir = path.join(__dirname, "../../uploads/theory-papers");
if (!fs.existsSync(theoryUploadDir)) {
  fs.mkdirSync(theoryUploadDir, { recursive: true });
}

const theoryStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, theoryUploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const originalName = path.basename(
      file.originalname,
      path.extname(file.originalname),
    );
    const filename = `${originalName}-${uniqueSuffix}.docx`;
    console.log("Uploading theory paper:", filename);
    cb(null, filename);
  },
});

export const uploadTheoryPaper = multer({
  storage: theoryStorage,
  fileFilter: (req: any, file: any, cb: any) => {
    if (
      file.mimetype !==
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      return cb(new Error("Only .docx theory papers are allowed!"));
    }
    cb(null, true);
  },
  limits: {
    fileSize: 1024 * 1024 * 10,
  },
}).single("theoryPaperFile");

export const uploadObjectivePaper = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const ext = path.extname(file.originalname);
      cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
    },
  }),

  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      "text/csv",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ];

    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      (req as any).fileValidationError =
        "Only .csv, .xls, or .xlsx files are allowed for question upload.";
      cb(null, false);
    }
  },
});

const rawLessonUploadDir = path.join(
  __dirname,
  "../../uploads/raw-lesson-notes",
);
if (!fs.existsSync(rawLessonUploadDir)) {
  fs.mkdirSync(rawLessonUploadDir, { recursive: true });
}

export const rawLessonStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, rawLessonUploadDir),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

export const uploadRawLessonFile = multer({
  storage: rawLessonStorage,
  fileFilter: (req, file, cb) => {
    const allowed = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
    ];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error("Only PDF or Word (.doc/.docx) files are allowed!"));
    }
    cb(null, true);
  },
  limits: { fileSize: 1024 * 1024 * 15 },
}).single("file");
