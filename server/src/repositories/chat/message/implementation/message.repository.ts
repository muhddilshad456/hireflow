import { Types, QueryFilter } from "mongoose";
import { MessageEntity } from "../../../../interfaces/chat/message";
import { IMessage, MessageModel } from "../../../../models/chat/message";
import { BaseRepository } from "../../../base/implementation/base.repository";
import { IMessageRepository } from "../interface/IMessageRepository";
import { injectable } from "inversify";

@injectable()
export class MessageRepository
  extends BaseRepository<IMessage>
  implements IMessageRepository
{
  constructor() {
    super(MessageModel);
  }

  async findByConversation(
    conversationId: Types.ObjectId,
    viewerId: Types.ObjectId,
    cursor?: Types.ObjectId,
    limit = 30,
  ): Promise<MessageEntity[]> {
    const query: QueryFilter<IMessage> = {
      conversationId,
      deletedFor: { $ne: viewerId }, // hides "deleted for me"
    };
    if (cursor) query._id = { $lt: cursor };
    return MessageModel.find(query).sort({ _id: 1 }).limit(limit).lean();
  }

  async markReadByRecipient(
    conversationId: Types.ObjectId,
    recipientId: Types.ObjectId,
  ): Promise<void> {
    await MessageModel.updateMany(
      { conversationId, senderId: { $ne: recipientId }, isRead: false },
      { $set: { isRead: true } },
    );
  }
  async getUnreadCountsByConversation(
    conversationIds: Types.ObjectId[],
    senderRole: "company_recruiter" | "user",
    recipientId: Types.ObjectId,
  ) {
    return MessageModel.aggregate([
      {
        $match: {
          conversationId: { $in: conversationIds },
          senderRole,
          isRead: false,
          deletedAt: { $exists: false },
          deletedFor: { $ne: recipientId },
        },
      },
      { $group: { _id: "$conversationId", count: { $sum: 1 } } },
    ]);
  }
  async markDeletedForEveryone(messageId: Types.ObjectId): Promise<void> {
    await MessageModel.updateOne(
      { _id: messageId, deletedAt: { $exists: false } },
      {
        $set: { deletedAt: new Date() },
        $unset: { content: "", attachment: "" },
      },
    );
  }

  async addDeletedFor(
    messageId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<void> {
    await MessageModel.updateOne(
      { _id: messageId },
      { $addToSet: { deletedFor: userId } },
    );
  }

  async findLastByConversation(
    conversationId: Types.ObjectId,
  ): Promise<MessageEntity | null> {
    return MessageModel.findOne({ conversationId }).sort({ _id: -1 }).lean();
  }
}
