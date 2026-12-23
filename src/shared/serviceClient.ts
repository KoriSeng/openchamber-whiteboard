import { HostRequestError, type HostClient } from '@openchamber/sdk';
import { t } from './i18n.ts';
import {
  describeHostError,
  describeServiceRequestError,
  ServiceRequestError,
  type ServiceCallError,
} from './serviceErrors.ts';

export type { ServiceCallError };

/** Parses an error thrown by host.serviceRequest or HTTP status >= 400. */
export function describeServiceError(err: unknown): ServiceCallError {
  if (err instanceof HostRequestError) {
    return describeHostError(err.code, err.message);
  }
  if (err instanceof ServiceRequestError) {
    return describeServiceRequestError(err);
  }
  return {
    code: 'UNKNOWN',
    message: err instanceof Error ? err.message : String(err),
    needsApproval: false,
  };
}

function parseServiceErrorBody(
  parsed: unknown,
): { error?: string; code?: string; params?: Record<string, string> } {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const body = parsed as Record<string, unknown>;
  const error = typeof body.error === 'string' ? body.error : undefined;
  const code = typeof body.code === 'string' && body.code.length > 0 ? body.code : undefined;
  let params: Record<string, string> | undefined;
  if (body.params && typeof body.params === 'object' && !Array.isArray(body.params)) {
    const entries = Object.entries(body.params as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    );
    if (entries.length > 0) params = Object.fromEntries(entries);
  }
  return {
    ...(error !== undefined ? { error } : {}),
    ...(code !== undefined ? { code } : {}),
    ...(params ? { params } : {}),
  };
}

async function requestServiceJson<T>(
  host: HostClient,
  method: 'GET' | 'POST',
  path: string,
  options?: { query?: Record<string, string>; body?: unknown },
): Promise<T> {
  const result = await host.serviceRequest({
    method,
    path,
    ...(options?.query ? { query: options.query } : {}),
    ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  let parsed: unknown;
  try {
    parsed = result.body ? JSON.parse(result.body) : null;
  } catch {
    throw new ServiceRequestError(
      t('serviceClient.invalidJson', { status: result.status }),
      result.status,
    );
  }

  if (result.status >= 400) {
    const body = parseServiceErrorBody(parsed);
    const message = body.error ?? t('serviceClient.httpStatus', { status: result.status });
    throw new ServiceRequestError(message, result.status, body.code, body.params);
  }

  return parsed as T;
}

/** Performs a GET request to the Whiteboard background service via OpenChamber's proxy. */
export async function fetchServiceJson<T>(
  host: HostClient,
  path: string,
  query?: Record<string, string>,
): Promise<T> {
  return await requestServiceJson<T>(host, 'GET', path, { query });
}

/** Performs a POST JSON request to the Whiteboard background service via OpenChamber's proxy. */
export async function postServiceJson<T>(
  host: HostClient,
  path: string,
  body: unknown,
  query?: Record<string, string>,
): Promise<T> {
  return await requestServiceJson<T>(host, 'POST', path, { query, body });
}
