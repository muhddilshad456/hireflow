import mongoose, { Schema, Document, Types } from "mongoose";

export interface IMessage extends Document {
  _id: Types.ObjectId;
  conversationId: Types.ObjectId;
  senderId: Types.ObjectId;
  senderRole: "company_recruiter" | "user";
  content?: string;
  attachment?: {
    url?: string;
    name: string;
    type: string;
    size: number;
    publicId?: string;
    resourceType?: "image" | "video" | "raw";
    format?: string;
    deliveryType?: "upload" | "authenticated";
  };
  isRead: boolean;
  createdAt: Date;
  deletedAt?: Date;
  deletedFor: Types.ObjectId[];
}

const messageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    senderRole: {
      type: String,
      enum: ["company_recruiter", "user"],
      required: true,
    },
    content: { type: String },
    attachment: {
      url: { type: String },
      name: { type: String },
      type: { type: String },
      size: { type: Number },
      publicId: { type: String },
      resourceType: { type: String, enum: ["image", "video", "raw"] },
      format: { type: String },
      deliveryType: { type: String, enum: ["upload", "authenticated"] },
    },
    isRead: { type: Boolean, default: false },
    deletedAt: { type: Date, default: undefined },
    deletedFor: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

messageSchema.index({
  conversationId: 1,
  createdAt: -1,
  senderRole: 1,
  isRead: 1,
});

export const MessageModel = mongoose.model<IMessage>("Message", messageSchema);
