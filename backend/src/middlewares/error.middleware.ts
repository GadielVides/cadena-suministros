import { NextFunction, Request, Response } from 'express';

interface ApiError extends Error {
  status?: number;
}

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const error = err as ApiError;
  const status = typeof error.status === 'number' ? error.status : 500;
  const mensaje = error.message || 'Error interno del servidor';

  if (res.headersSent) {
    return;
  }

  console.error(error);
  res.status(status).json({ ok: false, mensaje });
};
