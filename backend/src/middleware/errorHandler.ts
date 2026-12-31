import { Request, Response, NextFunction } from 'express';

export interface AppError extends Error {
  statusCode?: number;
}

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const statusCode = (err as any).status || err.statusCode || 500;
  if (statusCode >= 500) {
    console.error(`[ERROR] ${err.message}`, err.stack);
  }
  res.status(statusCode).json({
    error: {
      message: err.message || 'Internal Server Error',
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    },
  });
};

export const notFound = (_req: Request, res: Response): void => {
  res.status(404).json({ error: { message: 'Route not found' } });
};
