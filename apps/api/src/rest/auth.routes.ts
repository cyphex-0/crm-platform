import { Router, type Request, type Response } from "express";
import type { AppEnv } from "../config/env.js";
import { createCsrfOriginMiddleware } from "../middleware/csrf-origin.js";
import type { RateLimitRequestHandler } from "express-rate-limit";
import type { AuthService } from "../modules/auth/auth.service.js";
import { REFRESH_COOKIE_NAME, clearAuthCookies, setAuthCookies } from "../modules/auth/cookies.js";
import type { RequestMeta } from "../modules/common/request-meta.js";

function extractRequestMeta(req: Request): RequestMeta {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent") ?? null,
    requestId: req.requestId,
  };
}

export interface AuthRoutesDeps {
  env: AppEnv;
  authService: AuthService;
  authRateLimiter: RateLimitRequestHandler;
}

export function createAuthRouter(deps: AuthRoutesDeps): Router {
  const router = Router();
  const csrfOrigin = createCsrfOriginMiddleware(deps.env.CORS_ALLOWED_ORIGINS);

  router.use((_req: Request, res: Response, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.use(deps.authRateLimiter);

  router.post("/register-workspace", async (req: Request, res: Response, next) => {
    try {
      const result = await deps.authService.registerWorkspace(req.body, extractRequestMeta(req));
      setAuthCookies(res, result.rawRefreshToken, deps.env);
      res.status(201).json({
        accessToken: result.accessToken,
        user: result.user,
        organization: result.organization,
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/login", async (req: Request, res: Response, next) => {
    try {
      const result = await deps.authService.login(req.body, extractRequestMeta(req));
      setAuthCookies(res, result.rawRefreshToken, deps.env);
      res.status(200).json({
        accessToken: result.accessToken,
        user: result.user,
        organization: result.organization,
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/refresh", csrfOrigin, async (req: Request, res: Response, next) => {
    try {
      const cookies = req.cookies as Record<string, string | undefined> | undefined;
      const rawToken = cookies?.[REFRESH_COOKIE_NAME];
      const result = await deps.authService.refresh(rawToken, extractRequestMeta(req));
      setAuthCookies(res, result.rawRefreshToken, deps.env);
      res.status(200).json({
        accessToken: result.accessToken,
        user: result.user,
        organization: result.organization,
      });
    } catch (error) {
      clearAuthCookies(res, deps.env);
      next(error);
    }
  });

  router.post("/logout", csrfOrigin, async (req: Request, res: Response, next) => {
    try {
      const cookies = req.cookies as Record<string, string | undefined> | undefined;
      const rawToken = cookies?.[REFRESH_COOKIE_NAME];
      await deps.authService.logout(rawToken, extractRequestMeta(req));
      clearAuthCookies(res, deps.env);
      res.status(200).json({ ok: true });
    } catch (error) {
      clearAuthCookies(res, deps.env);
      next(error);
    }
  });

  router.post("/accept-invite", async (req: Request, res: Response, next) => {
    try {
      const result = await deps.authService.acceptInvite(req.body, extractRequestMeta(req));
      setAuthCookies(res, result.rawRefreshToken, deps.env);
      res.status(200).json({
        accessToken: result.accessToken,
        user: result.user,
        organization: result.organization,
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/forgot-password", async (req: Request, res: Response, next) => {
    try {
      const result = await deps.authService.forgotPassword(req.body, extractRequestMeta(req));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post("/reset-password", async (req: Request, res: Response, next) => {
    try {
      const result = await deps.authService.resetPassword(req.body, extractRequestMeta(req));
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
