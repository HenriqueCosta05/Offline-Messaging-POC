import type { ClientCommand } from './frames';

/** The slice of the WebSocket API the client uses, so web, Tauri and React Native can each pass their own. */
export type SocketLike = {
  readyState: number;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: (() => void) | null;
  onclose: (() => void) | null;
  send(data: string): void;
  close(): void;
};

export type SocketFactory = (url: string) => SocketLike;

export type Backoff = { baseMs: number; maxMs: number };

export const DEFAULT_BACKOFF: Backoff = { baseMs: 500, maxMs: 10_000 };

export type BridgeHandlers = { onOpen: () => void; onClose: () => void; onMessage: (data: unknown) => void };

export type BridgeClient = {
  /** Returns false when the socket is not open, so the caller keeps the message queued. */
  send: (command: ClientCommand) => boolean;
  close: () => void;
};

const OPEN = 1;

/** Reconnects with exponential backoff until closed. */
export function connectBridge(url: string, createSocket: SocketFactory, backoff: Backoff, handlers: BridgeHandlers): BridgeClient {
  let socket: SocketLike | null = null;
  let closed = false;
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const scheduleReconnect = () => {
    const delay = Math.min(backoff.maxMs, backoff.baseMs * 2 ** attempt);
    attempt += 1;
    timer = setTimeout(open, delay);
  };

  function open() {
    const ws = createSocket(url);
    socket = ws;
    ws.onopen = () => {
      attempt = 0;
      handlers.onOpen();
    };
    ws.onmessage = (event) => handlers.onMessage(event.data);
    ws.onerror = () => ws.close();
    ws.onclose = () => {
      if (socket !== ws) return;
      socket = null;
      handlers.onClose();
      if (!closed) scheduleReconnect();
    };
  }
  open();

  return {
    send(command) {
      if (socket?.readyState !== OPEN) return false;
      socket.send(JSON.stringify(command));
      return true;
    },
    close() {
      closed = true;
      clearTimeout(timer);
      socket?.close();
    },
  };
}

/** The platform's global WebSocket: browsers, Tauri's webview and React Native all provide one. */
export const globalSocketFactory: SocketFactory = (url) => new WebSocket(url) as unknown as SocketLike;
