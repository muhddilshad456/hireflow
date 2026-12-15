import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Paperclip,
  Send,
  Smile,
  MoreVertical,
  Ban,
  MessageSquareOff,
  ArrowLeft,
  FileText,
  X,
  Loader2,
} from "lucide-react";
import EmojiPicker, { type EmojiClickData } from "emoji-picker-react";
import {
  getConversations,
  getMessages,
  markConversationAsRead,
  sendMessage,
  deleteMessage,
} from "../../../../shared/services/messageService";
import { useSocket } from "../../../../../context/SocketContext";
import { useSelector } from "react-redux";
import type { RootState } from "../../../../../redux/store/store";
import { useParams } from "react-router-dom";
import type { ChatUnreadPayload } from "../../../../../types/chat/chat";

/* ================= TYPES ================= */

type SenderRole = "RECRUITER" | "CANDIDATE";

type ApplicationStageLabel =
  | "APPLIED"
  | "SCREENING"
  | "INTERVIEW"
  | "OFFER"
  | "HIRED"
  | "REJECTED";

interface MessageAttachment {
  url: string;
  name: string;
  type: string;
  size: number;
}

interface ChatMessage {
  _id: string;
  conversationId: string;
  senderId: string;
  senderRole: SenderRole;
  content?: string;
  attachment?: MessageAttachment;
  isRead: boolean;
  createdAt: string;
  deletedAt?: string;
}

interface ConversationParticipant {
  _id: string;
  name: string;
  email: string;
  avatar?: string;
  jobTitle?: string;
  company?: string;
}

interface Conversation {
  _id: string;
  applicationId: string;
  jobId: string;
  jobTitle: string;
  candidate: ConversationParticipant | null;
  stage: ApplicationStageLabel;
  lastMessagePreview?: string;
  lastMessageAt?: string;
  unreadCount: number;
  isActive: boolean;
}

type DeleteScope = "me" | "everyone";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // must match the backend multer limit
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

/* ================= UTILS ================= */

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.floor(diffMs / 60000);

  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;

  const days = Math.floor(hours / 24);
  return `${days}d`;
}

const formatSize = (b: number) =>
  b < 1024
    ? `${b} B`
    : b < 1048576
      ? `${Math.round(b / 1024)} KB`
      : `${(b / 1048576).toFixed(1)} MB`;

const markDeleted = (m: ChatMessage): ChatMessage => ({
  ...m,
  content: undefined,
  attachment: undefined,
  deletedAt: new Date().toISOString(),
});

// same rule the backend uses for lastMessagePreview
const previewOf = (m: ChatMessage) =>
  m.content ? Array.from(m.content).slice(0, 100).join("") : "📎 Attachment";

/* ================= AVATAR ================= */

const PALETTE = [
  "bg-violet-500",
  "bg-blue-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-cyan-500",
];

function colorFor(name: string) {
  const idx = name.charCodeAt(0) % PALETTE.length;
  return PALETTE[idx];
}

function initials(name: string) {
  const parts = name.trim().split(" ");
  return (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "");
}

function Avatar({
  name,
  src,
  size = 40,
}: {
  name: string;
  src?: string;
  size?: number;
}) {
  const style = { width: size, height: size };

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        style={style}
        className="rounded-full object-cover flex-shrink-0"
      />
    );
  }

  return (
    <div
      style={style}
      className={`rounded-full flex-shrink-0 flex items-center justify-center text-white text-xs font-semibold uppercase ${colorFor(
        name,
      )}`}
    >
      {initials(name)}
    </div>
  );
}

/* ================= STAGE BADGE ================= */

const STAGE_STYLES: Record<ApplicationStageLabel, string> = {
  APPLIED: "bg-slate-100 text-slate-600",
  SCREENING: "bg-amber-100 text-amber-700",
  INTERVIEW: "bg-blue-100 text-blue-700",
  OFFER: "bg-emerald-100 text-emerald-700",
  HIRED: "bg-emerald-100 text-emerald-700",
  REJECTED: "bg-rose-100 text-rose-600",
};

