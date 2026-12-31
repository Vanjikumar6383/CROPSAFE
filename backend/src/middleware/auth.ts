import type { NextFunction, Request, Response } from 'express';
import { getSessionUser } from '@/lib/auth';
import type { UserPublic } from '@/types';

export interface AuthenticatedRequest extends Request {
  authUser?: UserPublic;
}

export type AsyncRouteHandler = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => Promise<unknown>;

export function asyncHandler(fn: AsyncRouteHandler) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      res.status(401).json({
        error: 'Authentication required',
        code: 'UNAUTHORIZED',
      });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      res.status(401).json({
        error: 'Authentication required',
        code: 'UNAUTHORIZED',
      });
      return;
    }
    if (user.role !== 'admin') {
      res.status(403).json({
        error: 'Administrator access required',
        code: 'FORBIDDEN',
      });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (res.headersSent) {
    return;
  }

  const errObj = err as { type?: string; status?: number; code?: string; message?: string };
  if (errObj?.type === 'entity.parse.failed') {
    res.status(400).json({
      error: 'Invalid JSON request body',
      code: 'INVALID_JSON',
    });
    return;
  }

  if (errObj?.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({
      error: 'Image size must not exceed 5 MB',
      code: 'FILE_TOO_LARGE',
    });
    return;
  }

  console.error('[WildGuard API Error]:', err);
  res.status(500).json({
    error: 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
}
