import type { ErrorCode } from '../types/api';

/** Same idea as the server's AppError: maps to `{ error: { code, message, details? } }`. */
export class DemoError extends Error {
  status: number;
  code: ErrorCode;
  details?: { path: string; message: string }[];

  constructor(status: number, code: ErrorCode, message: string, details?: { path: string; message: string }[]) {
    super(message);
    this.name = 'DemoError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (what: string) => new DemoError(404, 'NOT_FOUND', `${what} not found`);
export const conflict = (message: string) => new DemoError(409, 'CONFLICT', message);
export const badRequest = (message: string, path?: string) =>
  new DemoError(400, 'VALIDATION_ERROR', message, path ? [{ path, message }] : undefined);
