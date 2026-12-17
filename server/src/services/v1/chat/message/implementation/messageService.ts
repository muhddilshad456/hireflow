import { Types } from "mongoose";
import { inject, injectable } from "inversify";
import { TYPES } from "../../../../../dependency-injection/types";
import { Logger } from "pino";
import { IMessageRepository } from "../../../../../repositories/chat/message/interface/IMessageRepository";
import { IConversationRepository } from "../../../../../repositories/chat/conversation/interface/IConversationRepository";
import { NotFoundError } from "../../../../../errors/not-found.error";
import { ForbiddenError } from "../../../../../errors/forbidden.error";
import { SenderRole } from "../../../../../interfaces/chat/message";
import { BadRequestError } from "../../../../../errors/bad-request.error";
import { ChatMapper } from "../../../../../mapper/chat/chatMapper";
import { CONVERSATION_MESSAGES } from "../../../../../constants/messages/chat/conversation";
import { MSG_MESSAGES } from "../../../../../constants/messages/chat/msg";
import { ICloudinaryService } from "../../../../cloudinary/interface/ICloudinaryService";
import { IMessageService } from "../interface/IMessageService";
import { IConversation } from "../../../../../models/chat/conversation";
import { IMessage } from "../../../../../models/chat/message";
import { MessageEntity } from "../../../../../interfaces/chat/message";
import { IChatEventPublisher } from "../../../../../events/chat/interface/IChatEventPublisher";
import { UnreadUpdatePayload } from "../../../../../interfaces/chat/conversation";
import { INotificationService } from "../../../notification/interface/INotificationService";
import { UploadedAsset } from "../../../../../types/cloudinary";
import { IFile } from "../../../../../interfaces/file/file";

@injectable()
export class MessageService implements IMessageService {
  constructor(
    @inject(TYPES.MessageRepository)
    private _messageRepository: IMessageRepository,
    @inject(TYPES.ConversationRepository)
    private _conversationRepository: IConversationRepository,
    @inject(TYPES.NotificationService)
    private _notificationService: INotificationService,
    @inject(TYPES.ChatEventPublisher)
    private _eventPublisher: IChatEventPublisher,
    @inject(TYPES.CloudinaryService)
    private _cloudinaryService: ICloudinaryService,
    @inject(TYPES.Logger)
    private _logger: Logger,
  ) {}
  //* helper
  private withAccess<T extends { attachment?: IFile }>(msg: T): T {
    const a = msg.attachment;
    if (!a?.publicId || a.deliveryType !== "authenticated") return msg; // legacy messages unchanged
    const url = this._cloudinaryService.getSignedUrl({
      publicId: a.publicId, // narrowed to string here
      resourceType: a.resourceType,
      format: a.format,
    });
    return { ...msg, attachment: { ...a, url } };
  }

