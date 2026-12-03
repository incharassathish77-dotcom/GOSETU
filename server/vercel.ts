import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from './api.ts';

const app = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const rawUrl = req.url || '/api';
  const parsed = new URL(rawUrl, 'http://localhost');
  const rewrittenPath = parsed.searchParams.get('__path');

  const getForwardedApiPath = (): string | null => {
    const headerPath =
      req.headers['x-vercel-original-path'] ||
      req.headers['x-forwarded-uri'];
    const originalPath = Array.isArray(headerPath) ? headerPath[0] : headerPath;
    if (
      typeof originalPath === 'string' &&
      originalPath.startsWith('/api') &&
      originalPath !== '/api/server' &&
      originalPath !== '/api/server.mjs' &&
      originalPath !== '/api/index' &&
      originalPath !== '/api/index.mjs'
    ) {
      return originalPath;
    }
    return null;
  };

  if (rewrittenPath !== null) {
    parsed.searchParams.delete('__path');
    const cleanSubpath = rewrittenPath.replace(/^\/+/, '');
    const normalizedPath = cleanSubpath ? `/api/${cleanSubpath}` : '/api';
    const remainingQuery = parsed.searchParams.toString();
    req.url = remainingQuery
      ? `${normalizedPath}?${remainingQuery}`
      : normalizedPath;
  } else if (
    parsed.pathname === '/api/server' ||
    parsed.pathname === '/api/server.mjs' ||
    parsed.pathname === '/api/index' ||
    parsed.pathname === '/api/index.mjs'
  ) {
    const originalPath = getForwardedApiPath();
    const remainingQuery = parsed.searchParams.toString();
    if (originalPath) {
      req.url =
        remainingQuery && !originalPath.includes('?')
          ? `${originalPath}?${remainingQuery}`
          : originalPath;
    } else {
      req.url = remainingQuery ? `/api?${remainingQuery}` : '/api';
    }
  } else if (!parsed.pathname.startsWith('/api')) {
    const originalPath = getForwardedApiPath();
    const remainingQuery = parsed.searchParams.toString();
    if (originalPath) {
      req.url =
        remainingQuery && !originalPath.includes('?')
          ? `${originalPath}?${remainingQuery}`
          : originalPath;
    } else {
      const cleanPath = parsed.pathname.replace(/^\/+/, '');
      const normalizedPath = cleanPath ? `/api/${cleanPath}` : '/api';
      req.url = remainingQuery
        ? `${normalizedPath}?${remainingQuery}`
        : normalizedPath;
    }
  }

  return (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(
    req,
    res
  );
}
