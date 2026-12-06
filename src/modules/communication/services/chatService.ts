import * as FileSystem from "expo-file-system/legacy";
import { apiClient } from "@/core/api/apiClient";
import { JwtUtils, tokenManager } from "@/core/authentication/tokenManager";
import { tokenRefreshManager } from "@/core/authentication/tokenRefreshManager";
import { logger } from "@/core/logging/logger";
import type { Application, ChatMessage } from "@/types/domain";
import { connectStomp, type StompConnection } from "./stompClient";

/**
 * Chat between a customer and the manager handling their application, over the backend chat
 * (ChatController): history over REST (GET /api/v1/chat/history/{partnerId}) and sends over STOMP
 * (/app/chat.send). The manager is whoever took the application (the bucket, GET /api/v1/bucket/manager/0).
 * Nothing is saved on the phone: every screen reads what the server holds.
 */
const HISTORY_PAGE_SIZE = 100;
const SEND_TIMEOUT_MS = 10_000;
const BUCKET_REFRESH_MS = 30_000;

export interface ApplicationManager {
  /** The chat address of the manager, e.g. "MANAGER:7". */
  principal: string;
  name: string;
}

export interface ChatSendPayload {
  text?: string;
  attachmentKey?: string;
  attachmentName?: string;
  attachmentMime?: string;
  messageType?: "TEXT" | "IMAGE" | "DOCUMENT";
}

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);

let cachedBaseUrl = "";
async function resolveBaseUrl(): Promise<string> {
  if (cachedBaseUrl) return cachedBaseUrl;
  cachedBaseUrl = (await apiClient.ensureBaseUrlLoaded()).replace(/\/$/, "");
  return cachedBaseUrl;
}

