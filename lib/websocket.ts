import { io, type Socket } from 'socket.io-client';
import type {
  Candle,
  ChatMessage,
  Position,
  Signal,
  Ticker,
} from '@/types';
import type { QuoteTick } from '@/types/trading';
import { BASE_SPREAD, createInitialQuote } from '@/lib/market-engine';

export type ConnectionState =
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'reconnecting';

export type FeedSource = 'ctrader' | 'fallback';

export interface FeedStatusSnapshot {
  configured: boolean;
  connected: boolean;
  appAuthenticated: boolean;
  accountAuthenticated: boolean;
  env: 'demo' | 'live';
  accountId: number | null;
  brokerName: string | null;
  symbolName: string | null;
  symbolId: number | null;
  balance: number | null;
  currency: string;
  leverage: number | null;
  source: FeedSource;
  lastTickAt: number | null;
  lastError: string | null;
}

type Unsubscribe = () => void;
type EventCallback<T> = (payload: T) => void;

interface WsEventMap {
  ticker: Ticker;
  candle: Candle;
  position: Position;
  signal: Signal;
  chat: ChatMessage;
  quote: QuoteTick;
  state: ConnectionState;
  source: FeedSource;
  status: FeedStatusSnapshot | null;
}

type WsEventName = keyof WsEventMap;

const HEARTBEAT_INTERVAL_MS = 30_000;
const HEARTBEAT_TIMEOUT_MS = 10_000;
const BASE_RECONNECT_DELAY_MS = 1_000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const MAX_RECONNECT_ATTEMPTS = 10;
const BATCH_WINDOW_MS = 100;

export interface WebSocketBatchStats {
  windowMs: number;
  rawUpdates: number;
  flushedBatches: number;
  coalescedUpdates: number;
}

/**
 * Singleton WebSocket connection manager bridging same-origin /ws/market (cTrader Open API)
 * with resilient auto-reconnect, heartbeat, and $3,705.00 spot reference fallback.
 */
export class WebSocketManager {
  private static instance: WebSocketManager | null = null;

  private socket: Socket | null = null;
  private nativeWs: WebSocket | null = null;
  private connectionState: ConnectionState = 'disconnected';
  private feedSource: FeedSource = 'fallback';
  private ctraderStatus: FeedStatusSnapshot | null = null;
  private wsUrl = '';
  private paused = false;
  private manualDisconnect = false;
  private reconnectAttempts = 0;
  private lastMessageAt: number = Date.now();
  private latencyMs: number = 18;
  private pingSentAt: number | null = null;

  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private simTimer: ReturnType<typeof setInterval> | null = null;
  private batchTimer: ReturnType<typeof setTimeout> | null = null;

  private pendingQuote: QuoteTick | null = null;
  private pendingTicker: Ticker | null = null;
  private pendingCandle: Candle | null = null;
  private rawUpdates = 0;
  private flushedBatches = 0;
  private coalescedUpdates = 0;

  private currentQuote: QuoteTick = createInitialQuote();
  private listeners: {
    [K in WsEventName]: Set<EventCallback<WsEventMap[K]>>;
  } = {
    ticker: new Set(),
    candle: new Set(),
    position: new Set(),
    signal: new Set(),
    chat: new Set(),
    quote: new Set(),
    state: new Set(),
    source: new Set(),
    status: new Set(),
  };

  private constructor() {}

  public static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  public getState(): ConnectionState {
    return this.connectionState;
  }

  public getFeedSource(): FeedSource {
    return this.feedSource;
  }

  public getCTraderStatus(): FeedStatusSnapshot | null {
    return this.ctraderStatus;
  }

  public getLatencyMs(): number {
    return this.latencyMs;
  }

  public getLastMessageAt(): number {
    return this.lastMessageAt;
  }

  public getReconnectAttempts(): number {
    return this.reconnectAttempts;
  }

