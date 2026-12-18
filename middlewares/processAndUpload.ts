import cloudinary from "../utils/cloudinary";
import sharp from "sharp";
import { Readable } from "stream";

export const isCloudinaryConfigured = (): boolean => {
  return Boolean(
    process.env.CLOUD_NAME?.trim() &&
      process.env.API_KEY?.trim() &&
      process.env.API_SECRET_KEY?.trim(),
  );
};

export const processAndUpload = async (
  fileBuffer: Buffer,
  folderKey: string,
): Promise<any> => {
  if (!fileBuffer) throw new Error("Sharp received an undefined buffer.");

  if (!isCloudinaryConfigured()) {
    throw new Error(
      "Cloud media storage (Cloudinary) is not configured in environment variables.",
    );
  }

  const processedBuffer = await sharp(fileBuffer)
    .resize({
      width: 1400,
      height: 1400,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({
      quality: 80,
      progressive: true,
      chromaSubsampling: "4:2:0",
      mozjpeg: true,
    })
    .toBuffer();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `pixora/${folderKey}`, resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      },
    );
    Readable.from(processedBuffer).pipe(stream);
  });
};

export const uploadVideoBuffer = async (
  fileBuffer: Buffer,
  folderKey: string,
): Promise<any> => {
  if (!fileBuffer) throw new Error("Received an undefined video buffer.");

  if (!isCloudinaryConfigured()) {
    throw new Error(
      "Cloud media storage (Cloudinary) is not configured in environment variables.",
    );
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `pixora/${folderKey}`, resource_type: "video" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      },
    );
    Readable.from(fileBuffer).pipe(stream);
  });
};
