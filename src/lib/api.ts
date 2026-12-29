export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(path, {
    credentials: "same-origin",
    ...rest,
    headers: json !== undefined ? { "Content-Type": "application/json", ...headers } : headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // No JSON error body means the response didn't come from our API: it's down or something else holds its port.
    const message = data?.error ?? `Can't reach the Spoons Passport server (HTTP ${res.status}). Check the terminal running \`npm run dev\` for errors, and that nothing else is using port 3001.`;
    throw new ApiError(message, res.status);
  }
  if (data === null) throw new ApiError("The server sent an unexpected response. Is the API running?", res.status);
  return data as T;
}
