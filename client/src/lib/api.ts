export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;
  data?: unknown;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>, data?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.data = data;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit & { json?: unknown } = {}
): Promise<T> {
  const { json, headers, ...rest } = options;
  const reqHeaders: Record<string, string> = {
    "X-Requested-With": "LipiWeb",
    ...(headers as Record<string, string> | undefined),
  };

  let body = rest.body;
  if (json !== undefined) {
    reqHeaders["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  }

  const res = await fetch(`/api/v1${path}`, {
    ...rest,
    headers: reqHeaders,
    body,
    credentials: "include",
  });

  const text = await res.text();
  let parsed: any = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = {};
  }

  if (!res.ok) {
    throw new ApiError(
      res.status,
      parsed?.error?.code || "REQUEST_FAILED",
      parsed?.error?.message || `Request failed (${res.status})`,
      parsed?.error?.fields,
      parsed
    );
  }

  return parsed as T;
}
