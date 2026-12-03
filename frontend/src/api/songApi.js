import { apiRequest, API_URL, getToken } from "../services/api";

/**
 * API client giao tiếp với backend Module 2
 */

export const getSongs = () => apiRequest("/songs");

export const getSongById = (id) => apiRequest(`/songs/${id}`);

export const getStreamUrl = (songId) => {
  const token = getToken();
  const baseUrl = `${API_URL}/songs/${songId}/stream`;
  return token ? `${baseUrl}?token=${encodeURIComponent(token)}` : baseUrl;
};
