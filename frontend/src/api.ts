let csrfToken = "";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  if (
    options.method &&
    !["GET", "HEAD"].includes(options.method) &&
    !csrfToken
  ) {
    const response = await fetch("/api/auth/csrf", {
      credentials: "same-origin",
    });
    if (!response.ok)
      throw new Error("No se pudo establecer una sesión segura.");
    csrfToken = (await response.json()).token;
  }
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(csrfToken ? { "X-XSRF-TOKEN": csrfToken } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    if (response.status === 401 || response.status === 403) csrfToken = "";
    throw new ApiError(
      problem.detail ||
        "No se pudo completar la operación. Actualiza la página e inténtalo de nuevo.",
      response.status,
    );
  }
  if (response.status === 204 || response.headers.get("content-length") === "0")
    return undefined as T;
  const body = await response.text();
  return body ? (JSON.parse(body) as T) : (undefined as T);
}
export function resetCsrf() {
  csrfToken = "";
}