function resolveAttachmentUrl(url: string | undefined, baseUrl: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${baseUrl}${url.startsWith("/") ? "" : "/"}${url}`;
}

/** The customer's own id: the subject of their sign-in token. */
export async function currentCustomerId(): Promise<string | null> {
  const token = await tokenManager.getAccessToken();
  return token ? (JwtUtils.decodePayload(token)?.sub ?? null) : null;
}

/** Every id the backend might know this application by. */
function applicationIds(app: Application): string[] {
  const data = app.formData ?? {};
  return [app.id, data.gstId, data.applicationId, data.loanId, data.applicationNumber, data.arn, data.filingId, data.id]
    .filter((value) => value !== undefined && value !== null && String(value).trim() !== "")
    .map((value) => String(value).trim());
}

let bucketCache: { at: number; items: Raw[] } | null = null;

async function bucketItems(): Promise<Raw[]> {
  if (bucketCache && Date.now() - bucketCache.at < BUCKET_REFRESH_MS) return bucketCache.items;
  const [caRaw, loanRaw] = await Promise.all([
    apiClient.get<unknown>("/api/v1/bucket/manager/0").catch(() => []),
    apiClient.get<unknown>("/api/v1/loan-bucket/manager/0").catch(() => []),
  ]);
  const caItems = Array.isArray(caRaw) ? caRaw.filter(isRecord) : [];
  const loanItems = Array.isArray(loanRaw) ? loanRaw.filter(isRecord) : [];
  const items = [...caItems, ...loanItems];
  bucketCache = { at: Date.now(), items };
  return items;
}

/** The manager who took this application, or null while nobody has. */
export async function findManagerFor(app: Application): Promise<ApplicationManager | null> {
  const ids = applicationIds(app);
  const items = await bucketItems();
  const mine = items.find((item) => typeof item.applicationId === "string" && ids.includes(item.applicationId) && isRecord(item.manager) && item.manager.id !== undefined);
  if (!mine || !isRecord(mine.manager)) return null;
  return {
    principal: `MANAGER:${String(mine.manager.id)}`,
    name: typeof mine.manager.fullName === "string" && mine.manager.fullName.trim() ? mine.manager.fullName : "Your manager",
  };
}

/** Turns the server's message into the chat tab's message (the customer's own messages are "user"). */
function toChatMessage(raw: unknown, customerId: string, baseUrl: string): ChatMessage | null {
  if (!isRecord(raw) || typeof raw.sentAt !== "string") return null;
  const content = typeof raw.content === "string" ? raw.content : "";
  const rawAttachUrl = typeof raw.attachmentUrl === "string" ? raw.attachmentUrl : undefined;
  const rawAttachKey = typeof raw.attachmentKey === "string" ? raw.attachmentKey : undefined;

  const attachmentUrl = rawAttachUrl
    ? resolveAttachmentUrl(rawAttachUrl, baseUrl)
    : rawAttachKey
      ? `${baseUrl}/api/v1/chat/attachments/download/${rawAttachKey}`
      : undefined;

  if (!content && !attachmentUrl) return null;

  const mine = raw.senderId === customerId;
  const messageType = typeof raw.messageType === "string" ? (raw.messageType as any) : "TEXT";
  const attachmentName = typeof raw.attachmentName === "string" ? raw.attachmentName : undefined;
  const attachmentMime = typeof raw.attachmentMime === "string" ? raw.attachmentMime : undefined;
  const isImage = messageType === "IMAGE" || (attachmentMime && attachmentMime.startsWith("image/"));

  return {
    id: String(raw.id ?? raw.clientMessageId ?? `${raw.sentAt}-${content || attachmentUrl}`),
    sender: mine ? "user" : "staff",
    text: content,
    timestamp: raw.sentAt,
    imageUrl: isImage ? attachmentUrl : undefined,
    attachmentUrl,
    attachmentName,
    attachmentMime,
    messageType,
  };
}

/**
 * Downloads a chat file (a photo, PDF, ...) with the customer's own sign-in and returns where it was saved in the
 * phone's temporary cache. The server only gives a file to the two people in the conversation, so it cannot be opened
 * from a plain link. A file already downloaded is not fetched again.
 */
export async function downloadChatFile(url: string, name?: string): Promise<string> {
  const key = decodeURIComponent(url.split("?")[0].split("/").pop() ?? "") || name || "file";
  const target = `${FileSystem.cacheDirectory}chat-${key.replace(/[^A-Za-z0-9._-]/g, "_")}`;
  const existing = await FileSystem.getInfoAsync(target);
  if (existing.exists && (existing.size ?? 1) > 0) return target;

  const get = async () => {
    const token = await tokenRefreshManager.getValidAccessToken();
    return FileSystem.downloadAsync(url, target, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  };
  let result = await get();
  if ((result.status === 401 || result.status === 403) && (await tokenRefreshManager.attemptRefresh())) {
    result = await get();
  }
  if (result.status !== 200) {
    await FileSystem.deleteAsync(target, { idempotent: true });
    throw new Error(result.status === 403 ? "You cannot open this file." : "The file could not be opened.");
  }
  return target;
}

export async function fetchHistory(partnerPrincipal: string): Promise<ChatMessage[]> {
  const customerId = await currentCustomerId();
  if (!customerId) return [];
  const baseUrl = await resolveBaseUrl();
  const raw = await apiClient.get<unknown>(`/api/v1/chat/history/${encodeURIComponent(partnerPrincipal)}?page=0&size=${HISTORY_PAGE_SIZE}`);
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((entry) => toChatMessage(entry, customerId, baseUrl))
    .filter((message): message is ChatMessage => message !== null)
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
}

async function wsUrl(): Promise<string> {
  const base = (await apiClient.ensureBaseUrlLoaded()).replace(/\/$/, "");
  return `${base.replace(/^http/, "ws")}/ws`;
}


let connection: Promise<StompConnection> | null = null;
let connectionToken: string | null = null;

const incomingListeners = new Set<() => void>();

const waiting = new Map<
  string,
  {
    resolve: (message: ChatMessage | null) => void;
    reject: (error: Error) => void;
  }
>();

let keepAliveTimer: ReturnType<typeof setInterval> | null = null;

function parse(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

function rejectPendingMessages(error: Error): void {
  waiting.forEach((pending) => pending.reject(error));
  waiting.clear();
}

async function openConnection(): Promise<StompConnection> {
  const token = await tokenRefreshManager.getValidAccessToken();
  const customerId = await currentCustomerId();

  if (!token || !customerId) {
    throw new Error("Sign in again to use chat.");
  }

  // A changed access token requires a new authenticated connection.
  if (connection && connectionToken !== token) {
    const previous = connection;

    connection = null;
    connectionToken = null;

    void previous
      .then((oldConnection) => oldConnection.close())
      .catch(() => undefined);
  }

  if (connection) {
    try {
      const existing = await connection;

      if (existing.isOpen()) {
        return existing;
      }
    } catch {
      // The old connection failed. Create a new one below.
    }
  }

  const next = connectStomp(await wsUrl(), token).then((open) => {
    if (!open.isOpen()) {
      throw new Error("The chat connection closed before setup completed.");
    }

    open.onClose(() => {
      if (connection === next) {
        connection = null;
        connectionToken = null;
      }

      rejectPendingMessages(
        new Error("Chat disconnected. Please retry your message.")
      );
    });

    open.onError((error) => {
      rejectPendingMessages(error);
    });

    open.subscribe("/user/queue/messages", (frame) => {
      const dto = parse(frame.body);

      const clientId =
        isRecord(dto) && typeof dto.clientMessageId === "string"
          ? dto.clientMessageId
          : null;

      const pending = clientId ? waiting.get(clientId) : undefined;

      if (
        clientId &&
        pending &&
        isRecord(dto) &&
        dto.senderId === customerId
      ) {
        waiting.delete(clientId);
        pending.resolve(
          toChatMessage(dto, customerId, cachedBaseUrl)
        );
      } else {
        incomingListeners.forEach((listener) => listener());
      }
    });

    open.subscribe("/user/queue/errors", (frame) => {
      const error = new Error(
        frame.body || "The message could not be sent."
      );

      rejectPendingMessages(error);
    });

    return open;
  });

  connection = next;
  connectionToken = token;

  next.catch(() => {
    if (connection === next) {
      connection = null;
      connectionToken = null;
    }
  });

  return next;
}

/** Sends a message to the manager and waits for the server's confirmation. */
export async function sendToManager(
  manager: ApplicationManager,
  payloadOrText: string | ChatSendPayload
): Promise<ChatMessage | null> {
  const open = await openConnection();
  const customerId = await currentCustomerId();

  const clientMessageId =
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

  const payload: ChatSendPayload =
    typeof payloadOrText === "string"
      ? { text: payloadOrText, messageType: "TEXT" }
      : payloadOrText;

  return new Promise<ChatMessage | null>((resolve, reject) => {
    const timer = setTimeout(() => {
      waiting.delete(clientMessageId);
      reject(
        new Error("The message was not confirmed by the server. Try again.")
      );
    }, SEND_TIMEOUT_MS);

    waiting.set(clientMessageId, {
      resolve: (message) => {
        clearTimeout(timer);
        resolve(message);
      },
      reject: (error) => {
        clearTimeout(timer);
        reject(error);
      },
    });

    try {
      open.send("/app/chat.send", {
        recipientId: manager.principal,
        content: payload.text || "",
        clientMessageId,
        senderName: customerId ?? undefined,
        messageType:
          payload.messageType ||
          (payload.attachmentKey ? "DOCUMENT" : "TEXT"),
        attachmentKey: payload.attachmentKey,
        attachmentName: payload.attachmentName,
        attachmentMime: payload.attachmentMime,
      });
    } catch (error) {
      clearTimeout(timer);
      waiting.delete(clientMessageId);

      reject(
        error instanceof Error
          ? error
          : new Error("Could not send the chat message.")
      );
    }
  });
}

/** Keeps the connection available while at least one chat screen is listening. */
export function subscribeIncoming(listener: () => void): () => void {
  incomingListeners.add(listener);

  const keepOpen = () => {
    openConnection().catch((error: unknown) => {
      logger.debug("[chat] socket not open yet", { error });
    });
  };

  keepOpen();

  // Use one shared reconnect interval, even if multiple screens subscribe.
  if (!keepAliveTimer) {
    keepAliveTimer = setInterval(keepOpen, 5_000);
  }

  return () => {
    incomingListeners.delete(listener);

    if (incomingListeners.size === 0 && keepAliveTimer) {
      clearInterval(keepAliveTimer);
      keepAliveTimer = null;
    }
  };
}
