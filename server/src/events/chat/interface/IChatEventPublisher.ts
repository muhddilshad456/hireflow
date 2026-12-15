import { UnreadUpdatePayload } from "../../../interfaces/chat/conversation";
import {
  MessageDeletedPayload,
  MessageEntity,
} from "../../../interfaces/chat/message";

export interface IChatEventPublisher {
  publishNewMessage(conversationId: string, message: MessageEntity): void;
  publishUnreadUpdate(userId: string, payload: UnreadUpdatePayload): void;
  publishMessageDeleted(
    conversationId: string,
    payload: MessageDeletedPayload,
  ): void;
}
