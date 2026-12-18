const SAFE_METHODS = new Set(['GET', 'HEAD']);

/**
 * Calls the API same-origin under /api (Vite proxy in development, reverse proxy in production).
 * The session travels in the httpOnly cookie; writes carry the header the API's CSRF check requires.
 */
export function api(path: string, init: RequestInit & { json?: unknown } = {}): Promise<Response> {
  const { json, headers, ...rest } = init;
  const method = (rest.method ?? 'GET').toUpperCase();
  return fetch(`/api${path}`, {
    ...rest,
    method,
    credentials: 'same-origin',
    headers: {
      ...(json === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(SAFE_METHODS.has(method) ? {} : { 'X-Requested-With': 'fetch' }),
      ...headers,
    },
    body: json === undefined ? rest.body : JSON.stringify(json),
  });
}
