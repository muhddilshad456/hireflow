import { UploadedAsset } from "../../../types/cloudinary";

export interface ICloudinaryService {
  uploadFile(file: Express.Multer.File, folder: string): Promise<string>;
  uploadAttachment(
    file: Express.Multer.File,
    folder: string,
  ): Promise<UploadedAsset>;
  deleteFile(
    publicId: string,
    resourceType?: "image" | "video" | "raw",
  ): Promise<void>;
}
