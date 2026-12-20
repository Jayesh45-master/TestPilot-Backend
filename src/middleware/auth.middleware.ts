import { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../services/token.service";
import { Errors, ApiError } from "../utils/errors";
import { prisma } from "../utils/prisma";

export interface AuthedRequest extends Request {
  userId?: string;
  sessionId?: string;
}

export async function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(new ApiError(401, "TOKEN_EXPIRED", "Missing or invalid authorization header."));
  }

  const token = header.slice("Bearer ".length);
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    return next(new ApiError(401, "TOKEN_EXPIRED", "Access token expired or invalid."));
  }

  try {
    const session = await prisma.session.findUnique({
      where: { id: payload.sid },
      select: { userId: true, revokedAt: true },
    });
    if (!session || session.userId !== payload.sub || session.revokedAt) {
      return next(Errors.sessionRevoked());
    }

    req.userId = payload.sub;
    req.sessionId = payload.sid;
    return next();
  } catch (err) {
    return next(err);
  }
}
