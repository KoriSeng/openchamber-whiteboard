// Stability contract for service error responses plus their pure, SDK-free mapping helpers.
import { EN, hasMessageKey, t, type MessageKey } from './i18n.ts';

export const SERVICE_ERROR_CODES = [
  'BODY_TOO_LARGE',
  'DIR_REQUIRED',
  'PROJECT_DIR_NOT_FOUND',
  'INVALID_INTEGER_PARAM',
  'BODY_INVALID_JSON',
  'BODY_NOT_OBJECT',
  'OVERRIDES_NOT_ARRAY',
  'UNAUTHORIZED',
  'INVALID_SESSION_EVENT',
  'INVALID_DECISION_TRACKING',
  'INVALID_BASE_REF',
  'INVALID_HEAD_REF',
  'SUMMARY_REQUIRED',
  'INVALID_REVIEW_ID',
  'REVIEW_NOT_FOUND',
  'NO_VALID_OVERRIDES',
  'INVALID_EXPORT_FORMAT',
  'NOT_FOUND',
  'INTERNAL_ERROR',
  'INVALID_FILE_PATH',
  'PATH_ESCAPES_PROJECT',
  'SYMLINK_ESCAPES_PROJECT',
  'FILE_NOT_FOUND',
  'NOT_REGULAR_FILE',
  'INVALID_TAGS',
] as const;

export type ServiceErrorCode = (typeof SERVICE_ERROR_CODES)[number];

export const SERVICE_WARNING_CODES = ['HOST_REJECTED_INSTRUCTIONS'] as const;

export type ServiceWarningCode = (typeof SERVICE_WARNING_CODES)[number];

export interface ServiceErrorBody {
  error: string;
  code: ServiceErrorCode;
  params?: Record<string, string>;
}

export interface ServiceCallError {
  code: string;
  message: string;
  needsApproval: boolean;
}

export function isServiceErrorCode(value: unknown): value is ServiceErrorCode {
  return (
    typeof value === 'string' &&
    (SERVICE_ERROR_CODES as readonly string[]).includes(value)
  );
}

/** Error carrying the HTTP status and stable code/params of an error response. */
export class ServiceRequestError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly params?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    code?: string,
    params?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ServiceRequestError';
    this.status = status;
    if (code !== undefined) this.code = code;
    if (params !== undefined) this.params = params;
  }
}

function hasMissingTemplateParams(template: string, params?: Record<string, string>): boolean {
  let missing = false;
  template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    if (!params || !Object.prototype.hasOwnProperty.call(params, name)) {
      missing = true;
    }
    return '';
  });
  return missing;
}

/** Localizes a ServiceRequestError by code; unknown codes or incomplete params fall back to the original text. */
export function describeServiceRequestError(err: ServiceRequestError): ServiceCallError {
  const rawCode = err.code;
  if (rawCode && isServiceErrorCode(rawCode)) {
    const key = `serviceError.${rawCode}` as MessageKey;
    if (hasMessageKey(key)) {
      if (!hasMissingTemplateParams(EN[key], err.params)) {
        return { code: rawCode, message: t(key, err.params), needsApproval: false };
      }
    }
    return { code: rawCode, message: err.message, needsApproval: false };
  }
  return {
    code: rawCode && rawCode.length > 0 ? rawCode : 'UNKNOWN',
    message: err.message,
    needsApproval: false,
  };
}

/** Maps host proxy error codes without importing the SDK (used by serviceClient's HostRequestError wrapper). */
export function describeHostError(code: string, message: string): ServiceCallError {
  if (code === 'NO_SERVICE') {
    return {
      code,
      message: t('serviceClient.noService'),
      needsApproval: true,
    };
  }
  if (code === 'DISABLED') {
    return {
      code,
      message: t('serviceClient.disabled'),
      needsApproval: false,
    };
  }
  return {
    code,
    message: `${code}: ${message}`,
    needsApproval: false,
  };
}
