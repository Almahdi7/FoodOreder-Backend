import 'express';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by auth middleware once JWT auth is implemented. */
      user?: { id: string; role: 'customer' | 'owner' | 'admin' };
    }
  }
}

export {};
