/**
 * An axios adapter that answers requests from the in-browser demo API instead
 * of the network. Installed on `apiClient` when VITE_DEMO_MODE=true, so every
 * api/*.ts file, interceptor and hook keeps working unchanged.
 */
import { AxiosError, AxiosHeaders } from 'axios';
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { DemoError } from './errors';
import { match, userIdFromToken } from './routes';
import type { Req } from './routes';

/** The API path of a request, like "/projects/123/todos": no base URL, no query string. */
function pathOf(config: InternalAxiosRequestConfig): string {
  const url = (config.url ?? '/').split('?')[0]!;
  const base = (config.baseURL ?? '').replace(/\/$/, '');
  const path = base && url.startsWith(base) ? url.slice(base.length) : url;
  return path.startsWith('/') ? path : `/${path}`;
}

/** Query params from both the URL ("/todos?search=x", what todos.ts does) and `config.params`. */
function queryOf(config: InternalAxiosRequestConfig): Record<string, unknown> {
  const fromUrl: Record<string, string> = {};
  new URLSearchParams((config.url ?? '').split('?')[1] ?? '').forEach((value, key) => {
    fromUrl[key] = value;
  });
  return { ...fromUrl, ...((config.params as Record<string, unknown> | undefined) ?? {}) };
}

function parseBody(data: unknown): unknown {
  if (typeof data !== 'string' || data === '') return data ?? undefined;
  try {
    return JSON.parse(data);
  } catch {
    return undefined;
  }
}

function bearerToken(config: InternalAxiosRequestConfig): string | null {
  const header = AxiosHeaders.from(config.headers).get('Authorization');
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : null;
}

function respond(config: InternalAxiosRequestConfig, status: number, data: unknown): AxiosResponse {
  return { data, status, statusText: String(status), headers: {}, config };
}

export const demoAdapter: AxiosAdapter = async (config) => {
  const method = (config.method ?? 'get').toUpperCase();
  const route = match(method, pathOf(config));

  const fail = (status: number, code: string, message: string, details?: unknown) => {
    const response = respond(config, status, { error: { code, message, ...(details ? { details } : {}) } });
    throw new AxiosError(message, AxiosError.ERR_BAD_REQUEST, config, null, response);
  };

  if (!route) return fail(404, 'NOT_FOUND', 'Route not found');

  const req: Req = {
    userId: userIdFromToken(bearerToken(config)),
    params: route.params,
    query: queryOf(config),
    body: parseBody(config.data),
  };

  // Tiny delay so loading states are visible, like on a real server.
  await new Promise((resolve) => setTimeout(resolve, 120));

  try {
    const [status, body] = await route.handler(req);
    return respond(config, status, body ?? '');
  } catch (error) {
    if (error instanceof DemoError) {
      const { status, code, message, details } = error;
      return fail(status, code, message, details);
    }
    console.error('[demo api]', error);
    return fail(500, 'INTERNAL_ERROR', 'Something went wrong in the demo.');
  }
};
