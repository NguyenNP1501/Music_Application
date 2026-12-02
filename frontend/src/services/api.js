export const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/+$/, "");
export const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");

export function getToken() {
  return sessionStorage.getItem("music_token");
}

export function setToken(token) {
  sessionStorage.setItem("music_token", token);
}

export function clearToken() {
  sessionStorage.removeItem("music_token");
  // Clear the legacy shared token so it cannot override the signed-in tab.
  localStorage.removeItem("music_token");
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    body: options.body
      ? isFormData
        ? options.body
        : JSON.stringify(options.body)
      : undefined,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && token) clearToken();
    throw new Error(data.message || "Có lỗi xảy ra khi gọi API.");
  }

  return data;
}
