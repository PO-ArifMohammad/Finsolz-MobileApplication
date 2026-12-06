
/**
 * Minimal STOMP 1.2 client over React Native WebSocket.
 * Supports JWT CONNECT, subscriptions, JSON SEND and negotiated heartbeats.
 */

export interface StompFrame {
  command: string;
  headers: Record<string, string>;
  body: string;
}

export interface StompConnection {
  subscribe: (destination: string, onFrame: (frame: StompFrame) => void) => void;
  send: (destination: string, body: unknown) => void;
  isOpen: () => boolean;
  close: () => void;
  onClose: (listener: () => void) => void;
  onError: (listener: (error: Error) => void) => void;
}

const NUL = "\u0000";
const CONNECT_TIMEOUT_MS = 10_000;
const HEARTBEAT_MS = 10_000;
const HEARTBEAT_GRACE_MS = 5_000;

function encode(
  command: string,
  headers: Record<string, string>,
  body = ""
): string {
  const lines = Object.entries(headers).map(
    ([key, value]) => `${key}:${value}`
  );

  return `${command}\n${lines.join("\n")}\n\n${body}${NUL}`;
}

function decode(text: string): StompFrame | null {
  const trimmed = text.replace(/^\n+/, "");
  if (!trimmed) return null;

  const split = trimmed.indexOf("\n\n");
  if (split === -1) return null;

  const head = trimmed.slice(0, split);
  const body = trimmed.slice(split + 2);
  const [command = "", ...headerLines] = head.split("\n");

  const headers: Record<string, string> = {};

  for (const line of headerLines) {
    const colon = line.indexOf(":");

    if (colon > 0 && !(line.slice(0, colon) in headers)) {
      headers[line.slice(0, colon)] = line.slice(colon + 1);
    }
  }

  return {
    command: command.trim(),
    headers,
    body,
  };
}

function parseHeartbeat(value: string | undefined): [number, number] {
  if (!value) return [0, 0];

  const [first, second] = value.split(",").map(Number);

  return [
    Number.isFinite(first) && first >= 0 ? first : 0,
    Number.isFinite(second) && second >= 0 ? second : 0,
  ];
}

/**
 * Opens a WebSocket and resolves only after STOMP CONNECTED.
 */
export function connectStomp(
  url: string,
  token: string
): Promise<StompConnection> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url, ["v12.stomp"]);
    const handlers = new Map<string, (frame: StompFrame) => void>();
    const closeListeners = new Set<() => void>();
    const errorListeners = new Set<(error: Error) => void>();

    let connected = false;
    let closed = false;
    let counter = 0;
    let lastServerActivity = Date.now();

    let connectTimer: ReturnType<typeof setTimeout> | null = null;
    let outgoingHeartbeat: ReturnType<typeof setInterval> | null = null;
    let incomingHeartbeat: ReturnType<typeof setInterval> | null = null;

    const clearTimers = () => {
      if (connectTimer) clearTimeout(connectTimer);
      if (outgoingHeartbeat) clearInterval(outgoingHeartbeat);
      if (incomingHeartbeat) clearInterval(incomingHeartbeat);

      connectTimer = null;
      outgoingHeartbeat = null;
      incomingHeartbeat = null;
    };

    const connection: StompConnection = {
      subscribe(destination, onFrame) {
        if (!connected || socket.readyState !== WebSocket.OPEN) {
          throw new Error("Chat connection is not open.");
        }

        const id = `sub-${counter++}`;
        handlers.set(id, onFrame);

        socket.send(
          encode("SUBSCRIBE", {
            id,
            destination,
          })
        );
      },

      send(destination, body) {
        if (!connected || socket.readyState !== WebSocket.OPEN) {
          throw new Error("Chat connection is not open.");
        }

        socket.send(
          encode(
            "SEND",
            {
              destination,
              "content-type": "application/json",
            },
            JSON.stringify(body)
          )
        );
      },

      isOpen: () =>
        connected &&
        !closed &&
        socket.readyState === WebSocket.OPEN,

      close() {
        if (!closed) socket.close();
      },

      onClose(listener) {
        if (closed) {
          listener();
        } else {
          closeListeners.add(listener);
        }
      },

      onError(listener) {
        errorListeners.add(listener);
      },
    };

    const rejectConnection = (error: Error) => {
      if (!connected) {
        reject(error);
      }
    };

    const startHeartbeats = (serverHeader: string | undefined) => {
      const [serverOutgoing, serverIncoming] =
        parseHeartbeat(serverHeader);

      // STOMP 1.2 heartbeat negotiation.
      const outgoingInterval =
        HEARTBEAT_MS > 0 && serverIncoming > 0
          ? Math.max(HEARTBEAT_MS, serverIncoming)
          : 0;

      const incomingInterval =
        HEARTBEAT_MS > 0 && serverOutgoing > 0
          ? Math.max(HEARTBEAT_MS, serverOutgoing)
          : 0;

      if (outgoingInterval > 0) {
        outgoingHeartbeat = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send("\n");
          }
        }, outgoingInterval);
      }

      if (incomingInterval > 0) {
        incomingHeartbeat = setInterval(() => {
          const elapsed = Date.now() - lastServerActivity;

          if (
            elapsed >
            incomingInterval * 2 + HEARTBEAT_GRACE_MS
          ) {
            socket.close();
          }
        }, Math.min(incomingInterval, 1_000));
      }
    };

    connectTimer = setTimeout(() => {
      socket.close();
      rejectConnection(
        new Error("The chat server did not respond.")
      );
    }, CONNECT_TIMEOUT_MS);

    socket.onopen = () => {
      socket.send(
        encode("CONNECT", {
          "accept-version": "1.2",
          "heart-beat": `${HEARTBEAT_MS},${HEARTBEAT_MS}`,
          Authorization: `Bearer ${token}`,
        })
      );
    };

    socket.onmessage = (event) => {
      if (typeof event.data !== "string") return;

      lastServerActivity = Date.now();

      for (const part of event.data.split(NUL)) {
        const frame = decode(part);
        if (!frame) continue;

        if (frame.command === "CONNECTED") {
          if (connected) continue;

          connected = true;

          if (connectTimer) {
            clearTimeout(connectTimer);
            connectTimer = null;
          }

          startHeartbeats(frame.headers["heart-beat"]);
          resolve(connection);
          continue;
        }

        if (frame.command === "ERROR") {
          const error = new Error(
            frame.headers.message ||
              "The chat server reported an error."
          );

          errorListeners.forEach((listener) => listener(error));

          if (!connected) {
            rejectConnection(error);
          }

          socket.close();
          continue;
        }

        if (frame.command === "MESSAGE") {
          handlers
            .get(frame.headers.subscription ?? "")
            ?.(frame);
        }
      }
    };

    socket.onclose = () => {
      if (closed) return;

      closed = true;
      clearTimers();
      handlers.clear();

      rejectConnection(
        new Error("Could not reach the chat server.")
      );

      closeListeners.forEach((listener) => listener());
      closeListeners.clear();
      errorListeners.clear();
    };

    socket.onerror = () => {
      const error = new Error("The chat connection encountered an error.");

      errorListeners.forEach((listener) => listener(error));

      if (!connected) {
        rejectConnection(error);
      }

      // The WebSocket close event performs final cleanup.
    };
  });
}

