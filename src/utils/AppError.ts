/**
 * Application error with an HTTP status code and a contract error code.
 * Thrown anywhere in the stack; the central errorHandler maps it to
 * { error: { code, message, details? } }.
 */
export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}
