const NETWORK_ERROR_MESSAGE =
  "Can't reach the server. Check your connection and try again.";
const SERVER_DOWN_MESSAGE =
  "The server isn't responding right now. Please try again in a moment.";

export type FieldErrors = Record<string, string[] | undefined>;

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly fieldErrors?: FieldErrors;
  /** The server's `error.details` as sent, e.g. a CSV import's row errors. */
  readonly details?: unknown;

  constructor(
    status: number,
    message: string,
    code?: string,
    fieldErrors?: FieldErrors,
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.details = details;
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
  /** Sent as JSON, unless `contentType` is set (then it must be a string). */
  body?: unknown;
  token?: string | null;
  /** Send `body` as-is with this type instead of JSON, e.g. "text/csv". */
  contentType?: string;
  signal?: AbortSignal;
}

interface ErrorBody {
  message?: string;
  code?: string;
  details?: { fieldErrors?: FieldErrors } & Record<string, unknown>;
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
 * Sends the request through the Vite `/api` proxy and returns the successful
 * `{ success, data, ... }` envelope. Throws ApiError with the server's message.
 */
async function sendRequest(
  path: string,
  { method = "GET", body, token, contentType, signal }: RequestOptions = {},
): Promise<Record<string, unknown>> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) {
    headers["Content-Type"] = contentType ?? "application/json";
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  let requestBody: string | undefined;
  if (body !== undefined) {
    requestBody = contentType ? String(body) : JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: requestBody,
      ...(signal ? { signal } : {}),
    });
  } catch (err) {
    if (signal?.aborted || (err instanceof Error && err.name === "AbortError")) {
      throw err;
    }
    throw new ApiError(0, NETWORK_ERROR_MESSAGE, "NETWORK_ERROR");
  }

  const payload: unknown = await response.json().catch(() => null);

  if (response.ok && isRecord(payload) && payload.success === true) {
    return payload;
  }

  throw toApiError(response.status, payload, token);
}

/** Turns a failed response into an ApiError, clearing the session on 401. */
function toApiError(
  status: number,
  payload: unknown,
  token: string | null | undefined,
) {
  const error = readErrorBody(payload);
  const isSessionInvalid =
    status === 401 || (status === 403 && error.code === "ACCOUNT_INACTIVE");

  if (token && isSessionInvalid) {
    unauthorizedHandler?.();
  }

  return new ApiError(
    status,
    error.message ?? SERVER_DOWN_MESSAGE,
    error.code,
    error.details?.fieldErrors,
    error.details,
  );
}

/** Reads the file name from `Content-Disposition: attachment; filename="…"`. */
function readFileName(header: string | null) {
  return header?.match(/filename="?([^";]+)"?/)?.[1] ?? null;
}

/**
 * Downloads a file endpoint (e.g. a PDF) instead of JSON. Errors still come
 * back as JSON, so they throw the same ApiError as apiRequest.
 */
export async function apiDownload(
  path: string,
  { token }: Pick<RequestOptions, "token"> = {},
): Promise<{ blob: Blob; fileName: string | null }> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`/api${path}`, { headers });
  } catch {
    throw new ApiError(0, NETWORK_ERROR_MESSAGE, "NETWORK_ERROR");
  }

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    throw toApiError(response.status, payload, token);
  }

  return {
    blob: await response.blob(),
    fileName: readFileName(response.headers.get("Content-Disposition")),
  };
}

/** Calls the backend and unwraps the `{ success, data }` envelope. */
export async function apiRequest<T>(
  path: string,
  options?: RequestOptions,
): Promise<T> {
  const envelope = await sendRequest(path, options);
  return envelope.data as T;
}

/** The `meta` the backend sends with a paginated list. */
export interface PageMeta {
  page: number;
  limit: number;
  total: number;
}

export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

/**
 * Calls a paginated list endpoint and keeps the `meta` next to the rows.
 * A list whose `meta` carries more than PageMeta (e.g. the advising students
 * list) can name its own meta type with the optional second type argument.
 */
export async function apiRequestPage<T, M extends PageMeta = PageMeta>(
  path: string,
  options?: RequestOptions,
): Promise<{ items: T[]; meta: M }> {
  const envelope = await sendRequest(path, options);
  return { items: envelope.data as T[], meta: envelope.meta as M };
}
