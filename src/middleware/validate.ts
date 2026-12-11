import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';
import { AppError } from '../utils/AppError';

type Source = 'body' | 'query' | 'params';

function zodDetails(error: z.ZodError): Record<string, string> {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path.join('.') || '_';
    if (!(field in details)) details[field] = issue.message;
  }
  return details;
}

/**
 * Validates part of the request with a Zod schema and replaces it with
 * the parsed (typed, stripped) value. Failures become 400 VALIDATION_ERROR
 * with per-field details.
 */
export function validate<T extends z.ZodTypeAny>(
  schema: T,
  source: Source = 'body',
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      next(
        new AppError(400, 'VALIDATION_ERROR', 'Validation failed', zodDetails(result.error)),
      );
      return;
    }
    req[source] = result.data;
    next();
  };
}
