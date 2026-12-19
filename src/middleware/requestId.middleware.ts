import { NextFunction, Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const id = uuidv4();
  res.setHeader("X-Request-Id", id);
  (req as any).requestId = id;
  next();
}
