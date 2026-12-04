let csrfToken = "";
const apiBaseUrl = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
export const serverAppUrl = /^https?:\/\//i.test(apiBaseUrl)
  ? new URL(apiBaseUrl).origin
  : "";

async function request(path: string, options: RequestInit = {}) {
  try {
    return await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      credentials: "include",
    });
  } catch {
    throw new Error(
      "No se pudo conectar con el servidor. Comprueba tu conexión y vuelve a intentarlo en unos instantes.",
    );
  }
}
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
    const response = await request("/auth/csrf");
    if (!response.ok)
      throw new Error("No se pudo establecer una sesión segura.");
    csrfToken = (await response.json()).token;
  }
  const response = await request(path, {
    ...options,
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
  if (!body) return undefined as T;
  try {
    return JSON.parse(body) as T;
  } catch {
    throw new Error("El servidor todavía no está disponible. Vuelve a intentarlo en unos instantes.");
  }
}
export function resetCsrf() {
  csrfToken = "";
}
