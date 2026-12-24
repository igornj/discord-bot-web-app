import { AppError } from '@/lib/http/errors';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Valida Origin/Sec-Fetch-Site em rotas de mutação autenticadas por cookie.
 * Requisições cross-origin são rejeitadas com 403.
 */
export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (!MUTATING_METHODS.has(method)) return;

  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    throw new AppError('FORBIDDEN', 'Requisição cross-origin bloqueada.');
  }

  const origin = request.headers.get('origin');
  if (!origin) return;

  const allowedOrigins = getAllowedOrigins(request);
  if (!allowedOrigins.has(origin)) {
    throw new AppError('FORBIDDEN', 'Requisição cross-origin bloqueada.');
  }
}

export function getAllowedOrigins(request: Request): Set<string> {
  const allowed = new Set<string>();

  try {
    const requestUrl = new URL(request.url);
    allowed.add(requestUrl.origin);

    const forwardedHost = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
    if (forwardedHost) {
      const proto = request.headers.get('x-forwarded-proto') ?? requestUrl.protocol.replace(':', '');
      allowed.add(`${proto}://${forwardedHost}`);
    }
  } catch {
    // URL inválida: apenas as origens configuradas ficam permitidas.
  }

  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (configuredSiteUrl) {
    try {
      allowed.add(new URL(configuredSiteUrl).origin);
    } catch {
      // ignora URL de site inválida
    }
  }

  return allowed;
}
