import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Response } from 'express';

const STATUS_CODES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'VALIDATION_ERROR',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
};

interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, string>;
  };
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const isProduction = process.env.NODE_ENV === 'production';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let details: ErrorBody['error']['details'];
    let shouldLog = false;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const body = res as Record<string, unknown>;
        const rawMessage = body.message;
        if (Array.isArray(rawMessage)) {
          message = 'Validation failed';
          details = Object.fromEntries(
            rawMessage.map((item, index) => [String(index), String(item)]),
          );
        } else {
          message = String(body.message ?? exception.message);
        }
        if (isRecord(body.details)) {
          details = Object.fromEntries(
            Object.entries(body.details).map(([key, value]) => [
              key,
              String(value),
            ]),
          );
        }
      }
    } else if (isCastError(exception)) {
      // Malformed MongoDB ObjectId in a param/query
      status = HttpStatus.NOT_FOUND;
      message = 'Resource not found';
    } else if (isDuplicateKeyError(exception)) {
      status = HttpStatus.CONFLICT;
      message = 'Resource already exists';
    } else {
      shouldLog = true;
    }

    if (
      status === HttpStatus.NOT_FOUND &&
      exception instanceof NotFoundException &&
      /^Cannot [A-Z]+ /.test(message)
    ) {
      message = 'Route not found';
    }

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      shouldLog = true;
      message = isProduction ? 'Something went wrong' : 'Internal server error';
      details = undefined;
    }

    if (shouldLog) {
      this.logger.error(exception);
    }

    const body: ErrorBody = {
      error: {
        code: STATUS_CODES[status] ?? 'SERVER_ERROR',
        message,
        ...(details !== undefined ? { details } : {}),
      },
    };

    response.status(status).json(body);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCastError(exception: unknown): boolean {
  return (
    typeof exception === 'object' &&
    exception !== null &&
    (exception as { name?: string }).name === 'CastError'
  );
}

function isDuplicateKeyError(exception: unknown): boolean {
  return (
    typeof exception === 'object' &&
    exception !== null &&
    (exception as { code?: number }).code === 11000
  );
}
