import { Response, NextFunction } from "express";
import { inject, injectable } from "inversify";
import { Types } from "mongoose";
import { IMessageController } from "../interface/IMessageController";
import { TYPES } from "../../../../../dependency-injection/types";
import { ResponseHandler } from "../../../../../utils/responseHandler";
import { AuthRequest } from "../../../../../middlewares/auth.middleware";
import { MSG_MESSAGES } from "../../../../../constants/messages/chat/msg";
import { IMessageService } from "../../../../../services/v1/chat/message/interface/IMessageService";
import { SenderRole } from "../../../../../interfaces/chat/message";
import { BadRequestError } from "../../../../../errors/bad-request.error";

@injectable()
export class MessageController implements IMessageController {
  constructor(
    @inject(TYPES.MessageService) private _messageService: IMessageService,
  ) {}
  //* send message
  async sendMessage(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const conversationId = new Types.ObjectId(req.params.id as string);
      const attachment = req.file;

      const message = await this._messageService.sendMessage({
        conversationId,
        senderId: new Types.ObjectId(req.user!.userId),
        senderRole: req.user!.role as SenderRole,
        content: req.body.content,
        attachment,
      });

      ResponseHandler.success(res, MSG_MESSAGES.MESSAGE_SENT, message, 201);
    } catch (error) {
      next(error);
    }
  }

  async getMessages(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const conversationId = req.params.id as string;
      const messages = await this._messageService.getMessages(
        new Types.ObjectId(conversationId),
        new Types.ObjectId(req.user!.userId),
        req.query.cursor as string | undefined,
      );
      ResponseHandler.success(res, MSG_MESSAGES.MESSAGE_FETCHED, messages);
    } catch (error) {
      next(error);
    }
  }
  //* mark read
  async markRead(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const conversationId = req.params.id as string;
      await this._messageService.markAsRead(
        new Types.ObjectId(conversationId),
        new Types.ObjectId(req.user!.userId),
      );
      ResponseHandler.success(res, MSG_MESSAGES.MESSAGE_MARKED_READ, {});
    } catch (error) {
      next(error);
    }
  }
  //* get job unread count
  async getJobUnreadCount(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const count = await this._messageService.getUnreadConversationCountForJob(
        new Types.ObjectId(req.user!.userId),
        new Types.ObjectId(req.params.jobId as string),
      );
      ResponseHandler.success(res, "Unread count fetched", { count });
    } catch (error) {
      next(error);
    }
  }
  //* get application unread count
  async getApplicationUnreadCount(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const count = await this._messageService.getUnreadCountForApplication(
        new Types.ObjectId(req.user!.userId),
        new Types.ObjectId(req.params.applicationId as string),
      );
      ResponseHandler.success(res, "Unread count fetched", { count });
    } catch (error) {
      next(error);
    }
  }
  //* delete message
  async deleteMessage(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id, messageId } = req.params as { id: string; messageId: string };
      const scope = req.query.scope;
      if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(messageId)) {
        throw new BadRequestError("Invalid id");
      }
      if (scope !== "me" && scope !== "everyone") {
        throw new BadRequestError("scope must be 'me' or 'everyone'");
      }
      await this._messageService.deleteMessage({
        conversationId: new Types.ObjectId(id),
        messageId: new Types.ObjectId(messageId),
        userId: new Types.ObjectId(req.user!.userId),
        scope,
      });
      ResponseHandler.success(res, "Message deleted", {});
    } catch (error) {
      next(error);
    }
  }
}
