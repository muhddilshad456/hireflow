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
          {
            folder,
            resource_type: "auto",
            type: "authenticated", // not publicly reachable
            public_id: Date.now().toString(),
          },
          (error, result) => {
            if (error || !result)
              return reject(error ?? new Error("Upload failed"));
            resolve({
              publicId: result.public_id,
              resourceType:
                result.resource_type as UploadedAsset["resourceType"],
              format: result.format,
              deliveryType: "authenticated",
            });
          },
        )
        .end(file.buffer);
    });
  }

  getSignedUrl(
    asset: { publicId: string; resourceType?: string; format?: string },
    ttlSeconds = 3600,
  ): string {
    return cloudinaryInstance.utils.private_download_url(
      asset.publicId,
      asset.format ?? "",
      {
        resource_type: asset.resourceType ?? "image",
        type: "authenticated",
        expires_at: Math.floor(Date.now() / 1000) + ttlSeconds,
      },
    );
  }

  async deleteFile(
    publicId: string,
    resourceType = "image",
    deliveryType = "upload",
  ) {
    await cloudinaryInstance.uploader.destroy(publicId, {
      resource_type: resourceType,
      type: deliveryType,
      invalidate: true,
    });
  }
}
