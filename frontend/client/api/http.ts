export class ApiError extends Error {
  constructor(readonly status: number, readonly detail: unknown) {
    const message =
      typeof detail === "string" ? detail :
      detail && typeof detail === "object" && "message" in detail && typeof detail.message === "string"
        ? detail.message : `HTTP ${status}`;
    super(message);
    this.name = "ApiError";
  }
}

export async function jsonResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let data: unknown = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Some Spring errors use plain text.
  }
  if (!response.ok) throw new ApiError(response.status, data);
  return data as T;
}

export function apiJson<T>(path: `/api/${string}`, init?: RequestInit): Promise<T> {
  return fetch(path, init).then(jsonResponse<T>);
}
