import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { getToken } from '../api';

export interface RealtimeEventMessage {
  event: string;
  payload: any;
  timestamp: string;
}

type EventHandler = (payload: any, msg: RealtimeEventMessage) => void;

interface RealtimeContextType {
  isConnected: boolean;
  lastEvent: RealtimeEventMessage | null;
  subscribe: (events: string[], handler: EventHandler) => () => void;
}

const RealtimeContext = createContext<RealtimeContextType>({
  isConnected: false,
  lastEvent: null,
  subscribe: () => () => {},
});

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<RealtimeEventMessage | null>(null);
  const subscribersRef = useRef<Map<string, Set<EventHandler>>>(new Map());
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef(0);

  const subscribe = useCallback((events: string[], handler: EventHandler) => {
    events.forEach((ev) => {
      if (!subscribersRef.current.has(ev)) {
        subscribersRef.current.set(ev, new Set());
      }
      subscribersRef.current.get(ev)!.add(handler);
    });

    return () => {
      events.forEach((ev) => {
        const set = subscribersRef.current.get(ev);
        if (set) {
          set.delete(handler);
        }
      });
    };
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!user || !token) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setIsConnected(false);
      return;
    }

    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const activeToken = getToken();
      if (!activeToken) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(activeToken)}`;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (unmounted) {
            ws.close();
            return;
          }
          retryCountRef.current = 0;
          setIsConnected(true);
        };

        ws.onmessage = (e) => {
          try {
            const parsed: RealtimeEventMessage = JSON.parse(e.data);
            if (!parsed || !parsed.event) return;
            if (parsed.event !== 'ws:connected') {
              setLastEvent(parsed);
            }
            const handlers = subscribersRef.current.get(parsed.event);
            if (handlers) {
              handlers.forEach((fn) => fn(parsed.payload, parsed));
            }
          } catch {
            // Ignore malformed message frames
          }
        };

        ws.onclose = () => {
          if (unmounted) return;
          setIsConnected(false);
          wsRef.current = null;
          const delay = Math.min(15000, 1000 * Math.pow(1.5, retryCountRef.current));
          retryCountRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(connect, delay);
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setIsConnected(false);
      }
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setIsConnected(false);
    };
  }, [user?.user_id]);

  return (
    <RealtimeContext.Provider value={{ isConnected, lastEvent, subscribe }}>
      {children}
    </RealtimeContext.Provider>
  );
};

export function useRealtime() {
  return useContext(RealtimeContext);
}

export function useRealtimeEvent(events: string[], handler: EventHandler) {
  const { subscribe } = useRealtime();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  const eventsKey = events.join('|');

  useEffect(() => {
    const list = eventsKey.split('|').filter(Boolean);
    return subscribe(list, (payload, msg) => handlerRef.current(payload, msg));
  }, [eventsKey, subscribe]);
}
