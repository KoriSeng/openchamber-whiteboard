import { HostRequestError, type HostClient } from '@openchamber/sdk';

export interface ServiceCallError {
  code: string;
  message: string;
  needsApproval: boolean;
}

/** Parses an error thrown by host.serviceRequest or HTTP status >= 400. */
export function describeServiceError(err: unknown): ServiceCallError {
  if (err instanceof HostRequestError) {
    if (err.code === 'NO_SERVICE') {
      return {
        code: err.code,
        message: 'Whiteboard local service is not approved yet. Enable it in Settings → Extensions.',
        needsApproval: true,
      };
    }
    if (err.code === 'DISABLED') {
      return {
        code: err.code,
        message: 'Whiteboard extension is disabled in Settings → Extensions.',
        needsApproval: false,
      };
    }
    return {
      code: err.code,
      message: `${err.code}: ${err.message}`,
      needsApproval: false,
    };
  }
  return {
    code: 'UNKNOWN',
    message: err instanceof Error ? err.message : String(err),
    needsApproval: false,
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
    throw new Error(`Invalid JSON from service (${result.status}).`);
  }

  if (result.status >= 400) {
    const errMsg =
      parsed && typeof parsed === 'object' && 'error' in parsed && typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : `Service returned HTTP ${result.status}`;
    throw new Error(errMsg);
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
