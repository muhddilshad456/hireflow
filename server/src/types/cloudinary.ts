export interface UploadedAsset {
  publicId: string;
  resourceType: "image" | "video" | "raw";
  format?: string;
  deliveryType: "authenticated";
}

export interface StoredAsset {
  publicId: string;
  resourceType?: string;
  format?: string;
}
