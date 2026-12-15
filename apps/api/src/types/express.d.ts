import type { UserRole } from "@bizpilot/shared";

export interface AuthContext {
  userId: string;
  organizationId: string;
  role: UserRole;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth: AuthContext | null;
      rawBody?: Buffer;
    }
  }
}
