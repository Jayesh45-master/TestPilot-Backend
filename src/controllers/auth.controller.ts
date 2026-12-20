import { Request, Response, NextFunction } from "express";
import * as authService from "../services/auth.service";
import { AuthedRequest } from "../middleware/auth.middleware";
import { env } from "../config/env";
import { logger } from "../utils/logger";

export async function signupHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.signup(req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function verifyEmailHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.verifyEmail(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function resendCodeHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.resendCode(req.body);
    res.status(202).json(result);
  } catch (err) {
    next(err);
  }
}

export async function loginHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.login({ ...req.body, ip: req.ip });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function refreshHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.refresh(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function forgotPasswordHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.forgotPassword(req.body);
    res.status(202).end();
  } catch (err) {
    next(err);
  }
}

export async function resetPasswordHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.resetPassword(req.body);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function logoutHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.logout(req.body);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function logoutAllHandler(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    await authService.logoutAll(req.userId!);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function googleSignInHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.signInWithGoogle(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function githubStartHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const state = String(req.query.state ?? "");
    if (!state) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Missing state." } });
      return;
    }
    const url = authService.githubStart(state);
    res.redirect(302, url);
  } catch (err) {
    next(err);
  }
}

export async function githubCallbackHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const code = String(req.query.code ?? "");
    const state = String(req.query.state ?? "");
    const redirectUrl = await authService.githubCallback(code, state);
    if (env.NODE_ENV !== "production") {
      logger.info({ redirectUrl }, "dev github deep link (copy the code query param for testing)");
    }
    res.redirect(302, redirectUrl);
  } catch (err) {
    logger.warn({ err }, "GitHub OAuth callback failed");
    res.redirect(302, `${env.APP_SCHEME}://auth/github?error=failed`);
  }
}

export async function githubExchangeHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.githubExchange(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
