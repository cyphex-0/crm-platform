import type { ClientToServerEvents, ServerToClientEvents } from "@bizpilot/shared";
import { io, type Socket } from "socket.io-client";
import { publicEnv } from "./env";

export type BizPilotSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let activeSocket: BizPilotSocket | null = null;

export function connectSocket(accessToken: string): BizPilotSocket {
  if (activeSocket) {
    activeSocket.auth = { token: accessToken };
    if (!activeSocket.connected) {
      activeSocket.connect();
    }
    return activeSocket;
  }

  activeSocket = io(publicEnv.NEXT_PUBLIC_SOCKET_URL, {
    auth: { token: accessToken },
    withCredentials: true,
    transports: ["websocket", "polling"],
    autoConnect: true,
  });

  return activeSocket;
}

export function updateSocketAuthToken(accessToken: string): void {
  if (!activeSocket) {
    return;
  }
  activeSocket.auth = { token: accessToken };
  if (activeSocket.connected) {
    activeSocket.emit("auth:refresh", { accessToken });
  }
}

export function disconnectSocket(): void {
  if (activeSocket) {
    activeSocket.disconnect();
    activeSocket = null;
  }
}

export function getSocket(): BizPilotSocket | null {
  return activeSocket;
}