  private async emitUnreadUpdate(
    convo: IConversation,
    receiverId: Types.ObjectId,
  ): Promise<void> {
    try {
      const isRecruiter = convo.recruiterId.equals(receiverId);
      const otherRole: SenderRole = isRecruiter ? "user" : "company_recruiter";
      const [counts, jobUnreadConversations] = await Promise.all([
        this._messageRepository.getUnreadCountsByConversation(
          [convo._id],
          otherRole,
          receiverId,
        ),
        isRecruiter
          ? this.getUnreadConversationCountForJob(receiverId, convo.jobId)
          : Promise.resolve(undefined),
      ]);
      const payload: UnreadUpdatePayload = {
        conversationId: convo._id.toString(),
        applicationId: convo.applicationId.toString(),
        jobId: convo.jobId.toString(),
        unreadCount: counts[0]?.count ?? 0,
        jobUnreadConversations,
      };
      this._eventPublisher.publishUnreadUpdate(receiverId.toString(), payload);
    } catch (error) {
      this._logger.warn({
        event: "UNREAD_UPDATE_FAILED",
        conversationId: convo._id,
        error,
      });
    }
  }
  //* security layer
  private async assertActiveParticipant(
    conversationId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<IConversation> {
    const convo = await this._conversationRepository.findById(
      conversationId.toString(),
    );
    if (!convo)
      throw new NotFoundError(CONVERSATION_MESSAGES.CONVERSATION_NOT_FOUND);

    const isParticipant =
      convo.recruiterId.equals(userId) || convo.userId.equals(userId);
    if (!isParticipant)
      throw new ForbiddenError(
        CONVERSATION_MESSAGES.CONVERSATION_FORBIDDEN_NOT_PARTICIPANT,
      );

    if (!convo.isActive)
      throw new ForbiddenError(
        CONVERSATION_MESSAGES.CONVERSATION_ALREADY_CLOSED,
      );

    return convo;
  }
  //* send message
  async sendMessage(params: {
    conversationId: Types.ObjectId;
    senderId: Types.ObjectId;
    senderRole: SenderRole;
    content?: string;
    attachment?: Express.Multer.File;
  }): Promise<MessageEntity> {
    const content = params.content?.trim();
    if (!content && !params.attachment)
      throw new BadRequestError(MSG_MESSAGES.MESSAGE_EMPTY);

    const convo = await this.assertActiveParticipant(
      params.conversationId,
      params.senderId,
    );

    let uploaded: UploadedAsset | undefined;
    let attachmentEntity;
    if (params.attachment) {
      uploaded = await this._cloudinaryService.uploadAttachment(
        params.attachment,
        "message-attachments",
      );
      attachmentEntity = ChatMapper.toChatAttachmentEntity(
        params.attachment,
        uploaded,
      );
    }

    let message: IMessage;
    try {
      message = await this._messageRepository.create(
        ChatMapper.toNewMessageEntity({
          ...params,
          content,
          attachment: attachmentEntity,
        }),
      );
    } catch (error) {
      // don't leave an orphaned file if the DB write fails
      if (uploaded) {
        await this._cloudinaryService
          .deleteFile(
            uploaded.publicId,
            uploaded.resourceType,
            uploaded.deliveryType,
          )
          .catch(() => undefined);
      }
      throw error;
    }

    const preview = content
      ? Array.from(content).slice(0, 100).join("")
      : "📎 Attachment";
    await this._conversationRepository.updateLastMessage(
      params.conversationId,
      preview,
      message.createdAt ?? new Date(),
    );

    const clientMessage = this.withAccess(message.toObject());

    this._eventPublisher.publishNewMessage(
      params.conversationId.toString(),
      clientMessage,
    );

    const recipientId = convo.recruiterId.equals(params.senderId)
      ? convo.userId
      : convo.recruiterId;
    await this.emitUnreadUpdate(convo, recipientId);

    this._logger.info({
      event: "MESSAGE_SENT",
      conversationId: params.conversationId,
      senderId: params.senderId,
      messageId: message._id,
    });

    await this._notificationService.notify(recipientId.toString(), {
      type: "NEW MESSAGE",
      title: "New message",
      message: `You have a new message.`,
    });

    return clientMessage;
  }
  //* get messages
  async getMessages(
    conversationId: Types.ObjectId,
    userId: Types.ObjectId,
    cursor?: string,
    limit = 30,
  ): Promise<MessageEntity[]> {
    await this.assertActiveParticipant(conversationId, userId);
    const cursorId = cursor ? new Types.ObjectId(cursor) : undefined;
    const messages = await this._messageRepository.findByConversation(
      conversationId,
      userId,
      cursorId,
      limit,
    );
    return messages.map((m) => this.withAccess(m));
  }
  //* mark as read
  async markAsRead(
    conversationId: Types.ObjectId,
    userId: Types.ObjectId,
  ): Promise<void> {
    const convo = await this.assertActiveParticipant(conversationId, userId);
    await this._messageRepository.markReadByRecipient(conversationId, userId);
    this._logger.info({
      event: "MESSAGES_MARKED_READ",
      conversationId,
      userId,
    });
    await this.emitUnreadUpdate(convo, userId);
  }
  //* get unread conversation count for job
  async getUnreadConversationCountForJob(
    recruiterId: Types.ObjectId,
    jobId: Types.ObjectId,
  ): Promise<number> {
    const ids =
      await this._conversationRepository.findActiveIdsByRecruiterAndJob(
        recruiterId,
        jobId,
      );
    if (ids.length === 0) return 0;
    const counts = await this._messageRepository.getUnreadCountsByConversation(
      ids,
      "user",
      recruiterId,
    );
    return counts.length;
  }
  //* get unread count for application
  async getUnreadCountForApplication(
    userId: Types.ObjectId,
    applicationId: Types.ObjectId,
  ): Promise<number> {
    const id =
      await this._conversationRepository.findActiveIdByApplicationAndUser(
        applicationId,
        userId,
      );
    if (!id) return 0;
    const counts = await this._messageRepository.getUnreadCountsByConversation(
      [id],
      "company_recruiter",
      userId,
    );
    return counts[0]?.count ?? 0;
  }
  //* delete message
  async deleteMessage(params: {
    conversationId: Types.ObjectId;
    messageId: Types.ObjectId;
    userId: Types.ObjectId;
    scope: "me" | "everyone";
  }): Promise<void> {
    const { conversationId, messageId, userId, scope } = params;
    const convo = await this.assertActiveParticipant(conversationId, userId);

    const message = await this._messageRepository.findById(
      messageId.toString(),
    );
    if (!message || !message.conversationId.equals(conversationId)) {
      throw new NotFoundError(MSG_MESSAGES.MESSAGE_NOT_FOUND);
    }

    if (scope === "me") {
      await this._messageRepository.addDeletedFor(messageId, userId);
      if (!message.senderId.equals(userId))
        await this.emitUnreadUpdate(convo, userId);
      this._logger.info({
        event: "MESSAGE_DELETED_FOR_ME",
        conversationId,
        messageId,
        userId,
      });
      return;
    }

    if (!message.senderId.equals(userId)) {
      throw new ForbiddenError(MSG_MESSAGES.MESSAGE_DELETE_FORBIDDEN);
    }
    if (message.deletedAt) return;

    await this._messageRepository.markDeletedForEveryone(messageId);

    if (message.attachment?.publicId) {
      try {
        await this._cloudinaryService.deleteFile(
          message.attachment.publicId,
          message.attachment.resourceType,
          message.attachment.deliveryType,
        );
      } catch (error) {
        this._logger.warn({
          event: "ATTACHMENT_DELETE_FAILED",
          messageId,
          error,
        });
      }
    }

    const last =
      await this._messageRepository.findLastByConversation(conversationId);
    if (last && last?._id?.equals(messageId)) {
      await this._conversationRepository.updateLastMessage(
        conversationId,
        "🚫 This message was deleted",
        last.createdAt ?? new Date(),
      );
    }

    this._eventPublisher.publishMessageDeleted(conversationId.toString(), {
      conversationId: conversationId.toString(),
      messageId: messageId.toString(),
    });
    const recipientId = convo.recruiterId.equals(userId)
      ? convo.userId
      : convo.recruiterId;
    await this.emitUnreadUpdate(convo, recipientId);

    this._logger.info({
      event: "MESSAGE_DELETED_FOR_EVERYONE",
      conversationId,
      messageId,
      userId,
    });
  }
}
