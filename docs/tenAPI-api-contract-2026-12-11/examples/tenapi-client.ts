/** Node.js server-only example. Never import this helper into browser code.
 * TENAPI_BASE_URL is a setting of the CALLING PROJECT, not a tenAPI server key.
 * Validate the application's session before constructing CallerContext.
 */
export interface CallerContext {
  clientId: string;
  actorId: string;
  role: 'ADMIN' | 'CUSTOMER';
  phone?: string;
}
export class TenApiError extends Error {
  constructor(public readonly status: number, public readonly code: string, public readonly requestId?: string) {
    super(`tenAPI request failed (${status}, ${code})`);
  }
}
export interface CallOptions {
  context: CallerContext;
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  query?: Record<string, string>;
  body?: unknown;
  /** Persist/reuse the same value for retries of the same logical write. */
  idempotencyKey?: string;
  version?: string;
}
function baseUrl(): URL {
  const value = process.env.TENAPI_BASE_URL;
  if (!value) throw new Error('Configure the caller server TENAPI_BASE_URL');
  const url = new URL(value);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.pathname !== '/' || url.search || url.hash || url.username || url.password)
    throw new Error('Current tenAPI contract uses a plain loopback base URL');
  return url;
}
export async function tenApiRequest(path: string, options: CallOptions): Promise<Response> {
  if (!path.startsWith('/api/v1/dandorak/') || path.includes('?') || path.includes('#'))
    throw new Error('Pass an API path and supply query separately');
  const url = new URL(path, baseUrl());
  if (url.pathname !== path) throw new Error('Invalid normalized API path');
  for (const [name, value] of Object.entries(options.query ?? {})) url.searchParams.set(name, value);
  const c = options.context;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(c.clientId) || !c.actorId || c.actorId.length > 128 || !['ADMIN','CUSTOMER'].includes(c.role))
    throw new Error('Invalid verified caller context');
  if (c.role === 'CUSTOMER' && (!c.phone || !/\d/.test(c.phone))) throw new Error('A verified customer phone is required');
  // Build an allowlist; never copy incoming Cookie/Authorization/X-Forwarded-* or role headers.
  const headers: Record<string, string> = {
    'X-Internal-Client': c.clientId,
    'X-Actor-Id': c.actorId,
    'X-Actor-Role': c.role,
    Accept: 'application/json',
  };
  if (c.phone) headers['X-Actor-Phone'] = c.phone;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;
  if (options.version) headers['If-Match'] = options.version;
  // No automatic retries: a timeout/connection failure does not prove a write rolled back.
  return fetch(url, {
    method: options.method ?? 'GET', headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
  });
}
export async function tenApiJson<T>(path: string, options: CallOptions): Promise<{data:T;requestId:string}> {
  const response = await tenApiRequest(path, options);
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error('Expected JSON; use tenApiRequest for a documented file endpoint');
  const value: unknown = await response.json();
  const body = value as { data?: unknown; requestId?: unknown; error?: { code?: unknown } } | null;
  if (!response.ok) throw new TenApiError(response.status,
    typeof body?.error?.code === 'string' ? body.error.code : 'REQUEST_FAILED',
    typeof body?.requestId === 'string' ? body.requestId : undefined);
  if (!body || !Object.hasOwn(body,'data') || typeof body.requestId !== 'string') throw new Error('Unexpected response envelope');
  // T is compile-time guidance, not a runtime schema validator. Validate against the supplied OpenAPI in the caller.
  return { data: body.data as T, requestId: body.requestId };
}
export interface DistrictPolicy {
  district: string;
  deliveryFee: number;
  minimumOrderAmount: number;
}
/** Example read; province/district must match existing data, and the server session must be verified first. */
export async function readDistrictPolicy(context: CallerContext, province: string, district: string) {
  return tenApiJson<DistrictPolicy>('/api/v1/dandorak/customer/district-policy', { context, query: {province,district} });
}
