import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export type AsyncRouteHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<unknown>;

/**
 * Wraps an async Express route handler or middleware so rejected promises
 * are forwarded to the centralized error handler.
 */
export function asyncHandler(fn: AsyncRouteHandler) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function mapFirebaseAuthError(err: { code?: unknown; message?: unknown }): AppError | null {
  if (typeof err.code !== 'string' || !err.code.startsWith('auth/')) {
    return null;
  }

  switch (err.code) {
    case 'auth/email-already-exists':
      return new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
    case 'auth/invalid-email':
      return new AppError(400, 'INVALID_EMAIL', 'The provided email address is invalid.');
    case 'auth/invalid-password':
    case 'auth/weak-password':
      return new AppError(
        400,
        'WEAK_PASSWORD',
        'Password must be at least 6 characters long.'
      );
    case 'auth/user-not-found':
      return new AppError(404, 'USER_NOT_FOUND', 'Firebase user not found.');
    case 'auth/id-token-expired':
    case 'auth/id-token-revoked':
    case 'auth/invalid-id-token':
    case 'auth/argument-error':
      return new AppError(401, 'INVALID_TOKEN', 'Invalid or expired authentication token.');
    default:
      return new AppError(
        400,
        'FIREBASE_AUTH_ERROR',
        typeof err.message === 'string' ? err.message : 'Firebase authentication error.'
      );
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    const message = err.issues
      .map((issue) => {
        const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
        return `${path}${issue.message}`;
      })
      .join('; ');
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: message || 'Invalid request payload.',
      },
    });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body.',
      },
    });
    return;
  }

  if (typeof err === 'object' && err !== null && 'code' in err) {
    const firebaseError = mapFirebaseAuthError(err as { code?: unknown; message?: unknown });
    if (firebaseError) {
      res.status(firebaseError.statusCode).json({
        error: {
          code: firebaseError.code,
          message: firebaseError.message,
        },
      });
      return;
    }
  }

  console.error('[UnhandledError]', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected internal error occurred.',
    },
  });
}
