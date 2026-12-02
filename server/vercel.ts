import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from './api.ts';

const app = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const rawUrl = req.url || '/api';
  const parsed = new URL(rawUrl, 'http://localhost');
  const rewrittenPath = parsed.searchParams.get('__path');

  if (rewrittenPath !== null) {
    parsed.searchParams.delete('__path');
    const cleanSubpath = rewrittenPath.replace(/^\/+/, '');
    const normalizedPath = cleanSubpath ? `/api/${cleanSubpath}` : '/api';
    const remainingQuery = parsed.searchParams.toString();
    req.url = remainingQuery
      ? `${normalizedPath}?${remainingQuery}`
      : normalizedPath;
  } else if (
    parsed.pathname === '/api/index' ||
    parsed.pathname === '/api/index.mjs'
  ) {
    const headerPath =
      req.headers['x-vercel-original-path'] ||
      req.headers['x-forwarded-uri'];
    const originalPath = Array.isArray(headerPath) ? headerPath[0] : headerPath;
    if (typeof originalPath === 'string' && originalPath.startsWith('/api')) {
      const remainingQuery = parsed.searchParams.toString();
      req.url =
        remainingQuery && !originalPath.includes('?')
          ? `${originalPath}?${remainingQuery}`
          : originalPath;
    }
  } else if (!parsed.pathname.startsWith('/api')) {
    const cleanPath = parsed.pathname.replace(/^\/+/, '');
    const normalizedPath = cleanPath ? `/api/${cleanPath}` : '/api';
    const query = parsed.searchParams.toString();
    req.url = query ? `${normalizedPath}?${query}` : normalizedPath;
  }

  return (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(
    req,
    res
  );
}
