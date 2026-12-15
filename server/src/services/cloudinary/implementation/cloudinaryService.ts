import { injectable } from "inversify";
import { cloudinaryInstance } from "../../../config/cloudinary";
import { ICloudinaryService } from "../interface/ICloudinaryService";
import { UploadedAsset } from "../../../types/cloudinary";

@injectable()
export class CloudinaryService implements ICloudinaryService {
  //* upload file and get string url
  async uploadFile(file: Express.Multer.File, folder: string): Promise<string> {
    return new Promise((resolve, reject) => {
      cloudinaryInstance.uploader
        .upload_stream(
          {
            folder,
            resource_type: "auto",
            public_id: Date.now().toString(),
          },
          (error, result) => {
            if (error) return reject(error);
            resolve(result?.secure_url || "");
          },
        )
        .end(file.buffer);
    });
  }
  //* upload file
  async uploadAttachment(
    file: Express.Multer.File,
    folder: string,
  ): Promise<UploadedAsset> {
    return new Promise((resolve, reject) => {
      cloudinaryInstance.uploader
        .upload_stream(
          { folder, resource_type: "auto", public_id: Date.now().toString() },
          (error, result) => {
            if (error || !result)
              return reject(error ?? new Error("Upload failed"));
            resolve({
              url: result.secure_url,
              publicId: result.public_id, // already includes the folder
              resourceType:
                result.resource_type as UploadedAsset["resourceType"],
            });
          },
        )
        .end(file.buffer);
    });
  }
  //* delete file
  async deleteFile(
    publicId: string,
    resourceType: "image" | "video" | "raw" = "image",
  ): Promise<void> {
    await cloudinaryInstance.uploader.destroy(publicId, {
      resource_type: resourceType,
      invalidate: true,
    });
  }
}
