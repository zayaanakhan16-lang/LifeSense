export class HttpError extends Error {
  constructor(message: string, public status: number, public url: string) {
    super(message);
    this.name = 'HttpError';
  }
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 15000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(input, { ...init, signal: controller.signal });
    if (!response.ok) {
      throw new HttpError(`HTTP ${response.status}`, response.status, String(input));
    }
    return response;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson<T>(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 15000,
): Promise<T> {
  const response = await fetchWithTimeout(input, init, timeoutMs);
  return response.json() as Promise<T>;
}

export function withQuery(base: string, params: Record<string, string | number | undefined>): string {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }
  return url.toString();
}
