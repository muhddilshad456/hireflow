export interface UploadedAsset {
  url: string;
  publicId: string;
  resourceType: "image" | "video" | "raw";
}
