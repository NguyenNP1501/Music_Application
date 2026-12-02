import { useEffect, useState } from "react";
import { apiRequest, setToken, clearToken } from "../api";
import { AuthContext } from "./AuthContextValue";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    // Start each visit at the login screen; don't restore a previous local session.
    clearToken();
  }, []);

  async function login(email, password) {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }

  async function register(form) {
    const data = await apiRequest("/auth/register", {
      method: "POST",
      body: form,
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }

  async function updateUser(data) {
    const result = await apiRequest("/users/me", {
      method: "PATCH",
      body: data,
    });
    setUser(result.user);
    return result.user;
  }

  async function uploadAvatar(file) {
    const formData = new FormData();
    formData.append("avatar", file);
    const result = await apiRequest("/users/me/avatar", {
      method: "POST",
      body: formData,
    });
    setUser(result.user);
    return result.user;
  }

  function logout() {
    clearToken();
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, login, register, logout, updateUser, uploadAvatar }}
    >
      {children}
    </AuthContext.Provider>
  );
}
