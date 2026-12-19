import { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../services/token.service";
import { ApiError } from "../utils/errors";

export interface AuthedRequest extends Request {
  userId?: string;
  sessionId?: string;
}

export function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(new ApiError(401, "TOKEN_EXPIRED", "Missing or invalid authorization header."));
  }

  const token = header.slice("Bearer ".length);
  try {
    const payload = verifyAccessToken(token);
    req.userId = payload.sub;
    req.sessionId = payload.sid;
    next();
  } catch {
    next(new ApiError(401, "TOKEN_EXPIRED", "Access token expired or invalid."));
  }
}
