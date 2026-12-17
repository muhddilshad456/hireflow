import { StoredAsset, UploadedAsset } from "../../../types/cloudinary";

export interface ICloudinaryService {
  uploadFile(file: Express.Multer.File, folder: string): Promise<string>;
  uploadAttachment(
    file: Express.Multer.File,
    folder: string,
  ): Promise<UploadedAsset>;
  getSignedUrl(asset: StoredAsset, ttlSeconds?: number): string;
  deleteFile(
    publicId: string,
    resourceType?: "image" | "video" | "raw",
    deliveryType?: "upload" | "authenticated",
  ): Promise<void>;
}
