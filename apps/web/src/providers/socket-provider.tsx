"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getAccessToken, subscribeAccessToken } from "../lib/auth-session";
import {
  connectSocket,
  disconnectSocket,
  updateSocketAuthToken,
  type BizPilotSocket,
} from "../lib/socket-client";
import { useAuth } from "./auth-provider";

interface SocketContextValue {
  socket: BizPilotSocket | null;
  connected: boolean;
  lastReconnectedAt: string | null;
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  connected: false,
  lastReconnectedAt: null,
});

export function SocketProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [socket, setSocket] = useState<BizPilotSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [lastReconnectedAt, setLastReconnectedAt] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "authenticated") {
      disconnectSocket();
      setSocket(null);
      setConnected(false);
      return;
    }

    const token = getAccessToken();
    if (!token) {
      return;
    }

    const instance = connectSocket(token);
    setSocket(instance);

    const onConnect = () => {
      setConnected(true);
      setLastReconnectedAt(new Date().toISOString());
    };
    const onDisconnect = () => {
      setConnected(false);
    };

    instance.on("connect", onConnect);
    instance.on("disconnect", onDisconnect);

    const unsubscribe = subscribeAccessToken((nextToken) => {
      if (nextToken) {
        updateSocketAuthToken(nextToken);
      } else {
        disconnectSocket();
        setConnected(false);
      }
    });

    return () => {
      instance.off("connect", onConnect);
      instance.off("disconnect", onDisconnect);
      unsubscribe();
    };
  }, [status]);

  return (
    <SocketContext.Provider value={{ socket, connected, lastReconnectedAt }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket(): SocketContextValue {
  return useContext(SocketContext);
}
