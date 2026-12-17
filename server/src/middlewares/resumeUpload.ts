import multer from "multer";
import { BadRequestError } from "../errors/bad-request.error";

const RESUME_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    RESUME_MIME_TYPES.includes(file.mimetype)
      ? cb(null, true)
      : cb(new BadRequestError("Resume must be a PDF, DOC or DOCX file")),
});
