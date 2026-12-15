import { Types } from "mongoose";
import { IMessage } from "../../../../models/chat/message";
import { IBaseRepository } from "../../../base/interface/IBaseRepository";
import { MessageEntity } from "../../../../interfaces/chat/message";

export interface IMessageRepository extends IBaseRepository<IMessage> {
  findByConversation(
    conversationId: Types.ObjectId,
    viewerId: Types.ObjectId,
    cursor?: Types.ObjectId | null,
    limit?: number,
  ): Promise<MessageEntity[]>;

  markReadByRecipient(
    conversationId: Types.ObjectId,
    recipientId: Types.ObjectId,
  ): Promise<void>;

  getUnreadCountsByConversation(
    conversationIds: Types.ObjectId[],
    senderRole: "company_recruiter" | "user",
    recipientId: Types.ObjectId,
  ): Promise<{ _id: Types.ObjectId; count: number }[]>;

  markDeletedForEveryone(messageId: Types.ObjectId): Promise<void>;

  addDeletedFor(
    messageId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<void>;

  findLastByConversation(
    conversationId: Types.ObjectId,
  ): Promise<MessageEntity | null>;
}
