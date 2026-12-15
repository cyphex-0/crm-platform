import { randomUUID } from "node:crypto";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketEventEnvelope,
} from "@bizpilot/shared";
import type { Server as SocketIOServer } from "socket.io";

export type TypedSocketIOServer = SocketIOServer<ClientToServerEvents, ServerToClientEvents>;

export class RealtimeEventBus {
  constructor(private readonly io: TypedSocketIOServer | null) {}

  emitToRoom<TEvent extends keyof ServerToClientEvents>(
    room: string,
    event: TEvent,
    envelope: Omit<SocketEventEnvelope<unknown>, "eventId" | "occurredAt">,
  ): void {
    if (!this.io) {
      return;
    }

    const fullEnvelope: SocketEventEnvelope<unknown> = {
      ...envelope,
      eventId: randomUUID(),
      occurredAt: new Date().toISOString(),
    };

    const emitter = this.io.to(room) as unknown as {
      emit: (ev: TEvent, data: unknown) => void;
    };
    emitter.emit(event, fullEnvelope);
  }
}
