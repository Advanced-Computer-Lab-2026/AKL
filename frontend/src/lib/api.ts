const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again.";
const SERVER_DOWN_MESSAGE =
  "The server isn't responding right now. Please try again in a moment.";

export type FieldErrors = Record<string, string[] | undefined>;

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly fieldErrors?: FieldErrors;

  constructor(
    status: number,
    message: string,
    code?: string,
    fieldErrors?: FieldErrors,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

let unauthorizedHandler: (() => void) | null = null;

/**
 * Called when an authenticated request comes back 401 (or 403 for a
 * deactivated account), so the session can be cleared app-wide.
 */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
}

interface ErrorBody {
  message?: string;
  code?: string;
  details?: { fieldErrors?: FieldErrors };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readErrorBody(payload: unknown): ErrorBody {
  if (isRecord(payload) && isRecord(payload.error)) {
    return payload.error as ErrorBody;
  }
  return {};
}

/**
 * Calls the backend through the Vite `/api` proxy and unwraps the
 * `{ success, data }` envelope. Throws ApiError with the server's message.
 */
export async function apiRequest<T>(
  path: string,
  { method = "GET", body, token }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR_MESSAGE, "NETWORK_ERROR");
  }

  const payload: unknown = await response.json().catch(() => null);

  if (response.ok && isRecord(payload) && payload.success === true) {
    return payload.data as T;
  }

  const error = readErrorBody(payload);
  const isSessionInvalid =
    response.status === 401 ||
    (response.status === 403 && error.code === "ACCOUNT_INACTIVE");

  if (token && isSessionInvalid) {
    unauthorizedHandler?.();
  }

  throw new ApiError(
    response.status,
    error.message ?? SERVER_DOWN_MESSAGE,
    error.code,
    error.details?.fieldErrors,
  );
}
