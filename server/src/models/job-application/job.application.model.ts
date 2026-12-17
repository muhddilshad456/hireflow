import { Schema, Document, Types, model } from "mongoose";

export interface IJobApplication extends Document {
  _id: Types.ObjectId;

  applicationNumber: string;

  jobId: Types.ObjectId;
  userId: Types.ObjectId;

  resumeUrl?: string;
  coverLetter: string;
  resume?: {
    name: string;
    url?: string;
    publicId?: string;
    resourceType?: "image" | "video" | "raw";
    format?: string;
    deliveryType?: "upload" | "authenticated";
  };

  status: "IN_PROGRESS" | "REJECTED" | "SELECTED" | "WITHDRAWN";

  currentStageId?: Types.ObjectId;

  appliedAt: Date;

  finalizedAt?: Date;
}

const jobApplicationSchema = new Schema<IJobApplication>(
  {
    jobId: {
      type: Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },

    applicationNumber: {
      type: String,
      unique: true,
      required: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    resumeUrl: {
      type: String,
    },

    coverLetter: {
      type: String,
    },
    resume: {
      name: { type: String, required: true },
      url: { type: String },
      publicId: { type: String },
      resourceType: { type: String, enum: ["image", "video", "raw"] },
      format: { type: String },
      deliveryType: { type: String, enum: ["upload", "authenticated"] },
    },

    status: {
      type: String,
      enum: [
        "IN_PROGRESS",
        "REJECTED",
        "SELECTED",
        "OFFER_SENT",
        "ACCEPTED",
        "DECLINED",
      ],
      default: "IN_PROGRESS",
    },

    currentStageId: {
      type: Schema.Types.ObjectId,
      ref: "JobApplicationStage",
    },

    appliedAt: {
      type: Date,
      default: Date.now,
    },

    finalizedAt: {
      type: Date,
    },
  },
  { timestamps: true },
);

export const JobApplicationModel = model<IJobApplication>(
  "JobApplication",
  jobApplicationSchema,
);
