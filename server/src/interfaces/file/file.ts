export interface IFile {
  url: string;
  name: string;
  type: string;
  size: number;
  publicId?: string;
  resourceType?: "image" | "video" | "raw";
}
