import { Router, type Request, type Response } from "express";
import type { AppEnv } from "../config/env.js";
import { createCsrfOriginMiddleware } from "../middleware/csrf-origin.js";
import type { RateLimitRequestHandler } from "express-rate-limit";
import type { AuthService } from "../modules/auth/auth.service.js";
import {
  GOOGLE_OAUTH_TX_COOKIE_NAME,
  GOOGLE_ONBOARDING_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  clearGoogleOAuthCookie,
  setAuthCookies,
  setGoogleOAuthCookie,
} from "../modules/auth/cookies.js";
import {
  GoogleOnboardingConflictError,
  type GoogleOAuthService,
} from "../modules/auth/google-oauth.service.js";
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
  googleOAuthService: GoogleOAuthService;
  authRateLimiter: RateLimitRequestHandler;
}

export function createAuthRouter(deps: AuthRoutesDeps): Router {
  const router = Router();
  const csrfOrigin = createCsrfOriginMiddleware(deps.env.CORS_ALLOWED_ORIGINS);

  router.use((_req: Request, res: Response, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  // Lightweight provider discovery mounted before authRateLimiter so page loads
  // never consume the login/mutation rate-limit budget.
  router.get("/providers", (_req: Request, res: Response) => {
    res.status(200).json({
      googleEnabled: deps.googleOAuthService.isEnabled(),
    });
  });

  router.use(deps.authRateLimiter);

  router.get("/google", async (req: Request, res: Response, next) => {
    try {
      const intent = typeof req.query["intent"] === "string" ? req.query["intent"] : undefined;
      const inviteToken =
        typeof req.query["inviteToken"] === "string" ? req.query["inviteToken"] : undefined;
      const redirect =
        typeof req.query["redirect"] === "string" ? req.query["redirect"] : undefined;

      const { authorizationUrl, txCookie } =
        await deps.googleOAuthService.createAuthorizationRequest({
          intent,
          inviteToken,
          redirect,
        });
      setGoogleOAuthCookie(res, GOOGLE_OAUTH_TX_COOKIE_NAME, txCookie, deps.env);
      res.redirect(302, authorizationUrl);
    } catch (error) {
      next(error);
    }
  });

  router.get("/google/callback", async (req: Request, res: Response, next) => {
    try {
      const cookies = req.cookies as Record<string, string | undefined> | undefined;
      const outcome = await deps.googleOAuthService.handleCallback(
        {
          code: typeof req.query["code"] === "string" ? req.query["code"] : undefined,
          state: typeof req.query["state"] === "string" ? req.query["state"] : undefined,
          error: typeof req.query["error"] === "string" ? req.query["error"] : undefined,
          txCookie: cookies?.[GOOGLE_OAUTH_TX_COOKIE_NAME],
        },
        extractRequestMeta(req),
      );

      clearGoogleOAuthCookie(res, GOOGLE_OAUTH_TX_COOKIE_NAME, deps.env);

      if (outcome.kind === "session") {
        setAuthCookies(res, outcome.session.rawRefreshToken, deps.env);
        res.redirect(302, outcome.redirectUrl);
        return;
      }

      if (outcome.kind === "onboarding") {
        setGoogleOAuthCookie(
          res,
          GOOGLE_ONBOARDING_COOKIE_NAME,
          outcome.onboardingCookie,
          deps.env,
        );
        res.redirect(302, outcome.redirectUrl);
        return;
      }

      res.redirect(302, outcome.redirectUrl);
    } catch (error) {
      clearGoogleOAuthCookie(res, GOOGLE_OAUTH_TX_COOKIE_NAME, deps.env);
      next(error);
    }
  });

  router.get("/google/onboarding", async (req: Request, res: Response, next) => {
    try {
      const cookies = req.cookies as Record<string, string | undefined> | undefined;
      const context = await deps.googleOAuthService.getOnboardingContext(
        cookies?.[GOOGLE_ONBOARDING_COOKIE_NAME],
      );
      res.status(200).json(context);
    } catch (error) {
      next(error);
    }
  });

  router.post("/google/complete-signup", csrfOrigin, async (req: Request, res: Response, next) => {
    try {
      const cookies = req.cookies as Record<string, string | undefined> | undefined;
      const { session } = await deps.googleOAuthService.completeSignup(
        cookies?.[GOOGLE_ONBOARDING_COOKIE_NAME],
        req.body,
        extractRequestMeta(req),
      );
      clearGoogleOAuthCookie(res, GOOGLE_ONBOARDING_COOKIE_NAME, deps.env);
      setAuthCookies(res, session.rawRefreshToken, deps.env);
      res.status(201).json({
        accessToken: session.accessToken,
        user: session.user,
        organization: session.organization,
      });
    } catch (error) {
      if (error instanceof GoogleOnboardingConflictError && !error.preserveOnboardingCookie) {
        clearGoogleOAuthCookie(res, GOOGLE_ONBOARDING_COOKIE_NAME, deps.env);
      }
      next(error);
    }
  });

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
