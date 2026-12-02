export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const send = () =>
    fetch(`/api${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-Saphire-Client": "storefront",
        ...options.headers,
      },
    });
  let response = await send();
  if (response.status === 401 && !path.startsWith("/auth/")) {
    const refresh = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-Saphire-Client": "storefront",
      },
    });
    if (refresh.ok) response = await send();
  }
  let body = await response
    .json()
    .catch(() => ({ error: "Unable to reach the Saphire service." }));
  if (path === "/auth/me" && response.ok && body === null) {
    const refreshed = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-Saphire-Client": "storefront",
      },
    });
    if (refreshed.ok) {
      response = await send();
      body = await response.json();
    }
  }
  if (!response.ok)
    throw new ApiError(body.error || "Something went wrong.", response.status);
  return body;
}
export const post = <T = any>(path: string, body: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(body) });
export const patch = <T = any>(path: string, body: unknown) =>
  api<T>(path, { method: "PATCH", body: JSON.stringify(body) });
export const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value / 100);
export const human = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
