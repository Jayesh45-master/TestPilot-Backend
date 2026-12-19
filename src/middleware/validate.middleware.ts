import { NextFunction, Request, Response } from "express";
import { ZodSchema } from "zod";
import { Errors } from "../utils/errors";

export function validateBody(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const fields: Record<string, string> = {};
      for (const issue of result.error.issues) {
        fields[issue.path.join(".") || "_"] = issue.message;
      }
      return next(Errors.validation(fields));
    }
    req.body = result.data;
    next();
  };
}
