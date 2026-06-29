const API_URL = import.meta.env.VITE_API_URL as string;
const GAME_ID = import.meta.env.VITE_GAME_ID as string;
const WS_URL = import.meta.env.VITE_WS_SERVER_URL as string;

let ws: WebSocket | null = null;
let wsToken: string | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 5;
const RECONNECT_BASE_DELAY = 2000;

type WsMessageHandler = (data: any) => void;
type WsErrorHandler = (reason: string) => void;
let onWsMessage: WsMessageHandler | null = null;
let onWsError: WsErrorHandler | null = null;

export function setWsMessageHandler(handler: WsMessageHandler) {
  onWsMessage = handler;
}

export function setWsErrorHandler(handler: WsErrorHandler) {
  onWsError = handler;
}

function attemptReconnect() {
  if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
    onWsError?.("Connection lost. Please refresh.");
    return;
  }
  const delay = RECONNECT_BASE_DELAY * Math.pow(1.5, reconnectAttempts);
  reconnectAttempts++;
  reconnectTimer = setTimeout(() => {
    if (wsToken) {
      ws = null;
      connectWebSocket(wsToken);
    }
  }, delay);
}

export function connectWebSocket(gameToken: string) {
  if (ws) return;
  wsToken = gameToken;

  ws = new WebSocket(WS_URL);

  ws.onopen = () => {
    reconnectAttempts = 0;
    ws!.send(JSON.stringify({
      type: "init",
      instanceId: GAME_ID,
      sessionToken: gameToken,
      wrapMessages: false,
    }));
  };

  ws.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data);
      onWsMessage?.(parsed);
    } catch { /* ignore non-JSON */ }
  };

  ws.onerror = () => {
    onWsError?.("Connection error. Reconnecting...");
  };

  ws.onclose = (event) => {
    ws = null;
    if (event.code !== 1000) {
      attemptReconnect();
    }
  };
}

export function disconnectWebSocket() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectAttempts = MAX_RECONNECT_ATTEMPTS;
  if (ws) {
    ws.close(1000);
    ws = null;
  }
}

function baseHeaders(gameToken: string): HeadersInit {
  return {
    "X-CASINOTV-TOKEN": gameToken,
    "X-CASINOTV-PROTOCOL-VERSION": "1.1",
  };
}

function postHeaders(gameToken: string): HeadersInit {
  return {
    ...baseHeaders(gameToken),
    "Content-Type": "application/json",
  };
}

export async function joinGame(gameToken: string) {
  const res = await fetch(`${API_URL}/join/${GAME_ID}/`, {
    method: "GET",
    headers: baseHeaders(gameToken),
  });
  if (!res.ok) {
    throw new Error(`Join failed: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export async function fetchBetLimits(gameToken: string) {
  const res = await fetch(`${API_URL}/post/${GAME_ID}`, {
    method: "POST",
    headers: postHeaders(gameToken),
    body: JSON.stringify({ type: "get_limits" }),
  });
  if (!res.ok) {
    throw new Error(`Bet limits failed: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

const DIFF_TO_NUM: Record<string, number> = {
  Easy: 0,
  Medium: 1,
  Hard: 2,
  Expert: 3,
  Master: 4,
};

export async function placeBet(gameToken: string, amount: number, difficulty: string, signal?: AbortSignal) {
  const res = await fetch(`${API_URL}/post/${GAME_ID}`, {
    method: "POST",
    headers: postHeaders(gameToken),
    body: JSON.stringify({
      type: "bet",
      amount,
      difficulty: DIFF_TO_NUM[difficulty] ?? 2,
      betInfo: { id: 1, title: { value: {} }, type: "", items: [], rate: 1, state: "Active" },
    }),
    signal,
  });
  if (!res.ok) {
    throw new Error(`Bet failed: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export async function stepTile(gameToken: string, tile: number, signal?: AbortSignal) {
  const res = await fetch(`${API_URL}/post/${GAME_ID}`, {
    method: "POST",
    headers: postHeaders(gameToken),
    body: JSON.stringify({ type: "step", tile }),
    signal,
  });
  if (!res.ok) {
    throw new Error(`Step failed: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export async function stepTiles(gameToken: string, tiles: number[], signal?: AbortSignal) {
  const res = await fetch(`${API_URL}/post/${GAME_ID}`, {
    method: "POST",
    headers: postHeaders(gameToken),
    body: JSON.stringify({ type: "step", tiles }),
    signal,
  });
  if (!res.ok) {
    throw new Error(`Step failed: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export async function cashoutGame(gameToken: string) {
  const res = await fetch(`${API_URL}/post/${GAME_ID}`, {
    method: "POST",
    headers: postHeaders(gameToken),
    body: JSON.stringify({ type: "cashout" }),
  });
  if (!res.ok) {
    throw new Error(`Cashout failed: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export async function fetchHistory(gameToken: string) {
  const res = await fetch(`${API_URL}/post/${GAME_ID}`, {
    method: "POST",
    headers: postHeaders(gameToken),
    body: JSON.stringify({ type: "history" }),
  });
  if (!res.ok) {
    throw new Error(`History failed: ${res.status} ${res.statusText}`);
  }
  return res.json();
}
