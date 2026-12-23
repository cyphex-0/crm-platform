import { randomUUID } from "node:crypto";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketEventEnvelope,
} from "@bizpilot/shared";
import type { Server as SocketIOServer } from "socket.io";

export type TypedSocketIOServer = SocketIOServer<ClientToServerEvents, ServerToClientEvents>;

type EventPayload<TEvent extends keyof ServerToClientEvents> =
  Parameters<ServerToClientEvents[TEvent]>[0] extends SocketEventEnvelope<infer P> ? P : never;

export class RealtimeEventBus {
  constructor(private io: TypedSocketIOServer | null = null) {}

  attach(io: TypedSocketIOServer): void {
    this.io = io;
  }

  emitToRoom<TEvent extends keyof ServerToClientEvents>(
    room: string,
    event: TEvent,
    envelope: Omit<SocketEventEnvelope<EventPayload<TEvent>>, "eventId" | "occurredAt">,
  ): void {
    if (!this.io) {
      return;
    }

    const fullEnvelope: SocketEventEnvelope<EventPayload<TEvent>> = {
      ...envelope,
      eventId: randomUUID(),
      occurredAt: new Date().toISOString(),
    };

    const emitter = this.io.to(room) as unknown as {
      emit: (ev: TEvent, data: SocketEventEnvelope<EventPayload<TEvent>>) => void;
    };
    emitter.emit(event, fullEnvelope);
  }
}
