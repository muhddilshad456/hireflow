import { Schema, Types, model, Document } from "mongoose";

export interface IStoredFile {
  name: string;
  publicId: string;
  resourceType: "image" | "video" | "raw";
  format?: string;
  deliveryType: "authenticated";
}

export interface IJobApplicationStage extends Document {
  _id: Types.ObjectId;
  applicationId: Types.ObjectId;
  jobStageId: Types.ObjectId;
  status: "IN_PROGRESS" | "PASSED" | "FAILED";
  feedback?: string;
  startedAt?: Date;
  completedAt?: Date;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  // ---- Offer stage only ----
  offerLetterUrl?: string;
  offerLetter?: IStoredFile;
  offerSentAt?: Date;
  offerSentBy?: Types.ObjectId;
  offerResponse?: "ACCEPTED" | "DECLINED";
  offerRespondedAt?: Date;
  // ---- Assessment stage only ----
  assessmentResponseText?: string;
  assessmentResponseAttachment?: IStoredFile;
  assessmentResponseAttachmentUrl?: string;
  assessmentSubmittedAt?: Date;
  //---- Document verification stage only ----
  documents: string[];
  verificationDocuments?: IStoredFile[];
}

// Stored file schema
export const storedFileSchema = new Schema<IStoredFile>(
  {
    name: { type: String, required: true },
    publicId: { type: String, required: true },
    resourceType: {
      type: String,
      enum: ["image", "video", "raw"],
      required: true,
    },
    format: String,
    deliveryType: {
      type: String,
      enum: ["authenticated"],
      required: true,
    },
  },
  { _id: false },
);

const jobApplicationStageSchema = new Schema<IJobApplicationStage>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "JobApplication",
      required: true,
    },

    jobStageId: {
      type: Schema.Types.ObjectId,
      ref: "JobStage",
      required: true,
    },

    status: {
      type: String,
      enum: ["IN_PROGRESS", "PASSED", "FAILED"],
      default: "IN_PROGRESS",
    },

    feedback: String,
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
    offerLetterUrl: String,
    offerLetter: storedFileSchema,
    offerSentAt: Date,
    offerSentBy: { type: Schema.Types.ObjectId, ref: "User" },
    offerResponse: { type: String, enum: ["ACCEPTED", "DECLINED"] },
    offerRespondedAt: Date,
    startedAt: Date,
    completedAt: Date,
    assessmentResponseText: String,
    assessmentResponseAttachment: {
      type: storedFileSchema,
      default: undefined,
    },
    assessmentResponseAttachmentUrl: String,
    assessmentSubmittedAt: Date,

    documents: [String],
    verificationDocuments: [storedFileSchema],
  },
  { timestamps: true },
);

export const JobApplicationStageModel = model<IJobApplicationStage>(
  "JobApplicationStage",
  jobApplicationStageSchema,
);
