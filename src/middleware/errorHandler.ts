import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';

function zodDetails(error: ZodError): Record<string, string> {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path.join('.') || '_';
    if (!(field in details)) details[field] = issue.message;
  }
  return details;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  let statusCode = 500;
  let code = 'SERVER_ERROR';
  let message = 'Internal server error';
  let details: Record<string, string> | undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = zodDetails(err);
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 404;
    code = 'NOT_FOUND';
    message = 'Resource not found';
  } else if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    statusCode = 409;
    code = 'CONFLICT';
    message = 'Resource already exists';
  } else if (err instanceof Error && process.env.NODE_ENV !== 'production') {
    message = err.message;
  }

  res.status(statusCode).json({
    error: details ? { code, message, details } : { code, message },
  });
}