  public getBatchStats(): WebSocketBatchStats {
    return {
      windowMs: BATCH_WINDOW_MS,
      rawUpdates: this.rawUpdates,
      flushedBatches: this.flushedBatches,
      coalescedUpdates: this.coalescedUpdates,
    };
  }

  public reconnect(): void {
    const targetUrl = this.wsUrl;
    this.disconnect();
    this.setState('reconnecting');
    setTimeout(() => {
      this.connect(targetUrl);
    }, 250);
  }

  public sendChatMessage(message: ChatMessage): void {
    if (this.socket?.connected) {
      this.socket.emit('chat:message', message);
    }
    this.emit('chat', message);
  }

  public connect(wsUrl?: string): void {
    const resolvedUrl =
      wsUrl ||
      (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_WS_FEED_URL) ||
      '';

    if (
      this.connectionState === 'connected' ||
      this.connectionState === 'connecting'
    ) {
      if (resolvedUrl === this.wsUrl) return;
    }

    this.manualDisconnect = false;
    this.wsUrl = resolvedUrl;
    this.setState('connecting');

    const useBuiltInBridge =
      !resolvedUrl ||
      resolvedUrl.includes('example-bullion-feed.com') ||
      resolvedUrl.endsWith('/ws/market');

    if (useBuiltInBridge && typeof window !== 'undefined') {
      this.initNativeMarketBridge();
      return;
    }

    if (!useBuiltInBridge) {
      this.initSocketConnection(resolvedUrl);
    } else {
      this.setState('connected');
      this.startHeartbeat();
      this.startLocalTickStream();
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public disconnect(): void {
    this.manualDisconnect = true;
    this.clearTimers();

    if (this.nativeWs) {
      try {
        this.nativeWs.onopen = null;
        this.nativeWs.onmessage = null;
        this.nativeWs.onerror = null;
        this.nativeWs.onclose = null;
        this.nativeWs.close();
      } catch {
        // Ignore close error
      }
      this.nativeWs = null;
    }

    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }

    this.reconnectAttempts = 0;
    this.setState('disconnected');
  }

  /* --------------------------------------------------------------------------
   * Typed Event Subscriptions
   * ------------------------------------------------------------------------ */

  public onTickerUpdate(callback: EventCallback<Ticker>): Unsubscribe {
    return this.addListener('ticker', callback);
  }

  public onCandleUpdate(callback: EventCallback<Candle>): Unsubscribe {
    return this.addListener('candle', callback);
  }

  public onPositionUpdate(callback: EventCallback<Position>): Unsubscribe {
    return this.addListener('position', callback);
  }

  public onSignalUpdate(callback: EventCallback<Signal>): Unsubscribe {
    return this.addListener('signal', callback);
  }

  public onChatMessage(callback: EventCallback<ChatMessage>): Unsubscribe {
    return this.addListener('chat', callback);
  }

  public onConnectionStateChange(
    callback: EventCallback<ConnectionState>
  ): Unsubscribe {
    callback(this.connectionState);
    return this.addListener('state', callback);
  }

  public onFeedSourceChange(
    callback: EventCallback<FeedSource>
  ): Unsubscribe {
    callback(this.feedSource);
    return this.addListener('source', callback);
  }

  public onStatusChange(
    callback: EventCallback<FeedStatusSnapshot | null>
  ): Unsubscribe {
    callback(this.ctraderStatus);
    return this.addListener('status', callback);
  }

  /**
   * Compatibility subscription returning live QuoteTick updates for existing UI hooks.
   */
  public subscribe(callback: EventCallback<QuoteTick>): Unsubscribe {
    callback(this.currentQuote);
    return this.addListener('quote', callback);
  }

  /* --------------------------------------------------------------------------
   * Internal Socket, Heartbeat, and Exponential Reconnect Logic
   * ------------------------------------------------------------------------ */

  private addListener<K extends WsEventName>(
    event: K,
    callback: EventCallback<WsEventMap[K]>
  ): Unsubscribe {
    this.listeners[event].add(callback);
    return () => {
      this.listeners[event].delete(callback);
    };
  }

  private emit<K extends WsEventName>(event: K, payload: WsEventMap[K]): void {
    if (event !== 'state' && event !== 'source' && event !== 'status') {
      this.lastMessageAt = Date.now();
    }
    this.listeners[event].forEach((cb) => {
      try {
        cb(payload);
      } catch {
        // Prevent subscriber exceptions from breaking the stream loop
      }
    });
  }

  private scheduleBatchFlush(): void {
    if (this.batchTimer) return;
    this.batchTimer = setTimeout(() => {
      this.batchTimer = null;
      this.flushBatchBuffer();
    }, BATCH_WINDOW_MS);
  }

  private flushBatchBuffer(): void {
    const q = this.pendingQuote;
    const t = this.pendingTicker;
    const c = this.pendingCandle;
    this.pendingQuote = null;
    this.pendingTicker = null;
    this.pendingCandle = null;

    if (!q && !t && !c) return;
    this.flushedBatches += 1;

    if (q) this.emit('quote', q);
    if (t) this.emit('ticker', t);
    if (c) this.emit('candle', c);
  }

  private enqueueQuoteAndTicker(quote: QuoteTick, ticker?: Ticker): void {
    this.rawUpdates += 1;
    if (this.pendingQuote !== null) {
      this.coalescedUpdates += 1;
    }
    this.currentQuote = quote;
    this.pendingQuote = quote;
    this.pendingTicker = ticker ?? {
      symbol: 'XAUUSD',
      lastPrice: quote.mid,
      bid: quote.bid,
      ask: quote.ask,
      high24h: quote.high24h,
      low24h: quote.low24h,
      volume24h: 184_920,
      changePercent: quote.changePercent24h,
      timestamp: quote.timestamp,
    };
    this.scheduleBatchFlush();
  }

  private enqueueTicker(ticker: Ticker): void {
    this.rawUpdates += 1;
    if (this.pendingTicker !== null) {
      this.coalescedUpdates += 1;
    }
    this.pendingTicker = ticker;
    this.scheduleBatchFlush();
  }

  private enqueueCandle(candle: Candle): void {
    this.rawUpdates += 1;
    if (this.pendingCandle !== null) {
      this.coalescedUpdates += 1;
    }
    this.pendingCandle = candle;
    this.scheduleBatchFlush();
  }

  private setState(nextState: ConnectionState): void {
    if (this.connectionState === nextState) return;
    this.connectionState = nextState;
    this.emit('state', nextState);
  }

  private setFeedSource(nextSource: FeedSource): void {
    if (this.feedSource === nextSource) return;
    this.feedSource = nextSource;
    this.emit('source', nextSource);
  }

  private initNativeMarketBridge(): void {
    if (this.nativeWs) {
      try {
        this.nativeWs.onopen = null;
        this.nativeWs.onmessage = null;
        this.nativeWs.onerror = null;
        this.nativeWs.onclose = null;
        this.nativeWs.close();
      } catch {
        // Ignore
      }
      this.nativeWs = null;
    }

    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const bridgeUrl = `${wsProto}//${window.location.host}/ws/market`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(bridgeUrl);
    } catch {
      this.setState('connected');
      this.startLocalTickStream();
      return;
    }

    this.nativeWs = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.setState('connected');
      this.startHeartbeat();
      if (this.feedSource === 'fallback') {
        this.startLocalTickStream();
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          type?: string;
          quote?: QuoteTick;
          source?: FeedSource;
          status?: FeedStatusSnapshot;
          ts?: number;
        };

        if (msg.type === 'pong') {
          if (this.pingSentAt !== null) {
            this.latencyMs = Math.max(4, Date.now() - this.pingSentAt);
            this.pingSentAt = null;
          }
          if (this.heartbeatTimeoutTimer) {
            clearTimeout(this.heartbeatTimeoutTimer);
            this.heartbeatTimeoutTimer = null;
          }
          return;
        }

        if (msg.type === 'market:status' && msg.status) {
          this.ctraderStatus = msg.status;
          this.setFeedSource(msg.status.source);
          this.emit('status', msg.status);
          if (msg.status.source === 'ctrader') {
            this.stopLocalTickStream();
          } else {
            this.startLocalTickStream();
          }
          return;
        }

        if (msg.type === 'xauusd:tick' && msg.quote) {
          const nextSource: FeedSource = msg.source ?? 'fallback';
          this.setFeedSource(nextSource);
          if (nextSource === 'ctrader') {
            this.stopLocalTickStream();
          } else if (!this.simTimer) {
            this.startLocalTickStream();
          }

          if (this.paused) return;

          // Buffer updates into 100ms batch windows to avoid excessive UI re-renders during bursts
          if (nextSource === 'ctrader' || !this.ctraderStatus?.accountAuthenticated) {
            this.enqueueQuoteAndTicker(msg.quote);
          }
        }
      } catch {
        // Ignore malformed bridge frames
      }
    };

    ws.onerror = () => {
      this.stopHeartbeat();
    };

    ws.onclose = () => {
      this.stopHeartbeat();
      this.nativeWs = null;
      if (!this.manualDisconnect) {
        this.scheduleNativeReconnect();
      } else {
        this.setState('disconnected');
      }
    };
  }

  private scheduleNativeReconnect(): void {
    if (this.manualDisconnect || this.reconnectTimer) return;

    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this.setState('disconnected');
      return;
    }

    this.setState('reconnecting');
    const expDelay = Math.min(
      MAX_RECONNECT_DELAY_MS,
      BASE_RECONNECT_DELAY_MS * Math.pow(2, this.reconnectAttempts)
    );
    const jitter = Math.random() * 400;
    this.reconnectAttempts += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualDisconnect) {
        this.setState('connecting');
        this.initNativeMarketBridge();
      }
    }, expDelay + jitter);
  }

  private initSocketConnection(url: string): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }

    const socket = io(url, {
      transports: ['websocket'],
      reconnection: false,
      timeout: 10_000,
    });

    socket.on('connect', () => {
      this.reconnectAttempts = 0;
      this.setState('connected');
      this.startHeartbeat();
    });

    socket.on('disconnect', () => {
      this.stopHeartbeat();
      if (!this.manualDisconnect) {
        this.scheduleReconnect();
      } else {
        this.setState('disconnected');
      }
    });

    socket.on('connect_error', () => {
      this.stopHeartbeat();
      if (!this.manualDisconnect) {
        this.scheduleReconnect();
      }
    });

    socket.on('pong', () => {
      if (this.pingSentAt !== null) {
        this.latencyMs = Math.max(4, Date.now() - this.pingSentAt);
        this.pingSentAt = null;
      }
      if (this.heartbeatTimeoutTimer) {
        clearTimeout(this.heartbeatTimeoutTimer);
        this.heartbeatTimeoutTimer = null;
      }
    });

    socket.on('ticker:update', (ticker: Ticker) => {
      if (!this.paused) this.enqueueTicker(ticker);
    });

    socket.on('candle:update', (candle: Candle) => {
      if (!this.paused) this.enqueueCandle(candle);
    });

    socket.on('position:update', (position: Position) => {
      this.emit('position', position);
    });

    socket.on('signal:update', (signal: Signal) => {
      this.emit('signal', signal);
    });

    socket.on('chat:message', (message: ChatMessage) => {
      this.emit('chat', message);
    });

    socket.on('xauusd:tick', (quote: QuoteTick) => {
      if (!this.paused) {
        this.enqueueQuoteAndTicker(quote);
      }
    });

    this.socket = socket;
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.connectionState !== 'connected') return;

      if (this.nativeWs?.readyState === WebSocket.OPEN) {
        this.pingSentAt = Date.now();
        this.nativeWs.send(JSON.stringify({ type: 'ping', ts: this.pingSentAt }));
        this.heartbeatTimeoutTimer = setTimeout(() => {
          if (this.nativeWs && !this.manualDisconnect) {
            this.nativeWs.close();
          }
        }, HEARTBEAT_TIMEOUT_MS);
      } else if (this.socket?.connected) {
        this.pingSentAt = Date.now();
        this.socket.emit('ping', { ts: this.pingSentAt });
        this.heartbeatTimeoutTimer = setTimeout(() => {
          if (this.socket && !this.manualDisconnect) {
            this.socket.disconnect();
          }
        }, HEARTBEAT_TIMEOUT_MS);
      } else {
        this.latencyMs = Math.round(14 + Math.random() * 14);
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.heartbeatTimeoutTimer) {
      clearTimeout(this.heartbeatTimeoutTimer);
      this.heartbeatTimeoutTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.manualDisconnect || this.reconnectTimer) return;

    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this.setState('disconnected');
      return;
    }

    this.setState('reconnecting');
    const expDelay = Math.min(
      MAX_RECONNECT_DELAY_MS,
      BASE_RECONNECT_DELAY_MS * Math.pow(2, this.reconnectAttempts)
    );
    const jitter = Math.random() * 400;
    this.reconnectAttempts += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualDisconnect && this.wsUrl) {
        this.setState('connecting');
        this.initSocketConnection(this.wsUrl);
      }
    }, expDelay + jitter);
  }

  private startLocalTickStream(): void {
    if (this.simTimer || this.feedSource === 'ctrader') return;
    this.simTimer = setInterval(() => {
      if (this.paused || this.connectionState !== 'connected' || this.feedSource === 'ctrader') {
        return;
      }
      this.pushSimulatedTick();
    }, 1_100);
  }

  private stopLocalTickStream(): void {
    if (this.simTimer) {
      clearInterval(this.simTimer);
      this.simTimer = null;
    }
  }

  private pushSimulatedTick(): void {
    const prevMid = this.currentQuote.mid;
    const drift = (Math.random() - 0.495) * 0.72;
    const nextMid = Number(
      Math.max(3620, Math.min(3790, prevMid + drift)).toFixed(2)
    );
    const spread = Math.max(
      0.16,
      Number((BASE_SPREAD + (Math.random() - 0.5) * 0.08).toFixed(2))
    );
    const bid = Number((nextMid - spread / 2).toFixed(2));
    const ask = Number((nextMid + spread / 2).toFixed(2));
    const openRef = 3683.2;
    const change24h = Number((nextMid - openRef).toFixed(2));
    const changePercent24h = Number(((change24h / openRef) * 100).toFixed(2));
    const now = Date.now();

    const nextQuote: QuoteTick = {
      symbol: 'XAUUSD',
      bid,
      ask,
      mid: nextMid,
      spread,
      change24h,
      changePercent24h,
      high24h: Math.max(this.currentQuote.high24h, ask),
      low24h: Math.min(this.currentQuote.low24h, bid),
      timestamp: now,
    };

    this.latencyMs = Math.round(12 + Math.random() * 16);
    this.enqueueQuoteAndTicker(nextQuote, {
      symbol: 'XAUUSD',
      lastPrice: nextMid,
      bid,
      ask,
      high24h: nextQuote.high24h,
      low24h: nextQuote.low24h,
      volume24h: 184_920,
      changePercent: changePercent24h,
      timestamp: now,
    });
  }

  private clearTimers(): void {
    this.stopHeartbeat();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }
    this.pendingQuote = null;
    this.pendingTicker = null;
    this.pendingCandle = null;
    this.stopLocalTickStream();
  }
}

export const marketWsClient = WebSocketManager.getInstance();