const STAGE_LABELS: Record<ApplicationStageLabel, string> = {
  APPLIED: "Applied",
  SCREENING: "Screening",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  HIRED: "Hired",
  REJECTED: "Rejected",
};

function StageBadge({ stage }: { stage: ApplicationStageLabel }) {
  return (
    <span
      className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${STAGE_STYLES[stage]}`}
    >
      {STAGE_LABELS[stage]}
    </span>
  );
}

/* ================= CONVERSATION LIST ITEM ================= */

function ConversationListItem({
  conversation,
  isActive,
  onClick,
}: {
  conversation: Conversation;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-4 py-3 flex gap-3 border-l-2 transition-colors ${
        isActive
          ? "bg-blue-50 border-l-blue-600"
          : "border-l-transparent hover:bg-slate-50"
      }`}
    >
      <Avatar
        name={conversation.candidate?.name ?? "Deleted user"}
        src={conversation.candidate?.avatar}
      />

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-sm text-slate-900 truncate">
            {conversation?.candidate?.name ?? "Deleted user"}
          </span>
          {conversation.lastMessageAt && (
            <span className="text-[11px] text-slate-400 flex-shrink-0">
              {formatRelativeTime(conversation.lastMessageAt)}
            </span>
          )}
        </div>

        <p className="text-xs text-slate-500 truncate mt-0.5">
          {conversation.lastMessagePreview ?? "No messages yet"}
        </p>

        <div className="flex items-center gap-2 mt-1.5">
          <StageBadge stage={conversation.stage} />
          {conversation.unreadCount > 0 && (
            <span className="ml-auto inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-semibold text-white">
              {conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

/* ================= CONVERSATION LIST ================= */

function ConversationList({
  conversations,
  activeConversationId,
  searchTerm,
  onSearchChange,
  onSelect,
}: {
  conversations: Conversation[];
  activeConversationId?: string;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onSelect: (conversation: Conversation) => void;
}) {
  return (
    <div className="flex flex-col h-full bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-3 border-b border-slate-100">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search candidates..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 rounded-lg border border-transparent focus:border-blue-400 focus:bg-white outline-none transition-colors"
          />
        </div>

        <div className="flex items-center justify-between mt-3 px-1">
          <span className="text-[11px] font-medium text-slate-400 tracking-wide">
            CANDIDATES
          </span>
          <button className="text-[11px] text-slate-500 hover:text-slate-700">
            Filter: All ▾
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-50">
        {conversations.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-10 px-4">
            No conversations match your search.
          </p>
        ) : (
          conversations.map((c) => (
            <ConversationListItem
              key={c._id}
              conversation={c}
              isActive={c._id === activeConversationId}
              onClick={() => onSelect(c)}
            />
          ))
        )}
      </div>
    </div>
  );
}

/* ================= MESSAGE BUBBLE ================= */

function MessageBubble({
  message,
  isOwn,
  senderName,
  senderAvatar,
  canDelete,
  onDelete,
}: {
  message: ChatMessage;
  isOwn: boolean;
  senderName: string;
  senderAvatar?: string;
  canDelete: boolean;
  onDelete: (messageId: string, scope: DeleteScope) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirming(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const isDeleted = !!message.deletedAt;
  const isImage = message.attachment?.type.startsWith("image/");
  const time = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const choose = (scope: DeleteScope) => {
    setMenuOpen(false);
    setConfirming(false);
    onDelete(message._id, scope);
  };

  return (
    <div className={`flex items-end gap-2 ${isOwn ? "flex-row-reverse" : ""}`}>
      <Avatar name={senderName} src={senderAvatar} size={28} />

      <div
        className={`flex flex-col max-w-[75%] sm:max-w-[60%] ${isOwn ? "items-end" : "items-start"}`}
      >
        <div
          className={`flex items-center gap-1 ${isOwn ? "flex-row-reverse" : ""}`}
        >
          <div
            className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
              isDeleted
                ? "bg-slate-50 text-slate-400 italic border border-slate-200"
                : isOwn
                  ? "bg-blue-600 text-white rounded-br-sm"
                  : "bg-slate-100 text-slate-800 rounded-bl-sm"
            }`}
          >
            {isDeleted ? (
              <p>🚫 This message was deleted</p>
            ) : (
              <>
                {message.content && (
                  <p className="whitespace-pre-wrap break-words">
                    {message.content}
                  </p>
                )}

                {message.attachment && isImage && (
                  <a
                    href={message.attachment.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img
                      src={message.attachment.url}
                      alt={message.attachment.name}
                      className="mt-1.5 rounded-lg max-h-60 object-cover"
                    />
                  </a>
                )}

                {message.attachment && !isImage && (
                  <a
                    href={message.attachment.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`flex items-center gap-2 mt-1.5 text-xs underline ${
                      isOwn ? "text-blue-100" : "text-blue-600"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{message.attachment.name}</span>
                    <span className="opacity-70 no-underline">
                      ({formatSize(message.attachment.size)})
                    </span>
                  </a>
                )}
              </>
            )}
          </div>

          {!isDeleted && canDelete && (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Message options"
                className="p-1 text-slate-300 hover:text-slate-600"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div
                  className={`absolute z-10 top-full mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs ${
                    isOwn ? "right-0" : "left-0"
                  }`}
                >
                  <button
                    onClick={() => choose("me")}
                    className="w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-700"
                  >
                    Delete for me
                  </button>

                  {isOwn &&
                    (confirming ? (
                      <button
                        onClick={() => choose("everyone")}
                        className="w-full text-left px-3 py-2 bg-red-50 text-red-600 font-medium hover:bg-red-100"
                      >
                        Confirm: delete for everyone
                      </button>
                    ) : (
                      <button
                        onClick={() => setConfirming(true)}
                        className="w-full text-left px-3 py-2 hover:bg-slate-50 text-red-600"
                      >
                        Delete for everyone
                      </button>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        <span className="text-[10px] text-slate-400 mt-1 px-1">
          {isOwn ? "You" : senderName} · {time}
        </span>
      </div>
    </div>
  );
}

/* ================= MESSAGE INPUT ================= */

function MessageInput({
  disabled,
  onSend,
}: {
  disabled?: boolean;
  onSend: (content: string, file?: File) => Promise<boolean>;
}) {
  const [value, setValue] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLInputElement>(null);
  const emojiWrapRef = useRef<HTMLDivElement>(null);

  // image preview for the pending file
  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // close emoji picker on outside click
  useEffect(() => {
    if (!showEmoji) return;
    const close = (e: MouseEvent) => {
      if (!emojiWrapRef.current?.contains(e.target as Node))
        setShowEmoji(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [showEmoji]);

  const canSend = !disabled && !sending && (value.trim().length > 0 || !!file);

  const handleSend = async () => {
    if (!canSend) return;
    setSending(true);
    const ok = await onSend(value.trim(), file ?? undefined);
    setSending(false);
    if (ok) {
      setValue("");
      setFile(null);
      setError(null);
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    if (!ALLOWED_MIME_TYPES.includes(picked.type)) {
      setError("Unsupported file type. Use an image, PDF or Word document.");
      return;
    }
    if (picked.size > MAX_FILE_SIZE) {
      setError("File is too large (max 10 MB).");
      return;
    }
    setError(null);
    setFile(picked);
  };

  const insertEmoji = ({ emoji }: EmojiClickData) => {
    const el = textRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    setValue(value.slice(0, start) + emoji + value.slice(end));
    const pos = start + emoji.length;
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="border-t border-slate-100 p-3">
      {file && (
        <div className="flex items-center gap-2 mb-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt=""
              className="w-10 h-10 rounded object-cover"
            />
          ) : (
            <FileText className="w-5 h-5 text-blue-500" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-700 truncate">{file.name}</p>
            <p className="text-[10px] text-slate-400">
              {formatSize(file.size)}
            </p>
          </div>
          <button
            onClick={() => setFile(null)}
            disabled={sending}
            aria-label="Remove attachment"
            className="text-slate-400 hover:text-slate-600 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && <p className="text-xs text-red-500 mb-2">{error}</p>}

      <div className="flex items-center gap-2 bg-slate-50 rounded-xl px-3 py-2">
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || sending}
          aria-label="Attach file"
          className="text-slate-400 hover:text-slate-600 disabled:opacity-40"
        >
          <Paperclip className="w-4.5 h-4.5" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          hidden
          accept={ALLOWED_MIME_TYPES.join(",")}
          onChange={handleFilePick}
        />

        <input
          ref={textRef}
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder={
            disabled
              ? "This conversation is closed"
              : file
                ? "Add a caption (optional)"
                : "Type a message..."
          }
          className="flex-1 bg-transparent text-sm outline-none disabled:cursor-not-allowed"
        />

        <div className="relative" ref={emojiWrapRef}>
          <button
            onClick={() => setShowEmoji((s) => !s)}
            disabled={disabled}
            aria-label="Add emoji"
            className="text-slate-400 hover:text-slate-600 disabled:opacity-40"
          >
            <Smile className="w-4.5 h-4.5" />
          </button>
          {showEmoji && (
            <div className="absolute bottom-full right-0 mb-2 z-20">
              <EmojiPicker
                onEmojiClick={insertEmoji}
                width={300}
                height={380}
                lazyLoadEmojis
              />
            </div>
          )}
        </div>

        <button
          onClick={handleSend}
          disabled={!canSend}
          aria-label="Send"
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-blue-600 text-white disabled:opacity-40 hover:bg-blue-700 transition-colors"
        >
          {sending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </div>
    </div>
  );
}

/* ================= CHAT WINDOW ================= */

function ChatWindow({
  conversation,
  messages,
  currentUserId,
  typingLabel,
  chatError,
  onSend,
  onDelete,
  onCloseConversation,
}: {
  conversation: Conversation | null;
  messages: ChatMessage[];
  currentUserId: string;
  typingLabel?: string;
  chatError?: string | null;
  onSend: (content: string, file?: File) => Promise<boolean>;
  onDelete: (messageId: string, scope: DeleteScope) => void;
  onCloseConversation?: () => void;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  if (!conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-white border border-slate-200 rounded-xl text-slate-400">
        <MessageSquareOff className="w-10 h-10 mb-2" />
        <p className="text-sm">Select a candidate to view the conversation</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <Avatar
            name={conversation.candidate?.name ?? "Deleted user"}
            src={conversation.candidate?.avatar}
            size={44}
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-sm text-slate-900">
                {conversation.candidate?.name ?? "Deleted user"}
              </h2>
              <StageBadge stage={conversation.stage} />
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {conversation.jobTitle}
              {conversation.candidate?.company
                ? ` @ ${conversation.candidate.company}`
                : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {conversation.isActive && onCloseConversation && (
            <button
              onClick={onCloseConversation}
              className="flex items-center gap-1 text-xs text-rose-500 hover:text-rose-600"
            >
              <Ban className="w-3.5 h-3.5" />
              Close
            </button>
          )}
          <button className="text-slate-400 hover:text-slate-600">
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-slate-50/40">
        {!conversation.isActive && (
          <div className="text-center text-[11px] text-slate-400 bg-slate-100 rounded-full py-1.5 px-3 w-fit mx-auto">
            This conversation is closed
          </div>
        )}

        {messages.map((m) => (
          <MessageBubble
            key={m._id}
            message={m}
            isOwn={m.senderId === currentUserId}
            senderName={
              m.senderId === currentUserId
                ? "You"
                : (conversation.candidate?.name ?? "Deleted user")
            }
            senderAvatar={
              m.senderId === currentUserId
                ? undefined
                : conversation?.candidate?.avatar
            }
            canDelete={conversation.isActive}
            onDelete={onDelete}
          />
        ))}

        {typingLabel && (
          <p className="text-xs text-slate-400 italic px-1">
            {typingLabel} is typing…
          </p>
        )}

        <div ref={bottomRef} />
      </div>

      {chatError && (
        <p className="px-5 py-2 text-xs text-red-500 border-t border-slate-100">
          {chatError}
        </p>
      )}
      <MessageInput disabled={!conversation.isActive} onSend={onSend} />
    </div>
  );
}

/* ================= MAIN PAGE ================= */

export function MessagesPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messagesByConversation, setMessagesByConversation] = useState<
    Record<string, ChatMessage[]>
  >({});
  const [activeConversationId, setActiveConversationId] = useState<
    string | undefined
  >();
  const [searchTerm, setSearchTerm] = useState("");
  const [showChatOnMobile, setShowChatOnMobile] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const socket = useSocket();
  const currentUserId = useSelector((state: RootState) => state.auth.user?.id);
  const { jobId } = useParams<{ jobId: string }>();
  const activeIdRef = useRef<string | undefined>(undefined);
  const conversationsRef = useRef<Conversation[]>([]);
  useEffect(() => {
    activeIdRef.current = activeConversationId;
  }, [activeConversationId]);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  // de-duplicate by _id (REST response and socket event can both deliver the same message)
  const addMessage = (msg: ChatMessage) =>
    setMessagesByConversation((prev) => {
      const list = prev[msg.conversationId] ?? [];
      if (list.some((m) => m._id === msg._id)) return prev;
      return { ...prev, [msg.conversationId]: [...list, msg] };
    });

  // keep the sidebar preview in sync without refetching
  const bumpPreview = (msg: ChatMessage) =>
    setConversations((prev) =>
      prev.map((c) =>
        c._id === msg.conversationId
          ? {
              ...c,
              lastMessagePreview: previewOf(msg),
              lastMessageAt: msg.createdAt,
            }
          : c,
      ),
    );

  const markActiveRead = (id: string) => {
    markConversationAsRead(id)
      .then(() =>
        setConversations((prev) =>
          prev.map((c) => (c._id === id ? { ...c, unreadCount: 0 } : c)),
        ),
      )
      .catch((e: any) => console.error(e?.response ?? e));
  };

  const refreshConversations = async () => {
    if (!jobId) return;
    try {
      const result = await getConversations(jobId);
      setConversations(result.data);
    } catch (e: any) {
      console.log(e?.response);
    }
  };

  useEffect(() => {
    if (!socket) return;
    const onUnread = (p: ChatUnreadPayload) => {
      if (p.jobId !== jobId) return;
      if (p.conversationId === activeIdRef.current) return; // open chat is handled by markActiveRead
      if (!conversationsRef.current.some((c) => c._id === p.conversationId)) {
        refreshConversations(); // brand-new conversation the list hasn't seen
        return;
      }
      setConversations((prev) =>
        prev.map((c) =>
          c._id === p.conversationId ? { ...c, unreadCount: p.unreadCount } : c,
        ),
      );
    };
    socket.on("chat:unread", onUnread);
    return () => {
      socket.off("chat:unread", onUnread);
    };
  }, [socket, jobId]);

  const fetchConversations = async () => {
    try {
      if (!jobId) return;
      const result = await getConversations(jobId);
      setConversations(result.data);
      if (result.data.length > 0) {
        setActiveConversationId(result.data[0]._id);
      }
    } catch (error: any) {
      console.log(error?.response);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  const filteredConversations = useMemo(
    () =>
      conversations.filter((c) =>
        (c.candidate?.name ?? "Deleted user")
          .toLowerCase()
          .includes(searchTerm.toLowerCase()),
      ),
    [conversations, searchTerm],
  );

  const activeConversation =
    conversations.find((c) => c._id === activeConversationId) ?? null;
  const activeMessages = activeConversationId
    ? (messagesByConversation[activeConversationId] ?? [])
    : [];

  const handleSelect = (conversation: Conversation) => {
    setActiveConversationId(conversation._id);
    setShowChatOnMobile(true);
    setChatError(null);
  };

  useEffect(() => {
    if (!activeConversationId || !socket) return;

    const fetchMessages = async () => {
      try {
        const result = await getMessages(activeConversationId);
        setMessagesByConversation((prev) => ({
          ...prev,
          [activeConversationId]: result.data,
        }));
      } catch (error: any) {
        console.log(error?.response);
      }
    };

    fetchMessages();
    socket.emit("conversation:join", activeConversationId);
    markActiveRead(activeConversationId);

    const handleNewMessage = (message: ChatMessage) => {
      addMessage(message);
      bumpPreview(message);
      if (message.senderId !== currentUserId)
        markActiveRead(message.conversationId);
    };

    const handleMessageDeleted = (p: {
      conversationId: string;
      messageId: string;
    }) => {
      setMessagesByConversation((prev) => ({
        ...prev,
        [p.conversationId]: (prev[p.conversationId] ?? []).map((m) =>
          m._id === p.messageId ? markDeleted(m) : m,
        ),
      }));
      refreshConversations(); // backend resets the preview if it was the last message
    };

    const handleSocketError = (err: { message: string }) => {
      console.error("Socket error:", err.message);
    };

    socket.on("message:new", handleNewMessage);
    socket.on("message:deleted", handleMessageDeleted);
    socket.on("error", handleSocketError);

    return () => {
      socket.emit("conversation:leave", activeConversationId);
      socket.off("message:new", handleNewMessage);
      socket.off("message:deleted", handleMessageDeleted);
      socket.off("error", handleSocketError);
    };
  }, [activeConversationId, socket, currentUserId]);

  const handleSend = async (content: string, file?: File): Promise<boolean> => {
    if (!activeConversationId) return false;
    setChatError(null);

    if (file) {
      try {
        const result = await sendMessage(activeConversationId, content, file);
        addMessage(result.data);
        bumpPreview(result.data);
        return true;
      } catch (error: any) {
        console.error(
          "sendMessage (attachment) failed:",
          error?.response?.data ?? error,
        );
        setChatError(
          error?.response?.data?.message ??
            "Failed to send attachment. Please try again.",
        );
        return false;
      }
    }

    if (!content.trim()) return false;

    if (!socket || !socket.connected) {
      setChatError("You're offline. Please wait for the connection to return.");
      return false;
    }

    socket.emit("message:send", {
      conversationId: activeConversationId,
      content: content.trim(),
    });
    return true;
  };

  const handleDelete = async (messageId: string, scope: DeleteScope) => {
    if (!activeConversationId) return;
    const conversationId = activeConversationId;
    setChatError(null);
    try {
      await deleteMessage(conversationId, messageId, scope);
      setMessagesByConversation((prev) => {
        const list = prev[conversationId] ?? [];
        return {
          ...prev,
          [conversationId]:
            scope === "me"
              ? list.filter((m) => m._id !== messageId)
              : list.map((m) => (m._id === messageId ? markDeleted(m) : m)),
        };
      });
      if (scope === "everyone") refreshConversations();
    } catch (error: any) {
      console.error(error?.response ?? error);
      setChatError(
        error?.response?.data?.message ?? "Couldn't delete the message.",
      );
    }
  };

  return (
    <div className="h-full flex flex-col">
      <h1 className="text-2xl font-semibold text-slate-900 mb-4">Messages</h1>

      <div className="flex-1 min-h-0 flex gap-4">
        {/* Conversation list — hidden on mobile once a chat is open */}
        <div
          className={`w-full sm:w-[320px] flex-shrink-0 ${
            showChatOnMobile ? "hidden sm:block" : "block"
          }`}
        >
          <ConversationList
            conversations={filteredConversations}
            activeConversationId={activeConversationId}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            onSelect={handleSelect}
          />
        </div>

        {/* Chat window — hidden on mobile until a conversation is selected */}
        <div
          className={`flex-1 min-w-0 ${showChatOnMobile ? "flex flex-col" : "hidden sm:flex sm:flex-col"}`}
        >
          {showChatOnMobile && (
            <button
              onClick={() => setShowChatOnMobile(false)}
              className="sm:hidden flex items-center gap-1 text-xs text-slate-500 mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to candidates
            </button>
          )}
          <ChatWindow
            conversation={activeConversation}
            messages={activeMessages}
            currentUserId={currentUserId!}
            chatError={chatError}
            onSend={handleSend}
            onDelete={handleDelete}
          />
        </div>
      </div>
    </div>
  );
}
