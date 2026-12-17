import { Types } from "mongoose";
import {
  MessageEntity,
  SenderRole,
} from "../../../../../interfaces/chat/message";
import { IMessage } from "../../../../../models/chat/message";

export interface IMessageService {
  sendMessage(params: {
    conversationId: Types.ObjectId;
    senderId: Types.ObjectId;
    senderRole: SenderRole;
    content?: string;
    attachment?: Express.Multer.File;
  }): Promise<MessageEntity>;
  getMessages(
    conversationId: Types.ObjectId,
    userId: Types.ObjectId,
    cursor?: string,
    limit?: number,
  ): Promise<MessageEntity[]>;
  markAsRead(
    conversationId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<void>;
  getUnreadConversationCountForJob(
    recruiterId: Types.ObjectId,
    jobId: Types.ObjectId,
  ): Promise<number>;
  getUnreadCountForApplication(
    userId: Types.ObjectId,
    applicationId: Types.ObjectId,
  ): Promise<number>;
  deleteMessage(params: {
    conversationId: Types.ObjectId;
    messageId: Types.ObjectId;
    userId: Types.ObjectId;
    scope: "me" | "everyone";
  }): Promise<void>;
}
