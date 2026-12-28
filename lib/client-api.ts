/**
 * Lightweight, typed client fetch wrapper for PlaceMate API routes.
 */
export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    details?: Record<string, string[]>,
    code?: string,
  ) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string> | undefined),
  };

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      (typeof payload?.error === "string" && payload.error) ||
      (typeof payload?.message === "string" && payload.message) ||
      `Request failed (${response.status})`;
    throw new ApiError(message, response.status, payload?.details, payload?.code);
  }

  return payload as T;
}

/** Unwraps `{ data, message }` envelopes returned by standard API helpers. */
export async function apiData<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const payload = await apiRequest<{ data: T }>(url, options);
  return payload.data;
}

/** Opens a student's stored resume PDF in a new tab using a short-lived signed URL. */
export async function openStudentResume(studentId: number): Promise<void> {
  const { url } = await apiData<{ url: string; path: string }>(
    `/api/students/${studentId}/resume`,
  );
  window.open(url, "_blank", "noopener,noreferrer");
}
